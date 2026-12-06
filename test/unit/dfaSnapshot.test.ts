import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

/** KerML declarations (KerML 8.2), none of which the SysML grammar parses. */
const KERML_TEXT = 'package K {\n    classifier C;\n    class Cl;\n    behavior B;\n    function f { in x : C; return r : C; }\n    feature g : C;\n}\n';

/** A SysML model, which the KerML grammar does not parse. */
const SYSML_TEXT = 'package P { part def D; part d : D; }\n';

/** KerML texts with syntax errors: a stray brace, a missing general, SysML's `part`, a missing type. */
const KERML_ERROR_TEXTS = ['classifier C; }\n', 'classifier C :> ;', 'package K { part p; }\n', 'feature f : ;\n'];

/** The standard library's `.kerml` files. */
function libraryKermlFiles(dir = path.join(__dirname, '..', '..', 'sysml.library')): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return libraryKermlFiles(full);
        return entry.name.endsWith('.kerml') ? [full] : [];
    });
}

/**
 * The loader, grammars and parse functions from a fresh module registry, so the
 * parsers' static DFA tables and the loader's flags start out empty.
 */
async function freshModules() {
    vi.resetModules();
    const loader = await import('../../server/src/parser/dfaLoader.js');
    const { KERML_GRAMMAR, SYSML_GRAMMAR } = await import('../../server/src/language/grammarBinding.js');
    const { KERML_LANGUAGE, SYSML_LANGUAGE } = await import('../../server/src/language/languages.js');
    const { parseDocument, parseDocumentBatch } = await import('../../server/src/parser/parseDocument.js');
    return { loader, KERML_GRAMMAR, SYSML_GRAMMAR, KERML_LANGUAGE, SYSML_LANGUAGE, parseDocument, parseDocumentBatch };
}

/** The number of decisions of a parser's DFA tables still entirely pre-seeded (an empty config set on s0). */
function preSeededDecisions(grammar: { decisionsToDFA: unknown[] }): number {
    return (grammar.decisionsToDFA as { s0?: { configs?: { length: number } } }[])
        .filter(dfa => dfa.s0?.configs?.length === 0).length;
}

/** The number of DFA states of a parser's decisions reachable from their start states. */
function dfaStates(grammar: { decisionsToDFA: unknown[] }): number {
    type State = { edges?: (State | undefined)[] };
    let count = 0;
    for (const dfa of grammar.decisionsToDFA as { s0?: State }[]) {
        const seen = new Set<State>();
        const queue = dfa.s0 ? [dfa.s0] : [];
        while (queue.length > 0) {
            const state = queue.pop()!;
            if (seen.has(state)) continue;
            seen.add(state);
            for (const target of state.edges ?? []) if (target) queue.push(target);
        }
        count += seen.size;
    }
    return count;
}

describe('DFA snapshot: one per parser, SysML and KerML', () => {
    it('loads each parser\'s snapshot into its own DFA tables only', async () => {
        const { loader, KERML_GRAMMAR, SYSML_GRAMMAR } = await freshModules();
        const sysmlStates = dfaStates(SYSML_GRAMMAR);
        expect(loader.loadDFASnapshot(KERML_GRAMMAR)).toBeGreaterThan(0);
        expect(loader.isDfaPreSeeded(KERML_GRAMMAR)).toBe(true);
        expect(loader.isDfaPreSeeded(SYSML_GRAMMAR)).toBe(false);
        expect(loader.hasStaleDfaStates(SYSML_GRAMMAR)).toBe(false);
        expect(preSeededDecisions(KERML_GRAMMAR)).toBeGreaterThan(0);
        expect(preSeededDecisions(SYSML_GRAMMAR)).toBe(0);
        expect(dfaStates(SYSML_GRAMMAR)).toBe(sysmlStates);

        expect(loader.loadDFASnapshot(SYSML_GRAMMAR)).toBeGreaterThan(0);
        expect(loader.isDfaPreSeeded(SYSML_GRAMMAR)).toBe(true);
        expect(preSeededDecisions(SYSML_GRAMMAR)).toBeGreaterThan(0);
        // Loading again is a no-op.
        expect(loader.loadDFASnapshot(KERML_GRAMMAR)).toBe(0);
        expect(loader.loadDFASnapshots()).toBe(0);
    });

    it('loads every parser\'s snapshot at once, as each on its own', async () => {
        const one = await freshModules();
        const separately = one.loader.loadDFASnapshot(one.SYSML_GRAMMAR) + one.loader.loadDFASnapshot(one.KERML_GRAMMAR);
        const all = await freshModules();
        expect(all.loader.loadDFASnapshots()).toBe(separately);
        expect(all.loader.isDfaPreSeeded(all.SYSML_GRAMMAR)).toBe(true);
        expect(all.loader.isDfaPreSeeded(all.KERML_GRAMMAR)).toBe(true);
        expect(preSeededDecisions(all.KERML_GRAMMAR)).toBe(preSeededDecisions(one.KERML_GRAMMAR));
        expect(preSeededDecisions(all.SYSML_GRAMMAR)).toBe(preSeededDecisions(one.SYSML_GRAMMAR));
    });

    for (const parse of ['parseDocument', 'parseDocumentBatch'] as const) {
        it(`${parse}: a parse settles, and on errors clears, the snapshot of its own parser only`, async () => {
            const m = await freshModules();
            m.loader.loadDFASnapshots();
            const sysmlSeeded = preSeededDecisions(m.SYSML_GRAMMAR);

            // A KerML parse without errors, on paths the snapshot covers, settles
            // KerML's snapshot and keeps its states.
            expect(m[parse](KERML_TEXT, m.KERML_LANGUAGE).errors).toEqual([]);
            expect(m.loader.isDfaPreSeeded(m.KERML_GRAMMAR)).toBe(false);
            expect(m.loader.hasStaleDfaStates(m.KERML_GRAMMAR)).toBe(true);
            expect(m.loader.isDfaPreSeeded(m.SYSML_GRAMMAR)).toBe(true);

            // A KerML parse with errors clears KerML's states; SysML's stay pre-seeded.
            expect(m[parse](KERML_ERROR_TEXTS[0], m.KERML_LANGUAGE).errors.length).toBeGreaterThan(0);
            expect(m.loader.hasStaleDfaStates(m.KERML_GRAMMAR)).toBe(false);
            expect(m.loader.isDfaPreSeeded(m.SYSML_GRAMMAR)).toBe(true);
            expect(m.loader.hasStaleDfaStates(m.SYSML_GRAMMAR)).toBe(true);
            expect(preSeededDecisions(m.SYSML_GRAMMAR)).toBe(sysmlSeeded);
            expect(preSeededDecisions(m.KERML_GRAMMAR)).toBe(0);

            // A SysML parse with errors clears SysML's states; KerML's rebuilt ones stay.
            const kermlStates = dfaStates(m.KERML_GRAMMAR);
            expect(kermlStates).toBeGreaterThan(0);
            expect(m[parse](KERML_TEXT, m.SYSML_LANGUAGE).errors.length).toBeGreaterThan(0);
            expect(m.loader.isDfaPreSeeded(m.SYSML_GRAMMAR)).toBe(false);
            expect(m.loader.hasStaleDfaStates(m.SYSML_GRAMMAR)).toBe(false);
            expect(preSeededDecisions(m.SYSML_GRAMMAR)).toBe(0);
            expect(dfaStates(m.KERML_GRAMMAR)).toBe(kermlStates);
            expect(m[parse](SYSML_TEXT, m.SYSML_LANGUAGE).errors).toEqual([]);
        });
    }

    it('gives every library KerML file, and KerML texts with errors, the parse of a parser without a snapshot', async () => {
        const texts = [...libraryKermlFiles().map(file => fs.readFileSync(file, 'utf-8')), ...KERML_ERROR_TEXTS, KERML_TEXT];
        expect(texts.length).toBeGreaterThan(KERML_ERROR_TEXTS.length + 1);
        // Without a snapshot, parseDocumentBatch reports each syntax error twice, in
        // SysML too, so its errors are compared as a set.
        const errorsOf = (parse: string, errors: { line: number; column: number; message: string }[]) => {
            const keys = errors.map(e => `${e.line}:${e.column} ${e.message}`);
            return parse === 'parseDocumentBatch' ? [...new Set(keys)] : keys;
        };
        for (const parse of ['parseDocument', 'parseDocumentBatch'] as const) {
            const cold = await freshModules();
            const expected = texts.map(text => {
                const result = cold[parse](text, cold.KERML_LANGUAGE);
                return { tree: result.tree?.toStringTree(result.parser), errors: errorsOf(parse, result.errors) };
            });
            const seeded = await freshModules();
            seeded.loader.loadDFASnapshots();
            texts.forEach((text, i) => {
                const result = seeded[parse](text, seeded.KERML_LANGUAGE);
                expect(result.tree?.toStringTree(result.parser), `${parse} #${i}`).toBe(expected[i].tree);
                expect(errorsOf(parse, result.errors), `${parse} #${i}`).toEqual(expected[i].errors);
            });
            // The library parses without errors; each error text has some.
            expect(expected.slice(0, -KERML_ERROR_TEXTS.length - 1).every(r => r.errors.length === 0)).toBe(true);
            expect(expected.slice(-KERML_ERROR_TEXTS.length - 1, -1).every(r => r.errors.length > 0)).toBe(true);
        }
    }, 120_000);

    it('reads a qualified name with the snapshots loaded as a parser without a snapshot does (KerML 8.2.3.5.1)', async () => {
        // Names of both languages, keywords of one language only (`part` is a KerML name, KerML 8.2.2.6),
        // global and unrestricted names, and texts that are no qualified name.
        const texts = [
            'P::part', 'part', 'Q::classifier', 'P::part::x', '$::P::part', "P::'part'", "$ :: 'Root Def'", 'A::B::C',
            'P::', '::P', 'P part', '', 'P::classifier',
        ];
        const cold = await freshModules();
        const { parseQualifiedName: coldParse } = await import('../../server/src/utils/identUtils.js');
        const grammarSets = (m: typeof cold) => [[m.SYSML_GRAMMAR, m.KERML_GRAMMAR], [m.KERML_GRAMMAR], [m.SYSML_GRAMMAR]];
        const expected = grammarSets(cold).map(grammars => texts.map(text => coldParse(text, grammars)));
        expect(expected[0][0]).toEqual({ global: false, names: ['P', 'part'] });

        for (const [g, grammars] of grammarSets(cold).entries()) {
            const seeded = await freshModules();
            const { parseQualifiedName } = await import('../../server/src/utils/identUtils.js');
            seeded.loader.loadDFASnapshots();
            const seededGrammars = grammars.map(grammar => grammar.id === 'kerml' ? seeded.KERML_GRAMMAR : seeded.SYSML_GRAMMAR);
            const states = seededGrammars.map(grammar => dfaStates(grammar));
            texts.forEach((text, i) => expect(parseQualifiedName(text, seededGrammars), `${g}: ${text}`).toEqual(expected[g][i]));
            // Reading names, also text a grammar does not read, leaves each parser's snapshot states as they were.
            for (const [i, grammar] of seededGrammars.entries()) {
                expect(seeded.loader.isDfaPreSeeded(grammar), `${g}: ${grammar.id}`).toBe(true);
                expect(seeded.loader.hasStaleDfaStates(grammar), `${g}: ${grammar.id}`).toBe(true);
                expect(dfaStates(grammar), `${g}: ${grammar.id}`).toBe(states[i]);
            }
        }
    });

    it('builds the KerML snapshot from a warm-up text that is valid KerML', async () => {
        const { KERML_WARMUP_TEXT } = await import('../../server/src/parser/warmupTextKerml.js');
        const { parseDocument, KERML_LANGUAGE } = await freshModules();
        expect(parseDocument(KERML_WARMUP_TEXT, KERML_LANGUAGE).errors).toEqual([]);
    });
});
