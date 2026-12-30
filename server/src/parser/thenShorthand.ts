import { CommonTokenStream, Token } from 'antlr4ng';
import { KerMLLexer } from '../generated/KerMLLexer.js';
import { SysMLv2Lexer } from '../generated/SysMLv2Lexer.js';
import { type GrammarBinding, SYSML_GRAMMAR, TokenSet } from '../language/grammarBinding.js';

/** The diagnostic code of a `then` before a usage that is no occurrence usage. */
export const THEN_BEFORE_NON_OCCURRENCE_CODE = 'then-without-occurrence-usage';

/** The diagnostic code of a `then` with no occurrence usage before it in its body. */
export const THEN_WITHOUT_SOURCE_CODE = 'succession-without-source';

/** The message of a `then` with no occurrence usage before it in its body (SysML 7.13.5, 7.17.4). */
export const THEN_WITHOUT_SOURCE_MESSAGE = "This 'then' has no source: there is no occurrence usage before it in this body, other than a flow or a parameter (SysML 7.13.5, 7.17.4)";

/** The tokens a body's items are separated by: a statement starts after one of them. */
const STATEMENT_BOUNDARIES = new TokenSet({
    kerml: [KerMLLexer.SEMI, KerMLLexer.LBRACE, KerMLLexer.RBRACE, KerMLLexer.REGULAR_COMMENT],
});

/** The prefixes a usage of any kind may have before its kind keyword (SysML 8.2.2.6.2 `RefPrefix`, `BasicUsagePrefix`), and its visibility. */
const USAGE_PREFIXES = new TokenSet({
    kerml: [
        KerMLLexer.PUBLIC, KerMLLexer.PRIVATE, KerMLLexer.PROTECTED, KerMLLexer.IN, KerMLLexer.OUT, KerMLLexer.INOUT,
        KerMLLexer.DERIVED, KerMLLexer.ABSTRACT, KerMLLexer.END,
    ],
    sysml: [SysMLv2Lexer.VARIATION, SysMLv2Lexer.CONSTANT, SysMLv2Lexer.REF],
});

/** The tokens the declaration of a usage without a kind keyword starts with (SysML 8.2.2.6.3 `ReferenceUsage`, `DefaultReferenceUsage`). */
const DECLARATION_STARTS = new TokenSet({
    kerml: [
        KerMLLexer.IDENTIFIER, KerMLLexer.STRING, KerMLLexer.LT, KerMLLexer.COLON, KerMLLexer.COLON_GT, KerMLLexer.COLON_GT_GT,
        KerMLLexer.REDEFINES, KerMLLexer.SUBSETS, KerMLLexer.REFERENCES,
    ],
});

/** What a `then` with a syntax error is written before. */
export interface RejectedThen {
    /** The `then` token of the item. */
    then: Token;
    message: string;
}

/**
 * The `then` whose item holds the token `index` the parser rejected, where it is written before a usage that is no
 * occurrence usage (SysML 7.13.5). The grammar has no such item, so it is told by its tokens. Undefined for any
 * other error, and in a KerML document, which has no such shorthand.
 */
export function rejectedThen(grammar: GrammarBinding, tokenStream: CommonTokenStream, index: number): RejectedThen | undefined {
    if (grammar !== SYSML_GRAMMAR) return undefined;
    const tokens = tokenStream.getTokens();
    let start = index;
    for (let i = index - 1; i >= 0; i--) {
        if (tokens[i].channel !== Token.DEFAULT_CHANNEL) continue;
        if (STATEMENT_BOUNDARIES.in(grammar).has(tokens[i].type)) break;
        start = i;
    }
    const item = tokens[start];
    if (item.type !== grammar.kermlToken(KerMLLexer.THEN)) return undefined;
    const usage = nonOccurrenceUsageIn(grammar, tokens.slice(start + 1), index);
    return usage === undefined ? undefined : { then: item, message: `'then' must be followed by an occurrence usage, which ${usage} is not (SysML 7.13.5)` };
}

/**
 * What the usage declared by the tokens after a `then` is, with an article, when it is no occurrence usage
 * (SysML 8.2.2.6.4 `NonOccurrenceUsageElement`). `rejected` is the index of the token the parser rejected, if known.
 */
export function nonOccurrenceUsageIn(grammar: GrammarBinding, tokens: Token[], rejected?: number): string | undefined {
    const following: Token[] = [];
    // Only the start of the declaration is read: the source end's multiplicity, the prefixes and what follows them.
    let depth = 0;
    let prefixed = false;
    for (const token of tokens) {
        if (following.length === 2) break;
        const { channel, type } = token;
        if (channel !== Token.DEFAULT_CHANNEL) continue;
        if (type === Token.EOF) break;
        if (following.length === 0) {
            if (type === grammar.kermlToken(KerMLLexer.LBRACK)) depth++;
            if (type === grammar.kermlToken(KerMLLexer.RBRACK) && depth > 0) {
                depth--;
                continue;
            }
            if (depth > 0) continue;
            if (USAGE_PREFIXES.in(grammar).has(type)) {
                prefixed = true;
                continue;
            }
        }
        following.push(token);
    }
    const [first, second] = following;
    // A definition is no usage: it keeps the parser's message.
    if (!first || second?.type === grammar.sysmlToken(SysMLv2Lexer.DEF)) return undefined;
    switch (first.type) {
        case grammar.sysmlToken(SysMLv2Lexer.ATTRIBUTE): return 'an attribute';
        case grammar.sysmlToken(SysMLv2Lexer.ENUM): return 'an enumeration usage';
        case grammar.kermlToken(KerMLLexer.BINDING):
        case grammar.sysmlToken(SysMLv2Lexer.BIND): return 'a binding';
        case grammar.kermlToken(KerMLLexer.SUCCESSION):
            return second?.type === grammar.kermlToken(KerMLLexer.FLOW) ? undefined : 'a succession';
    }
    // A name right after `then` names a target in some bodies: it is a declaration only where the parser rejected it.
    return DECLARATION_STARTS.in(grammar).has(first.type) && (prefixed || first.tokenIndex === rejected) ? 'a reference usage' : undefined;
}
