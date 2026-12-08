import { describe, expect, it } from 'vitest';
import { CharStream, CommonTokenStream, type ParserRuleContext } from 'antlr4ng';
import { KerMLLexer } from '../../server/src/generated/KerMLLexer.js';
import { KerMLParser } from '../../server/src/generated/KerMLParser.js';
import { SysMLv2Lexer } from '../../server/src/generated/SysMLv2Lexer.js';
import { SysMLv2Parser } from '../../server/src/generated/SysMLv2Parser.js';
import { GrammarBinding, KERML_GRAMMAR, RuleMap, RuleSet, SYSML_GRAMMAR, TokenSet } from '../../server/src/language/grammarBinding.js';
import { KERML_LANGUAGE, SYSML_LANGUAGE } from '../../server/src/language/languages.js';
import { KerMLElementKind, kindLanguage, SysMLElementKind } from '../../server/src/symbols/sysmlElements.js';

/** `text` parsed from the root rule with `grammar`. */
function parse(grammar: GrammarBinding, text: string): ParserRuleContext {
    const tokens = new CommonTokenStream(grammar.createLexer(CharStream.fromString(text)));
    const parser = grammar.createParser(tokens);
    parser.removeErrorListeners();
    return parser.rootNamespace();
}

/** The first context of `rule` in `tree`, depth first. */
function find(grammar: GrammarBinding, tree: ParserRuleContext, rule: number): ParserRuleContext {
    const pending: ParserRuleContext[] = [tree];
    while (pending.length > 0) {
        const ctx = pending.shift()!;
        if (grammar.is(ctx, rule)) return ctx;
        // The tree's classes are the server's copy of antlr4ng, not the test's: a rule context is
        // told by its rule index.
        pending.push(...ctx.children.filter((child): child is ParserRuleContext => 'ruleIndex' in child));
    }
    throw new Error(`no ${grammar.ruleNames[rule] ?? rule}`);
}

describe('GrammarBinding', () => {
    it("gives a KerML rule's index in each parser", () => {
        // Every KerML rule, by its KerML index, is the SysML parser's rule of the same name.
        KerMLParser.ruleNames.forEach((name, index) => {
            expect(KERML_GRAMMAR.kermlRule(index), name).toBe(index);
            const own = SysMLv2Parser.ruleNames.indexOf(name);
            expect(SYSML_GRAMMAR.kermlRule(index), name).toBe(own);
        });
        expect(SYSML_GRAMMAR.kermlRule(KerMLParser.RULE_classifier)).toBe(SysMLv2Parser.RULE_classifier);
        // The parsers number their rules apart: a KerML constant is not the SysML parser's index.
        expect(KerMLParser.RULE_classifier).not.toBe(SysMLv2Parser.RULE_classifier);
    });

    it("gives a SysML-only rule's index in the SysML parser, and in KerML's an index no context has", () => {
        expect(SYSML_GRAMMAR.sysmlRule(SysMLv2Parser.RULE_partDefinition)).toBe(SysMLv2Parser.RULE_partDefinition);
        expect(KERML_GRAMMAR.sysmlRule(SysMLv2Parser.RULE_partDefinition)).toBe(-1);
        // `featureReference` is KerML's only.
        expect(SYSML_GRAMMAR.kermlRule(KerMLParser.RULE_featureReference)).toBe(-1);
    });

    it('rejects a KerML rule written as a SysML one, since SysML takes it from KerML', () => {
        expect(() => SYSML_GRAMMAR.sysmlRule(SysMLv2Parser.RULE_package)).toThrow(/KerMLParser\.RULE_package/);
        expect(() => new RuleSet({ sysml: [SysMLv2Parser.RULE_usage, SysMLv2Parser.RULE_featurePrefix] })).toThrow(/KerMLParser\.RULE_featurePrefix/);
        expect(() => new RuleMap({ sysml: [[SysMLv2Parser.RULE_classifier, 'c']] })).toThrow(/KerMLParser\.RULE_classifier/);
    });

    it("gives a KerML token's type in each lexer", () => {
        expect(KERML_GRAMMAR.kermlToken(KerMLLexer.CLASSIFIER)).toBe(KerMLLexer.CLASSIFIER);
        expect(SYSML_GRAMMAR.kermlToken(KerMLLexer.CLASSIFIER)).toBe(SysMLv2Lexer.CLASSIFIER);
        expect(SYSML_GRAMMAR.kermlToken(KerMLLexer.IDENTIFIER)).toBe(SysMLv2Lexer.IDENTIFIER);
        // The lexers number their tokens apart: a KerML constant is not the SysML lexer's type.
        expect(KerMLLexer.CLASSIFIER).not.toBe(SysMLv2Lexer.CLASSIFIER);
    });

    it("gives a SysML-only token's type in the SysML lexer, and in KerML's a type nothing has", () => {
        expect(SYSML_GRAMMAR.sysmlToken(SysMLv2Lexer.PART)).toBe(SysMLv2Lexer.PART);
        // `part` is not a KerML keyword (KerML 8.2.2.6); the missing type is not EOF (-1).
        expect(KERML_GRAMMAR.sysmlToken(SysMLv2Lexer.PART)).toBe(-2);
    });

    it('rejects a KerML token written as a SysML one, since SysML takes it from KerML', () => {
        expect(() => SYSML_GRAMMAR.sysmlToken(SysMLv2Lexer.CLASSIFIER)).toThrow(/KerMLLexer\.CLASSIFIER/);
        expect(() => new TokenSet({ sysml: [SysMLv2Lexer.PART, SysMLv2Lexer.IDENTIFIER] })).toThrow(/KerMLLexer\.IDENTIFIER/);
    });

    it('reads a tree through its own binding: is, child, children, token and ruleName', () => {
        const g = SYSML_GRAMMAR;
        const tree = parse(g, 'package P { part p : A, B; attribute x default := 1; }');
        const typings = find(g, tree, g.kermlRule(KerMLParser.RULE_typings));
        expect(g.ruleName(typings)).toBe('typings');
        expect(g.child(typings, g.kermlRule(KerMLParser.RULE_typedBy))?.getText()).toBe(':A');
        expect(g.children(typings, g.kermlRule(KerMLParser.RULE_featureTyping)).map(ctx => ctx.getText())).toEqual(['B']);
        expect(g.child(typings, g.kermlRule(KerMLParser.RULE_featureTyping), 1)).toBeNull();
        expect(g.child(null, g.kermlRule(KerMLParser.RULE_typedBy))).toBeNull();
        const featureValue = find(g, tree, g.kermlRule(KerMLParser.RULE_featureValue));
        expect(g.token(featureValue, g.kermlToken(KerMLLexer.DEFAULT))?.getText()).toBe('default');
        expect(g.token(featureValue, g.kermlToken(KerMLLexer.COLON_EQ))?.getText()).toBe(':=');
        expect(g.token(featureValue, g.kermlToken(KerMLLexer.EQ))).toBeNull();
        expect(g.is(featureValue, g.kermlRule(KerMLParser.RULE_typings))).toBe(false);
        expect(g.is(find(g, tree, g.sysmlRule(SysMLv2Parser.RULE_partUsage)), g.sysmlRule(SysMLv2Parser.RULE_partUsage))).toBe(true);
    });

    it('reads a KerML tree through the KerML binding', () => {
        const g = KERML_GRAMMAR;
        const tree = parse(g, 'package K { classifier C; feature f : C; }');
        expect(g.ruleName(find(g, tree, g.kermlRule(KerMLParser.RULE_classifier)))).toBe('classifier');
        expect(find(g, tree, g.kermlRule(KerMLParser.RULE_typings)).getText()).toBe(':C');
        // A SysML-only rule matches no KerML context.
        expect(() => find(g, tree, g.sysmlRule(SysMLv2Parser.RULE_partDefinition))).toThrow();
    });
});

describe('RuleSet, TokenSet and RuleMap', () => {
    it('resolve their rules and tokens per grammar, leaving out those a grammar does not have', () => {
        const rules = new RuleSet({ kerml: [KerMLParser.RULE_package, KerMLParser.RULE_classifier], sysml: [SysMLv2Parser.RULE_partDefinition] });
        expect([...rules.in(SYSML_GRAMMAR)].sort()).toEqual([SysMLv2Parser.RULE_package, SysMLv2Parser.RULE_partDefinition, SysMLv2Parser.RULE_classifier].sort());
        expect([...rules.in(KERML_GRAMMAR)].sort()).toEqual([KerMLParser.RULE_package, KerMLParser.RULE_classifier].sort());
        expect(rules.has(KERML_GRAMMAR, KerMLParser.RULE_classifier)).toBe(true);
        expect(rules.has(KERML_GRAMMAR, -1)).toBe(false);
        expect(rules.in(SYSML_GRAMMAR)).toBe(rules.in(SYSML_GRAMMAR));

        const tokens = new TokenSet({ kerml: [KerMLLexer.CLASSIFIER], sysml: [SysMLv2Lexer.PART] });
        expect([...tokens.in(SYSML_GRAMMAR)].sort()).toEqual([SysMLv2Lexer.PART, SysMLv2Lexer.CLASSIFIER].sort());
        expect([...tokens.in(KERML_GRAMMAR)]).toEqual([KerMLLexer.CLASSIFIER]);

        const map = new RuleMap({ kerml: [[KerMLParser.RULE_classifier, 'c']], sysml: [[SysMLv2Parser.RULE_partDefinition, 'p']] });
        expect(map.in(SYSML_GRAMMAR).get(SysMLv2Parser.RULE_partDefinition)).toBe('p');
        expect(map.in(SYSML_GRAMMAR).get(SysMLv2Parser.RULE_classifier)).toBe('c');
        expect([...map.in(KERML_GRAMMAR)]).toEqual([[KerMLParser.RULE_classifier, 'c']]);
    });

    it('select rules by a test of their names, and compose by their groups', () => {
        const bodies = RuleSet.matching(name => name.endsWith('Body'));
        const expected = (names: readonly string[]) => names.flatMap((name, index) => name.endsWith('Body') ? [index] : []).sort();
        expect([...bodies.in(SYSML_GRAMMAR)].sort()).toEqual(expected(SysMLv2Parser.ruleNames));
        expect([...bodies.in(KERML_GRAMMAR)].sort()).toEqual(expected(KerMLParser.ruleNames));
        const base = new RuleSet({ kerml: [KerMLParser.RULE_package], sysml: [SysMLv2Parser.RULE_usage] });
        const composed = new RuleSet({ kerml: [...base.kerml, KerMLParser.RULE_classifier], sysml: [...base.sysml] });
        expect([...composed.in(SYSML_GRAMMAR)].sort()).toEqual([SysMLv2Parser.RULE_package, SysMLv2Parser.RULE_classifier, SysMLv2Parser.RULE_usage].sort());
    });
});

describe('LanguageDefinition', () => {
    it('gives KerML productions their kinds in both languages, and SysML productions only in SysML', () => {
        expect(KERML_LANGUAGE.kindOf(KerMLParser.RULE_package)).toBe(KerMLElementKind.Package);
        expect(SYSML_LANGUAGE.kindOf(SysMLv2Parser.RULE_package)).toBe(KerMLElementKind.Package);
        expect(SYSML_LANGUAGE.kindOf(SysMLv2Parser.RULE_aliasMember)).toBe(KerMLElementKind.Alias);
        expect(SYSML_LANGUAGE.kindOf(SysMLv2Parser.RULE_partDefinition)).toBe(SysMLElementKind.PartDef);
        expect(SYSML_LANGUAGE.declaresElement(SysMLv2Parser.RULE_partDefinition)).toBe(true);
        // No KerML rule has a SysML kind: the KerML definition has none of SysML's productions.
        const kerml = KerMLParser.ruleNames.flatMap((name, index) => {
            const kind = KERML_LANGUAGE.kindOf(index);
            return kind === undefined ? [] : [[name, kind]];
        });
        expect(kerml.every(([, kind]) => kindLanguage(kind as SysMLElementKind | KerMLElementKind) === 'kerml')).toBe(true);
        expect(kerml).toEqual(expect.arrayContaining([
            ['aliasMember', KerMLElementKind.Alias],
            ['libraryPackage', KerMLElementKind.Package],
            ['package', KerMLElementKind.Package],
        ]));
    });

    it("reads its keywords from its own grammar's lexer and name rule", () => {
        expect(SYSML_LANGUAGE.keywords).toContain('part');
        expect(KERML_LANGUAGE.keywords).not.toContain('part');
        expect(KERML_LANGUAGE.keywords).toContain('classifier');
        expect(KERML_LANGUAGE.reservedKeywords.has('classifier')).toBe(true);
        expect(SYSML_LANGUAGE.reservedKeywords.has('part')).toBe(true);
        for (const keyword of KERML_LANGUAGE.reservedKeywords) expect(KERML_LANGUAGE.keywordSet.has(keyword)).toBe(true);
        expect([...KERML_LANGUAGE.keywords]).toEqual([...KERML_LANGUAGE.keywords].sort());
    });
});

describe('rule numbers written next to rule names', () => {
    it('match the generated parsers, so they follow a regenerated grammar', async () => {
        const { readFileSync } = await import('fs');
        const { join } = await import('path');
        const parsers: Record<string, Record<string, unknown>> = { KerMLParser: KerMLParser as never, SysMLv2Parser: SysMLv2Parser as never };
        const written: string[] = [];
        const actual: string[] = [];
        for (const file of ['server/src/language/languages.ts', 'server/src/symbols/symbolTable.ts']) {
            for (const line of readFileSync(join(__dirname, '..', '..', file), 'utf8').split('\n')) {
                const m = line.match(/\b(KerMLParser|SysMLv2Parser)\.(RULE_\w+)\b.*\/\/\s*(\d+)\s*$/);
                if (!m) continue;
                written.push(`${file} ${m[1]}.${m[2]} ${m[3]}`);
                actual.push(`${file} ${m[1]}.${m[2]} ${String(parsers[m[1]][m[2]])}`);
            }
        }
        expect(written.length).toBeGreaterThan(200);
        expect(written).toEqual(actual);
    });
});
