import { KerMLLexer } from '../generated/KerMLLexer.js';
import { SysMLv2Lexer } from '../generated/SysMLv2Lexer.js';
import { KerMLParser } from '../generated/KerMLParser.js';
import { SysMLv2Parser } from '../generated/SysMLv2Parser.js';
import { ParserRuleContext, type ParseTree, Token } from 'antlr4ng';
import { Diagnostic, DiagnosticSeverity } from 'vscode-languageserver/node';
import { type GrammarBinding, TokenSet } from '../language/grammarBinding.js';
import { ParseResult } from '../parser/parseDocument.js';
import { EMPTY_NAME_MESSAGE, isEmptyName } from '../utils/emptyNames.js';
import { kermlKeywordsOf, rejectedTokenIndexes, sysmlOnlyKeywordMessage } from '../parser/keywordAsName.js';

/**
 * SysML definition/usage keywords — tokens that can appear at the start
 * of a top-level or body-level element. If an identifier looks very close
 * to one of these, it's likely a typo.
 */
export const DEFINITION_KEYWORDS: ReadonlySet<string> = new Set([
    'about', 'abstract', 'accept', 'action', 'actor', 'after', 'alias',
    'all', 'allocate', 'allocation', 'analysis', 'assert', 'assign',
    'assume', 'attribute', 'bind', 'binding', 'calc', 'case', 'comment',
    'concern', 'connect', 'connection', 'constraint', 'decide', 'def',
    'default', 'defined', 'dependency', 'derived', 'do', 'doc', 'else',
    'end', 'entry', 'enum', 'event', 'exhibit', 'exit', 'expose',
    'feature', 'filter', 'first', 'flow', 'for', 'fork', 'frame', 'from',
    'if', 'import', 'in', 'include', 'individual', 'inout', 'interface',
    'item', 'join', 'language', 'library', 'locale', 'merge', 'message',
    'meta', 'metadata', 'multiplicity', 'namespace', 'nonunique', 'not',
    'null', 'objective', 'occurrence', 'of', 'ordered', 'out', 'package',
    'parallel', 'part', 'perform', 'port', 'private', 'protected',
    'public', 'readonly', 'redefines', 'ref', 'references', 'render',
    'rendering', 'rep', 'require', 'requirement', 'return', 'satisfy',
    'send', 'snapshot', 'specializes', 'stakeholder', 'state', 'subject',
    'subsets', 'succession', 'then', 'timeslice', 'to', 'transition',
    'type', 'use', 'variant', 'variation', 'verification', 'verify',
    'view', 'viewpoint', 'when', 'while', 'datatype',
]);

/**
 * Compute Levenshtein distance between two strings.
 * Uses two-row optimisation for O(min(m,n)) space.
 */
function levenshtein(a: string, b: string): number {
    // Ensure b is the shorter string to minimise memory
    if (a.length < b.length) { const t = a; a = b; b = t; }
    const m = a.length;
    const n = b.length;

    let prev = new Uint16Array(n + 1);
    let curr = new Uint16Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;

    for (let i = 1; i <= m; i++) {
        curr[0] = i;
        for (let j = 1; j <= n; j++) {
            const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
            curr[j] = Math.min(
                prev[j] + 1,        // deletion
                curr[j - 1] + 1,    // insertion
                prev[j - 1] + cost, // substitution
            );
        }
        [prev, curr] = [curr, prev];
    }
    return prev[n];
}

/**
 * Find the closest keyword to the given identifier, if within distance threshold.
 */
function findClosestKeyword(identifier: string, keywords: ReadonlySet<string>, maxDistance = 2): string | undefined {
    const lower = identifier.toLowerCase();

    // Don't flag very short identifiers (too many false positives)
    if (lower.length < 4) return undefined;

    // Don't flag if it's already a keyword
    if (keywords.has(lower)) return undefined;

    // Memoized per keyword list: a KerML document's is not a SysML document's.
    let cache = closestKeywordCache.get(keywords);
    if (!cache) closestKeywordCache.set(keywords, cache = new Map());
    if (cache.has(lower)) return cache.get(lower);
    const match = closestKeyword(lower, keywords, maxDistance);
    if (cache.size >= CLOSEST_KEYWORD_CACHE_MAX) {
        const oldest = cache.keys().next().value;
        if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(lower, match);
    return match;
}

/** The memoized closest keywords, per keyword list (`findClosestKeyword`). */
const closestKeywordCache = new WeakMap<ReadonlySet<string>, Map<string, string | undefined>>();
const CLOSEST_KEYWORD_CACHE_MAX = 4096;

/** The keyword of `keywords` closest to the lower-case word `lower`, within the distance its length allows. */
function closestKeyword(lower: string, keywords: ReadonlySet<string>, maxDistance: number): string | undefined {

    // Scale max distance with word length: short words need closer match
    const effectiveMax = lower.length <= 5 ? 1 : maxDistance;

    let bestMatch: string | undefined;
    let bestDist = effectiveMax + 1;

    for (const keyword of keywords) {
        // Quick length check to avoid unnecessary computation
        if (Math.abs(keyword.length - lower.length) > maxDistance) continue;

        const dist = levenshtein(lower, keyword);
        if (dist > 0 && dist < bestDist) {
            bestDist = dist;
            bestMatch = keyword;
        }
    }

    return bestMatch;
}

/**
 * Set of token types that are SysML definition/usage keywords —
 * tokens that typically precede a name, `:`, `def`, `{`, etc.
 * If an identifier is followed by one of these "keyword-like continuations",
 * it's likely a misspelled keyword, not a user-defined name.
 */
const KEYWORD_CONTINUATIONS = new TokenSet({
    kerml: [
        KerMLLexer.IDENTIFIER,  // e.g. "attributedd power" — followed by a name
        KerMLLexer.COLON,       // e.g. "attributedd : Type"
        KerMLLexer.LBRACE,      // e.g. "packge { ... }"
        KerMLLexer.LBRACK,      // e.g. "attributedd [2]"
        KerMLLexer.ABOUT,       // e.g. keyword misuse
    ],
    sysml: [
        SysMLv2Lexer.DEF,       // e.g. "party def Foo"
    ],
});

/**
 * Token types that, when they precede an identifier, indicate the
 * identifier is a user-defined name — not a keyword typo.
 *
 * Derived from the SysML v2 grammar (formal-25-09-03):  every production
 * rule where a keyword or punctuation token directly precedes
 * an `identification`, `featureDeclaration`, `usageDeclaration`,
 * `qualifiedName`, or `ownedReferenceSubsetting`.
 */
const NAME_PRECEDING_KEYWORDS = new TokenSet({
    kerml: [
        // ── Definition/usage element keywords that are KerML tokens too ──
        KerMLLexer.METADATA, KerMLLexer.PACKAGE,
        KerMLLexer.NAMESPACE,
        KerMLLexer.FLOW, KerMLLexer.SUCCESSION,
        KerMLLexer.BINDING,
        // ── KerML element keywords ──
        KerMLLexer.TYPE, KerMLLexer.CLASSIFIER, KerMLLexer.DATATYPE,
        KerMLLexer.CLASS, KerMLLexer.STRUCT, KerMLLexer.ASSOC,
        KerMLLexer.METACLASS, KerMLLexer.INTERACTION, KerMLLexer.BEHAVIOR,
        KerMLLexer.FUNCTION, KerMLLexer.PREDICATE, KerMLLexer.FEATURE,
        KerMLLexer.CONNECTOR, KerMLLexer.STEP, KerMLLexer.EXPR,
        KerMLLexer.BOOL, KerMLLexer.INV, KerMLLexer.MULTIPLICITY,
        // ── Annotation / membership keywords ──
        KerMLLexer.ALIAS, KerMLLexer.COMMENT, KerMLLexer.DOC,
        KerMLLexer.REP, KerMLLexer.DEPENDENCY, KerMLLexer.IMPORT,
        // ── Keyword + DEF / keyword modifiers ──
        KerMLLexer.ALL,
        // ── Feature prefix / visibility modifiers ──
        KerMLLexer.ABSTRACT, KerMLLexer.DERIVED,
        KerMLLexer.COMPOSITE, KerMLLexer.CONST,
        KerMLLexer.VAR, KerMLLexer.MEMBER, KerMLLexer.RETURN,
        KerMLLexer.PUBLIC, KerMLLexer.PRIVATE, KerMLLexer.PROTECTED,
        // ── Directionality ──
        KerMLLexer.IN, KerMLLexer.OUT, KerMLLexer.INOUT,
        KerMLLexer.END,
        // ── Succession / flow keywords ──
        KerMLLexer.FIRST, KerMLLexer.THEN, KerMLLexer.TO,
        KerMLLexer.FROM,
        // ── Relationship keywords ──
        KerMLLexer.REDEFINES, KerMLLexer.SUBSETS,
        KerMLLexer.SPECIALIZES, KerMLLexer.REFERENCES,
        KerMLLexer.CONJUGATES, KerMLLexer.CHAINS, KerMLLexer.CROSSES,
        KerMLLexer.UNIONS, KerMLLexer.INTERSECTS, KerMLLexer.DIFFERENCES,
        // ── KerML relationship element keywords ──
        KerMLLexer.SPECIALIZATION, KerMLLexer.CONJUGATION,
        KerMLLexer.DISJOINING, KerMLLexer.INVERTING,
        KerMLLexer.FEATURING, KerMLLexer.TYPING, KerMLLexer.REDEFINITION,
        KerMLLexer.SUBTYPE, KerMLLexer.SUBCLASSIFIER,
        KerMLLexer.SUBSET, KerMLLexer.CONJUGATE,
        KerMLLexer.DISJOINT, KerMLLexer.INVERSE,
        // ── Misc keywords preceding a name or qualified name ──
        KerMLLexer.FOR, KerMLLexer.ABOUT,
        KerMLLexer.BY, KerMLLexer.FILTER, KerMLLexer.NEW,
        KerMLLexer.META, KerMLLexer.OF,
        // ── Punctuation that precedes names ──
        KerMLLexer.COLON, KerMLLexer.COLON_GT, KerMLLexer.COLON_GT_GT,
        KerMLLexer.COLON_COLON, KerMLLexer.COLON_COLON_GT,
        KerMLLexer.GT,  // closing angle bracket: <'shortName'> name
        KerMLLexer.FAT_ARROW,  // => target (crosses)
        KerMLLexer.TILDE,  // ~ conjugatedType
        KerMLLexer.COMMA,  // list separator in specializations
        KerMLLexer.HASH,  // # prefixMetadataFeature
        KerMLLexer.AT_SIGN,  // @ metadata feature (KerML 8.2.5.12)
    ],
    sysml: [
        // ── SysML definition/usage element keywords ──
        SysMLv2Lexer.PART, SysMLv2Lexer.PORT, SysMLv2Lexer.ITEM,
        SysMLv2Lexer.ATTRIBUTE, SysMLv2Lexer.ACTION, SysMLv2Lexer.CALC,
        SysMLv2Lexer.STATE, SysMLv2Lexer.CONSTRAINT, SysMLv2Lexer.REQUIREMENT,
        SysMLv2Lexer.CONCERN, SysMLv2Lexer.CASE, SysMLv2Lexer.ANALYSIS,
        SysMLv2Lexer.VERIFICATION, SysMLv2Lexer.VIEW, SysMLv2Lexer.VIEWPOINT,
        SysMLv2Lexer.RENDERING,
        SysMLv2Lexer.ENUM, SysMLv2Lexer.ALLOCATION,
        SysMLv2Lexer.CONNECTION, SysMLv2Lexer.INTERFACE, SysMLv2Lexer.OCCURRENCE,
        SysMLv2Lexer.INDIVIDUAL,
        SysMLv2Lexer.MESSAGE, SysMLv2Lexer.TRANSITION,
        // ── Keyword + DEF / keyword modifiers ──
        SysMLv2Lexer.DEF, SysMLv2Lexer.REF,
        // ── Feature prefix / visibility modifiers ──
        SysMLv2Lexer.VARIATION,
        SysMLv2Lexer.CONSTANT,
        // ── Actor / role keywords ──
        SysMLv2Lexer.ACTOR, SysMLv2Lexer.STAKEHOLDER, SysMLv2Lexer.SUBJECT,
        SysMLv2Lexer.VARIANT, SysMLv2Lexer.SNAPSHOT, SysMLv2Lexer.TIMESLICE,
        // ── Action control node keywords ──
        SysMLv2Lexer.FORK, SysMLv2Lexer.JOIN, SysMLv2Lexer.MERGE,
        SysMLv2Lexer.DECIDE,
        // ── Reference-preceding keywords (perform x, exhibit x, …) ──
        SysMLv2Lexer.PERFORM, SysMLv2Lexer.EXHIBIT, SysMLv2Lexer.INCLUDE,
        SysMLv2Lexer.SATISFY, SysMLv2Lexer.ASSERT, SysMLv2Lexer.VERIFY,
        SysMLv2Lexer.RENDER, SysMLv2Lexer.CONNECT, SysMLv2Lexer.ALLOCATE,
        SysMLv2Lexer.BIND, SysMLv2Lexer.EXPOSE, SysMLv2Lexer.EVENT,
        // ── Requirement / state body keywords ──
        SysMLv2Lexer.ASSUME, SysMLv2Lexer.REQUIRE, SysMLv2Lexer.FRAME,
        SysMLv2Lexer.OBJECTIVE, SysMLv2Lexer.ENTRY, SysMLv2Lexer.DO,
        SysMLv2Lexer.EXIT,
        // ── Misc keywords preceding a name or qualified name ──
        SysMLv2Lexer.ACCEPT, SysMLv2Lexer.SEND, SysMLv2Lexer.ASSIGN,
        SysMLv2Lexer.TERMINATE,
        // ── Punctuation that precedes names ──
        SysMLv2Lexer.AT,  // @ metadata annotation
    ],
});

/**
 * Check if an identifier looks like a keyword typo based on context:
 * - The NEXT visible token is something that typically follows a keyword
 * - The PREVIOUS visible token is NOT a definition keyword (which would mean
 *   this identifier is a user-defined name, not a typo)
 */
function looksLikeKeywordPosition(grammar: GrammarBinding, visibleTokens: readonly Token[], index: number): boolean {
    // Check previous token — if it's a definition keyword, this is a name, not a typo
    if (index > 0) {
        const prev = visibleTokens[index - 1];
        if (NAME_PRECEDING_KEYWORDS.in(grammar).has(prev.type)) {
            return false; // This identifier is a name after a keyword
        }
        // If preceded by dot, '=', ':=', or path/type punctuation — this is
        // a value, type reference, or path segment, not a keyword position.
        if (prev.type === grammar.kermlToken(KerMLLexer.DOT) ||
            prev.type === grammar.kermlToken(KerMLLexer.EQ) ||
            prev.type === grammar.kermlToken(KerMLLexer.COLON_EQ)) {
            return false;
        }
        // If preceded by '->' (collection invoke operator), this is a
        // function name (select, collect, reject, etc.), not a keyword.
        if (prev.text === '->') {
            return false;
        }
    }

    // Check next token — if it's something that follows a keyword, this is likely a typo
    if (index + 1 < visibleTokens.length) {
        const next = visibleTokens[index + 1];
        if (KEYWORD_CONTINUATIONS.in(grammar).has(next.type)) {
            return true;
        }
    }

    // First token in file is likely a keyword position
    if (index === 0) return true;

    return false;
}

/**
 * Walk the token stream and produce diagnostics for identifiers that look
 * like misspelled keywords of the document's language, or, in a KerML
 * document, are keywords of SysML only.
 */
export function validateKeywords(result: ParseResult): Diagnostic[] {
    const grammar = result.language.grammar;
    result.tokenStream.fill();
    const allTokens = result.tokenStream.getTokens();

    // Build visible token list without allocating a filtered copy on every call
    // For large files this avoids creating a huge intermediate array
    const visibleTokens: Token[] = [];
    for (let j = 0; j < allTokens.length; j++) {
        const t = allTokens[j];
        if (t.channel === 0 && t.type !== Token.EOF) {
            visibleTokens.push(t);
        }
    }
    const rejected = kermlKeywordsOf(grammar)
        ? rejectedTokenIndexes(grammar, result.tree, result.errors.map(e => e.offendingSymbol), allTokens)
        : undefined;
    return validateKeywordTokens(grammar, visibleTokens, rejected, result.tree);
}

/** SysML 8.2.2.27: extension metadata precedes the usage's own identification. */
function metadataPrefixedUsageNames(grammar: GrammarBinding, tree: ParseTree | null | undefined, visibleTokens: readonly Token[]): Set<number> {
    const names = new Set<number>();
    const extendedUsage = grammar.sysmlRule(SysMLv2Parser.RULE_extendedUsage);
    if (!tree || extendedUsage < 0) return names;
    const hash = grammar.kermlToken(KerMLLexer.HASH);
    if (!visibleTokens.some(token => token.type === hash)) return names;
    const pending = [tree];
    while (pending.length > 0) {
        const node = pending.pop()!;
        if (!(node instanceof ParserRuleContext)) continue;
        if (grammar.is(node, extendedUsage)) {
            const usage = grammar.child(node, grammar.sysmlRule(SysMLv2Parser.RULE_usage));
            const completion = grammar.child(usage, grammar.sysmlRule(SysMLv2Parser.RULE_usageCompletion));
            const body = grammar.child(completion, grammar.sysmlRule(SysMLv2Parser.RULE_usageBody));
            const completionStart = grammar.child(completion, grammar.kermlRule(KerMLParser.RULE_valuePart))?.start ?? body?.start;
            // Recovery may leave a name followed by a malformed or missing body.
            if (completion?.start?.tokenIndex === completionStart?.tokenIndex &&
                (body?.start?.type === grammar.kermlToken(KerMLLexer.SEMI) ||
                    body?.start?.type === grammar.kermlToken(KerMLLexer.LBRACE))) {
                const declaration = grammar.child(usage, grammar.sysmlRule(SysMLv2Parser.RULE_usageDeclaration));
                const identification = grammar.child(declaration, grammar.kermlRule(KerMLParser.RULE_identification));
                for (const name of grammar.children(identification, grammar.kermlRule(KerMLParser.RULE_name))) {
                    if (name.start && name.start.tokenIndex >= 0) names.add(name.start.tokenIndex);
                }
            }
        }
        for (const child of node.children) pending.push(child);
    }
    return names;
}

/**
 * The keyword diagnostics of a document's visible tokens, for the main thread
 * (`validateKeywords`) and the parse worker alike. In a KerML document only a
 * word the parser rejected (`rejected`, `rejectedTokenIndexes`) is a misplaced
 * keyword: a KerML name, also one in an expression, may be spelled like a SysML keyword.
 */
export function validateKeywordTokens(grammar: GrammarBinding, visibleTokens: readonly Token[], rejected: ReadonlySet<number> | undefined, tree?: ParseTree | null): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];
    const usageNames = metadataPrefixedUsageNames(grammar, tree, visibleTokens);
    for (let i = 0; i < visibleTokens.length; i++) {
        const token = visibleTokens[i];

        if (isEmptyName(grammar, token)) {
            const line = (token.line ?? 1) - 1;
            const char = token.column ?? 0;
            diagnostics.push({
                severity: DiagnosticSeverity.Error,
                range: { start: { line, character: char }, end: { line, character: char + 2 } },
                message: EMPTY_NAME_MESSAGE,
                source: 'sysml',
                code: 'empty-name',
            });
            continue;
        }

        // Only check IDENTIFIER tokens
        if (token.type !== grammar.kermlToken(KerMLLexer.IDENTIFIER)) continue;
        if (usageNames.has(token.tokenIndex)) continue;

        const text = token.text;
        if (!text) continue;

        // Only flag identifiers that look like they're in a keyword position
        if (!looksLikeKeywordPosition(grammar, visibleTokens, i)) continue;
        if (kermlKeywordsOf(grammar) && !rejected?.has(token.tokenIndex)) continue;

        // A word only SysML reserves, in a KerML document.
        const sysmlOnly = sysmlOnlyKeywordMessage(grammar, text);
        if (sysmlOnly) {
            const line = (token.line ?? 1) - 1;
            const char = token.column ?? 0;
            diagnostics.push({
                severity: DiagnosticSeverity.Error,
                range: { start: { line, character: char }, end: { line, character: char + text.length } },
                message: sysmlOnly,
                source: 'sysml',
                data: { keyword: text },
            });
            continue;
        }

        const suggestion = findClosestKeyword(text, kermlKeywordsOf(grammar) ?? DEFINITION_KEYWORDS);
        if (!suggestion) continue; // No close keyword match → likely a valid shorthand usage name

        const line = (token.line ?? 1) - 1; // 0-based
        const char = token.column ?? 0;

        const message = `Unknown keyword '${text}'. Did you mean '${suggestion}'?`;

        diagnostics.push({
            severity: DiagnosticSeverity.Error,
            range: {
                start: { line, character: char },
                end: { line, character: char + text.length },
            },
            message,
            source: 'sysml',
            data: { typo: text, suggestion },
        });
    }

    return diagnostics;
}
