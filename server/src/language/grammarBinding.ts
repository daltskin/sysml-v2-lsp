import { ATN, CharStream, Lexer, Parser, ParserRuleContext, ParseTree, TerminalNode, TokenStream } from 'antlr4ng';
import { KerMLLexer } from '../generated/KerMLLexer.js';
import { KerMLParser } from '../generated/KerMLParser.js';
import { SysMLv2Lexer } from '../generated/SysMLv2Lexer.js';
import { SysMLv2Parser } from '../generated/SysMLv2Parser.js';

/** A rule index no rule context has, for a rule the grammar doesn't have. */
const NO_RULE = -1;
/** A token type no token has (EOF is -1), for a token the lexer doesn't have. */
const NO_TOKEN = -2;

/** A generated parser, with the rules both grammars have that are parsed on their own. */
export type GrammarParser = Parser & { rootNamespace(): ParserRuleContext; qualifiedName(): ParserRuleContext };

/** A generated lexer class, as the binding uses it. */
interface LexerClass {
    new (input: CharStream): Lexer;
    readonly literalNames: readonly (string | null)[];
    readonly symbolicNames: readonly (string | null)[];
}

/** A generated parser class, as the binding uses it. */
interface ParserClass {
    new (input: TokenStream): GrammarParser;
    readonly ruleNames: readonly string[];
    readonly _ATN: ATN;
}


declare const MATCHED: unique symbol;

/**
 * A context `GrammarBinding.is` matched: a `ParserRuleContext`, branded so that
 * the type guard holds one way only and a failed match leaves a context a context.
 */
export type MatchedContext = ParserRuleContext & { readonly [MATCHED]: true };

/**
 * One generated lexer and parser, read through the rules and tokens of the
 * language that defines them.
 *
 * Code that reads a parse tree identifies rules and tokens through the
 * binding of the parser that built it, never by a context class, so it reads
 * the trees of either grammar. A rule or token is written as the parser or
 * lexer of the language that defines it names it: `KerMLParser`/`KerMLLexer`
 * for each one KerML has, which SysML has too, `SysMLv2Parser`/`SysMLv2Lexer`
 * only for SysML's own (SysML 8.2.2.1.2), and the binding gives its index or
 * type in this grammar. One the grammar doesn't have resolves to a value
 * nothing has, and matches nothing.
 */
export class GrammarBinding {
    /** This parser's index of each KerML parser rule. */
    private readonly fromKerMLRule: readonly number[];
    /** This parser's index of each SysML parser rule that only SysML has; KerML's are undefined. */
    private readonly fromSysMLRule: readonly (number | undefined)[];
    /** This lexer's type of each KerML lexer token type. */
    private readonly fromKerML: readonly number[];
    /** This lexer's type of each SysML lexer token type that only SysML has; KerML's are undefined. */
    private readonly fromSysML: readonly (number | undefined)[];
    readonly ruleNames: readonly string[];
    readonly literalNames: readonly (string | null)[];
    readonly symbolicNames: readonly (string | null)[];

    constructor(
        readonly id: string,
        private readonly lexerClass: LexerClass,
        private readonly parserClass: ParserClass,
    ) {
        this.ruleNames = parserClass.ruleNames;
        this.literalNames = lexerClass.literalNames;
        this.symbolicNames = lexerClass.symbolicNames;
        const ownRules = new Map(parserClass.ruleNames.map((name, index) => [name, index]));
        const kermlRules = new Set(KerMLParser.ruleNames);
        this.fromKerMLRule = KerMLParser.ruleNames.map(name => ownRules.get(name) ?? NO_RULE);
        this.fromSysMLRule = SysMLv2Parser.ruleNames.map(name => kermlRules.has(name) ? undefined : ownRules.get(name) ?? NO_RULE);
        const own = new Map<string, number>();
        lexerClass.symbolicNames.forEach((name, type) => { if (name) own.set(name, type); });
        this.fromKerML = KerMLLexer.symbolicNames.map(name => (name ? own.get(name) : undefined) ?? NO_TOKEN);
        this.fromSysML = SysMLv2Lexer.symbolicNames.map(name =>
            name && isKerMLToken(name) ? undefined : (name ? own.get(name) : undefined) ?? NO_TOKEN);
    }

    /** The parser's ATN. */
    get atn(): ATN {
        return this.parserClass._ATN;
    }

    /** The parser's shared DFA cache, one DFA per decision. */
    get decisionsToDFA(): unknown[] {
        return (this.parserClass as unknown as { decisionsToDFA: unknown[] }).decisionsToDFA;
    }

    createLexer(input: CharStream): Lexer {
        return new this.lexerClass(input);
    }

    createParser(input: TokenStream): GrammarParser {
        return new this.parserClass(input);
    }

    /** The name of a rule context's rule. */
    ruleName(ctx: ParserRuleContext): string {
        return this.ruleNames[ctx.ruleIndex] ?? '';
    }

    /**
     * Whether `node` is a context of this parser's rule `rule`. A match narrows
     * `node` to a context; a mismatch narrows nothing, as `node` may still be a
     * context of another rule.
     */
    is(node: ParseTree | null | undefined, rule: number): node is MatchedContext {
        return node instanceof ParserRuleContext && node.ruleIndex === rule;
    }

    /** The `i`-th of `ctx`'s direct children that is a context of this parser's rule `rule`, if any. */
    child(ctx: ParserRuleContext | null | undefined, rule: number, i = 0): ParserRuleContext | null {
        if (!ctx) return null;
        let seen = 0;
        for (const child of ctx.children) {
            if (this.is(child, rule) && seen++ === i) return child;
        }
        return null;
    }

    /** `ctx`'s direct children that are contexts of this parser's rule `rule`, in order. */
    children(ctx: ParserRuleContext | null | undefined, rule: number): ParserRuleContext[] {
        return ctx ? ctx.children.filter((child): child is ParserRuleContext => this.is(child, rule)) : [];
    }

    /** This parser's index of the KerML parser's rule `index` (`KerMLParser.RULE_x`). */
    kermlRule(index: number): number {
        return this.fromKerMLRule[index] ?? NO_RULE;
    }

    /**
     * This parser's index of the SysML parser's rule `index` (`SysMLv2Parser.RULE_x`),
     * a production only SysML has. A KerML rule is an error: it is written as
     * `KerMLParser.RULE_x`, the base language defining it.
     */
    sysmlRule(index: number): number {
        const own = this.fromSysMLRule[index];
        if (own === undefined) throw new Error(`${SysMLv2Parser.ruleNames[index] ?? index} is a KerML rule: write it as KerMLParser.RULE_${SysMLv2Parser.ruleNames[index]}`);
        return own;
    }

    /** This lexer's type of the KerML lexer's token `type` (`KerMLLexer.X`). */
    kermlToken(type: number): number {
        return this.fromKerML[type] ?? NO_TOKEN;
    }

    /**
     * This lexer's type of the SysML lexer's token `type` (`SysMLv2Lexer.X`), a
     * token only SysML has. A KerML token is an error: it is written as
     * `KerMLLexer.X`, the base language defining it.
     */
    sysmlToken(type: number): number {
        const own = this.fromSysML[type];
        if (own === undefined) throw new Error(`${SysMLv2Lexer.symbolicNames[type] ?? type} is a KerML token: write it as KerMLLexer.${SysMLv2Lexer.symbolicNames[type]}`);
        return own;
    }

    /** The `i`-th of `ctx`'s direct children that is a token of this lexer's `type`, if any. */
    token(ctx: ParserRuleContext | null | undefined, type: number, i = 0): TerminalNode | null {
        return ctx ? ctx.getToken(type, i) : null;
    }
}

/** Whether the KerML lexer has a token of symbolic name `name`. */
function isKerMLToken(name: string): boolean {
    return KerMLLexer.symbolicNames.includes(name);
}

/** The binding of the KerML grammar's generated lexer and parser. */
export const KERML_GRAMMAR = new GrammarBinding('kerml', KerMLLexer, KerMLParser);

/** The binding of the SysML grammar's generated lexer and parser. */
export const SYSML_GRAMMAR = new GrammarBinding('sysml', SysMLv2Lexer, SysMLv2Parser);

/**
 * A set of rules, each written as the parser of the language defining it
 * names it (KerML's as `KerMLParser.RULE_x`, SysML's own as
 * `SysMLv2Parser.RULE_x`), or by a test of their names. Resolved once per
 * grammar to its rule indices; a SysML rule that KerML has is an error.
 */
export class RuleSet {
    private readonly resolved = new Map<GrammarBinding, ReadonlySet<number>>();
    readonly kerml: readonly number[];
    readonly sysml: readonly number[];

    constructor(rules: { readonly kerml?: readonly number[]; readonly sysml?: readonly number[] }, private readonly test?: (name: string) => boolean) {
        this.kerml = rules.kerml ?? [];
        this.sysml = rules.sysml ?? [];
        for (const index of this.sysml) SYSML_GRAMMAR.sysmlRule(index);
    }

    /** The rules whose name passes `test`. */
    static matching(test: (name: string) => boolean): RuleSet {
        return new RuleSet({}, test);
    }

    /** The rule indices of this set in `binding`'s grammar. */
    in(binding: GrammarBinding): ReadonlySet<number> {
        let set = this.resolved.get(binding);
        if (!set) {
            const test = this.test;
            set = new Set([
                ...this.kerml.map(index => binding.kermlRule(index)),
                ...this.sysml.map(index => binding.sysmlRule(index)),
                ...(test ? binding.ruleNames.flatMap((name, index) => test(name) ? [index] : []) : []),
            ].filter(index => index !== NO_RULE));
            this.resolved.set(binding, set);
        }
        return set;
    }

    /** Whether `index` is a rule of this set in `binding`'s grammar. */
    has(binding: GrammarBinding, index: number): boolean {
        return this.in(binding).has(index);
    }
}

/**
 * A set of tokens, each written as the lexer of the language defining it
 * names it: KerML's as `KerMLLexer.X`, SysML's own as `SysMLv2Lexer.X`.
 * Resolved once per lexer to its token types; a SysML token that KerML has
 * is an error, so each token is listed with its base language.
 */
export class TokenSet {
    private readonly resolved = new Map<GrammarBinding, ReadonlySet<number>>();

    constructor(private readonly tokens: { readonly kerml?: readonly number[]; readonly sysml?: readonly number[] }) {
        for (const type of tokens.sysml ?? []) SYSML_GRAMMAR.sysmlToken(type);
    }

    /** The token types of this set in `binding`'s lexer. */
    in(binding: GrammarBinding): ReadonlySet<number> {
        let set = this.resolved.get(binding);
        if (!set) {
            set = new Set([
                ...(this.tokens.kerml ?? []).map(type => binding.kermlToken(type)),
                ...(this.tokens.sysml ?? []).map(type => binding.sysmlToken(type)),
            ].filter(type => type !== NO_TOKEN));
            this.resolved.set(binding, set);
        }
        return set;
    }
}

/** The entries of a rule map, each rule written as its defining language's parser names it. */
export interface RuleEntries<V> {
    readonly kerml?: readonly (readonly [number, V])[];
    readonly sysml?: readonly (readonly [number, V])[];
}

/**
 * A map from rules, written as `RuleSet`'s, to values. Resolved once per
 * grammar to its rule indices; a SysML rule that KerML has is an error.
 */
export class RuleMap<V> {
    private readonly resolved = new Map<GrammarBinding, ReadonlyMap<number, V>>();

    constructor(private readonly entries: RuleEntries<V>) {
        for (const [index] of entries.sysml ?? []) SYSML_GRAMMAR.sysmlRule(index);
    }

    /** The rule indices of this map in `binding`'s grammar, to their values. */
    in(binding: GrammarBinding): ReadonlyMap<number, V> {
        let map = this.resolved.get(binding);
        if (!map) {
            map = new Map([
                ...(this.entries.kerml ?? []).map(([index, value]) => [binding.kermlRule(index), value] as const),
                ...(this.entries.sysml ?? []).map(([index, value]) => [binding.sysmlRule(index), value] as const),
            ].filter(([index]) => index !== NO_RULE));
            this.resolved.set(binding, map);
        }
        return map;
    }
}
