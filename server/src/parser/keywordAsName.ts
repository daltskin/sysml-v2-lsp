import { KerMLParser } from '../generated/KerMLParser.js';
import { KerMLLexer } from '../generated/KerMLLexer.js';
import { SysMLv2Lexer } from '../generated/SysMLv2Lexer.js';
import { ErrorNode, type IntervalSet, ParserRuleContext, type ParseTree, Token } from 'antlr4ng';
import { type GrammarBinding, KERML_GRAMMAR, RuleSet, TokenSet } from '../language/grammarBinding.js';
import { KERML_LANGUAGE, SYSML_LANGUAGE } from '../language/languages.js';

/** Keywords and symbols a declared name can directly follow. */
export const NAME_PRECEDING_KEYWORDS = new TokenSet({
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
        KerMLLexer.IN, KerMLLexer.OUT, KerMLLexer.INOUT, KerMLLexer.END,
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
        // ── Misc keywords preceding names ──
        KerMLLexer.FOR, KerMLLexer.ABOUT,
        KerMLLexer.BY, KerMLLexer.FILTER, KerMLLexer.NEW,
        KerMLLexer.META, KerMLLexer.OF,
        // ── Punctuation that precedes names ──
        KerMLLexer.COLON, KerMLLexer.COLON_GT, KerMLLexer.COLON_GT_GT,
        KerMLLexer.COLON_COLON, KerMLLexer.COLON_COLON_GT,
        KerMLLexer.GT, KerMLLexer.FAT_ARROW, KerMLLexer.TILDE,
        KerMLLexer.COMMA, KerMLLexer.HASH,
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
        // ── Reference-preceding keywords ──
        SysMLv2Lexer.PERFORM, SysMLv2Lexer.EXHIBIT, SysMLv2Lexer.INCLUDE,
        SysMLv2Lexer.SATISFY, SysMLv2Lexer.ASSERT, SysMLv2Lexer.VERIFY,
        SysMLv2Lexer.RENDER, SysMLv2Lexer.CONNECT, SysMLv2Lexer.ALLOCATE,
        SysMLv2Lexer.BIND, SysMLv2Lexer.EXPOSE, SysMLv2Lexer.EVENT,
        // ── Requirement / state body keywords ──
        SysMLv2Lexer.ASSUME, SysMLv2Lexer.REQUIRE, SysMLv2Lexer.FRAME,
        SysMLv2Lexer.OBJECTIVE, SysMLv2Lexer.ENTRY, SysMLv2Lexer.DO,
        SysMLv2Lexer.EXIT,
        // ── Misc keywords preceding names ──
        SysMLv2Lexer.ACCEPT, SysMLv2Lexer.SEND, SysMLv2Lexer.ASSIGN,
        SysMLv2Lexer.TERMINATE,
        // ── Punctuation that precedes names ──
        SysMLv2Lexer.AT,
    ],
});

/** The tokens each grammar's `name` rule starts with, by grammar (`nameTokensOf`). */
const nameTokensByGrammar = new Map<GrammarBinding, IntervalSet>();

/**
 * The tokens `grammar`'s `name` rule accepts: basic and unrestricted names,
 * and in SysML its unreserved keywords (SysML 8.2.2.1.2); in KerML every
 * keyword is reserved (KerML 8.2.2.1). Read from the grammar's own ATN.
 */
function nameTokensOf(grammar: GrammarBinding): IntervalSet {
    let tokens = nameTokensByGrammar.get(grammar);
    if (!tokens) {
        const atn = grammar.atn;
        tokens = atn.nextTokens(atn.ruleToStartState[grammar.kermlRule(KerMLParser.RULE_name)]!);
        nameTokensByGrammar.set(grammar, tokens);
    }
    return tokens;
}

/**
 * The message for a syntax error on a reserved keyword used as a name (KerML 8.2.2.6), or
 * `undefined` when `token` is not one. It is one only where a declaration keyword precedes it and
 * no name follows it: a name never directly follows another name, so a keyword followed by a basic
 * name, an unrestricted name (KerML 8.2.2.3) or an unreserved keyword is misplaced, not a name.
 */
export function keywordAsNameMessage(grammar: GrammarBinding, previous: Token | undefined, token: Token, next: Token | undefined): string | undefined {
    const word = token.text;
    if (token.type === grammar.kermlToken(KerMLLexer.IDENTIFIER) || token.type === Token.EOF || !word || !/^[a-z]+$/.test(word)) return undefined;
    if (previous === undefined || !NAME_PRECEDING_KEYWORDS.in(grammar).has(previous.type)) return undefined;
    if (next !== undefined && nameTokensOf(grammar).contains(next.type)) return undefined;
    const suggestion = 'my' + word.charAt(0).toUpperCase() + word.slice(1);
    return `'${word}' is a reserved ${languageName(grammar)} keyword and cannot be used as a name. Consider renaming it (e.g., '${suggestion}').`;
}

/** The name of the language `grammar` parses, as diagnostics write it. */
export function languageName(grammar: GrammarBinding): 'KerML' | 'SysML' {
    return grammar === KERML_GRAMMAR ? 'KerML' : 'SysML';
}

/** A few keywords a statement of the language `grammar` parses starts with, for a diagnostic. */
export function statementKeywordExamples(grammar: GrammarBinding): string {
    return grammar === KERML_GRAMMAR ? 'package, classifier, feature, behavior' : 'package, part, attribute, action';
}

/**
 * The keywords a misspelled keyword of a KerML document is matched against:
 * KerML's own (KerML 8.2.2.6); undefined for SysML, whose checks keep their list.
 */
export function kermlKeywordsOf(grammar: GrammarBinding): ReadonlySet<string> | undefined {
    return grammar === KERML_GRAMMAR ? KERML_LANGUAGE.keywordSet : undefined;
}

/**
 * The message for a word of a KerML document that SysML reserves but KerML
 * doesn't (`part`, `action`): SysML adds its own keywords to KerML's (SysML
 * 8.2.2.1.2). Undefined for any other word, and in a SysML document.
 */
export function sysmlOnlyKeywordMessage(grammar: GrammarBinding, word: string): string | undefined {
    if (grammar !== KERML_GRAMMAR || !SYSML_LANGUAGE.keywordSet.has(word) || KERML_LANGUAGE.keywordSet.has(word)) return undefined;
    return `'${word}' is a SysML keyword, not a KerML one`;
}

/**
 * The rules of one member of a namespace or type body, the unit a syntax error
 * is attributed to (KerML 8.2.3.4.1 `NamespaceBodyElement`, 8.2.4.1.1
 * `TypeBodyElement`, 8.2.5.7.1 `ReturnFeatureMember`, `ResultExpressionMember`).
 */
const MEMBER_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_namespaceBodyElement,
        KerMLParser.RULE_typeBodyElement,
        KerMLParser.RULE_returnFeatureMember,
        KerMLParser.RULE_resultExpressionMember,
    ],
});

/**
 * The indexes of the tokens the parser rejected: every token of a member whose
 * own declaration has a syntax error, every token error recovery skipped (an
 * error node), and each offending token. A member's declaration has the error
 * when the offending token is its own, or the first one after it (the next
 * member's first token, or the closing brace), where a declaration left
 * incomplete is reported. A word of a member that parsed is never among them.
 */
export function rejectedTokenIndexes(
    grammar: GrammarBinding,
    tree: ParseTree | null,
    offending: readonly (Token | undefined)[],
    tokens: readonly Token[],
): Set<number> {
    const rejected = new Set<number>();
    // The innermost member owning each token index.
    const memberOf = new Map<number, ParserRuleContext>();
    const erroneous = new Set<ParserRuleContext>();
    const visit = (node: ParseTree, member: ParserRuleContext | undefined): void => {
        if (node instanceof ErrorNode) {
            rejected.add(node.symbol.tokenIndex);
            return;
        }
        if (!(node instanceof ParserRuleContext)) return;
        if (MEMBER_RULES.has(grammar, node.ruleIndex) && node.start) {
            member = node;
            const stop = node.stop?.tokenIndex ?? node.start.tokenIndex;
            for (let i = node.start.tokenIndex; i <= stop; i++) memberOf.set(i, node);
        }
        for (const child of node.children) visit(child, member);
    };
    if (tree) visit(tree, undefined);
    const isAncestor = (ancestor: ParserRuleContext, node: ParserRuleContext): boolean => {
        for (let p = node.parent; p; p = p.parent) if (p === ancestor) return true;
        return false;
    };
    for (const token of offending) {
        if (!token || token.tokenIndex < 0) continue;
        rejected.add(token.tokenIndex);
        const current = memberOf.get(token.tokenIndex);
        let before = token.tokenIndex - 1;
        while (before >= 0 && (tokens[before]?.channel ?? 0) !== Token.DEFAULT_CHANNEL) before--;
        const previous = before >= 0 ? memberOf.get(before) : undefined;
        const startsMember = current?.start?.tokenIndex === token.tokenIndex;
        // The member left incomplete: the one before the next member, or before a closing brace.
        if (previous && previous !== current && (startsMember || (current !== undefined && isAncestor(current, previous)))) {
            erroneous.add(previous);
            if (startsMember) erroneous.add(current!);
        } else if (current) {
            erroneous.add(current);
        }
    }
    for (const [index, member] of memberOf) {
        if (erroneous.has(member)) rejected.add(index);
    }
    return rejected;
}
