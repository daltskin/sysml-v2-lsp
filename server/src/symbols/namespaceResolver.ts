/**
 * Namespace/import/visibility mechanics (SysML v2 §7.5): given a namespace,
 * what members does it actually have -- its own, plus whatever its `import`
 * statements bring in, plus, for a definition or usage, what it inherits
 * (KerML 7.3.2.1). Standard-library/ISQ type recognition builds on top of it
 * in `typeResolution.ts`.
 *
 * Shared between `SemanticValidator` (editor diagnostics) and
 * `SysMLModelProvider` (the `sysml/model` request's own diagnostics) so both
 * agree on what "resolved" means -- extracted here specifically so neither
 * has to import the other (they already depend on each other for unrelated
 * features, and importing a full sibling class both ways would recurse at
 * construction time).
 */

import { canonicalUri, isSameDocumentUri } from '../utils/documentUri.js';
import { conjugateBaseName, joinQualifiedName, scanFeaturePaths, splitQualifiedName, writtenQualifiedName } from '../utils/identUtils.js';
import type { StandardLibrary } from '../library/standardLibrary.js';
import { ElementRegistry, RegistryElement, RegistryRelationship } from './elementRegistry.js';
import { FilterExpr, ImportTarget, PERFORMING_USAGE_KINDS, ReferenceChain, KerMLElementKind, SysMLSymbol, displayName, isAnonymous, isDefinition, isKerMLFeature, isType, isUsage, memberNamesOf, SysMLElementKind, getKind, isPayloadFeature, areIndistinguishable, conformsTo } from './sysmlElements.js';

/**
 * The symbols of the workspace, indexed for the requests that search them by
 * name text, and the element registry name resolution works on.
 */
export interface SymbolIndexes {
    byName: Map<string, SysMLSymbol[]>;
    /** Every symbol by `symbolId`; the only index an anonymous one (`isAnonymous`) is in. */
    byId: Map<string, SysMLSymbol>;
    definitionsByName: Map<string, SysMLSymbol[]>;
    portsByName: Map<string, SysMLSymbol[]>;
    /** The registry name resolution works on (`NamespaceResolver`). */
    registry: ElementRegistry;
}

/** One entry in a namespace's resolved member table (see `NamespaceResolver.getResolvedMembers`). */
export interface ResolvedMember {
    symbol: SysMLSymbol;
    /** Effective visibility of this membership *within its resolving namespace*. */
    visibility: 'public' | 'private' | 'protected';
}

/** A reference may be missing or ambiguous; only missing names allow library fallback. */
export interface NameResolution {
    readonly symbol?: SysMLSymbol;
    readonly ambiguous: boolean;
}

/** The element an alias is for, or why resolving it stopped: at an ambiguous target, on a circle, or after too many aliases. */
export interface AliasResolution extends NameResolution {
    readonly issue?: 'ambiguous' | 'circular' | 'tooDeep';
    /** For an ambiguous target: the target, of the alias itself or of the one it leads to. */
    readonly ambiguousTarget?: SysMLSymbol['aliasTarget'];
}

/** Permissiveness order for picking the effective visibility when the same
 *  element has more than one membership of a namespace 
 * (see `getResolvedMembers`'s `addMember`).
 */
const VISIBILITY_RANK: Record<ResolvedMember['visibility'], number> = { public: 2, protected: 1, private: 0 };

/**
 * Depth cap for the specialization-chain walk in `isSpecializationOf`. Not the
 * actual cycle guard (that's its `visited` set) -- a generous safety net in
 * case that guard ever has a gap, since no real model specializes this deep.
 */
const MAX_SPECIALIZATION_CHAIN_DEPTH = 64;

/**
 * How many aliases are followed to the element an alias is for. The standard has no limit (KerML 7.2.5.2), but a model
 * hardly needs an alias for an alias: a longer chain is reported (`describeAliasIssue`), not resolved.
 */
const MAX_ALIASES_FOLLOWED = 5;

/**
 * Depth cap for the enclosing-namespace climb in `namespaceAncestorsOf`. A
 * safety net against a malformed/cyclic `parentId` chain, since no
 * real model nests namespaces anywhere near this deep.
 */
const MAX_NAMESPACE_NESTING_DEPTH = 64;

export { memberNamesOf };

/**
 * A declaration's clash: the declarations it clashes with, itself included,
 * the names it clashes on, and for each of those names the declarations
 * sharing it, itself included.
 */
export interface Conflict {
    declarations: SysMLSymbol[];
    names: string[];
    declarationsByName: Map<string, SysMLSymbol[]>;
}

/** The conflicts of each `SymbolIndexes`, found once (`findConflicts`). */
const conflictsByIndexes = new WeakMap<SymbolIndexes, Map<SysMLSymbol, Conflict>>();

/**
 * Every declaration whose name is not distinguishable from another one's in
 * the same namespace (see `findConflicts`), mapped to all the declarations it
 * clashes with, itself included.
 */
export function findConflictingDeclarations(indexes: SymbolIndexes): Map<SysMLSymbol, SysMLSymbol[]> {
    return new Map([...findConflicts(indexes)].map(([symbol, { declarations }]) => [symbol, declarations]));
}

/**
 * The declarations of the registry's elements that clash with another element
 * of the same namespace (KerML 8.3.2.4.3 `validateNamespaceDistinguishibility`),
 * with the names they clash on: two elements of indistinguishable kinds (one
 * kind conforming to the other's, `areIndistinguishable`) sharing a name or
 * short name (SysML 7.2.2), among
 * the members of one element, or the top-level elements of every document,
 * the root namespace of the workspace (SysML 7.5.5). An alias has the kind of
 * the element it is for, the member element of its membership (KerML 7.2.5.2).
 * A package is in conflict only with an alias for a package, since the
 * same-named packages of a namespace are one element.
 */
export function findConflicts(indexes: SymbolIndexes, resolver = new NamespaceResolver()): Map<SysMLSymbol, Conflict> {
    const cached = conflictsByIndexes.get(indexes);
    if (cached) return cached;
    const { registry } = indexes;
    const conflicting = new Map<SysMLSymbol, Conflict>();
    // Records, for each declaration of `member`, the declarations it clashes with on `name`: its own peers
    // only, not those that clash with another member of the group.
    const add = (name: string, member: RegistryElement, peers: readonly RegistryElement[]) => {
        const declarations = peers.flatMap(element => [...registry.symbolsOf(element)]);
        for (const s of registry.symbolsOf(member)) {
            const found = conflicting.get(s);
            const declarationsByName = new Map(found?.declarationsByName);
            declarationsByName.set(name, [...new Set([...(declarationsByName.get(name) ?? []), ...declarations])]);
            conflicting.set(s, {
                declarations: [...new Set([...(found?.declarations ?? []), ...declarations])],
                names: [...new Set([...(found?.names ?? []), name])],
                declarationsByName,
            });
        }
    };
    const isConflict = (member: RegistryElement, other: RegistryElement) => {
        const symbols = [registry.symbolsOf(member), registry.symbolsOf(other)];
        const [pending, otherPending] = symbols.map(declarations => declarations.some(isPendingName));
        const withAlias = member.kind === KerMLElementKind.Alias || other.kind === KerMLElementKind.Alias;
        if (!withAlias) {
            return member.kind !== KerMLElementKind.Package && other.kind !== KerMLElementKind.Package
                && clashOf({ kind: member.kind, pending }, { kind: other.kind, pending: otherPending });
        }
        // A usage named after a feature it references may have the alias's name only because it names that feature by it.
        if (symbols.some(declarations => declarations.some(symbol => symbol.namingReference !== undefined))) return false;
        const [kind, otherKind] = symbols.map(([symbol]) => memberKindOf(symbol, indexes, resolver));
        return clashOf({ kind, pending }, { kind: otherKind, pending: otherPending });
    };
    const inspect = (members: readonly RegistryElement[]) => {
        const byName = new Map<string, RegistryElement[]>();
        for (const member of members) {
            for (const name of new Set([member.name, member.shortName])) {
                if (name === undefined) continue;
                const group = byName.get(name);
                if (group) group.push(member);
                else byName.set(name, [member]);
            }
        }
        for (const [name, group] of byName) {
            // Each member of the name with the others it clashes with, pairwise (KerML 8.3.2.4.3): a member
            // is in conflict only with the members whose kinds clash with its own.
            for (const member of group) {
                const peers = group.filter(other => other !== member && isConflict(member, other));
                if (peers.length > 0) add(name, member, [member, ...peers]);
            }
        }
    };
    inspect(registry.getRootIds().map(id => registry.getElement(id)!));
    for (const element of registry.getElements()) {
        inspect(element.ownedElementIds.map(id => registry.getElement(id)!));
    }
    conflictsByIndexes.set(indexes, conflicting);
    return conflicting;
}

/** The kind of the member element of `symbol`'s membership: for an alias, of the element it is for (KerML 7.2.5.2), if resolved. */
export function memberKindOf(symbol: SysMLSymbol, indexes: SymbolIndexes, resolver: NamespaceResolver): SysMLSymbol['kind'] {
    return resolver.aliasedElementOf(symbol, indexes).symbol?.kind ?? symbol.kind;
}

/**
 * Whether a usage is named after the feature it references, or is a perform, exhibit or include usage named after
 * the feature it redefines (SysML 8.3.17.14), and has no name of its own yet (KerML 8.2.3.5.1).
 */
function isPendingName(symbol: SysMLSymbol): boolean {
    return symbol.namingReference !== undefined && (!symbol.namedByRedefinition || PERFORMING_USAGE_KINDS.has(symbol.kind));
}

/**
 * Whether two members of one namespace clash on a name they share (KerML 8.3.2.4.3): the same kind,
 * or indistinguishable kinds, neither of them a flow's payload (SysML 8.2.2.16) or a usage whose name is
 * still pending (KerML 8.2.3.5.1). A payload is shadowed by a body member of its flow, and no clash.
 */
function clashOf(member: { kind: SysMLElementKind | KerMLElementKind; pending: boolean }, other: { kind: SysMLElementKind | KerMLElementKind; pending: boolean }): boolean {
    if (member.kind === other.kind) return true;
    if (isPayloadFeature(member.kind) !== isPayloadFeature(other.kind)) return false;
    return !member.pending && !other.pending && areIndistinguishable(member.kind, other.kind);
}

/** The names `symbol` clashes on in `conflict`, its name and short name among them, in `memberNamesOf` order. */
export function clashNamesOf(symbol: SysMLSymbol, conflict: Conflict): string[] {
    return memberNamesOf(symbol).filter(name => conflict.declarationsByName.has(name));
}

/** URI path segments joined and percent-decoded for display, or left encoded when malformed. */
function displayPath(segments: string[]): string {
    const joined = segments.join('/');
    try {
        return decodeURIComponent(joined);
    } catch {
        return joined;
    }
}

/**
 * Where a conflicting declaration lives, as seen from the document `fromUri` being diagnosed --
 * worked out from the two URIs alone (no file access): "this document" when both name the same
 * document, otherwise `uri` as a relative reference from `fromUri` (RFC 3986 §4.2, e.g. `wheel.sysml`,
 * `../lib/wheel.sysml`) when both share scheme and authority, else `uri` in full. Paths compare
 * by `canonicalUri`, as two URIs can spell the same Windows drive differently.
 */
export function describeDocumentLocation(uri: string, fromUri: string): string {
    if (isSameDocumentUri(uri, fromUri)) return 'this document';
    let target: URL;
    let from: URL;
    let targetKeys: string[];
    let fromKeys: string[];
    try {
        target = new URL(uri);
        from = new URL(fromUri);
        targetKeys = new URL(canonicalUri(uri)).pathname.split('/');
        fromKeys = new URL(canonicalUri(fromUri)).pathname.split('/');
    } catch {
        return uri;
    }
    if (target.protocol !== from.protocol || target.host !== from.host) return uri;
    const targetSegments = target.pathname.split('/');
    const fromFolder = from.pathname.split('/').slice(0, -1);
    // Count the leading folders both paths have in common, so the result only goes up (`..`) to
    // where the paths split. Folders compare canonically, so the Windows drive spellings `c%3A`,
    // `C:` and `c:` match; canonicalizing never adds or removes a `/`, so segments line up.
    let common = 0;
    while (common < fromFolder.length && common < targetSegments.length - 1
        && fromKeys[common] === targetKeys[common]) common++;
    return displayPath([...fromFolder.slice(common).map(() => '..'), ...targetSegments.slice(common)]);
}

/**
 * The declarations in `conflicting` other than `symbol` itself, in a stable order (by document URI,
 * then position) -- compared by document and position, not object identity, since `symbol` may come
 * from a different symbol table (e.g. one document's own) than the workspace-wide `conflicting` list.
 */
export function otherDeclarations(conflicting: SysMLSymbol[], symbol: SysMLSymbol): SysMLSymbol[] {
    const start = (s: SysMLSymbol) => s.selectionRange.start;
    return conflicting
        .filter(s => !(s.uri === symbol.uri && start(s).line === start(symbol).line && start(s).character === start(symbol).character))
        .sort((a, b) => (a.uri < b.uri ? -1 : a.uri > b.uri ? 1 : start(a).line - start(b).line || start(a).character - start(b).character));
}

/**
 * The other declarations sharing a conflicted name, for a diagnostic on one of them: the first
 * one's kind and location (`describeDocumentLocation`, 1-based line), plus a count of any further
 * ones, e.g. "part def in document wheel.sysml (line 3) and 2 other occurrences".
 */
export function describeConflictingDeclarations(others: SysMLSymbol[], fromUri: string): string {
    if (others.length === 0) return '';
    const [first, ...rest] = others;
    const location = describeDocumentLocation(first.uri, fromUri);
    const described = `${getKind(first.kind)} in ${location === 'this document' ? location : `document ${location}`} (line ${first.selectionRange.start.line + 1})`;
    if (rest.length === 0) return described;
    return `${described} and ${rest.length} other ${rest.length === 1 ? 'occurrence' : 'occurrences'}`;
}

/** Build the byName/byParent/byQualifiedName/etc. indexes a `NamespaceResolver` (and other checks) need from a flat symbol array. */
/**
 * The indexes of `allSymbols`, with `registry` for name resolution: the symbol
 * table's when given, else one built from `allSymbols` alone.
 */
export function buildSymbolIndexes(allSymbols: SysMLSymbol[], registry?: ElementRegistry): SymbolIndexes {
    const byName = new Map<string, SysMLSymbol[]>();
    const byId = new Map<string, SysMLSymbol>();
    const definitionsByName = new Map<string, SysMLSymbol[]>();
    const portsByName = new Map<string, SysMLSymbol[]>();

    // Every element by its symbol ID. An anonymous element (`isAnonymous`) is
    // reachable only this way: its generated name is not a member name to
    // resolve, and a declared name quoted like its qualifiedName must not be
    // shadowed by it.
    for (const s of allSymbols) {
        byId.set(s.symbolId, s);
    }
    const indexes: SymbolIndexes = {
        byName, byId, definitionsByName, portsByName,
        registry: registry ?? ElementRegistry.fromSymbols(allSymbols),
    };

    for (const s of allSymbols) {
        if (isAnonymous(s)) continue;
        // Under each name it is referenced by (KerML 8.2.3.5.3): its name and its short name.
        for (const name of memberNamesOf(s)) {
            const nameList = byName.get(name) ?? [];
            nameList.push(s);
            byName.set(name, nameList);
        }


        if (isDefinition(s.kind)) {
            for (const name of memberNamesOf(s)) {
                const defs = definitionsByName.get(name) ?? [];
                defs.push(s);
                definitionsByName.set(name, defs);
            }
        }

        if (s.kind === SysMLElementKind.PortUsage || s.kind === SysMLElementKind.PortDef) {
            for (const name of memberNamesOf(s)) {
                const ports = portsByName.get(name) ?? [];
                ports.push(s);
                portsByName.set(name, ports);
            }
        }
    }

    return indexes;
}

/** `symbol`'s owner, by its `parentId`: a workspace symbol, or a standard library element's symbol. */
export function ownerOf(symbol: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol | undefined {
    if (!symbol.parentId) return undefined;
    return indexes.byId.get(symbol.parentId) ?? indexes.registry.standardLibrary?.symbolOf(symbol.parentId);
}

const DIRECTIONS: ReadonlySet<string> = new Set(['in', 'out', 'inout']);

/** Whether `symbol` is a behavior or a step (KerML 8.3.4.6), whose parameters redefine by position. */
function isBehaviorOrStep(symbol: SysMLSymbol): boolean {
    return conformsTo(symbol.kind, KerMLElementKind.Behavior) || conformsTo(symbol.kind, KerMLElementKind.Step);
}

/**
 * Whether `symbol` inherits its generals' features: a type (KerML 7.3.2.3), or a conjugated port definition, whose
 * features are copies of its original's (SysML 8.3.12.2). A feature it owns can redefine one of them (KerML 8.2.3.5.1).
 */
export function inheritsFeatures(symbol: SysMLSymbol): boolean {
    return isType(symbol.kind) || symbol.kind === SysMLElementKind.ConjugatedPortDef;
}

/**
 * `members` of one name, without a flow's payload when a body member of that same flow has the
 * name too: the body member is what the name means in the flow (SysML 8.2.2.16), for every
 * reference, import and specialization. Members of other owners are not affected.
 */
function withoutShadowedPayload(members: ResolvedMember[]): ResolvedMember[] {
    return members.filter(member => !isPayloadFeature(member.symbol.kind)
        || !members.some(other => !isPayloadFeature(other.symbol.kind) && other.symbol.parentId === member.symbol.parentId));
}

/** Whether `symbol` is a portion usage: its own prefix has a portion kind (SysML 8.2.2.9.2, 8.3.9.4). */
function isPortion(symbol: SysMLSymbol): boolean {
    return symbol.prefixKeywords?.some(keyword => keyword === 'snapshot' || keyword === 'timeslice') ?? false;
}

/** AND together zero or more (possibly undefined) filter expressions; `undefined` means "no filter". */
function combineFilters(exprs: Array<FilterExpr | undefined> | undefined): FilterExpr | undefined {
    const defined = (exprs ?? []).filter((e): e is FilterExpr => e !== undefined);
    if (defined.length === 0) return undefined;
    return defined.reduce((left, right) => ({ kind: 'and', left, right }));
}

/**
 * Evaluate a §7.5.4 filter condition against a candidate member. Only the
 * metadata classification-test subset is modeled (see FilterExpr's doc
 * comment); 'unsupported' evaluates to true (fail-open), so a filter
 * expression this doesn't understand never silently blocks an otherwise
 * valid import.
 */
export function evaluateFilter(expr: FilterExpr, symbol: SysMLSymbol): boolean {
    switch (expr.kind) {
        case 'metadata':
            return (symbol.metadataAnnotations ?? []).some(name => {
                const simpleName = name.includes('::') ? name.split('::').pop()! : name;
                return name === expr.name || simpleName === expr.name;
            });
        case 'and':
            return evaluateFilter(expr.left, symbol) && evaluateFilter(expr.right, symbol);
        case 'or':
            return evaluateFilter(expr.left, symbol) || evaluateFilter(expr.right, symbol);
        case 'not':
            return !evaluateFilter(expr.expr, symbol);
        case 'unsupported':
            return true;
    }
}

/**
 * The root namespace of the workspace (SysML 7.5.5): every document's
 * top-level elements and top-level imports, one namespace for all documents,
 * as the textual notation leaves the extent of a root namespace to the tool.
 * It is the global namespace too (SysML 7.5.1, 7.5.5). The standard library's
 * top-level packages are among its members (KerML 8.2.3.5.4), after the
 * workspace's, each hidden by a workspace member of its name.
 */
export const GLOBAL_NAMESPACE = { kind: 'global' } as const;

/** A namespace names are resolved in: an element of the registry, or the root namespace of the workspace. */
export type NamespaceScope = RegistryElement | typeof GLOBAL_NAMESPACE;

/** A namespace's resolved members by name, as `getResolvedMembers` gives them. */
type MemberTable = Map<string, ResolvedMember[]>;

/**
 * What a relationship's target resolves to: the element's ID, a workspace or
 * a standard library element's; none when unresolved or ambiguous.
 */
export interface TargetResolution {
    readonly targetId?: string;
    readonly ambiguous: boolean;
}

/**
 * How a name is resolved (`NamespaceResolver.resolveSegmentsIn`): as a
 * reference, as the general of a typing or specialization, as an import's
 * target, or as an alias's: as an import's, a member the namespace owns before
 * others of its name.
 */
export type ResolutionMode = 'reference' | 'general' | 'import' | 'alias';

/** A result of a qualified name's resolution, with the result of its qualification part it was reached through. */
interface PathStep {
    readonly symbol: SysMLSymbol;
    readonly via?: PathStep;
}

/** A cached result: a namespace's member table, or a relationship's target by the relationship's ID. */
type CacheKey = NamespaceScope | string;

/**
 * What the resolver caches for one `SymbolIndexes`, and the results still
 * being computed, innermost last. A result computed from one still being
 * computed is provisional: `dependents` drops it once that one is done.
 */
interface ResolverCache {
    tables: Map<NamespaceScope, MemberTable>;
    /** The namespaces whose table has the members they own only: nothing needed the others yet (`membersNamed`). */
    ownedOnly: Set<NamespaceScope>;
    targets: Map<string, TargetResolution>;
    inProgress: CacheKey[];
    /** For a provisional result, the results in progress it was computed from. */
    sources: Map<CacheKey, Set<CacheKey>>;
    /** For a result in progress, the provisional results computed from it. */
    dependents: Map<CacheKey, Set<CacheKey>>;
    /** The workspace's relationships declared on their own, by the ID of the specific they resolve to (`indexStandalone`). */
    standaloneBySpecific: Map<string, RegistryRelationship[]>;
    /**
     * Once `indexStandalone` is done: the specific of each relationship declared on its own, by the
     * relationship's ID, as the index holds it, so a specific is reported as it takes effect.
     */
    specifics?: Map<string, TargetResolution>;
    /** In a standard library's cache: a library feature and every feature it redefines (`allRedefinedFeaturesOf`). */
    redefinedFeatures?: Map<SysMLSymbol, ReadonlySet<SysMLSymbol>>;
    /**
     * In a standard library's cache: for a library namespace, the features its inheritable members redefine,
     * themselves left out (`addInheritedMembers`).
     */
    redefinedByMembers?: Map<NamespaceScope, ReadonlySet<SysMLSymbol>>;
}

/** The cache of the workspace, with its aliases; a standard library alias is resolved in its library, by ID. */
interface WorkspaceCache extends ResolverCache {
    /** The element each alias is for, by the alias's ID (`aliasedElementOf`). */
    aliasedElements: Map<string, AliasResolution>;
    /**
     * The aliases whose element is being resolved, whose names are pending (KerML 8.2.3.5.1), outermost first: by ID,
     * the number of results that were in progress when each was begun.
     */
    aliasesInProgress: Map<string, number>;
    /** The results computed without the element of an alias in progress: kept until the outermost one is resolved (`dropIncomplete`). */
    incomplete: Set<CacheKey>;
    /** How many of them were in progress when the innermost member table or relationship target was begun: they don't count for the chains of its aliases. */
    aliasesBefore: number;
    /** Why resolving the outermost of them stopped, if it did. */
    aliasIssue?: AliasResolution['issue'];
}

/**
 * The member tables of each standard library's namespaces, for the process: a library namespace's
 * table is computed from the library alone, by ID (`StandardLibrary`), so no workspace change
 * changes it, and every resolver and every `SymbolIndexes` shares it. The same holds for the
 * features a library feature redefines.
 */
const libraryCaches = new WeakMap<StandardLibrary, ResolverCache>();

/**
 * Resolves names from a reference site (SysML 7.5.1), over the element
 * registry: a namespace is an element, its members are the elements it owns,
 * and outward from it come its owners, the root namespace of the document the
 * reference is written in, and the global namespace. Each workspace
 * namespace's member table is cached per `SymbolIndexes`, each standard
 * library namespace's for the process.
 */
export class NamespaceResolver {
    private cacheByIndexes = new WeakMap<SymbolIndexes, WorkspaceCache>();
    /** `(candidate, owner)` pairs currently mid-check in `isSpecializationOf`, guarding against re-entrant recursion. */
    private specializationChecksInProgress = new Map<SysMLSymbol, Set<SysMLSymbol>>();

    /**
     * Whether `name` (simple or qualified) resolves from `symbol`'s reference
     * site: each segment after the first a member of the namespace the one
     * before it resolves to (KerML 8.2.3.5.1).
     */
    isLocallyVisible(symbol: SysMLSymbol, name: string, indexes: SymbolIndexes): boolean {
        return this.resolveNameFrom(symbol, name, indexes) !== undefined;
    }

    /** Whether the qualified name `name` written after the global `$::` resolves: from the global namespace (KerML 7.2.5.1). */
    isGloballyVisible(name: string, indexes: SymbolIndexes): boolean {
        return this.resolveFrom(GLOBAL_NAMESPACE, name, indexes).symbol !== undefined;
    }

    /**
     * Whether `name`, written in the namespace owning `symbol`, names more than one element (SysML 7.5.3): every
     * candidate counts, as an import's target does, where `isLocallyVisible` takes the first one. An alias is ambiguous
     * when its target is (KerML 7.2.5.2).
     */
    isAmbiguousFrom(symbol: SysMLSymbol, name: string, indexes: SymbolIndexes): boolean {
        const found = this.resolveSegments(this.owningScope(symbol, indexes), splitQualifiedName(name), indexes, undefined, 'general').at(-1);
        if (found?.ambiguous) return true;
        return found?.symbol?.kind === KerMLElementKind.Alias && this.aliasedElementOf(found.symbol, indexes).ambiguous;
    }

    /** Resolve a (possibly qualified) name from the namespace owning `symbol`. */
    resolveNameFrom(symbol: SysMLSymbol, name: string, indexes: SymbolIndexes): SysMLSymbol | undefined {
        return this.resolveFrom(this.owningScope(symbol, indexes), name, indexes).symbol;
    }

    /** Resolve a reference in `namespace`, or, without one, at the top level of a document. */
    resolveNameIn(namespace: SysMLSymbol | undefined, name: string, indexes: SymbolIndexes): SysMLSymbol | undefined {
        return this.resolveReferenceIn(namespace, name, indexes).symbol;
    }

    /**
     * Resolve a reference in `namespace`, or, without one, at the top level of
     * document `uri`, without losing the reason a name is unresolved. Its first
     * segment is never resolved to `excluding`: a usage named after this
     * reference (`SysMLSymbol.namingReference`), which is a member of the
     * namespace the reference is resolved in, but never the feature it references.
     */
    resolveReferenceIn(namespace: SysMLSymbol | undefined, name: string, indexes: SymbolIndexes, excluding?: SysMLSymbol): NameResolution {
        const scope = namespace ? this.scopeOf(namespace, indexes) : undefined;
        return this.resolveFrom(scope, name, indexes, excluding);
    }

    /**
     * Resolve a public qualified or feature-path member, without enclosing-scope fallback; of an alias, a member of the
     * element it is for (KerML 7.2.5.2).
     */
    resolveMemberReference(owner: SysMLSymbol, name: string, indexes: SymbolIndexes): NameResolution {
        const namespace = this.aliasedElementOf(owner, indexes).symbol;
        const scope = namespace && this.scopeOf(namespace, indexes);
        const members = scope && this.membersNamed(scope, name, indexes);
        if (members && this.isAmbiguous(members, indexes)) return { ambiguous: true };
        return { symbol: members?.find(member => member.visibility === 'public')?.symbol, ambiguous: false };
    }

    /** Resolve a feature of `receiver` in a feature chain: its own member, else one of its generals' (SysML 7.6.1). */
    resolveFeatureReference(receiver: SysMLSymbol, name: string, indexes: SymbolIndexes): NameResolution {
        const { symbol: feature } = this.aliasedElementOf(receiver, indexes);
        const queue = feature ? [feature] : [];
        const visited = new Set<SysMLSymbol>();
        for (let index = 0; index < queue.length; index++) {
            const owner = queue[index];
            if (visited.has(owner)) continue;
            visited.add(owner);
            const member = this.resolveMemberReference(owner, name, indexes);
            if (member.symbol || member.ambiguous) return member;
            for (const general of this.generalsOf(owner, indexes)) {
                if (!visited.has(general)) queue.push(general);
            }
        }
        return { ambiguous: false };
    }

    /** The symbol standing for the element `relationship` targets (`resolveTarget`); none when it has none. */
    private targetSymbolOf(relationship: RegistryRelationship, indexes: SymbolIndexes): SysMLSymbol | undefined {
        const { targetId } = this.resolveTarget(relationship, indexes);
        const target = targetId === undefined ? undefined : indexes.registry.getElement(targetId);
        return target && this.symbolOf(target, indexes);
    }

    /**
     * The element a relationship of the registry targets (SysML 7.2.3
     * `target`), cached per `indexes`; none when its target is unresolved or
     * ambiguous. A conjugated port typing (`~P`, `P::'~P'`) targets the conjugate
     * owned by `P` (SysML 7.12.3), which is an element like any other.
     */
    resolveTarget(relationship: RegistryRelationship, indexes: SymbolIndexes): TargetResolution {
        // A standard library relationship's target, as the release resolved it.
        if (relationship.targetId !== undefined) return { targetId: relationship.targetId, ambiguous: false };
        const cache = this.cacheOf(indexes);
        const key = relationship.symbolId;
        const cached = cache.targets.get(key);
        if (cached) {
            this.noteIncompleteRead(cache, key);
            return cached;
        }
        // KerML 8.2.3.5.1: a name pending resolution is not resolved again, so a target whose
        // resolution comes back to itself (`part a :>> a.x;`) is unresolved there.
        cache.targets.set(key, { ambiguous: false });
        this.begin(cache, key);
        const endAliases = this.beginAliases(cache);
        try {
            const owner = indexes.registry.getElement(relationship.ownerId);
            const declaring = owner && indexes.registry.symbolsOf(owner)
                .find(s => relationship.declarations.some(d => isSameDocumentUri(d.uri, s.uri)));
            const named = declaring && owner ? this.targetOf(relationship, owner, declaring, indexes) : { ambiguous: false };
            // A name that resolves to an alias is the alias's member element, not the alias (KerML 7.2.5.2, 8.2.3.5.1).
            const target = named.symbol && relationship.kind !== 'import' ? this.aliasedElementOf(named.symbol, indexes) : named;
            const resolution = { targetId: target.symbol && this.scopeOf(target.symbol, indexes)?.symbolId, ambiguous: target.ambiguous };
            cache.targets.set(key, resolution);
            return resolution;
        } finally {
            endAliases();
            this.end(cache, key);
        }
    }

    /**
     * The package that the name of a typing `declaring` declares resolves to. A package is no type (KerML
     * 8.3.3.1.8), so `resolveTarget` gives such a typing no target, as it does for a name that resolves to
     * nothing. None when the typing has a target or is ambiguous.
     */
    packageNamedAsType(relationship: RegistryRelationship, declaring: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol | undefined {
        const chain = relationship.chain;
        if (relationship.kind !== 'typing' || chain?.length !== 1) return undefined;
        const { targetId, ambiguous } = this.resolveTarget(relationship, indexes);
        if (targetId !== undefined || ambiguous) return undefined;
        const start = chain[0].global ? GLOBAL_NAMESPACE : this.owningScope(declaring, indexes);
        const named = this.resolveSegments(start, chain[0].names, indexes, this.namedAfter(declaring), 'reference').at(-1)?.symbol;
        return named?.kind === KerMLElementKind.Package ? named : undefined;
    }

    /**
     * The element the specific of a relationship declared on its own
     * (`RegistryRelationship.specific`) resolves to, from the namespace the
     * relationship is declared in, cached per `indexes`; none for any other
     * relationship, or an unresolved or ambiguous specific. None for a feature
     * chain as specific: it denotes a chained feature of its own (KerML
     * 7.3.4.6), not its last feature, which gains no general from it. The
     * specific is a type, as the general is (KerML 8.3.3.1.8), so it is
     * resolved as a general is: a name reaching more than one type, also
     * through different generals of its qualifier, is ambiguous.
     */
    resolveSpecific(relationship: RegistryRelationship, indexes: SymbolIndexes): TargetResolution {
        if (relationship.specificId !== undefined) return { targetId: relationship.specificId, ambiguous: false };
        if (!relationship.specific || relationship.specific.chain.length !== 1) return { ambiguous: false };
        const cache = this.cacheOf(indexes);
        const indexed = cache.specifics?.get(relationship.symbolId);
        if (indexed) return indexed;
        const key = `specific ${relationship.symbolId}`;
        const cached = cache.targets.get(key);
        if (cached) {
            this.noteIncompleteRead(cache, key);
            return cached;
        }
        cache.targets.set(key, { ambiguous: false });
        this.begin(cache, key);
        const endAliases = this.beginAliases(cache);
        try {
            const owner = indexes.registry.getElement(relationship.ownerId);
            const declaring = owner && indexes.registry.symbolsOf(owner)
                .find(s => relationship.declarations.some(d => isSameDocumentUri(d.uri, s.uri)));
            const [first] = relationship.specific.chain;
            const start = first.global ? GLOBAL_NAMESPACE : declaring && this.owningScope(declaring, indexes);
            const segments = declaring ? this.resolveSegments(start, first.names, indexes, this.namedAfter(declaring), 'general') : [];
            const named = segments[segments.length - 1] ?? { ambiguous: false };
            // The element an alias is for, as `resolveTarget`.
            const specific = named.symbol ? this.aliasedElementOf(named.symbol, indexes) : named;
            const resolution = { targetId: specific.symbol && this.scopeOf(specific.symbol, indexes)?.symbolId, ambiguous: specific.ambiguous };
            cache.targets.set(key, resolution);
            return resolution;
        } finally {
            endAliases();
            this.end(cache, key);
        }
    }

    /** The target of `relationship`, which `owner` declares in `declaring`, by the rule of its kind. */
    private targetOf(relationship: RegistryRelationship, owner: RegistryElement, declaring: SysMLSymbol, indexes: SymbolIndexes): NameResolution {
        if (relationship.kind === 'import') {
            // An import's target is resolved from the importing namespace outward (SysML 7.5.3).
            const segments = this.resolveSegments(owner, splitQualifiedName(relationship.target), indexes, undefined, 'import');
            return segments[segments.length - 1];
        }
        const chain = relationship.chain;
        if (!chain || chain.length === 0) return { ambiguous: false };
        const [first] = chain;
        const single = chain.length === 1;
        if ((relationship.kind === 'typing' || relationship.kind === 'specializes') && single) {
            const start = first.global ? GLOBAL_NAMESPACE : this.owningScope(declaring, indexes);
            // A conjugated typing `~Q` is the conjugate of the port definition its qualifier names (SysML 8.2.2.12 Note 2),
            // found through that port definition's own members, so a short name (`~sP`) gives the same conjugate as `~P`.
            // `A::'~A'` names the same conjugate (SysML 8.2.2.12 Note 2), even where the parser gives it a plain typing: it is
            // then found through `A`, which an alias does not have as a member, so it is resolved as the conjugate too.
            if (relationship.kind === 'typing' && (relationship.conjugated || conjugateBaseName(joinQualifiedName(first.names)) !== undefined)) {
                const conjugate = this.conjugateOfPort(first.names, start, this.namedAfter(declaring), indexes);
                if (conjugate.symbol || conjugate.ambiguous) return conjugate;
            }
            // A conjugated port definition specializes the conjugate of each general (SysML 8.3.12.2): the general's
            // name, however written, resolves to a port definition whose conjugate is the general.
            if (relationship.kind === 'specializes' && relationship.conjugated) {
                const general = this.resolveSegments(start, first.names, indexes, this.namedAfter(declaring), 'general').at(-1);
                const conjugate = general?.symbol ? this.conjugateOf(general.symbol, indexes) : { ambiguous: false };
                if (conjugate.symbol || conjugate.ambiguous) return conjugate;
                return { ambiguous: general?.ambiguous ?? false };
            }
            const keep = relationship.kind === 'typing' ? this.partTypeFilter(declaring) : undefined;
            return this.resolveSegments(start, first.names, indexes, this.namedAfter(declaring), 'general', keep).at(-1) ?? { ambiguous: false };
        }
        // A redefinition declared on its own names its redefined feature from its namespace, as its specific.
        if (relationship.kind === 'redefinition' && single && !first.global && !relationship.specific) {
            // KerML 8.2.3.5.1: a feature of a type redefines one of its owner's generals' features.
            const owningType = owner.ownerId === undefined ? undefined : indexes.registry.getElement(owner.ownerId);
            const owningSymbol = owningType && this.symbolOf(owningType, indexes);
            if (owningSymbol && inheritsFeatures(owningSymbol)) {
                return this.resolveRedefinedFeature(owningSymbol, joinQualifiedName(first.names), indexes, declaring);
            }
        }
        return this.resolveChain(declaring, chain, indexes);
    }

    /**
     * The conjugate of the port definition that a conjugated typing's qualifier names (SysML 7.12.3, 8.3.12.3), found
     * among that port definition's own members. No symbol when the qualifier names no port definition, so the typing
     * is resolved as written; ambiguous when the qualifier is an alias for more than one element.
     */
    private conjugateOfPort(names: readonly string[], start: NamespaceScope | undefined, excluding: SysMLSymbol | undefined, indexes: SymbolIndexes): NameResolution {
        const qualifier = names.slice(0, -1);
        if (qualifier.length === 0) return { ambiguous: false };
        const segments = this.resolveSegments(start, qualifier, indexes, excluding, 'general');
        return this.conjugateOf(segments[segments.length - 1]?.symbol, indexes);
    }

    /**
     * The conjugated port definition among the members of `port`; no symbol unless `port` (an alias followed to its
     * element) is a port definition, and ambiguous when that alias is.
     */
    private conjugateOf(element: SysMLSymbol | undefined, indexes: SymbolIndexes): NameResolution {
        const port = element && this.aliasedElementOf(element, indexes);
        if (port?.ambiguous) return port;
        if (port?.symbol?.kind !== SysMLElementKind.PortDef) return { ambiguous: false };
        return { symbol: this.ownedMembersOf(port.symbol, indexes).find(member => member.kind === SysMLElementKind.ConjugatedPortDef), ambiguous: false };
    }

    /**
     * The element an alias is for (KerML 7.2.5.2): its target, the name after `for`, resolved from the namespace owning
     * the alias, followed through aliases for aliases. Its target is resolved as an import's is (SysML 7.5.3), every
     * member of that name counting unless the namespace owns one, so the name of several imported members is ambiguous.
     * No symbol when the target doesn't resolve. Resolution stops, with the `issue`, at an ambiguous target, at an alias
     * still being resolved (KerML 8.2.3.5.1) and after `MAX_ALIASES_FOLLOWED` aliases, those that qualify a target
     * included, but not those a member table or relationship target needed on the way goes through. Any other element is its own.
     */
    aliasedElementOf(element: SysMLSymbol, indexes: SymbolIndexes): AliasResolution {
        if (element.kind !== KerMLElementKind.Alias) return { symbol: element, ambiguous: false };
        const cache = this.cacheOf(indexes);
        const pending = cache.aliasesInProgress;
        if (pending.size === 0) {
            const cached = cache.aliasedElements.get(element.symbolId);
            if (cached) return cached;
            cache.aliasIssue = undefined;
        }
        const followed: SysMLSymbol[] = [];
        let resolution: NameResolution = { symbol: element, ambiguous: false };
        try {
            while (resolution.symbol?.kind === KerMLElementKind.Alias) {
                const alias = resolution.symbol;
                const issue = pending.has(alias.symbolId) ? 'circular'
                    : pending.size - cache.aliasesBefore >= MAX_ALIASES_FOLLOWED ? 'tooDeep' : undefined;
                if (issue) {
                    if (issue === 'circular') this.markIncomplete(cache, pending.get(alias.symbolId)!);
                    cache.aliasIssue ??= issue;
                    resolution = { ambiguous: false };
                    break;
                }
                this.prepareTarget(alias, indexes);
                pending.set(alias.symbolId, cache.inProgress.length);
                followed.push(alias);
                resolution = this.namedByAlias(alias, indexes);
            }
        } finally {
            for (const { symbolId } of followed) pending.delete(symbolId);
            if (pending.size === 0) this.dropIncomplete(cache);
        }
        // Of an alias that qualifies the target of another one, the issue is that other one's.
        let result: AliasResolution = resolution;
        if (resolution.ambiguous) result = { ...resolution, issue: 'ambiguous', ambiguousTarget: followed.at(-1)?.aliasTarget };
        else if (!resolution.symbol && pending.size === 0) result = { ...resolution, issue: cache.aliasIssue };
        // Kept only when no other alias and no member table, from which it may have been computed, was still incomplete.
        if (pending.size === 0 && cache.inProgress.every(key => typeof key === 'string')) cache.aliasedElements.set(element.symbolId, result);
        return result;
    }

    /**
     * Compute the member tables in which the first name of `alias`'s target is looked up, while the alias is not yet
     * pending: an import through the alias, in the namespace owning it, then finds its element. Computed during the
     * lookup of the target, the table would be kept without the members that import brings in.
     */
    private prepareTarget(alias: SysMLSymbol, indexes: SymbolIndexes): void {
        const target = alias.aliasTarget;
        if (!target || target.global || indexes.registry.standardLibrary?.isLibrarySymbol(alias)) return;
        for (const namespace of this.ancestorsOf(this.owningScope(alias, indexes), indexes)) {
            if (this.membersNamed(namespace, target.names[0], indexes)) return;
        }
    }

    /** What the target of `alias` names, itself an alias or not; `alias` itself when its target starts with its own name. */
    private namedByAlias(alias: SysMLSymbol, indexes: SymbolIndexes): NameResolution {
        // A standard library alias is for the element the release resolved it to.
        const library = indexes.registry.standardLibrary;
        const libraryTargetId = library?.isLibrarySymbol(alias) ? library.aliasTargetOf(alias.symbolId) : undefined;
        if (libraryTargetId !== undefined) return { symbol: library!.symbolOf(libraryTargetId), ambiguous: false };
        const target = alias.aliasTarget;
        if (!target) return { ambiguous: false };
        if (!target.global && memberNamesOf(alias).includes(target.names[0])) return { symbol: alias, ambiguous: false };
        const start = target.global ? GLOBAL_NAMESPACE : this.owningScope(alias, indexes);
        return this.resolveSegments(start, target.names, indexes, undefined, 'alias').at(-1) ?? { ambiguous: false };
    }

    /**
     * Resolve a feature chain written in `from`'s declaration (SysML 7.6.6,
     * 8.2.3.5.2): its first qualified name from the namespace owning `from`
     * (or, global, from the global namespace), each later one's first name
     * among the previous feature's features, the rest among that one's members.
     */
    private resolveChain(from: SysMLSymbol, chain: ReferenceChain, indexes: SymbolIndexes): NameResolution {
        const links = this.resolveChainLinks(from, chain, indexes);
        // The chain resolves as far as its first link that does not.
        return links.find(link => !link.symbol) ?? links[links.length - 1] ?? { ambiguous: false };
    }

    /**
     * Each link of a feature chain written in `from`'s declaration, resolved as `resolveChain`
     * resolves the chain, in order: one per feature. For a connector or flow end, `from` is the
     * connector, whose owning namespace is the end reference's local namespace (KerML 8.2.3.5.2);
     * each later link is resolved among the previous feature's public memberships (SysML 7.6.6).
     * A link after one that is unresolved or ambiguous is unresolved, as there is no feature to
     * look its name up in.
     */
    private resolveChainLinks(from: SysMLSymbol, chain: ReferenceChain, indexes: SymbolIndexes): NameResolution[] {
        const [first, ...rest] = chain;
        if (!first) return [];
        const name = joinQualifiedName(first.names);
        const excluding = this.namedAfter(from);
        const links: NameResolution[] = [first.global
            ? this.resolveFrom(GLOBAL_NAMESPACE, name, indexes, excluding)
            : this.resolveFrom(this.owningScope(from, indexes), name, indexes, excluding)];
        for (const link of rest) {
            const previous = links[links.length - 1].symbol;
            const [feature, ...members] = link.names;
            if (!previous || feature === undefined) {
                links.push({ ambiguous: false });
                continue;
            }
            let result = this.resolveFeatureReference(previous, feature, indexes);
            for (const member of members) {
                if (!result.symbol) break;
                result = this.resolveMemberReference(result.symbol, member, indexes);
            }
            links.push(result);
        }
        return links;
    }

    /**
     * The features the links of a feature chain written in `from`'s declaration resolve to
     * (`resolveChainLinks`), by ID: none for a link that is unresolved or ambiguous, never a guess,
     * nor for one resolving to a standard library element, which has no ID. A link naming an alias
     * is the element the alias is for (KerML 7.2.5.2). Each link must resolve to a feature
     * (KerML 7.3.4.6), so one naming another element, such as a definition or a package, is
     * unresolved, as is every link after it.
     */
    resolveChainPath(from: SysMLSymbol, chain: ReferenceChain, indexes: SymbolIndexes): { resolved: boolean; targetId?: string; ambiguous: boolean }[] {
        let broken = false;
        return this.resolveChainLinks(from, chain, indexes).map(link => {
            if (broken) return { resolved: false, ambiguous: false };
            const { symbol, ambiguous } = link.symbol ? this.aliasedElementOf(link.symbol, indexes) : link;
            if (!symbol || !(isUsage(symbol.kind) || isKerMLFeature(symbol.kind))) {
                broken = true;
                return { resolved: false, ambiguous };
            }
            return { resolved: true, targetId: this.scopeOf(symbol, indexes)?.symbolId, ambiguous: false };
        });
    }

    /**
     * The namespaces a name is resolved in from `symbol`, innermost first
     * (SysML 7.5.1, 7.5.5): its owner and the owner's owners, the root namespace
     * of its document, and the global namespace.
     */
    namespaceAncestors(symbol: SysMLSymbol, indexes: SymbolIndexes): NamespaceScope[] {
        return this.ancestorsOf(this.owningScope(symbol, indexes), indexes);
    }

    /**
     * The resolved member table of a namespace: its owned members, for a
     * definition or usage the members it inherits (SysML 7.6.1), then its
     * imported members, transitively (SysML 7.5.3). A namespace given by its
     * symbol or as a scope.
     */
    getResolvedMembers(namespace: SysMLSymbol | NamespaceScope, indexes: SymbolIndexes): MemberTable {
        const scope = namespace === GLOBAL_NAMESPACE || 'ownedElementIds' in namespace
            ? namespace as NamespaceScope
            : this.scopeOf(namespace as SysMLSymbol, indexes);
        return scope ? this.tableOf(scope, indexes) : new Map();
    }

    /**
     * The named elements `namespace` owns (SysML 7.5.2), each once, whichever
     * declaration of it declares them; not those it inherits or imports.
     */
    ownedMembersOf(namespace: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol[] {
        const scope = this.scopeOf(namespace, indexes);
        return (scope?.ownedElementIds ?? [])
            .map(id => this.symbolOf(indexes.registry.getElement(id)!, indexes))
            .filter((member): member is SysMLSymbol => member !== undefined && !isAnonymous(member));
    }

    /**
     * The named elements the namespace owning `symbol` owns, each once, from
     * every document declaring it: a package's or, for a top-level element,
     * the root namespace's, `symbol` among them.
     */
    siblingsOf(symbol: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol[] {
        const element = this.scopeOf(symbol, indexes);
        if (!element) return [symbol];
        const owner = element.ownerId === undefined ? undefined : indexes.registry.getElement(element.ownerId);
        const ids = element.ownerId === undefined ? indexes.registry.getRootIds() : owner?.ownedElementIds ?? [];
        return ids
            .map(id => this.symbolOf(indexes.registry.getElement(id)!, indexes))
            .filter((member): member is SysMLSymbol => member !== undefined && !isAnonymous(member));
    }

    /** The ID of the element owning `symbol` in the registry; `''` for a top-level element, owned by the root namespace. */
    ownerIdOf(symbol: SysMLSymbol, indexes: SymbolIndexes): string {
        return this.scopeOf(symbol, indexes)?.ownerId ?? '';
    }

    /** The registry element a symbol is a declaration of; a package's merged view by its ID. */
    private scopeOf(symbol: SysMLSymbol, indexes: SymbolIndexes): RegistryElement | undefined {
        return indexes.registry.elementOf(symbol) ?? indexes.registry.getElement(symbol.symbolId);
    }

    /** The registry element owning `symbol`; none for a top-level element. */
    private owningScope(symbol: SysMLSymbol, indexes: SymbolIndexes): RegistryElement | undefined {
        const ownerId = this.scopeOf(symbol, indexes)?.ownerId;
        if (ownerId !== undefined) return indexes.registry.getElement(ownerId);
        const owner = ownerOf(symbol, indexes);
        return owner && this.scopeOf(owner, indexes);
    }

    /**
     * The symbol standing for `element` in results: for a package, the symbol
     * table's view of all its declarations (by its ID), else its declaration.
     */
    private symbolOf(element: RegistryElement, indexes: SymbolIndexes): SysMLSymbol | undefined {
        const declarations = indexes.registry.symbolsOf(element);
        if (element.kind === KerMLElementKind.Package) {
            const merged = indexes.byId.get(element.symbolId);
            if (merged) return merged;
        }
        return declarations[0];
    }

    /**
     * The cache holding `scope`'s member table: the process's for a standard library namespace,
     * whose table reads library elements only, else `indexes`'. Also `indexes`' for the registry of a library
     * document, whose own elements stand in for the library's (`ElementRegistry.sharesStandardLibrary`).
     */
    private tableCacheOf(scope: NamespaceScope, indexes: SymbolIndexes): ResolverCache {
        const library = indexes.registry.standardLibrary;
        if (!library || !indexes.registry.sharesStandardLibrary || !isElementScope(scope) || !indexes.registry.isStandardLibraryElement(scope)) return this.cacheOf(indexes);
        let cache = libraryCaches.get(library);
        if (!cache) {
            cache = { tables: new Map(), ownedOnly: new Set(), targets: new Map(), inProgress: [], sources: new Map(), dependents: new Map(), standaloneBySpecific: new Map() };
            libraryCaches.set(library, cache);
        }
        return cache;
    }

    /** The cache of `indexes`, created on first use. */
    private cacheOf(indexes: SymbolIndexes): WorkspaceCache {
        let cache = this.cacheByIndexes.get(indexes);
        if (!cache) {
            cache = { tables: new Map(), ownedOnly: new Set(), targets: new Map(), aliasedElements: new Map(), aliasesInProgress: new Map(), incomplete: new Set(), aliasesBefore: 0, inProgress: [], sources: new Map(), dependents: new Map(), standaloneBySpecific: new Map() };
            this.cacheByIndexes.set(indexes, cache);
            this.indexStandalone(cache, indexes);
        }
        return cache;
    }

    /**
     * Index the relationships declared on their own by the element their
     * specific resolves to, so `allGeneralsOf` finds a type's generals among
     * them (KerML 8.3.3.1.8: a Specialization's `specific`), and a type's
     * inherited members leave out the features a redefinition declared on its
     * own redefines (`addInheritedMembers`). A specific may resolve
     * differently once others are indexed (a qualified specific naming a
     * feature its qualifier inherits unless such a redefinition removes it), so the
     * specifics are resolved again with the index of the pass before, until a
     * pass changes nothing. After
     * each pass everything computed meanwhile is dropped. A specific whose
     * resolution changes the index it is resolved with can alternate between
     * passes: when a state of the index comes back, each specific that differs
     * among the states since is ambiguous, and the others keep their element.
     */
    private indexStandalone(cache: WorkspaceCache, indexes: SymbolIndexes): void {
        const relationships = indexes.registry.standaloneRelationships();
        if (relationships.length === 0) return;
        const stateKey = (resolutions: TargetResolution[]) => resolutions.map(r => r.targetId ?? '').join('\n');
        const states: TargetResolution[][] = [];
        const stateIndex = new Map<string, number>();
        let settled: TargetResolution[] | undefined;
        // Bounded, as a last resort: the states then compared are all those of the passes made.
        for (let pass = 0; pass <= relationships.length && !settled; pass++) {
            const resolutions = relationships.map(relationship => this.resolveSpecific(relationship, indexes));
            const key = stateKey(resolutions);
            const seen = stateIndex.get(key);
            if (seen !== undefined) settled = agreed(states.slice(seen));
            else {
                stateIndex.set(key, states.length);
                states.push(resolutions);
                this.installStandalone(cache, relationships, resolutions);
            }
        }
        settled ??= agreed(states);
        this.installStandalone(cache, relationships, settled);
        cache.specifics = new Map(relationships.map((relationship, i) => [relationship.symbolId, settled![i]]));
    }

    /** Make `resolutions`, the specifics of `relationships` in order, the index, dropping everything computed with the previous one. */
    private installStandalone(cache: WorkspaceCache, relationships: RegistryRelationship[], resolutions: TargetResolution[]): void {
        const bySpecific = new Map<string, RegistryRelationship[]>();
        relationships.forEach((relationship, i) => {
            const specificId = resolutions[i].targetId;
            if (specificId === undefined) return;
            let list = bySpecific.get(specificId);
            if (!list) bySpecific.set(specificId, list = []);
            list.push(relationship);
        });
        cache.tables.clear();
        cache.ownedOnly.clear();
        cache.targets.clear();
        cache.aliasedElements.clear();
        cache.incomplete.clear();
        cache.sources.clear();
        cache.dependents.clear();
        cache.standaloneBySpecific = bySpecific;
    }

    /**
     * The relationships declared on their own whose specific is `type`
     * (KerML 8.2.4.1.2, 8.2.4.2.2, 8.2.4.3), by its element's ID.
     */
    standaloneOf(type: SysMLSymbol, indexes: SymbolIndexes): RegistryRelationship[] {
        const element = this.scopeOf(type, indexes);
        return element ? this.standaloneOfElement(element, indexes) : [];
    }

    /**
     * The relationships declared on their own whose specific is `element`: a standard library
     * element's are the library's own (`StandardLibrary.standaloneOf`), a workspace element's the
     * workspace's. A workspace relationship with a library specific gives the library element no
     * general: the library resolves as its own model.
     */
    private standaloneOfElement(element: RegistryElement, indexes: SymbolIndexes): RegistryRelationship[] {
        const { registry } = indexes;
        if (registry.isStandardLibraryElement(element)) return [...registry.standardLibrary!.standaloneOf(element.symbolId)];
        return this.cacheOf(indexes).standaloneBySpecific.get(element.symbolId) ?? [];
    }

    /** Start computing `key`. */
    private begin(cache: ResolverCache, key: CacheKey): void {
        cache.inProgress.push(key);
    }

    /**
     * Done computing `key`: drop the provisional results computed from it, so
     * the next read computes them again from its complete result.
     */
    private end(cache: ResolverCache, key: CacheKey): void {
        cache.inProgress.pop();
        for (const dependent of cache.dependents.get(key) ?? []) {
            this.drop(cache, dependent);
        }
        cache.dependents.delete(key);
    }

    /** Drop the result `key`, so the next read computes it again. */
    private drop(cache: ResolverCache, key: CacheKey): void {
        if (typeof key === 'string') cache.targets.delete(key);
        else {
            // delete both, as a mark left without its table would make the next table lack the members the namespace owns.
            cache.tables.delete(key);
            cache.ownedOnly.delete(key);
        }
        cache.sources.delete(key);
    }

    /**
     * Start computing a table or target: the aliases it goes through count for their own chains, not for that of an
     * alias being resolved, and have issues of their own. Returns what to call when it is done.
     */
    private beginAliases(cache: WorkspaceCache): () => void {
        const { aliasIssue, aliasesBefore } = cache;
        cache.aliasesBefore = cache.aliasesInProgress.size;
        return () => {
            cache.aliasIssue = aliasIssue;
            cache.aliasesBefore = aliasesBefore;
        };
    }

    /** Record that the results in progress from index `first` on lack the element of an alias in progress. */
    private markIncomplete(cache: WorkspaceCache, first: number): void {
        for (const key of cache.inProgress.slice(first)) cache.incomplete.add(key);
    }

    /** Record that `key` was read: what is computed from an incomplete result is incomplete too. */
    private noteIncompleteRead(cache: WorkspaceCache, key: CacheKey): void {
        if (!cache.incomplete.has(key)) return;
        const [outermost] = cache.aliasesInProgress.values();
        this.markIncomplete(cache, outermost);
    }

    /**
     * No alias is in progress any more: drop the results computed without the element of one. Only now, not at the end
     * of each alias, as computing them again within one another takes exponential time.
     */
    private dropIncomplete(cache: WorkspaceCache): void {
        for (const key of cache.incomplete) this.drop(cache, key);
        cache.incomplete.clear();
    }

    /**
     * Record that `key`'s members are copied: if it, or a provisional table it
     * was computed from, is still in progress, everything computed since
     * started from it is provisional on it.
     */
    private noteRead(cache: ResolverCache, key: CacheKey): void {
        const pending = cache.inProgress.includes(key) ? [key] : [...cache.sources.get(key) ?? []];
        for (const source of pending) {
            const index = cache.inProgress.indexOf(source);
            if (index === -1) continue;
            for (const reader of cache.inProgress.slice(index + 1)) {
                let dependents = cache.dependents.get(source);
                if (!dependents) cache.dependents.set(source, dependents = new Set());
                dependents.add(reader);
                let sources = cache.sources.get(reader);
                if (!sources) cache.sources.set(reader, sources = new Set());
                sources.add(source);
            }
        }
    }

    /** The usage named after the reference it is declared with (`perform a`), which that reference never resolves to. */
    private namedAfter(symbol: SysMLSymbol): SysMLSymbol | undefined {
        return symbol.namingReference !== undefined ? symbol : undefined;
    }

    /**
     * The namespaces a name is resolved in, from `start` outward (KerML
     * 8.2.3.5.4): `start` and its owners, then the root namespace of the
     * workspace, the global namespace, last.
     */
    private ancestorsOf(start: NamespaceScope | undefined, indexes: SymbolIndexes): NamespaceScope[] {
        const ancestors: NamespaceScope[] = [];
        let current: NamespaceScope | undefined = start;
        let guard = 0;
        while (current && isElementScope(current) && guard++ < MAX_NAMESPACE_NESTING_DEPTH && !ancestors.includes(current)) {
            ancestors.push(current);
            current = current.ownerId === undefined ? undefined : indexes.registry.getElement(current.ownerId);
        }
        ancestors.push(GLOBAL_NAMESPACE);
        return ancestors;
    }

    /**
     * Resolve a (possibly qualified) name from namespace `start` (none: the root
     * namespace of `uri`) to one element (`resolveAll`): a name found for more
     * than one, through distinguishable qualifiers, is ambiguous.
     */
    private resolveFrom(start: NamespaceScope | undefined, name: string, indexes: SymbolIndexes, excluding?: SysMLSymbol): NameResolution {
        const { symbols, ambiguous } = this.resolveAll(start, name, indexes, excluding, false);
        if (ambiguous || symbols.length > 1) return { ambiguous: true };
        return { symbol: symbols[0], ambiguous: false };
    }

    /**
     * Resolve a (possibly qualified) name from namespace `start` (none: the root
     * namespace of `uri`): its first segment in the innermost namespace having a
     * member of that name (SysML 7.5.1, 7.5.5), each later one among the visible
     * members of what the one before it resolves to. A qualifying segment naming
     * several distinguishable members (a package and a definition, KerML
     * 8.3.2.4.3) qualifies through each of them; the last segment gives each
     * qualifier's first member of its name, or with `all` every one of them.
     */
    private resolveAll(
        start: NamespaceScope | undefined, name: string, indexes: SymbolIndexes,
        excluding: SysMLSymbol | undefined, all: boolean,
    ): { symbols: SysMLSymbol[]; ambiguous: boolean } {
        const { steps, ambiguous } = this.resolvePath(start, splitQualifiedName(name), indexes, excluding, all);
        return { symbols: steps.map(step => step.symbol), ambiguous };
    }

    /**
     * `resolveAll` by the name's segments, each result with the path it was
     * reached through; and, by segment, what the name resolved to up to it,
     * for a name whose later segment doesn't resolve. With `preferOwned`, the
     * last segment gives the members the namespace owns, if any, before the
     * others of that name.
     */
    private resolvePath(
        start: NamespaceScope | undefined, names: readonly string[], indexes: SymbolIndexes,
        excluding: SysMLSymbol | undefined, all: boolean, preferOwned = false,
    ): { steps: PathStep[]; ambiguous: boolean; reached: SysMLSymbol[][] } {
        const [first, ...rest] = names;
        const ancestors = this.ancestorsOf(start, indexes);
        const reached: SysMLSymbol[][] = [];
        const unresolved = { steps: [], ambiguous: false, reached };
        if (first === undefined) return unresolved;

        let current: PathStep[] = [];
        for (const ancestor of ancestors) {
            const members = this.membersNamed(ancestor, first, indexes);
            const found = excluding ? members?.filter(member => member.symbol !== excluding) : members;
            const candidates = found && withoutShadowedPayload(found);
            if (candidates && candidates.length > 0) {
                // Ambiguous among all the namespace's members of that name, the excluded one
                // included: two indistinguishable members leave the name unresolved there.
                if (this.isAmbiguous(members!, indexes)) return { steps: [], ambiguous: true, reached };
                const named = preferOwned && rest.length === 0 ? this.ownedOrAll(candidates, ancestor, indexes) : candidates;
                current = (rest.length > 0 || all ? named : [named[0]]).map(c => ({ symbol: c.symbol }));
                break;
            }
        }
        if (current.length === 0) return unresolved;
        reached.push(current.map(step => step.symbol));

        // A later segment is a member of the namespace the one before it resolved to, visible
        // from `start`: public, or private or protected to a reference from within that
        // namespace, protected also from a specialization of it (SysML 7.5.3).
        for (const [index, segment] of rest.entries()) {
            const last = index === rest.length - 1;
            const next: PathStep[] = [];
            for (const step of current) {
                // A qualifier that is an alias is the element the alias is for (KerML 7.2.5.2, 8.2.3.5.1).
                const owner = this.aliasedElementOf(step.symbol, indexes).symbol;
                if (!owner) continue;
                const ownerScope = this.scopeOf(owner, indexes);
                const members = ownerScope && this.membersNamed(ownerScope, segment, indexes);
                if (!members) continue;
                if (this.isAmbiguous(members, indexes)) return { steps: [], ambiguous: true, reached };
                const visible = withoutShadowedPayload(members.filter(m => m.visibility === 'public'
                    || ancestors.includes(ownerScope!)
                    || (m.visibility === 'protected' && this.isProtectedVisibleFrom(ancestors, owner, indexes))));
                const named = last && preferOwned ? this.ownedOrAll(visible, ownerScope!, indexes) : visible;
                for (const member of last && !all ? named.slice(0, 1) : named) {
                    if (!next.some(other => other.symbol === member.symbol)) next.push({ symbol: member.symbol, via: step });
                }
            }
            current = next;
            if (current.length === 0) return unresolved;
            reached.push(current.map(step => step.symbol));
        }
        return { steps: current, ambiguous: false, reached };
    }

    /**
     * Those of `members`, the members of `scope` by one name, that it owns, or all of them when it owns none: a feature
     * may redefine the inherited one of its name without saying so, such as a parameter (KerML 8.3.3.3.4, SysML 7.17.2).
     */
    private ownedOrAll(members: ResolvedMember[], scope: NamespaceScope, indexes: SymbolIndexes): ResolvedMember[] {
        if (members.length < 2 || !isElementScope(scope)) return members;
        const owned = members.filter(member => this.ownerIdOf(member.symbol, indexes) === scope.symbolId);
        return owned.length > 0 ? owned : members;
    }

    /**
     * Resolve qualified name `names` from `start` (none: the root namespace)
     * to one element, by segment: each segment's element the one the name's
     * result is reached through. A `reference` as `resolveFrom` does; the
     * `general` of a typing or specialization a type, never a package (KerML
     * 8.3.3.1.8 `general : Type`); an `import` target as `applyImport` does,
     * through each qualifier, and an `alias` target likewise, an owned member
     * before others of its name. More than one result is ambiguous.
     */
    private resolveSegments(
        start: NamespaceScope | undefined, names: readonly string[], indexes: SymbolIndexes,
        excluding: SysMLSymbol | undefined, mode: ResolutionMode, keep?: (symbol: SysMLSymbol) => boolean,
    ): NameResolution[] {
        const { steps, ambiguous, reached } = this.resolvePath(start, names, indexes, excluding, mode !== 'reference', mode === 'alias');
        if (ambiguous) return names.map(() => ({ ambiguous: true }));
        const found = mode === 'general' ? steps.filter(step => step.symbol.kind !== KerMLElementKind.Package) : steps;
        // Several found types may be narrowed by a kind filter; what is left must be one.
        const results = keep && found.length > 1 ? found.filter(step => keep(step.symbol)) : found;
        if (results.length > 1) return names.map(() => ({ ambiguous: true }));
        const segments: NameResolution[] = names.map((_, index) =>
            // Unresolved: each qualifier still the one element the name resolved to up to it, if one.
            ({ symbol: reached[index]?.length === 1 ? reached[index][0] : undefined, ambiguous: false }));
        if (results.length === 1) {
            let step: PathStep | undefined = results[0];
            for (let index = names.length - 1; index >= 0 && step; index--, step = step.via) segments[index] = { symbol: step.symbol, ambiguous: false };
        } else {
            segments[names.length - 1] = { ambiguous: false };
        }
        return segments;
    }

    /**
     * Resolve the qualified name `names` written in `namespace` (none: at the
     * top level), each segment to the element the name is reached through, as
     * `resolveReferenceIn` does, or, for the general of a typing or
     * specialization and for an import's target, as `resolveTarget` does, or,
     * for an alias's, as `aliasedElementOf` does.
     * `excluding` as there.
     */
    resolveSegmentsIn(
        namespace: SysMLSymbol | undefined, names: readonly string[], indexes: SymbolIndexes,
        excluding: SysMLSymbol | undefined, mode: ResolutionMode,
    ): NameResolution[] {
        const scope = namespace ? this.scopeOf(namespace, indexes) : undefined;
        return this.resolveSegments(scope, names, indexes, excluding, mode);
    }

    /**
     * The types a typing of `declaring` by the name `names` finds, before any kind filter: the
     * types the name reaches from the namespace owning `declaring`, a package excluded. More than
     * one is an ambiguous type, reported whether or not the filter then resolves it.
     */
    typeCandidates(declaring: SysMLSymbol, names: readonly string[], indexes: SymbolIndexes): SysMLSymbol[] {
        const { steps } = this.resolvePath(this.owningScope(declaring, indexes), names, indexes, this.namedAfter(declaring), true);
        return steps.map(step => step.symbol).filter(symbol => symbol.kind !== KerMLElementKind.Package);
    }

    /**
     * The kind filter of a typing by a part usage: its item definitions include a part definition
     * (SysML 8.3.11.3), so among several found types only part definitions can be its type.
     * None for other usages.
     */
    private partTypeFilter(declaring: SysMLSymbol): ((symbol: SysMLSymbol) => boolean) | undefined {
        return conformsTo(declaring.kind, SysMLElementKind.PartUsage) ? symbol => conformsTo(symbol.kind, SysMLElementKind.PartDef) : undefined;
    }

    /**
     * Whether a name can't be resolved to one of `candidates`, the members of
     * one namespace by that name: two of them are owned by the same element and
     * of indistinguishable kinds, so indistinguishable there (KerML 8.3.2.4.3),
     * whether the name is either one's
     * name or short name (SysML 7.2.2), and whether this namespace owns them
     * or inherits or imports them from that one.
     */
    private isAmbiguous(candidates: ResolvedMember[], indexes: SymbolIndexes): boolean {
        const members: { symbol: SysMLSymbol; element: RegistryElement }[] = [];
        // A flow's payload that a body member of the flow shadows is not a clash with it (SysML 8.2.2.16).
        for (const { symbol } of withoutShadowedPayload(candidates)) {
            const element = this.scopeOf(symbol, indexes);
            if (!element || element.kind === KerMLElementKind.Package) continue;
            members.push({ symbol, element });
        }
        // Top-level elements, of every document, are owned by the one root namespace (`ownerId` undefined).
        return members.some((member, index) => members.slice(index + 1).some(other => other.symbol !== member.symbol
            && other.element.ownerId === member.element.ownerId
            && clashOf(
                { kind: member.element.kind, pending: isPendingName(member.symbol) },
                { kind: other.element.kind, pending: isPendingName(other.symbol) },
            )));
    }

    /**
     * SysML 7.5.3's protected visibility: a protected member of a type `owner`
     * (KerML 8.3.3.1) is visible from a namespace among `ancestors` that
     * specializes it.
     */
    private isProtectedVisibleFrom(ancestors: readonly NamespaceScope[], owner: SysMLSymbol, indexes: SymbolIndexes): boolean {
        if (!isType(owner.kind)) return false;
        for (const ancestor of ancestors) {
            const candidate = isElementScope(ancestor) ? this.symbolOf(ancestor, indexes) : undefined;
            if (candidate && this.isSpecializationOf(candidate, owner, indexes)) return true;
        }
        return false;
    }

    /**
     * Whether `candidate` transitively specializes `owner`, through its
     * generals (SysML 7.6, `generalsOf`). Fails closed on a re-entrant check
     * of the same pair.
     */
    private isSpecializationOf(candidate: SysMLSymbol, owner: SysMLSymbol, indexes: SymbolIndexes): boolean {
        const ownersInProgress = this.specializationChecksInProgress.get(candidate) ?? new Set<SysMLSymbol>();
        if (ownersInProgress.has(owner)) return false;
        ownersInProgress.add(owner);
        this.specializationChecksInProgress.set(candidate, ownersInProgress);
        const ownerScope = this.scopeOf(owner, indexes);
        try {
            const visited = new Set<SysMLSymbol>([candidate]);
            let frontier = [candidate];
            let guard = 0;
            while (frontier.length > 0 && guard++ < MAX_SPECIALIZATION_CHAIN_DEPTH) {
                const next: SysMLSymbol[] = [];
                for (const symbol of frontier) {
                    for (const supertype of this.generalsOf(symbol, indexes)) {
                        if (supertype === owner || (ownerScope !== undefined && this.scopeOf(supertype, indexes) === ownerScope)) return true;
                        if (!visited.has(supertype)) {
                            visited.add(supertype);
                            next.push(supertype);
                        }
                    }
                }
                frontier = next;
            }
            return false;
        } finally {
            ownersInProgress.delete(owner);
            if (ownersInProgress.size === 0) this.specializationChecksInProgress.delete(candidate);
        }
    }

    /**
     * The member table of `scope`, computed once per `indexes`: owned members,
     * then for a definition or usage its inherited ones, then imported ones; a
     * root namespace has its document's top-level elements, the global
     * namespace every document's.
     */
    private tableOf(scope: NamespaceScope, indexes: SymbolIndexes, copying = false): MemberTable {
        const cache = this.tableCacheOf(scope, indexes);
        const cached = cache.tables.get(scope);
        if (cached && !cache.ownedOnly.has(scope)) {
            if (copying) this.noteRead(cache, scope);
            this.noteIncompleteRead(this.cacheOf(indexes), scope);
            return cached;
        }
        // Created, if need be, before the table is begun: it resolves names itself (`indexStandalone`).
        const workspace = this.cacheOf(indexes);
        // Cached before inheritance and imports, so a namespace reached again while its table is
        // computed sees what it has so far and a cycle ends (KerML 8.2.3.5.1); a table that
        // copied its members then (`copying`: imported or inherited them) is provisional, and
        // computed again once this one is done.
        const members: MemberTable = cached ?? new Map();
        cache.tables.set(scope, members);
        this.begin(cache, scope);
        const endAliases = this.beginAliases(workspace);
        try {
            if (!cache.ownedOnly.delete(scope)) this.addOwnedMembers(scope, members, indexes);
            this.fillTable(scope, members, indexes);
        } finally {
            endAliases();
            this.end(cache, scope);
        }
        return members;
    }

    /**
     * The members of `scope` named `name`. One that a package owns hides every imported one of its name (KerML 7.2.5.4),
     * so its imports, which may need this very lookup, are resolved only for another name.
     */
    private membersNamed(scope: NamespaceScope, name: string, indexes: SymbolIndexes): ResolvedMember[] | undefined {
        const cache = this.tableCacheOf(scope, indexes);
        const owner = isElementScope(scope) ? this.symbolOf(scope, indexes) : undefined;
        if (owner && inheritsFeatures(owner)) return this.tableOf(scope, indexes).get(name);
        let members = cache.tables.get(scope);
        if (!members) {
            members = new Map();
            this.addOwnedMembers(scope, members, indexes);
            cache.tables.set(scope, members);
            cache.ownedOnly.add(scope);
        }
        if (cache.ownedOnly.has(scope)) {
            const owned = members.get(name);
            // A private member may be imported publicly by its own namespace too.
            if (owned && hidesImported(owned) && owned.every(member => member.visibility === 'public')) return owned;
        }
        return this.tableOf(scope, indexes).get(name);
    }

    /** Add the members `scope` owns to its member table: a namespace's, or the top-level elements of the global one. */
    private addOwnedMembers(scope: NamespaceScope, members: MemberTable, indexes: SymbolIndexes): void {
        const addOwned = (element: RegistryElement) => {
            const owned = this.symbolOf(element, indexes);
            if (!owned || isAnonymous(owned)) return;
            for (const name of memberNamesOf(owned)) addMemberTo(members, name, { symbol: owned, visibility: owned.visibility ?? 'public' });
        };
        if (!isElementScope(scope)) {
            for (const id of indexes.registry.getRootIds()) addOwned(indexes.registry.getElement(id)!);
            // KerML 8.2.3.5.4: the standard library's top-level packages are in the global namespace too, each
            // hidden by a workspace top-level element of its name. Added before the imports, which resolve their
            // targets in this namespace and which they hide as any top-level element does.
            const library = indexes.registry.standardLibrary;
            for (const id of library?.getRootIds() ?? []) {
                const root = library!.symbolOf(id);
                if (root && !isAnonymous(root) && memberNamesOf(root).every(name => !members.has(name))) addOwned(library!.getElement(id)!);
            }
            return;
        }
        // A flow's payload comes after the other members of its name, as it is numbered after them.
        const elements = scope.ownedElementIds.map(id => indexes.registry.getElement(id)!);
        for (const element of elements) if (!isPayloadFeature(element.kind)) addOwned(element);
        for (const element of elements) if (isPayloadFeature(element.kind)) addOwned(element);
    }

    /** Add to the member table of `scope`, which has the members it owns, those it inherits and imports (`tableOf`). */
    private fillTable(scope: NamespaceScope, members: MemberTable, indexes: SymbolIndexes): void {
        const addMember = (name: string, entry: ResolvedMember) => addMemberTo(members, name, entry);

        if (!isElementScope(scope)) {
            // Every document's top-level imports are memberships of the one root namespace,
            // visible within all its top-level elements (SysML 7.5.5).
            // SysML 7.5.4: an import's filter conditions select the memberships it imports. The
            // root namespace isn't a package, so it has no filter of its own.
            // KerML 7.2.5.4: a top-level element of any document hides an imported member of its name.
            const importRoot = unlessHidden(members, addMember);
            for (const imp of indexes.registry.getAllRootImports()) this.applyImport(imp, scope, indexes, filtered(importRoot, imp.filter));
            return;
        }

        const payloads = scope.ownedElementIds.map(id => indexes.registry.getElement(id)!).filter(element => isPayloadFeature(element.kind));
        const owner = this.symbolOf(scope, indexes);
        // A conjugated port definition inherits the features of its original, as a type does (SysML 8.3.12.2).
        if (owner && inheritsFeatures(owner)) this.addInheritedMembers(owner, scope, indexes, addMember);
        // KerML 7.2.5.4: the names of the memberships of a namespace are distinct, inherited ones included, so
        // a flow's payload leaves no inherited member of its name in the flow (a typing and a subsetting agree).
        for (const payload of payloads) {
            const symbol = this.symbolOf(payload, indexes);
            if (!symbol || isAnonymous(symbol)) continue;
            for (const name of memberNamesOf(symbol)) {
                const list = members.get(name);
                if (list) members.set(name, list.filter(entry => entry.symbol.parentId === scope.symbolId));
            }
        }
        // An owned or inherited membership hides an imported one of the same name (KerML 7.2.5.4,
        // 7.3.2.1). Imports of every declaration, each resolved from the document declaring it;
        // SysML 7.5.4: a package's `filter` applies to every import of that package.
        const importing = unlessHidden(members, addMember);
        const declarations = indexes.registry.symbolsOf(scope);
        const packageFilter = combineFilters(declarations.flatMap(d => d.filterConditions ?? []));
        for (const declaration of declarations) {
            for (const imp of declaration.importTargets ?? []) {
                const effectiveFilter = combineFilters([packageFilter, imp.filter].filter((f): f is FilterExpr => f !== undefined));
                this.applyImport(imp, scope, indexes, filtered(importing, effectiveFilter));
            }
        }
    }

    /**
     * Fold the memberships `type` inherits into `addMember` (KerML 7.3.2.1,
     * 8.3.3.1.10 `Type::inheritedMemberships`): the public and protected
     * memberships of the types it specializes, without the features redefined
     * there, by another inherited feature or by a feature `type` owns. A
     * feature `type` owns redefines a feature by its own redefinitions and by
     * those declared on their own (`removeRedefinedFeatures` reads
     * `ownedFeature.redefinition`, the opposite end of
     * `Redefinition::redefiningFeature`: every redefinition of the feature, 8.3.3.3.8);
     * an inherited feature's redefined features are its own redefinitions'
     * only (`allRedefinedFeatures` reads `ownedRedefinition`).
     */
    private addInheritedMembers(type: SysMLSymbol, scope: RegistryElement, indexes: SymbolIndexes, addMember: (name: string, entry: ResolvedMember) => void): void {
        const inheritable: [string, ResolvedMember][] = [];
        const redefinedByInherited = new Set<SysMLSymbol>();
        // A workspace type is a member of no library namespace, so a library general's inheritable members are the
        // same for each workspace type.
        const shared = !indexes.registry.standardLibrary?.isLibrarySymbol(type);
        for (const general of this.generalsOf(type, indexes)) {
            const generalScope = this.scopeOf(general, indexes);
            if (!generalScope) continue;
            const generalInheritable: SysMLSymbol[] = [];
            for (const [name, entries] of this.tableOf(generalScope, indexes, true)) {
                for (const entry of entries) {
                    if (entry.visibility !== 'private' && entry.symbol !== type) {
                        inheritable.push([name, { symbol: entry.symbol, visibility: entry.visibility }]);
                        generalInheritable.push(entry.symbol);
                    }
                }
            }
            for (const feature of this.redefinedByMembersOf(generalScope, generalInheritable, shared, indexes)) redefinedByInherited.add(feature);
        }
        const ownedSymbols = scope.ownedElementIds
            .map(id => this.symbolOf(indexes.registry.getElement(id)!, indexes))
            .filter((owned): owned is SysMLSymbol => owned !== undefined);
        const redefinedByOwned = new Set(ownedSymbols
            .flatMap(owned => [
                ...this.ownRedefinedFeaturesOf(owned, type, indexes),
                ...this.standaloneOf(owned, indexes).filter(relationship => relationship.kind === 'redefinition')
                    .map(relationship => this.targetSymbolOf(relationship, indexes)),
            ])
            .filter((feature): feature is SysMLSymbol => feature !== undefined));
        for (const [name, entry] of inheritable) {
            // An alias is a membership of the feature it is for, so it goes with that feature (KerML 8.3.3.1.10).
            const member = this.aliasedElementOf(entry.symbol, indexes).symbol ?? entry.symbol;
            if (redefinedByInherited.has(member)) continue;
            if ([...this.allRedefinedFeaturesOf(member, indexes)].some(feature => redefinedByOwned.has(feature))) continue;
            addMember(name, entry);
        }
    }

    /**
     * The types `type` specializes through its own specializations, each once
     * (SysML 7.6.1; KerML 8.3.3.1.10 `supertypes`, from `ownedSpecialization`):
     * the targets of the specializations its own declarations parse to
     * (typing, subclassification, subsetting, redefinition, `resolveTarget`),
     * and the feature a shorthand's reference subsetting (`perform a`) refers
     * to (SysML 7.17.6, 7.9.5). `type` itself when it specializes itself, as
     * KerML 8.2.3.5.1 allows circular specialization. These are the types
     * `type` inherits from (KerML 7.3.2.3) and resolves its own redefinitions
     * through (8.2.3.5.1). A relationship declared on its own is owned by its
     * namespace, not by its specific, so it is left out; `allGeneralsOf`
     * includes it.
     */
    generalsOf(type: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol[] {
        return this.generalsThrough(type, indexes, false);
    }

    /**
     * The types `type` specializes, each once: those of `generalsOf`, and the
     * generals of the relationships declared on their own whose specific is
     * `type` (KerML 8.2.4.1.2, 8.2.4.2.2, 8.2.4.3), which relate the two types
     * without making `type` inherit (KerML 8.3.3.1.8 `Specialization`).
     */
    allGeneralsOf(type: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol[] {
        return this.generalsThrough(type, indexes, true);
    }

    /** The generals of `type` through its own specializations, and with `standalone` also through those declared on their own. */
    private generalsThrough(type: SysMLSymbol, indexes: SymbolIndexes, standalone: boolean): SysMLSymbol[] {
        const generals: (SysMLSymbol | undefined)[] = this.specializationsOf(type, indexes, standalone)
            .map(relationship => this.targetSymbolOf(relationship, indexes));
        if (type.namingReference !== undefined && !type.namedByRedefinition) generals.push(this.resolveNamingFeature(type, indexes));
        return [...new Set(generals.filter((general): general is SysMLSymbol => general !== undefined))];
    }

    /** The specializations of `type`: its own, and with `standalone` also those declared on their own. */
    private specializationsOf(type: SysMLSymbol, indexes: SymbolIndexes, standalone: boolean): RegistryRelationship[] {
        const element = this.scopeOf(type, indexes);
        const declaredOnTheirOwn = standalone && element ? this.standaloneOfElement(element, indexes) : [];
        const owned = (element?.ownedRelationshipIds ?? []).map(id => indexes.registry.getRelationship(id))
            .filter(relationship => relationship?.specific === undefined);
        return [...owned, ...declaredOnTheirOwn]
            .filter((relationship): relationship is RegistryRelationship => relationship !== undefined && relationship.kind !== 'import');
    }

    /**
     * Whether a specialization `type` declares names more than one element (`resolveTarget`). `generalsOf` leaves
     * such a general out, so a consumer that must not guess among them asks this first.
     */
    hasAmbiguousGeneral(type: SysMLSymbol, indexes: SymbolIndexes): boolean {
        return this.specializationsOf(type, indexes, false).some(relationship => this.resolveTarget(relationship, indexes).ambiguous);
    }

    /**
     * The feature `symbol`'s `namingReference` refers to: resolved from the
     * namespace owning `symbol` (KerML 8.2.3.5.2), never to `symbol` itself; or,
     * for a redefinition, the target of that redefinition (`resolveTarget`,
     * 8.2.3.5.1), an alias's member element for an alias (7.2.5.2). Only there
     * can it be `symbol` itself: when its owner specializes itself, `symbol` is
     * one of that general's features. Through a feature chain, each feature
     * after the first is one of the one before it.
     */
    resolveNamingFeature(symbol: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol | undefined {
        const owner = ownerOf(symbol, indexes);
        const [path] = scanFeaturePaths(symbol.namingReference ?? '');
        if (!path) return undefined;
        const [first, ...chain] = path.qualifiedNames;
        // A redefined feature is the target of the redefinition itself (KerML 8.2.3.5.1); the features of a
        // redefined chain are resolved as any reference, from the owner.
        const redefinition = symbol.namedByRedefinition && chain.length === 0
            ? symbol.ownedSpecializations?.find(s => s.kind === 'redefinition')
            : undefined;
        const relationship = redefinition && indexes.registry.relationshipOf(redefinition);
        let feature = symbol.namedByRedefinition && chain.length === 0
            ? relationship && this.targetSymbolOf(relationship, indexes)
            : this.resolveReferenceIn(owner, first.name, indexes, symbol).symbol;
        for (const qualified of chain) {
            const [member, ...rest] = qualified.segments;
            feature = feature && this.resolveFeatureReference(feature, member.name, indexes).symbol;
            for (const segment of rest) feature = feature && this.resolveMemberReference(feature, segment.name, indexes).symbol;
        }
        return feature;
    }

    /**
     * Resolve the feature named `name` that a feature of `owningType`
     * redefines (KerML 8.2.3.5.1): the basic resolution of `name` with each
     * type `owningType` specializes in turn as the local namespace, until one
     * resolves -- not `owningType` itself, whose inherited members leave out
     * the features its own features redefine. A portion (SysML 8.3.9.4: it
     * represents portions of the featuring instance of its owningType) that
     * resolves nothing through its generals resolves through those of that
     * featuring instance, then from its members, as a nested portion's
     * redefinitions do in the release examples (`snapshot :>> start { :>> elapseTime = 0 [s]; }`
     * in a timeslice of a part def that declares `elapseTime`). Last, the
     * global namespace, where the search outward from every general ends
     * (8.2.3.5.4): also from a general given only implicitly, as every type
     * specializes `Base::Anything` (8.3.3.1.10 `checkTypeSpecialization`).
     * Never `redefining`, the redefining feature: a type that specializes
     * itself has it among its generals' features.
     */
    resolveRedefinedFeature(owningType: SysMLSymbol, name: string, indexes: SymbolIndexes, redefining?: SysMLSymbol): NameResolution {
        const resolution = this.resolveFromGenerals(owningType, name, indexes, redefining);
        return resolution.symbol || resolution.ambiguous ? resolution : this.resolveFrom(GLOBAL_NAMESPACE, name, indexes, redefining);
    }

    /** `resolveRedefinedFeature` through the workspace generals of `owningType` and, for a portion, its featuring instance. */
    private resolveFromGenerals(owningType: SysMLSymbol, name: string, indexes: SymbolIndexes, redefining: SysMLSymbol | undefined): NameResolution {
        for (const general of this.generalsOf(owningType, indexes)) {
            const resolution = this.resolveFrom(this.scopeOf(general, indexes), name, indexes, redefining);
            if (resolution.symbol || resolution.ambiguous) return resolution;
        }
        const featuring = isPortion(owningType) ? ownerOf(owningType, indexes) : undefined;
        if (!featuring) return { ambiguous: false };
        // Through the featuring instance's generals first (as its own redefinitions do), then its own members.
        const inherited = this.resolveFromGenerals(featuring, name, indexes, redefining);
        if (inherited.symbol || inherited.ambiguous) return inherited;
        return this.resolveReferenceIn(featuring, name, indexes, owningType);
    }

    /**
     * `feature` and every feature it redefines, directly or indirectly, through
     * its own redefinitions only (KerML 8.3.3.1.10 `allRedefinedFeaturesOf`,
     * from `Feature::allRedefinedFeatures`, which reads `ownedRedefinition`).
     */
    allRedefinedFeaturesOf(feature: SysMLSymbol, indexes: SymbolIndexes): ReadonlySet<SysMLSymbol> {
        // A library feature redefines library features only, by ID, so its result holds for the process.
        const library = this.settledLibraryCacheOf(feature, indexes);
        const cached = library?.redefinedFeatures?.get(feature);
        if (cached) return cached;
        const all = new Set<SysMLSymbol>([feature]);
        for (const current of all) {
            const owner = ownerOf(current, indexes);
            if (!owner) continue;
            for (const redefined of this.ownRedefinedFeaturesOf(current, owner, indexes)) if (redefined) all.add(redefined);
        }
        if (library) (library.redefinedFeatures ??= new Map()).set(feature, all);
        return all;
    }

    /**
     * The features that `members`, the inheritable members of `scope`, redefine, each member itself left out
     * (KerML 8.3.3.1.10 `allRedefinedFeaturesOf`). Kept for the process for a standard library namespace, whose
     * inheritable members are the library's alone, when `shared`: the same members for every type inheriting them.
     */
    private redefinedByMembersOf(scope: NamespaceScope, members: readonly SysMLSymbol[], shared: boolean, indexes: SymbolIndexes): ReadonlySet<SysMLSymbol> {
        const library = shared && isElementScope(scope) ? this.settledLibraryCacheOf(this.symbolOf(scope, indexes), indexes) : undefined;
        const cached = library?.redefinedByMembers?.get(scope);
        if (cached) return cached;
        const redefined = new Set<SysMLSymbol>();
        for (const member of new Set(members)) {
            for (const feature of this.allRedefinedFeaturesOf(member, indexes)) if (feature !== member) redefined.add(feature);
        }
        if (library && members.every(member => indexes.registry.standardLibrary!.isLibrarySymbol(member))) {
            (library.redefinedByMembers ??= new Map()).set(scope, redefined);
        }
        return redefined;
    }

    /**
     * The standard library's cache, for a library `symbol` and while no library table is being computed, so a result
     * read from the library's tables is final; else undefined, as for a library document's registry (`tableCacheOf`).
     */
    private settledLibraryCacheOf(symbol: SysMLSymbol | undefined, indexes: SymbolIndexes): ResolverCache | undefined {
        const library = indexes.registry.standardLibrary;
        if (!library || !indexes.registry.sharesStandardLibrary || !symbol || !library.isLibrarySymbol(symbol)) return undefined;
        const cache = libraryCaches.get(library);
        return cache && cache.inProgress.length === 0 ? cache : undefined;
    }

    /**
     * The features `feature`, a feature of `owningType`, redefines through its own redefinitions
     * (`ownedRedefinition`): a standard library feature's by ID, as the release resolved them, a
     * workspace feature's by name (KerML 8.2.3.5.1), a name of an alias being the feature it is for (7.2.5.2).
     * Undefined for one that doesn't resolve. A parameter without any redefines by its position
     * (`positionallyRedefinedFeaturesOf`).
     */
    private ownRedefinedFeaturesOf(feature: SysMLSymbol, owningType: SysMLSymbol, indexes: SymbolIndexes): (SysMLSymbol | undefined)[] {
        const written = this.writtenRedefinedFeaturesOf(feature, owningType, indexes);
        return written.length > 0 ? written : this.positionallyRedefinedFeaturesOf(feature, owningType, indexes);
    }

    /** `ownRedefinedFeaturesOf`, through the redefinitions `feature`'s declaration has only. */
    private writtenRedefinedFeaturesOf(feature: SysMLSymbol, owningType: SysMLSymbol, indexes: SymbolIndexes): (SysMLSymbol | undefined)[] {
        const { registry } = indexes;
        const element = registry.standardLibrary?.isLibrarySymbol(feature) ? registry.getElement(feature.symbolId) : undefined;
        return element
            ? element.ownedRelationshipIds
                .map(id => registry.getRelationship(id))
                .filter(relationship => relationship?.kind === 'redefinition')
                .map(relationship => this.targetSymbolOf(relationship!, indexes))
            : (feature.redefinedFeatureTargets ?? []).map(target => {
                const { symbol } = this.resolveRedefinedFeature(owningType, target, indexes, feature);
                return symbol && this.aliasedElementOf(symbol, indexes).symbol;
            });
    }

    /**
     * The features a parameter of a behavior or step without a written redefinition redefines: of each general of
     * `owningType` that is a behavior or step, the parameter at its position, result parameters not counted
     * (KerML 7.4.7.2, 7.4.7.3, 8.3.3.3.4 `checkFeatureParameterRedefinition`). A general's inherited parameters
     * count after its owned ones (KerML 7.4.7.2, as the reference implementation does; the constraint's OCL reads
     * `ownedFeature` only). Implied, so used for name resolution only: no relationship is recorded.
     */
    private positionallyRedefinedFeaturesOf(feature: SysMLSymbol, owningType: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol[] {
        if (!isBehaviorOrStep(owningType) || !this.isParameter(feature, indexes)) return [];
        const position = this.ownedParametersOf(owningType, indexes).findIndex(parameter => parameter.symbolId === feature.symbolId);
        if (position < 0) return [];
        return this.behaviorGeneralsOf(owningType, indexes)
            .map(general => this.parametersOf(general, indexes)[position])
            .filter((parameter): parameter is SysMLSymbol => parameter !== undefined);
    }

    /** The generals of `type` that are behaviors or steps, itself left out. */
    private behaviorGeneralsOf(type: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol[] {
        return this.generalsOf(type, indexes).filter(general => general !== type && isBehaviorOrStep(general));
    }

    /**
     * The parameters of `type`: its owned ones, then those it inherits from its generals that no other one
     * redefines (KerML 7.4.7.2). Worked out for the most general types first, by loops: a general of a cycle
     * not yet worked out gives its owned parameters.
     */
    private parametersOf(type: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol[] {
        const generals = new Map<SysMLSymbol, SysMLSymbol[]>();
        const generalsFirst: SysMLSymbol[] = [];
        const pending: { current: SysMLSymbol; expanded: boolean }[] = [{ current: type, expanded: false }];
        while (pending.length > 0) {
            const { current, expanded } = pending.pop()!;
            if (expanded) generalsFirst.push(current);
            if (expanded || generals.has(current)) continue;
            const own = this.behaviorGeneralsOf(current, indexes);
            generals.set(current, own);
            pending.push({ current, expanded: true });
            for (let i = own.length - 1; i >= 0; i--) pending.push({ current: own[i], expanded: false });
        }
        const parameters = new Map(generalsFirst.map(current => [current, this.ownedParametersOf(current, indexes)]));
        /** Every feature each parameter redefines, directly or indirectly. */
        const redefinedBy = new Map<SysMLSymbol, Set<SysMLSymbol>>();
        for (const current of generalsFirst) {
            const owned = parameters.get(current)!;
            const redefined = new Set<SysMLSymbol>();
            owned.forEach((parameter, position) => {
                const written = this.writtenRedefinedFeaturesOf(parameter, current, indexes);
                const direct = written.length > 0 ? written : generals.get(current)!.map(general => parameters.get(general)![position]);
                const all = new Set<SysMLSymbol>();
                for (const target of direct) {
                    if (!target) continue;
                    all.add(target);
                    for (const further of redefinedBy.get(target) ?? []) all.add(further);
                }
                redefinedBy.set(parameter, all);
                for (const feature of all) redefined.add(feature);
            });
            const inherited = generals.get(current)!.flatMap(general => parameters.get(general)!);
            for (const parameter of inherited) {
                for (const feature of redefinedBy.get(parameter) ?? []) redefined.add(feature);
            }
            parameters.set(current, [...new Set([...owned, ...inherited.filter(parameter => !redefined.has(parameter))])]);
        }
        return parameters.get(type)!;
    }

    /** The owned parameters of `type`, its result parameter left out, in the order declared (KerML 7.4.7.2). */
    private ownedParametersOf(type: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol[] {
        return (this.scopeOf(type, indexes)?.ownedElementIds ?? [])
            .map(id => this.symbolOf(indexes.registry.getElement(id)!, indexes))
            .filter((owned): owned is SysMLSymbol => owned !== undefined && this.isParameter(owned, indexes));
    }

    /** Whether `feature` is a directed feature other than a result parameter. */
    private isParameter(feature: SysMLSymbol, indexes: SymbolIndexes): boolean {
        const library = indexes.registry.standardLibrary;
        if (library?.isLibrarySymbol(feature)) return library.isParameter(feature.symbolId);
        return !feature.isReturn && (feature.prefixKeywords ?? []).some(keyword => DIRECTIONS.has(keyword));
    }

    /**
     * Fold one `import`'s memberships into `addMember` (SysML 7.5.3, KerML
     * 8.3.2.4.5): its target resolved from the importing namespace outward,
     * then the target itself (a membership import), its visible members (a
     * namespace import), and with `::**` theirs recursively.
     */
    private applyImport(
        imp: ImportTarget,
        importing: NamespaceScope,
        indexes: SymbolIndexes,
        addMember: (name: string, entry: ResolvedMember) => void,
    ): void {
        // A standard library import's target, as the release resolved it; otherwise a target naming
        // distinguishable members (a package and a definition) imports through each.
        const libraryTargetId = indexes.registry.standardLibrary?.relationshipOf(imp)?.targetId;
        const libraryTarget = libraryTargetId === undefined ? undefined : indexes.registry.standardLibrary!.symbolOf(libraryTargetId);
        const { symbols: targets, ambiguous } = libraryTargetId !== undefined
            ? { symbols: libraryTarget ? [libraryTarget] : [], ambiguous: false }
            : this.resolveAll(importing, imp.target, indexes, undefined, true);
        if (ambiguous) return;
        for (const target of targets) {
            // An alias is imported by its own names, but the members are those of the element it is for (KerML 7.2.5.4).
            const namespace = this.aliasedElementOf(target, indexes).symbol;
            const targetScope = namespace && this.scopeOf(namespace, indexes);
            switch (imp.kind) {
                case 'membership':
                case 'membership-deep':
                    for (const name of memberNamesOf(target)) addMember(name, { symbol: target, visibility: imp.visibility });
                    if (imp.kind === 'membership-deep' && targetScope) this.importVisibleMembers(targetScope, imp.visibility, indexes, addMember, true);
                    break;
                case 'namespace-shallow':
                case 'namespace-deep':
                    if (targetScope) this.importVisibleMembers(targetScope, imp.visibility, indexes, addMember, imp.kind === 'namespace-deep');
                    break;
            }
        }
    }

    /**
     * Import the public members of namespace `owner` (its own and those it
     * imports publicly), each with this import's visibility; when `recursive`,
     * also those of each imported member that is a namespace (`::**`). Each
     * namespace once, so a namespace importing itself or a cycle of imports ends.
     */
    private importVisibleMembers(
        owner: RegistryElement,
        importVisibility: 'public' | 'private' | 'protected',
        indexes: SymbolIndexes,
        addMember: (name: string, entry: ResolvedMember) => void,
        recursive: boolean,
        visited: Set<RegistryElement> = new Set(),
    ): void {
        if (visited.has(owner)) return;
        visited.add(owner);
        for (const [name, entries] of this.tableOf(owner, indexes, true)) {
            for (const entry of entries) {
                if (entry.visibility === 'private' || entry.visibility === 'protected') continue;
                addMember(name, { symbol: entry.symbol, visibility: importVisibility });
                const memberScope = recursive ? this.scopeOf(entry.symbol, indexes) : undefined;
                if (memberScope) this.importVisibleMembers(memberScope, importVisibility, indexes, addMember, true, visited);
            }
        }
    }
}

/** `addMember`, adding only the members `filter` (if any) selects (SysML 7.5.4). */
function filtered(addMember: (name: string, entry: ResolvedMember) => void, filter: FilterExpr | undefined): (name: string, entry: ResolvedMember) => void {
    return filter ? (name, entry) => { if (evaluateFilter(filter, entry.symbol)) addMember(name, entry); } : addMember;
}

/**
 * Add `entry` to `members` by `name`. The same element reaching a namespace through more than one membership has
 * the most permissive visibility of them, whatever order they're found in.
 */
function addMemberTo(members: MemberTable, name: string, entry: ResolvedMember): void {
    const list = members.get(name) ?? [];
    const existingIndex = list.findIndex(e => e.symbol === entry.symbol);
    if (existingIndex === -1) {
        list.push(entry);
    } else if (VISIBILITY_RANK[entry.visibility] > VISIBILITY_RANK[list[existingIndex].visibility]) {
        list[existingIndex] = entry;
    }
    members.set(name, list);
}

/** Whether `entries`, a namespace's own members of one name, hide an imported one: not if all are named after a feature they reference. */
function hidesImported(entries: readonly ResolvedMember[]): boolean {
    return entries.some(entry => !isPendingName(entry.symbol));
}

/**
 * `addMember` for the imports of a namespace whose owned and inherited members
 * are in `members`: an imported member is left out when one of its names is
 * the name of such a member other than itself (KerML 7.2.5.4, 7.3.2.1), by
 * name, whatever the kinds. A usage whose name is pending resolution
 * (`isPendingName`) hides nothing.
 */
function unlessHidden(members: MemberTable, addMember: (name: string, entry: ResolvedMember) => void): (name: string, entry: ResolvedMember) => void {
    const hiding = new Map<string, Set<SysMLSymbol>>();
    for (const [name, entries] of members) {
        if (hidesImported(entries)) {
            hiding.set(name, new Set(entries.map(entry => entry.symbol)));
        }
    }
    return (name, entry) => {
        for (const memberName of new Set([name, ...memberNamesOf(entry.symbol)])) {
            const hidden = hiding.get(memberName);
            if (hidden && !hidden.has(entry.symbol)) return;
        }
        addMember(name, entry);
    };
}

/** The diagnostic for `alias`, resolved to `resolution` (`NamespaceResolver.aliasedElementOf`); undefined without an issue. */
export function describeAliasIssue(alias: SysMLSymbol, { issue, ambiguousTarget }: AliasResolution): { code: string; message: string } | undefined {
    if (!issue) return undefined;
    const name = displayName(alias);
    if (issue === 'ambiguous') {
        const target = ambiguousTarget ? `'${writtenQualifiedName(ambiguousTarget)}'` : 'its target';
        return { code: 'ambiguous-alias', message: `Alias '${name}' is not resolved: ${target} is the name of more than one member. Use a qualified name, or rename one of them.` };
    }
    return issue === 'circular'
        ? { code: 'circular-alias', message: `Circular alias '${name}': its target leads back to an alias. Use the name of an element.` }
        : { code: 'alias-too-deep', message: `Alias '${name}' is not resolved: it goes through more than ${MAX_ALIASES_FOLLOWED} aliases. Use the name of an element.` };
}

/** Whether `scope` is an element of the registry, not a root or the global namespace. */
function isElementScope(scope: NamespaceScope): scope is RegistryElement {
    return 'symbolId' in scope;
}

/**
 * The specifics all of `states` agree on, by relationship: a specific that
 * differs between them is ambiguous, as its resolution depends on itself.
 */
function agreed(states: TargetResolution[][]): TargetResolution[] {
    const [first] = states;
    return first.map((resolution, i) => states.every(state => state[i].targetId === resolution.targetId && state[i].ambiguous === resolution.ambiguous)
        ? resolution
        : { ambiguous: true });
}

