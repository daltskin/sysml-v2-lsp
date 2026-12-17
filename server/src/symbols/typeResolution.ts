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
import { conjugateBaseName, splitQualifiedName } from '../utils/identUtils.js';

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
): { resolved: boolean; strippedTypeName: string; conjugatedBase?: string; notConjugate: boolean } {
    const kwMatch = typeName.match(/^([A-Z][A-Za-z_0-9]*?)(redefines|subsets|references|connect|bind|default|via|accept|send|flow|allocate|assign|decide|merge|join|fork)([A-Z])/);
    const strippedTypeName = kwMatch ? kwMatch[1] : typeName;
    const rootSegment = splitQualifiedName(strippedTypeName)[0];

    // A conjugated port typing of a port usage (SysML 8.3.12.3) whose name is written as a conjugate (its last name starts
    // with `~`) but resolves to an element that is no conjugated port definition, such as a port definition declared with
    // that name: it is no conjugated typing, so it is not resolved, and the diagnostic says so. Other typings may name any
    // element, `~` included (SysML 7.2.2), so only a port usage's typing is checked.
    const conjugatedName = splitQualifiedName(strippedTypeName).at(-1)?.startsWith('~') === true;
    const named = conjugatedName && symbol.kind === SysMLElementKind.PortUsage && symbol.language === 'sysml'
        ? resolver.resolveNameFrom(symbol, strippedTypeName, indexes)
        : undefined;
    const notConjugate = named !== undefined && named.kind !== SysMLElementKind.ConjugatedPortDef;

    // A conjugated typing whose qualifier is in scope in the document is not resolved by a library element of the same
    // name: `A::~A` is the conjugate of the `A` in scope, and a library `A` is no port definition of it (SysML 7.5, 7.12.3).
    const rootInLibrary = !(conjugatedName && resolver.isLocallyVisible(symbol, rootSegment, indexes)) && (
        STANDARD_LIBRARY_TYPES.has(rootSegment) ||
        libraryNames.has(rootSegment) ||
        resolveLibraryType(rootSegment) !== undefined);

    const resolved = !notConjugate && (
        resolver.isLocallyVisible(symbol, strippedTypeName, indexes) ||
        STANDARD_LIBRARY_TYPES.has(strippedTypeName) ||
        rootInLibrary ||
        isISQValueType(strippedTypeName) ||
        resolveLibraryType(strippedTypeName) !== undefined ||
        // Names starting with lowercase are feature references (subsettings
        // via :>), not type references — don't flag them as unresolved types.
        (strippedTypeName.charCodeAt(0) >= 97 && strippedTypeName.charCodeAt(0) <= 122));

    // A conjugated port typing whose port definition is visible but is no port definition (SysML 7.12.3: only a
    // port definition has a conjugate, 8.3.12.3): the name is returned, so the diagnostic can say why.
    const base = resolved ? undefined : conjugateBaseName(strippedTypeName);
    const conjugatedBase = base !== undefined && resolver.isLocallyVisible(symbol, base, indexes) ? base : undefined;

    return { resolved, strippedTypeName, conjugatedBase, notConjugate };
}
