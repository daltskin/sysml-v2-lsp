#!/usr/bin/env npx tsx
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * DFA Snapshot Generator
 *
 * Parses representative files of each language to populate its ANTLR4
 * parser's DFA tables, then serializes the DFA state graph to a TypeScript
 * module, one per language: the SysML and the KerML parser each have their
 * own DFA tables.
 *
 * The generated snapshots are loaded at server startup to pre-populate the
 * DFA, eliminating the cold-start penalty on first parse (~17 s for SysML,
 * ~2 s for KerML).
 *
 * Usage:
 *   npx tsx scripts/generate-dfa-snapshot.ts [sysml] [kerml]
 *   (no argument: every language)
 *
 * Output:
 *   server/src/parser/dfaSnapshotSysml.ts   (SysML)
 *   server/src/parser/dfaSnapshotKerml.ts   (KerML)
 *   (types: server/src/parser/dfaSnapshotTypes.ts)
 */

import { BailErrorStrategy, CharStream, CommonTokenStream, DefaultErrorStrategy, PredictionMode } from 'antlr4ng';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { type GrammarBinding, KERML_GRAMMAR, SYSML_GRAMMAR } from '../server/src/language/grammarBinding.js';
import type { DecisionSnapshot, StateSnapshot } from '../server/src/parser/dfaSnapshotTypes.js';
import { KERML_WARMUP_TEXT } from '../server/src/parser/warmupTextKerml.js';

// ---------------------------------------------------------------------------
// Parse representative files to populate the DFA
// ---------------------------------------------------------------------------

/** Parse `text` with `grammar`, SLL first and LL on failure, to populate its DFA. */
function parseText(grammar: GrammarBinding, text: string): void {
    const input = CharStream.fromString(text);
    const lexer = grammar.createLexer(input);
    const tokens = new CommonTokenStream(lexer);
    tokens.fill();

    const parser = grammar.createParser(tokens);
    parser.removeErrorListeners();

    // SLL first (populates DFA)
    parser.interpreter.predictionMode = PredictionMode.SLL;
    parser.errorHandler = new BailErrorStrategy();
    try {
        parser.rootNamespace();
    } catch {
        // SLL failed — try LL for more DFA coverage
        tokens.seek(0);
        parser.reset();
        parser.interpreter.predictionMode = PredictionMode.LL;
        parser.errorHandler = new DefaultErrorStrategy();
        parser.removeErrorListeners();
        try {
            parser.rootNamespace();
        } catch {
            // best effort
        }
    }
}

// ---------------------------------------------------------------------------
// Extract DFA state graph
// ---------------------------------------------------------------------------

function extractSnapshot(grammar: GrammarBinding): DecisionSnapshot[] {
    // Access the parser's shared static decisionsToDFA array
    const dfas = grammar.decisionsToDFA as any[];
    const snapshots: DecisionSnapshot[] = [];

    for (let d = 0; d < dfas.length; d++) {
        const dfa = dfas[d];
        if (!dfa.s0) continue;

        const isPrecedence = dfa.isPrecedenceDfa === true;

        // Collect all reachable DFA states via BFS
        const visited = new Map<any, number>(); // DFAState → index
        const queue: any[] = [];
        const stateList: any[] = [];

        function enqueue(state: any): number {
            if (!state) return -1;
            let idx = visited.get(state);
            if (idx !== undefined) return idx;
            idx = stateList.length;
            visited.set(state, idx);
            stateList.push(state);
            queue.push(state);
            return idx;
        }

        // For precedence DFAs, s0 is a special state whose edges are
        // indexed by precedence value (not token type).
        // We record s0 separately and then BFS from each precedence start state.
        const s0Idx = enqueue(dfa.s0);

        if (isPrecedence && dfa.s0.edges) {
            // Enqueue all precedence start states
            for (let p = 0; p < dfa.s0.edges.length; p++) {
                if (dfa.s0.edges[p]) {
                    enqueue(dfa.s0.edges[p]);
                }
            }
        }

        // BFS to find all reachable states
        while (queue.length > 0) {
            const state = queue.shift()!;
            if (!state.edges) continue;
            for (let t = 0; t < state.edges.length; t++) {
                const target = state.edges[t];
                if (target && target.stateNumber !== 2147483647) {
                    enqueue(target);
                }
            }
        }

        // Skip decisions with very few states (not worth snapshotting)
        if (stateList.length < 2) continue;

        // Skip decisions where any state has predicates — we can't
        // serialize SemanticContext objects, and the parser needs them
        // to make correct predictions at those states.
        let hasPredicates = false;
        for (const state of stateList) {
            if (state.predicates) {
                hasPredicates = true;
                break;
            }
        }
        if (hasPredicates) continue;

        // Serialize states
        const states: StateSnapshot[] = [];
        for (const state of stateList) {
            const snap: StateSnapshot = { e: [] };
            if (state.isAcceptState) {
                snap.a = 1;
                if (state.prediction !== -1) {
                    snap.p = state.prediction;
                }
            }
            if (state.requiresFullContext) {
                snap.r = 1;
            }

            // Serialize edges as flat [tokenIndex, targetStateIndex] pairs
            // Use -1 as sentinel for ERROR edges (ATNSimulator.ERROR)
            if (state.edges) {
                for (let t = 0; t < state.edges.length; t++) {
                    const target = state.edges[t];
                    if (target) {
                        if (target.stateNumber === 2147483647) {
                            // ERROR edge — record with sentinel -1
                            snap.e.push(t, -1);
                        } else {
                            const targetIdx = visited.get(target);
                            if (targetIdx !== undefined) {
                                snap.e.push(t, targetIdx);
                            }
                        }
                    }
                }
            }

            states.push(snap);
        }

        const decSnap: DecisionSnapshot = {
            d,
            s0: s0Idx,
            s: states,
        };

        if (isPrecedence) {
            decSnap.prec = 1;
            // Record precedence edges from s0
            const precEdges: number[] = [];
            if (dfa.s0.edges) {
                for (let p = 0; p < dfa.s0.edges.length; p++) {
                    const target = dfa.s0.edges[p];
                    if (target) {
                        const idx = visited.get(target);
                        if (idx !== undefined) {
                            precEdges.push(p, idx);
                        }
                    }
                }
            }
            if (precEdges.length > 0) {
                decSnap.precEdges = precEdges;
            }
        }

        snapshots.push(decSnap);
    }

    return snapshots;
}

// ---------------------------------------------------------------------------
// Write the snapshot module
// ---------------------------------------------------------------------------

/** The header of a generated snapshot module. */
function header(description: string): string {
    return `// AUTO-GENERATED by scripts/generate-dfa-snapshot.ts — DO NOT EDIT
// Generated: ${new Date().toISOString()}
//
${description}
`;
}

/** A snapshot module of one parser's DFA, exporting `constName`. */
function snapshotModule(description: string, constName: string, json: string): string {
    return `${header(description)}
import type { DecisionSnapshot } from './dfaSnapshotTypes.js';

export const ${constName}: DecisionSnapshot[] = ${json};
`;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const rootDir = path.resolve(import.meta.dirname || __dirname, '..');

/** The `.kerml` files under `dir`, in a stable order. */
function kermlFiles(dir: string): string[] {
    const files: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) files.push(...kermlFiles(full));
        else if (entry.isFile() && entry.name.endsWith('.kerml')) files.push(full);
    }
    return files;
}

/** The SysML warm-up text, for additional DFA coverage, if present. */
function sysmlWarmupText(): string | undefined {
    const warmupPath = path.join(rootDir, 'server/src/parser/warmupText.ts');
    if (!fs.existsSync(warmupPath)) return undefined;
    const match = fs.readFileSync(warmupPath, 'utf-8').match(/export const WARMUP_TEXT\s*=\s*`([\s\S]*?)`;/);
    return match?.[1];
}

/** One language's snapshot: the parser it is of, what to parse, and where it goes. */
interface SnapshotTarget {
    grammar: GrammarBinding;
    files: () => string[];
    extraText: () => string | undefined;
    outFile: string;
    module: (json: string) => string;
}

const targets: Record<string, SnapshotTarget> = {
    sysml: {
        grammar: SYSML_GRAMMAR,
        // Files selected for DFA coverage value — each contributes unique grammar
        // paths.  Synthetic benchmarks (synthetic-100/500/1000), camera.sysml, and
        // smart-home.sysml were removed: they add ≤9 DFA states combined and zero
        // new decisions, while costing parse time during snapshot generation.
        files: () => [
            'examples/smart-home-complex2.sysml',
            'examples/smart-home-complex.sysml',
            'examples/dfa-coverage-advanced.sysml',
            'examples/vehicle-model.sysml',
            'examples/toaster-system.sysml',
            'examples/multiplicity.sysml',
            'examples/bike.sysml',
        ].map(file => path.join(rootDir, file)),
        extraText: sysmlWarmupText,
        outFile: 'server/src/parser/dfaSnapshotSysml.ts',
        module: json => snapshotModule(`// This module contains a pre-built DFA snapshot that eliminates the ANTLR4
// cold-start penalty (~17 s) on the SysML parser's first parse.  The DFA state
// graph is loaded at server startup and pre-populates the parser's static DFA
// tables, which are separate from the KerML parser's.`, 'SYSML_DFA_SNAPSHOT', json),
    },
    kerml: {
        grammar: KERML_GRAMMAR,
        // The standard library's KerML models, and a warm-up text with the
        // declarations, as written in models, that the library doesn't have.
        files: () => kermlFiles(path.join(rootDir, 'sysml.library')),
        extraText: () => KERML_WARMUP_TEXT,
        outFile: 'server/src/parser/dfaSnapshotKerml.ts',
        module: json => snapshotModule(`// This module contains a pre-built DFA snapshot that eliminates the ANTLR4
// cold-start penalty (~2 s) on the KerML parser's first parse.  The DFA state
// graph is loaded at server startup and pre-populates the parser's static DFA
// tables, which are separate from the SysML parser's.`, 'KERML_DFA_SNAPSHOT', json),
    },
};

const requested = process.argv.slice(2);
for (const language of requested) {
    if (!(language in targets)) {
        console.error(`Unknown language '${language}'; expected one of: ${Object.keys(targets).join(', ')}`);
        process.exit(1);
    }
}

for (const language of requested.length > 0 ? requested : Object.keys(targets)) {
    const target = targets[language];
    console.log(`Generating ${language} DFA snapshot...`);
    console.log();

    const t0 = Date.now();
    for (const filePath of target.files()) {
        if (!fs.existsSync(filePath)) {
            console.log(`  SKIP (not found): ${path.relative(rootDir, filePath)}`);
            continue;
        }
        const fileT0 = Date.now();
        parseText(target.grammar, fs.readFileSync(filePath, 'utf-8'));
        console.log(`  Parsed ${path.relative(rootDir, filePath)} (${Date.now() - fileT0} ms)`);
    }
    const extraText = target.extraText();
    if (extraText !== undefined) {
        const extraT0 = Date.now();
        parseText(target.grammar, extraText);
        console.log(`  Parsed ${language} warmup text (${Date.now() - extraT0} ms)`);
    }
    console.log();
    console.log(`DFA populated in ${Date.now() - t0} ms`);

    const snapshots = extractSnapshot(target.grammar);
    let totalStates = 0;
    for (const snap of snapshots) totalStates += snap.s.length;

    const outPath = path.join(rootDir, target.outFile);
    fs.writeFileSync(outPath, target.module(JSON.stringify(snapshots)), 'utf-8');

    const fileSizeKB = (fs.statSync(outPath).size / 1024).toFixed(1);
    console.log(`Wrote ${snapshots.length} decision DFAs (${totalStates} total states) to ${target.outFile} (${fileSizeKB} KB)`);
    console.log();
}
console.log('Done.');
