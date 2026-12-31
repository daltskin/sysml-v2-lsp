/**
 * Type-name reference resolution: whether a `: Type` reference resolves, by
 * namespace/import visibility (`NamespaceResolver`, §7.5), the standard
 * library's packages among the global namespace's members (KerML 8.2.3.5.4),
 * never by matching library names. Shared between `SemanticValidator`
 * (editor diagnostics) and `SysMLModelProvider` (the `sysml/model` request's
 * own diagnostics) so both agree on what "resolved" means.
 */

import { NamespaceResolver, ownerOf, SymbolIndexes } from './namespaceResolver.js';
import type { SymbolTable } from './symbolTable.js';
import { isType, SysMLElementKind, SysMLSymbol } from './sysmlElements.js';
import { conjugateBaseName, joinQualifiedName, splitQualifiedName, writtenQualifiedName } from '../utils/identUtils.js';

/**
 * Whether `typeName` (as written on `symbol`, e.g. `"Type"` in `part x : Type`)
 * resolves: namespace/import-visible (§7.5, via `resolver`), a standard library
 * element among them, the feature its subsetting or redefinition resolves to, by ID, or a lowercase feature
 * reference (`:>` subsetting rather than a type reference -- e.g. `attribute
 * x :> distancePerVolume`). Also strips concatenated keywords that leak
 * through when a parser's getText() merges e.g. "Type redefines foo" into
 * "TyperedefinesFoo", so callers building a diagnostic message use the
 * cleaned-up `strippedTypeName`, not the raw one.
 */
export function resolveTypeName(
    typeName: string,
    symbol: SysMLSymbol,
    resolver: NamespaceResolver,
    indexes: SymbolIndexes,
    occurrence = 0,
): { resolved: boolean; strippedTypeName: string; conjugatedBase?: string; ambiguousBase?: string } {
    const kwMatch = typeName.match(/^([A-Z][A-Za-z_0-9]*?)(redefines|subsets|references|connect|bind|default|via|accept|send|flow|allocate|assign|decide|merge|join|fork)([A-Z])/);
    const strippedTypeName = kwMatch ? kwMatch[1] : typeName;
    const conjugatedName = splitQualifiedName(strippedTypeName).at(-1)?.startsWith('~') === true;

    // A conjugated typing resolves when its target, by ID, is a conjugated port definition (SysML 8.2.2.12 Note 2, 8.3.12.3).
    // The name lookup above misses it where the port definition is named through an alias, as the conjugate is no member of
    // the alias. The typing is the one written as `strippedTypeName`: a usage may have several typings (SysML 7.6.3,
    // 8.2.2.6.5), and a valid one must not resolve another.
    // Typings written differently can read alike (`~$::P` and `~P` are both `P::~P`): `occurrence` says which of them
    // this is, counted in written order among the typings of that name (`occurrenceOf`).
    const typing = conjugatedName ? symbol.ownedSpecializations?.filter(specialization =>
        specialization.kind === 'typing' && joinQualifiedName((specialization.chain ?? []).flatMap(({ names }) => names)) === strippedTypeName)[occurrence] : undefined;
    // A global typing (`$::`, KerML 7.2.5.1) starts in the global namespace: a name in scope does not resolve it.
    const globalTyping = typing?.chain?.[0]?.global === true;
    const relationship = typing && indexes.registry.relationshipOf(typing);
    const targetId = relationship ? resolver.resolveTarget(relationship, indexes).targetId : undefined;
    const typedByConjugate = targetId !== undefined && indexes.registry.getElement(targetId)?.kind === SysMLElementKind.ConjugatedPortDef;

    const resolved = (
        (!globalTyping && resolver.isLocallyVisible(symbol, strippedTypeName, indexes)) ||
        typedByConjugate ||
        namesResolvedFeature(symbol, strippedTypeName, resolver, indexes) ||
        // Names starting with lowercase are feature references (subsettings
        // via :>), not type references — don't flag them as unresolved types.
        (strippedTypeName.charCodeAt(0) >= 97 && strippedTypeName.charCodeAt(0) <= 122));

    // A conjugated port typing whose port definition is visible but is no port definition (SysML 7.12.3: only a
    // port definition has a conjugate, 8.3.12.3): the name is returned, so the diagnostic can say why. A port definition
    // name naming more than one element is ambiguous, not no port definition: the name is returned as ambiguous instead.
    const base = resolved ? undefined : conjugateBaseName(strippedTypeName);
    const ambiguousBase = base !== undefined && resolver.isAmbiguousFrom(symbol, base, indexes) ? base : undefined;
    const conjugatedBase = base !== undefined && ambiguousBase === undefined && resolver.isLocallyVisible(symbol, base, indexes) ? base : undefined;

    return { resolved, strippedTypeName, conjugatedBase, ambiguousBase };
}

/** The relationships from a feature to a feature; a name written for one of them is no type name (SysML 8.2.2.6.5). */
const FEATURE_RELATIONSHIPS = new Set(['subsetting', 'redefinition', 'referenceSubsetting', 'crossSubsetting']);

/**
 * Whether `name` is written on `symbol` only for features it subsets, redefines or references, and each of these
 * relationships resolves, by ID. A redefined feature is resolved from the generals of the owner (KerML 8.2.3.5.1), and is
 * no longer a member of the owner itself, so looking `name` up from `symbol` may not find it.
 */
function namesResolvedFeature(symbol: SysMLSymbol, name: string, resolver: NamespaceResolver, indexes: SymbolIndexes): boolean {
    const written = symbol.ownedSpecializations?.filter(({ chain }) => chain?.length === 1 && joinQualifiedName([...chain[0].names]) === name) ?? [];
    return written.length > 0 && written.every(specialization => {
        const relationship = FEATURE_RELATIONSHIPS.has(specialization.kind) ? indexes.registry.relationshipOf(specialization) : undefined;
        return relationship !== undefined && resolver.resolveTarget(relationship, indexes).targetId !== undefined;
    });
}

/** Which of the equal entries of `typeNames` the one at `index` is, counting from 0 in written order. */
export function occurrenceOf(typeNames: readonly string[], index: number): number {
    return typeNames.slice(0, index).filter(name => name === typeNames[index]).length;
}

/**
 * The targets written on `symbol` that are checked by name but are not among its `typeNames`, as written and
 * unresolved: a qualified target of its own subsetting, redefinition or reference subsetting written with a keyword
 * (`subsets`, `redefines`, `references`, KerML 8.2.4.3), a target of any of its specializations written with the global
 * `$::` (KerML 7.2.5.1), and the target of an alias (KerML 7.2.5.2, `isBrokenAlias`). A feature chain is not one of
 * them. A target is resolved when its relationship resolves, by ID, or its name is visible where it is written.
 */
export function unresolvedWrittenTargets(symbol: SysMLSymbol, symbolTable: SymbolTable | undefined, resolver: NamespaceResolver, indexes: SymbolIndexes): string[] {
    const unresolved: string[] = [];
    for (const specialization of symbol.ownedSpecializations ?? []) {
        if (specialization.kind === 'typing' || specialization.specific || specialization.chain?.length !== 1) continue;
        const [{ global, names }] = specialization.chain;
        const byKeyword = specialization.notation !== undefined && KEYWORD_NOTATIONS.has(specialization.notation);
        if (!(global || (byKeyword && names.length > 1))) continue;
        const relationship = indexes.registry.relationshipOf(specialization);
        if (relationship && resolver.resolveTarget(relationship, indexes).targetId !== undefined) continue;
        const name = joinQualifiedName(names);
        if (global ? resolver.isGloballyVisible(name, indexes) : resolver.isLocallyVisible(symbol, name, indexes)) continue;
        unresolved.push(`${global ? '$::' : ''}${name}`);
    }
    const alias = symbol.aliasTarget;
    if (alias && isBrokenAlias(symbol, alias, symbolTable, resolver, indexes)) {
        unresolved.push(writtenQualifiedName(alias));
    }
    return unresolved;
}

/**
 * Whether `alias` is certainly for no element: its target doesn't resolve, without an issue that is reported on its own
 * (`AliasResolution.issue`), and the name at which it stops can't be that of an element the server doesn't know. Such an
 * element is one that has no symbol (`isDeclaredWithoutSymbol`), one that a type inherits by a specialization its
 * kind implies (SysML 8.4.1), or one that a view exposes (SysML 7.26.2).
 */
function isBrokenAlias(
    alias: SysMLSymbol, target: NonNullable<SysMLSymbol['aliasTarget']>, symbolTable: SymbolTable | undefined, resolver: NamespaceResolver, indexes: SymbolIndexes,
): boolean {
    const { symbol: aliased, issue } = resolver.aliasedElementOf(alias, indexes);
    if (aliased || issue) return false;
    const owners = enclosingNamespaces(alias, indexes);
    const segments = resolver.resolveSegmentsIn(target.global ? undefined : owners[0], target.names, indexes, undefined, 'alias');
    const stop = segments.findIndex(segment => !segment.symbol);
    if (stop === -1) return false;
    if (symbolTable?.isDeclaredWithoutSymbol(target.names[stop])) return false;
    if (stop === 0 && (target.names.length > 1 || target.global)) return true;
    const qualifier = stop > 0 ? resolver.aliasedElementOf(segments[stop - 1].symbol!, indexes).symbol : undefined;
    const namespaces = stop === 0 ? owners : qualifier ? [qualifier] : [];
    if (namespaces.some(({ kind }) => kind === SysMLElementKind.ViewUsage)) return false;
    if (!namespaces.some(({ kind }) => isType(kind))) return true;
    const library = indexes.registry.standardLibrary;
    return library !== undefined && !library.hasTypeMember(target.names[stop]);
}

/** The namespaces enclosing `symbol`, innermost first. */
function enclosingNamespaces(symbol: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol[] {
    const owners: SysMLSymbol[] = [];
    for (let owner = ownerOf(symbol, indexes); owner && !owners.includes(owner); owner = ownerOf(owner, indexes)) owners.push(owner);
    return owners;
}

/** The keywords of a subsetting, redefinition and reference subsetting (KerML 8.2.4.3.3, 8.2.4.3.4, SysML 8.2.2.6.3). */
const KEYWORD_NOTATIONS = new Set(['subsets', 'redefines', 'references']);
