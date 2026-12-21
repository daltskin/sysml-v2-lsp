/**
 * Type-name reference resolution: whether a `: Type` reference resolves,
 * combining namespace/import visibility (`NamespaceResolver`, §7.5) with
 * standard-library/ISQ type recognition. Shared between `SemanticValidator`
 * (editor diagnostics) and `SysMLModelProvider` (the `sysml/model` request's
 * own diagnostics) so both agree on what "resolved" means.
 */

import { resolveLibraryType } from '../library/libraryIndex.js';
import { NamespaceResolver, SymbolIndexes } from './namespaceResolver.js';
import { SysMLElementKind, SysMLSymbol } from './sysmlElements.js';
import { conjugateBaseName, joinQualifiedName, splitQualifiedName } from '../utils/identUtils.js';

/**
 * Standard library types that are always available (from Kernel libraries).
 * These should not trigger "unresolved type" warnings.
 */
export const STANDARD_LIBRARY_TYPES = new Set([
    // Kernel Data Types
    'Boolean', 'String', 'Integer', 'Real', 'Natural', 'Positive',
    'Complex', 'Number', 'Rational',
    'ScalarValues', 'DataFunctions',
    // Kernel Semantic Library
    'Anything', 'Nothing', 'Object', 'Occurrence',
    'Base', 'Objects', 'Occurrences', 'Items', 'Parts', 'Ports',
    'Actions', 'States', 'Connections', 'Interfaces', 'Allocations',
    'Requirements', 'Constraints', 'Calculations', 'Cases', 'Flows',
    'Transfers', 'Performances', 'TransitionPerformances',
    // Common library packages
    'ISQ', 'SI', 'USCustomaryUnits',
    'Quantities', 'MeasurementReferences', 'ScalarValues',
    // StandardViewDefinitions (SysML v2 standard library)
    'GeneralView', 'InterconnectionView', 'ActionFlowView',
    'StateTransitionView', 'SequenceView', 'GeometryView',
    'GridView', 'BrowserView', 'StandardViewDefinitions',
    // Views library (rendering types)
    'View', 'ViewpointCheck', 'Rendering',
    'TextualRendering', 'GraphicalRendering', 'TabularRendering',
    'Views',
    // ISQ Base quantities (ISO 80000)
    'LengthValue', 'MassValue', 'DurationValue', 'TimeValue',
    'ElectricCurrentValue', 'ThermodynamicTemperatureValue', 'TemperatureValue',
    'AmountOfSubstanceValue', 'LuminousIntensityValue',
    // ISQ Derived quantities (commonly used)
    'AreaValue', 'VolumeValue', 'SpeedValue', 'VelocityValue', 'AccelerationValue',
    'ForceValue', 'EnergyValue', 'PowerValue', 'PressureValue',
    'TorqueValue', 'MomentOfForceValue', 'AngularVelocityValue', 'FrequencyValue',
    'DensityValue', 'MassFlowRateValue', 'VolumeFlowRateValue',
    // ISQ units
    'LengthUnit', 'MassUnit', 'DurationUnit', 'TimeUnit',
]);

/**
 * Check for ISQ quantity value types (e.g., LengthValue, TorqueValue).
 * These start with an uppercase letter, contain only letters, and end in "Value".
 */
export function isISQValueType(name: string): boolean {
    if (!name.endsWith('Value') || name.length < 6) return false;
    const ch0 = name.charCodeAt(0);
    if (ch0 < 65 || ch0 > 90) return false; // must start uppercase
    for (let i = 1; i < name.length; i++) {
        const c = name.charCodeAt(i);
        if (!((c >= 65 && c <= 90) || (c >= 97 && c <= 122))) return false;
    }
    return true;
}

/**
 * Whether `typeName` (as written on `symbol`, e.g. `"Type"` in `part x : Type`)
 * resolves: namespace/import-visible (§7.5, via `resolver`), a known
 * standard-library type, an ISQ quantity-value type, or a lowercase feature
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
    libraryNames: Set<string>,
    occurrence = 0,
): { resolved: boolean; strippedTypeName: string; conjugatedBase?: string; ambiguousBase?: string } {
    const kwMatch = typeName.match(/^([A-Z][A-Za-z_0-9]*?)(redefines|subsets|references|connect|bind|default|via|accept|send|flow|allocate|assign|decide|merge|join|fork)([A-Z])/);
    const strippedTypeName = kwMatch ? kwMatch[1] : typeName;
    const rootSegment = splitQualifiedName(strippedTypeName)[0];
    const conjugatedName = splitQualifiedName(strippedTypeName).at(-1)?.startsWith('~') === true;

    // A conjugated typing whose qualifier is in scope in the document is not resolved by a library element of the same
    // name: `A::~A` is the conjugate of the `A` in scope, and a library `A` is no port definition of it (SysML 7.5, 7.12.3).
    const rootInLibrary = !(conjugatedName && resolver.isLocallyVisible(symbol, rootSegment, indexes)) && (
        STANDARD_LIBRARY_TYPES.has(rootSegment) ||
        libraryNames.has(rootSegment) ||
        resolveLibraryType(rootSegment) !== undefined);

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
        STANDARD_LIBRARY_TYPES.has(strippedTypeName) ||
        rootInLibrary ||
        isISQValueType(strippedTypeName) ||
        resolveLibraryType(strippedTypeName) !== undefined ||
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

/** Which of the equal entries of `typeNames` the one at `index` is, counting from 0 in written order. */
export function occurrenceOf(typeNames: readonly string[], index: number): number {
    return typeNames.slice(0, index).filter(name => name === typeNames[index]).length;
}
