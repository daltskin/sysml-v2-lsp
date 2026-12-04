/**
 * DFA Snapshot Loader — pre-populates each ANTLR4 parser's (SysML's and
 * KerML's) static DFA tables from its build-time snapshot for near-instant
 * startup (~20 ms).  Each parser's snapshot is loaded, used, healed and
 * cleared independently of the other's.
 *
 * Pre-seeded states use empty ATNConfigSets as a safety fallback.
 * When the parser encounters a token sequence not in the snapshot,
 * the SLL fast path bails out and the LL fallback computes correct
 * transitions from the ATN.  This means the DFA self-heals:
 *   - Covered paths → instant (pre-seeded edges)
 *   - Uncovered paths → one-time LL computation (~50-200 ms per decision)
 *   - Subsequent parses → all paths fast
 *
 * The "pre-seeded" flag is cleared after the first self-heal event
 * to prevent redundant retry loops.
 */

import { ATNConfigSet, ATNSimulator, DFAState } from 'antlr4ng';
import { type GrammarBinding, KERML_GRAMMAR, SYSML_GRAMMAR } from '../language/grammarBinding.js';
import { KERML_DFA_SNAPSHOT } from './dfaSnapshotKerml.js';
import { SYSML_DFA_SNAPSHOT } from './dfaSnapshotSysml.js';
import type { DecisionSnapshot } from './dfaSnapshotTypes.js';

/**
 * One parser's build-time DFA snapshot, and whether its DFA tables are still
 * pre-seeded from it. Each generated parser has its own static DFA tables, so
 * the SysML and the KerML parser each have one.
 */
class DfaSnapshot {
    /** True after load() succeeds, until markNotPreSeeded(). */
    private loaded = false;
    /** Sticky: true if load() ever succeeded in this session. */
    private everLoaded = false;
    /** True once clearAll() has purged stale pre-seeded states. */
    private cleaned = false;

    constructor(
        private readonly grammar: GrammarBinding,
        private readonly decisions: readonly DecisionSnapshot[],
    ) {}

    isPreSeeded(): boolean {
        return this.loaded;
    }

    wasEverPreSeeded(): boolean {
        return this.everLoaded;
    }

    hasStaleStates(): boolean {
        return this.everLoaded && !this.cleaned;
    }

    markNotPreSeeded(): void {
        this.loaded = false;
    }

    /** Clear the decisions that are still entirely pre-seeded. */
    clearPreSeeded(): void {
        for (const dfa of this.grammar.decisionsToDFA as any[]) {
            if (!dfa.s0) continue;
            // An empty ATNConfigSet on s0 marks a decision entirely pre-seeded.
            const configs = (dfa.s0 as any).configs;
            if (configs && configs.length === 0) resetDecision(dfa);
        }
    }

    /** Clear every decision's DFA states. */
    clearAll(): void {
        for (const dfa of this.grammar.decisionsToDFA as any[]) {
            if (dfa.s0) resetDecision(dfa);
        }
        this.cleaned = true;
    }

    /** Pre-populate the parser's DFA tables; returns the number of states loaded. */
    load(): number {
        if (this.loaded) return 0;
        // Trigger ATN initialisation (idempotent)
        void this.grammar.atn;
        const dfas = this.grammar.decisionsToDFA as any[];
        let totalStates = 0;
        for (const snap of this.decisions) {
            loadDecision(dfas, snap);
            totalStates += snap.s.length;
        }
        this.loaded = true;
        this.everLoaded = true;
        return totalStates;
    }
}

/** The snapshot of each parser, by grammar. */
const SNAPSHOTS = new Map<GrammarBinding, DfaSnapshot>([
    [SYSML_GRAMMAR, new DfaSnapshot(SYSML_GRAMMAR, SYSML_DFA_SNAPSHOT)],
    [KERML_GRAMMAR, new DfaSnapshot(KERML_GRAMMAR, KERML_DFA_SNAPSHOT)],
]);

/** The snapshot of `grammar`'s parser. */
function snapshotOf(grammar: GrammarBinding): DfaSnapshot {
    const snapshot = SNAPSHOTS.get(grammar);
    if (!snapshot) throw new Error(`No DFA snapshot for grammar '${grammar.id}'`);
    return snapshot;
}

/** Returns true if `grammar`'s DFA has been pre-seeded from its snapshot. */
export function isDfaPreSeeded(grammar: GrammarBinding): boolean {
    return snapshotOf(grammar).isPreSeeded();
}

/** Returns true if `grammar`'s DFA snapshot was ever loaded in this session. */
export function wasDfaEverPreSeeded(grammar: GrammarBinding): boolean {
    return snapshotOf(grammar).wasEverPreSeeded();
}

/**
 * Returns true if `grammar`'s DFA was pre-seeded and has NOT yet been fully
 * cleaned.  Used by the error-retry path: stale pre-seeded states
 * can persist in child DFA nodes even after `markDfaNotPreSeeded()`
 * clears the top-level flag.  A full `clearAllDFAStates()` is needed
 * once to purge them.
 */
export function hasStaleDfaStates(grammar: GrammarBinding): boolean {
    return snapshotOf(grammar).hasStaleStates();
}

/**
 * Mark `grammar`'s DFA as no longer pre-seeded WITHOUT destroying states.
 *
 * Called after the first file parse to prevent redundant retry checks.
 * DFA states (both pre-seeded and ATN-computed) are preserved.
 */
export function markDfaNotPreSeeded(grammar: GrammarBinding): void {
    snapshotOf(grammar).markNotPreSeeded();
}

/**
 * Clear `grammar`'s pre-seeded DFA states that have empty ATNConfigSets.
 *
 * Pre-seeded states use a shared empty ATNConfigSet as a fallback.
 * When the parser hits an uncovered token transition on these states,
 * it produces ERROR edges instead of computing from the ATN.  This
 * function removes those problematic states while preserving any
 * states that were correctly built from the ATN during parsing.
 *
 * After clearing, the parser will lazily rebuild transitions from
 * the ATN for the affected decisions (~50-200 ms per decision).
 */
export function clearPreSeededDFAStates(grammar: GrammarBinding): void {
    snapshotOf(grammar).clearPreSeeded();
}

/**
 * Unconditionally clear ALL of `grammar`'s DFA states for every decision.
 *
 * Used when parse errors occur after the pre-seeded flag has been
 * cleared — child states deeper in the DFA graph may still hold
 * pre-seeded ERROR edges even though s0 was rebuilt by LL.
 * The ATN will lazily recompute correct states on the next parse.
 * The other grammar's parser keeps its DFA states.
 */
export function clearAllDFAStates(grammar: GrammarBinding): void {
    snapshotOf(grammar).clearAll();
}

/**
 * Pre-populate `grammar`'s parser's static DFA tables from its build-time
 * snapshot.
 *
 * Must be called once at startup, before that parser parses anything.
 * Triggers ATN deserialization if needed and writes directly to the
 * parser's shared `decisionsToDFA` array.
 *
 * @returns The number of DFA states loaded.
 */
export function loadDFASnapshot(grammar: GrammarBinding): number {
    return snapshotOf(grammar).load();
}

/**
 * Pre-populate every parser's DFA tables (SysML and KerML) from their
 * snapshots, as `loadDFASnapshot` does for one.
 *
 * @returns The number of DFA states loaded, over all parsers.
 */
export function loadDFASnapshots(): number {
    let totalStates = 0;
    for (const snapshot of SNAPSHOTS.values()) totalStates += snapshot.load();
    return totalStates;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Reset one decision's DFA, so the ATN rebuilds it on next use. */
function resetDecision(dfa: any): void {
    if (dfa.isPrecedenceDfa) {
        dfa.s0 = DFAState.fromState(-1);
    } else {
        dfa.s0 = undefined;
    }
    if (dfa.states && typeof dfa.states.clear === 'function') {
        dfa.states.clear();
    }
}

function loadDecision(dfas: any[], snap: DecisionSnapshot): void {
    const dfa = dfas[snap.d];
    if (!dfa) return;

    const emptyConfigs = new ATNConfigSet();

    const states: any[] = new Array(snap.s.length);
    for (let i = 0; i < snap.s.length; i++) {
        const ss = snap.s[i];
        const state = DFAState.fromState(i);
        (state as any).configs = emptyConfigs;
        state.isAcceptState = ss.a === 1;
        if (ss.p !== undefined) {
            state.prediction = ss.p;
        }
        state.requiresFullContext = ss.r === 1;
        states[i] = state;
    }

    const errorState = (ATNSimulator as any).ERROR;
    for (let i = 0; i < snap.s.length; i++) {
        const ss = snap.s[i];
        const state = states[i];
        const e = ss.e;
        for (let j = 0; j < e.length; j += 2) {
            const tokenIndex = e[j];
            const targetIdx = e[j + 1];
            state.edges[tokenIndex] = targetIdx === -1 ? errorState : states[targetIdx];
        }
    }

    if (snap.prec) {
        if (!dfa.s0) {
            dfa.s0 = DFAState.fromState(-1);
        }
        if (snap.precEdges) {
            const pe = snap.precEdges;
            for (let j = 0; j < pe.length; j += 2) {
                const precedence = pe[j];
                const stateIdx = pe[j + 1];
                dfa.s0.edges[precedence] = states[stateIdx];
            }
        }
    } else {
        dfa.s0 = states[snap.s0];
    }
}
