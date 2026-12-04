import { KerMLLexer } from '../generated/KerMLLexer.js';
import { TokenSet } from '../language/grammarBinding.js';

/**
 * Lexer token types of the symbols that map to the "operator" semantic token: the feature
 * specialization operators (SysML 8.2.2.6.2), the feature value operators `=` and `:=`, the
 * multiplicity range `..` (KerML 8.2.4.2), the qualified name separator `::`, and the expression
 * operators (KerML 8.2.5.8.1, Table 5).
 */
export const OPERATOR_TOKENS = new TokenSet({
    kerml: [
        KerMLLexer.BANG_EQ_EQ,        // !==
        KerMLLexer.COLON_COLON_GT,    // ::>
        KerMLLexer.COLON_GT_GT,       // :>>
        KerMLLexer.EQ_EQ_EQ,          // ===
        KerMLLexer.BANG_EQ,           // !=
        KerMLLexer.STAR_STAR,         // **
        KerMLLexer.ARROW,             // ->
        KerMLLexer.DOT_DOT,           // ..
        KerMLLexer.DOT_QUESTION,      // .?
        KerMLLexer.COLON_COLON,       // ::
        KerMLLexer.COLON_EQ,          // :=
        KerMLLexer.COLON_GT,          // :>
        KerMLLexer.LE,                // <=
        KerMLLexer.EQ_EQ,             // ==
        KerMLLexer.FAT_ARROW,         // =>
        KerMLLexer.GE,                // >=
        KerMLLexer.QUESTION_QUESTION, // ??
        KerMLLexer.AT_AT,             // @@
        KerMLLexer.HASH,              // #
        KerMLLexer.DOLLAR,            // $
        KerMLLexer.PERCENT,           // %
        KerMLLexer.AMP,               // &
        KerMLLexer.STAR,              // *
        KerMLLexer.PLUS,              // +
        KerMLLexer.MINUS,             // -
        KerMLLexer.SLASH,             // /
        KerMLLexer.LT,                // <
        KerMLLexer.EQ,                // =
        KerMLLexer.GT,                // >
        KerMLLexer.QUESTION,          // ?
        KerMLLexer.AT_SIGN,           // @
        KerMLLexer.CARET,             // ^
        KerMLLexer.PIPE,              // |
        KerMLLexer.TILDE,             // ~
    ],
});

/** Lexer token types of the punctuation symbols, which get no semantic token (left to the grammar). */
export const PUNCTUATION_TOKENS = new TokenSet({
    kerml: [
        KerMLLexer.LBRACE,    // {
        KerMLLexer.RBRACE,    // }
        KerMLLexer.LPAREN,    // (
        KerMLLexer.RPAREN,    // )
        KerMLLexer.SEMI,      // ;
        KerMLLexer.COMMA,     // ,
        KerMLLexer.DOT,       // .
        KerMLLexer.LBRACK,    // [
        KerMLLexer.RBRACK,    // ]
        KerMLLexer.COLON,     // :
    ],
});
