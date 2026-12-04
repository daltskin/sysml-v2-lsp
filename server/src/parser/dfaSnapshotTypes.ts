/**
 * The serialized form of a parser's DFA state graph, as
 * scripts/generate-dfa-snapshot.ts writes it for each language and
 * dfaLoader.ts loads it.
 */

/**
 * Per-state snapshot.
 * - a: isAcceptState (1 if true, absent if false)
 * - p: prediction alt (absent if -1 or not accept)
 * - r: requiresFullContext (1 if true, absent if false)
 * - e: edges as flat [tokenIndex, targetStateIndex, ...] pairs
 */
export interface StateSnapshot {
    a?: 1;
    p?: number;
    r?: 1;
    e: number[];
}

/**
 * Per-decision DFA snapshot.
 * - d: decision number
 * - s0: index of the start state in the states array
 * - prec: 1 if this is a precedence DFA
 * - precEdges: flat [precedence, stateIndex, ...] for precedence s0
 * - s: array of state snapshots
 */
export interface DecisionSnapshot {
    d: number;
    s0: number;
    prec?: 1;
    precEdges?: number[];
    s: StateSnapshot[];
}
