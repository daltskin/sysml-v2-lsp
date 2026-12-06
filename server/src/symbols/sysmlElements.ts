import { Range } from 'vscode-languageserver/node';

/**
 * Kinds of SysML elements tracked in the symbol table.
 */
export enum SysMLElementKind {
    Package = 'package',
    PartDef = 'part def',
    PartUsage = 'part',
    AttributeDef = 'attribute def',
    AttributeUsage = 'attribute',
    PortDef = 'port def',
    PortUsage = 'port',
    ConnectionDef = 'connection def',
    ConnectionUsage = 'connection',
    InterfaceDef = 'interface def',
    InterfaceUsage = 'interface',
    FlowDef = 'flow def',
    FlowUsage = 'flow',
    SuccessionFlowUsage = 'succession flow',
    ActionDef = 'action def',
    ActionUsage = 'action',
    PerformActionUsage = 'perform action',
    ForkNode = 'fork',
    JoinNode = 'join',
    MergeNode = 'merge',
    DecisionNode = 'decide',
    StateDef = 'state def',
    StateUsage = 'state',
    ExhibitStateUsage = 'exhibit state',
    TransitionUsage = 'transition',
    RequirementDef = 'requirement def',
    RequirementUsage = 'requirement',
    ConcernDef = 'concern def',
    ConcernUsage = 'concern',
    ConstraintDef = 'constraint def',
    ConstraintUsage = 'constraint',
    ItemDef = 'item def',
    ItemUsage = 'item',
    AllocationDef = 'allocation def',
    AllocationUsage = 'allocation',
    UseCaseDef = 'use case def',
    UseCaseUsage = 'use case',
    IncludeUseCaseUsage = 'include use case',
    ActorUsage = 'actor',
    SubjectUsage = 'subject',
    StakeholderUsage = 'stakeholder',
    EnumDef = 'enum def',
    EnumUsage = 'enum',
    CalcDef = 'calc def',
    CalcUsage = 'calc',
    ViewDef = 'view def',
    ViewUsage = 'view',
    ViewpointDef = 'viewpoint def',
    ViewpointUsage = 'viewpoint',
    OccurrenceDef = 'occurrence def',
    OccurrenceUsage = 'occurrence',
    EventOccurrenceUsage = 'event occurrence',
    RefUsage = 'ref',
    MetadataDef = 'metadata def',
    RenderingDef = 'rendering def',
    AnalysisCaseDef = 'analysis case def',
    AnalysisCaseUsage = 'analysis case',
    VerificationCaseDef = 'verification case def',
    VerificationCaseUsage = 'verification case',
    Comment = 'comment',
    Doc = 'doc',
    Alias = 'alias',
    Import = 'import',
    Unknown = 'unknown',
}

/**
 * A symbol entry in the symbol table.
 */
export interface SysMLSymbol {
    /** The symbol's name; empty for an anonymous element (see `isAnonymous`). */
    name: string;
    /**
     * For an anonymous element only: its declaration as written, without its
     * body and with whitespace collapsed (`connect a.p to b.p`, `connection :
     * Conn`, `transition first s1 then s2`) -- not a name. Part of its
     * `symbolId`; never looked up or shown as a name (see `displayName`).
     */
    declaration?: string;
    /**
     * For an anonymous element only: its specialization part as written
     * (`: Engine`, `:> p0`, `: Wheel[4]`) -- what the standard's graphical
     * notation shows in place of a name (8.2.3.6). Absent when it has none.
     */
    specialization?: string;
    /**
     * For a connection, interface or allocation usage: the reference paths of
     * its ends, in declaration order (`['a.p', 'b.p']` for `connect a.p to b.p;`;
     * an end with its own name, `e ::> d.p`, gives `d.p`).
     */
    ends?: string[];
    /**
     * The symbol's ID: a version 5 UUID derived from the project ID and the
     * element's name, or, without one, its declaration (see `RegistryIds`). The
     * same after a reload, but not the KerML `elementId`: a rename gives a new
     * one. Empty only while its document is being built; an empty symbolId
     * after `SymbolTable.build` is invalid.
     */
    symbolId: string;
    /** Declared `<shortName>` alias (`identification: LT name GT name | LT name GT`), if any. */
    shortName?: string;
    /** The kind of SysML element */
    kind: SysMLElementKind;
    /**
     * For a package: whether it is a library package (`library package`,
     * `standard library package`), a `LibraryPackage` of its own (KerML
     * 8.3.4.13.3), though reported with the kind `Package`.
     */
    isLibraryPackage?: boolean;
    /**
     * The fully qualified name (e.g., "VehicleModel::Chassis::wheel"); undefined
     * for an element without one (KerML): an anonymous element, or any member of one.
     * A name, for resolving and comparing what a model writes -- an element is
     * identified by its `symbolId`, and its owner by `parentId`.
     */
    qualifiedName?: string;
    /** The range where the symbol is defined */
    range: Range;
    /** The range of just the symbol's name (for rename, hover) */
    selectionRange: Range;
    /** The range of the short name its own declaration writes (`<w>`'s `w`); absent without one. */
    shortNameRange?: Range;
    /** The URI of the document containing this symbol */
    uri: string;
    /** The type this symbol specializes (e.g., "Vehicle" in "part car : Vehicle") */
    typeName?: string;
    /** Type names as an array (populated from typeName for multi-type support). */
    typeNames: string[];
    /** Names referenced via :> / specializes / subsets (distinct from : typing). */
    specializationNames: string[];
    /** Feature paths targeted by owned redefinitions, as written in the declaration. */
    redefinedFeatureTargets?: string[];
    /** The source ranges of `redefinedFeatureTargets`, in the same order. */
    redefinedFeatureTargetRanges?: Range[];
    /**
     * For a usage named after the feature it references (`perform a;`,
     * `variant part1;`, 8.3.6.4, 8.3.17.14): that reference, as written. Its
     * name token is that reference, not a declaration of a name of its own.
     */
    namingReference?: string;
    /** Whether `namingReference` is the feature its first owned redefinition redefines (KerML 8.3.3.3.4). */
    namedByRedefinition?: boolean;
    /** Documentation string if available */
    documentation?: string;
    /** Visibility declared on the owning membership; omitted for default public visibility. */
    visibility?: 'public' | 'private' | 'protected';
    /**
     * The element's own feature value (SysML 7.13.4): its expression as written,
     * and whether it is a default (`default`) and an initial (`:=`) value.
     */
    featureValue?: { expression: string; isDefault: boolean; isInitial: boolean };
    /**
     * Keywords of the element's own prefix and multiplicity part, in written
     * order (`in`, `abstract`, `constant`, `ref`, `end`, `ordered`, ...).
     */
    prefixKeywords?: string[];
    /**
     * True for a result parameter: the usage owned by a `ReturnParameterMember`
     * (SysML 8.2.2.19, also in a case body, 7.23.2), whose direction is `out`
     * (KerML 8.3.4.7.8).
     */
    isReturn?: boolean;
    /**
     * The specializations of the element's own declaration, one per target in
     * written order: a usage's typings, subsettings, reference and cross
     * subsettings and redefinitions (SysML 8.2.2.6.2), a definition's
     * subclassifications (8.2.2.6.1).
     */
    ownedSpecializations?: OwnedSpecialization[];
    /** Source reference for a transition usage. */
    source?: string;
    /** Target reference for a transition usage. */
    target?: string;
    /**
     * Payload and endpoints declared by a flow usage, and `isMessage` when it is declared as a
     * message (SysML 8.2.2.16 `Message`), not as a flow.
     */
    flowDetails?: { itemType?: string; payloadDeclared?: boolean; source?: string; target?: string; isMessage?: boolean };
    /** Accepter text used to trigger a transition usage. */
    transitionTrigger?: string;
    /** Explicit succession edges owned by an action definition or usage. */
    controlFlows?: { source: string; target: string; guard?: string }[];
    /** Owner's `symbolId`; unset for an element owned by no other (a root package). */
    parentId?: string;
    /** Child symbol qualified names */
    children: string[];
    /** Multiplicity as a string (e.g., "1", "0..*", "2..5") */
    multiplicity?: string;
    /** Parsed multiplicity bounds */
    multiplicityRange?: { lower: number; upper: number | '*' };
    /** Prefix metadata annotation names (e.g., ["product"] from `#product part def ...`) */
    metadataAnnotations?: string[];
    /** Expose target qualified names for view usages (e.g., ["Vehicle", "Vehicle::engine"]) */
    exposeTargets?: string[];
    /** Element filter expressions for view defs/usages (e.g., ["SysML::PartUsage"]) */
    viewFilters?: string[];
    /** View rendering reference (e.g., "Views::asElementTable") */
    viewRendering?: string;
    /** `import` statements owned directly by a package's body (see ImportTarget). */
    importTargets?: ImportTarget[];
    /**
     * Package-level `filter <expr>;` conditions (§7.5.4), applying to every
     * import of this package -- AND'd together with each other and with any
     * per-import `ImportTarget.filter`.
     */
    filterConditions?: FilterExpr[];
}

/**
 * A parsed `import` statement, resolved relative to the owning namespace.
 * Mirrors the grammar's membershipImport/namespaceImport distinction:
 * - 'membership': `import Owner::Name;` — makes exactly `Name` visible.
 * - 'membership-deep': `import Owner::Name::**;` — `Name` and everything nested under it.
 * - 'namespace-shallow': `import Owner::*;` — direct public members of `Owner`.
 * - 'namespace-deep': `import Owner::*::**;` — all members of `Owner`, at any nesting depth.
 */
export interface ImportTarget {
    kind: 'membership' | 'membership-deep' | 'namespace-shallow' | 'namespace-deep';
    /** Qualified name of the imported element (membership kinds) or namespace (namespace kinds). */
    target: string;
    /**
     * Visibility keyword on the import itself (private by default per the standard,
     * §7.5.3) — governs whether a *further* importer of this namespace also sees the
     * imported membership, independent of the source element's own visibility.
     */
    visibility: 'public' | 'private' | 'protected';
    /**
     * Inline filter condition(s) from a filtered import, §7.5.4:
     * `import Owner::Target[@Metadata and ...];`. Multiple `[...]` brackets on
     * one import are combined with AND ("if and only if they satisfy all the
     * given filter conditions").
     */
    filter?: FilterExpr;
    /** The range of the import itself (`importRule`), as written. */
    range?: Range;
}

/**
 * One target of a specialization in an element's own declaration (SysML
 * 8.2.2.6.1 `SubclassificationPart`, 8.2.2.6.2 `FeatureSpecialization`).
 */
export interface OwnedSpecialization {
    kind: 'typing' | 'specializes' | 'subsetting' | 'referenceSubsetting' | 'crossSubsetting' | 'redefinition';
    /**
     * The general type or feature: a qualified name or feature chain (`Base`,
     * `P::a`, `v.engine`, `$::P::a`, `~P`), each name quoted only where it
     * can't be read back otherwise (`'a.b'`, `'it\'s'`).
     */
    target: string;
    /** The operator or keyword as written (`:>`, `subsets`, ...); none for a typing. */
    notation?: string;
    /** The range of the target as written. */
    range?: Range;
    /**
     * The target as parsed: its feature chain of qualified names (SysML 7.6.6),
     * each its names, unquoted, and whether it starts with the global `$::`.
     */
    chain?: ReferenceChain;
    /** Whether the target is a conjugated port typing's `~P` (SysML 8.3.12.3). */
    conjugated?: boolean;
}

/** A reference as parsed: a feature chain of qualified names, each with its names and whether it is global (`$::`). */
export type ReferenceChain = readonly { readonly global: boolean; readonly names: readonly string[] }[];

/**
 * A boolean filter-condition expression (§7.5.4), supporting the metadata
 * classification-test subset (`@Name`, `and`/`or`/`not`) evaluated against a
 * candidate's `metadataAnnotations`. Only the prefix `#Name` annotation form
 * is currently modeled as `metadataAnnotations` -- the body-member `@Name {
 * ... }` metadata *usage* form (as in the standard's own §7.5.4 examples) and
 * attribute-value comparisons inside filters (e.g. `level > 1`) are not
 * evaluable with the data currently in the symbol table, and parse into
 * 'unsupported', which `evaluateFilter` treats as passing (fail-open, so an
 * unrecognized condition never silently hides an otherwise-valid import).
 */
export type FilterExpr =
    | { kind: 'metadata'; name: string }
    | { kind: 'and'; left: FilterExpr; right: FilterExpr }
    | { kind: 'or'; left: FilterExpr; right: FilterExpr }
    | { kind: 'not'; expr: FilterExpr }
    | { kind: 'unsupported' };

/**
 * Whether `symbol` is anonymous (KerML: no declared name or short name). It is
 * never found by name lookup, never takes part in duplicate-name checks, has no
 * qualified name, and is identified by its `symbolId` only.
 */
export function isAnonymous(symbol: SysMLSymbol): boolean {
    return !symbol.name && !symbol.shortName;
}

/**
 * Text naming `symbol` where a field holds one name (a relationship's source,
 * a message's sender, a diagnostic's element): KerML `escapedName()`, unquoted.
 * Text only, next to an ID: it never identifies the element.
 */
export function nameText(symbol: SysMLSymbol): string {
    return symbol.name || symbol.shortName || '';
}

/**
 * The name and short name written in `symbol`'s own declaration (KerML 8.3.2.1.2
 * `declaredName`, `declaredShortName`), null for each it doesn't declare. A usage
 * named after a feature (`namingReference`) declares neither: its names are that
 * feature's (KerML 8.3.3.3.4 `effectiveName()`).
 */
export function declaredNamesOf(symbol: SysMLSymbol): { declaredName: string | null; declaredShortName: string | null } {
    if (symbol.namingReference !== undefined) return { declaredName: null, declaredShortName: null };
    return { declaredName: symbol.name || null, declaredShortName: symbol.shortName || null };
}

/**
 * The names a membership of `symbol` is known by: its name and its short name
 * (KerML 8.2.3.5.3, `memberName` and `memberShortName`), each once.
 */
export function memberNamesOf(symbol: SysMLSymbol): string[] {
    return [...new Set([symbol.name, symbol.shortName])].filter((name): name is string => !!name);
}

/**
 * Whether `name`, one `symbol` is indistinguishable by (KerML 8.3.2.4.3
 * `isDistinguishableFrom`), is its short name; a short name equal to its
 * name counts as the name.
 */
function isShortNameClash(symbol: SysMLSymbol, name: string): boolean {
    return name === symbol.shortName && name !== symbol.name;
}

/** Where a clash of `symbol` on `name` is reported: its declared short name for its short name, else its name (`selectionRange`). */
export function clashRange(symbol: SysMLSymbol, name: string): Range {
    return isShortNameClash(symbol, name) && symbol.shortNameRange ? symbol.shortNameRange : symbol.selectionRange;
}

/** `name` as an ambiguity names it: `short name 'e'` for `symbol`'s short name, else `name 'e'`. */
export function ambiguityLabel(symbol: SysMLSymbol, name: string): string {
    return isShortNameClash(symbol, name) ? `short name '${name}'` : `name '${name}'`;
}

/** `name`, which `symbol` clashes on, as a message names it: `short name 'e'` for its short name, else `'e'`. */
export function clashLabel(symbol: SysMLSymbol, name: string): string {
    return isShortNameClash(symbol, name) ? `short name '${name}'` : `'${name}'`;
}

/**
 * Text naming `symbol` where some text is required (document outline,
 * workspace symbols, hierarchies, messages): its short name and name as
 * declared, as the graphical name compartment shows them (8.2.3, Table 4:
 * `<PD2> PartDef2`, `<PD3>`); for an anonymous
 * element its declaration without a name, as the standard's graphical
 * notation shows it (8.2.3.6) -- its specialization part (`: Engine`); else
 * what it connects: a transition's states, a flow's source and target, or a
 * binary connector's ends with an arrow for `to` (`s1→s2`, `a.p→b.p`), an n-ary connector's ends joined by
 * `-`; else its declaration as written.
 */
export function displayName(symbol: SysMLSymbol): string {
    if (symbol.shortName) return symbol.name ? `<${symbol.shortName}> ${symbol.name}` : `<${symbol.shortName}>`;
    if (symbol.name) return symbol.name;
    if (symbol.specialization) return symbol.specialization;
    if (symbol.source && symbol.target) return `${symbol.source}→${symbol.target}`;
    const flow = symbol.flowDetails;
    if (flow?.source && flow.target) return `${flow.source}→${flow.target}`;
    if (symbol.ends) return symbol.ends.join(symbol.ends.length === 2 ? '→' : '-');
    return symbol.declaration || symbol.kind;
}

/**
 * Whether an element kind is a definition (type) or usage (instance).
 */
export function isDefinition(kind: SysMLElementKind): boolean {
    return kind.endsWith(' def');
}

/**
 * Whether an element kind is a usage (instance).
 */
export function isUsage(kind: SysMLElementKind): boolean {
    return !isDefinition(kind) && kind !== SysMLElementKind.Package
        && kind !== SysMLElementKind.Import && kind !== SysMLElementKind.Comment
        && kind !== SysMLElementKind.Doc && kind !== SysMLElementKind.Alias
        && kind !== SysMLElementKind.Unknown;
}

/** Whether an element is a regular or succession flow usage. */
export function isFlowUsage(kind: SysMLElementKind): boolean {
    return kind === SysMLElementKind.FlowUsage || kind === SysMLElementKind.SuccessionFlowUsage;
}

/**
 * Map a SysMLElementKind to its official SysML v2 metaclass name.
 *
 * These names match the OMG SysML v2 metamodel (e.g. "PartDefinition",
 * "PartUsage", "StateUsage") rather than the abbreviated keyword form
 * ("part def", "part", "state").
 */
export function toMetaclassName(kind: SysMLElementKind): string {
    switch (kind) {
        case SysMLElementKind.Package: return 'Package';
        case SysMLElementKind.PartDef: return 'PartDefinition';
        case SysMLElementKind.PartUsage: return 'PartUsage';
        case SysMLElementKind.AttributeDef: return 'AttributeDefinition';
        case SysMLElementKind.AttributeUsage: return 'AttributeUsage';
        case SysMLElementKind.PortDef: return 'PortDefinition';
        case SysMLElementKind.PortUsage: return 'PortUsage';
        case SysMLElementKind.ConnectionDef: return 'ConnectionDefinition';
        case SysMLElementKind.ConnectionUsage: return 'ConnectionUsage';
        case SysMLElementKind.InterfaceDef: return 'InterfaceDefinition';
        case SysMLElementKind.InterfaceUsage: return 'InterfaceUsage';
        case SysMLElementKind.FlowDef: return 'FlowDefinition';
        case SysMLElementKind.FlowUsage: return 'FlowUsage';
        case SysMLElementKind.SuccessionFlowUsage: return 'SuccessionFlowUsage';
        case SysMLElementKind.ActionDef: return 'ActionDefinition';
        case SysMLElementKind.ActionUsage: return 'ActionUsage';
        case SysMLElementKind.PerformActionUsage: return 'PerformActionUsage';
        case SysMLElementKind.ForkNode: return 'ForkNode';
        case SysMLElementKind.JoinNode: return 'JoinNode';
        case SysMLElementKind.MergeNode: return 'MergeNode';
        case SysMLElementKind.DecisionNode: return 'DecisionNode';
        case SysMLElementKind.StateDef: return 'StateDefinition';
        case SysMLElementKind.StateUsage: return 'StateUsage';
        case SysMLElementKind.ExhibitStateUsage: return 'ExhibitStateUsage';
        case SysMLElementKind.TransitionUsage: return 'TransitionUsage';
        case SysMLElementKind.RequirementDef: return 'RequirementDefinition';
        case SysMLElementKind.RequirementUsage: return 'RequirementUsage';
        case SysMLElementKind.ConcernDef: return 'ConcernDefinition';
        case SysMLElementKind.ConcernUsage: return 'ConcernUsage';
        case SysMLElementKind.ConstraintDef: return 'ConstraintDefinition';
        case SysMLElementKind.ConstraintUsage: return 'ConstraintUsage';
        case SysMLElementKind.ItemDef: return 'ItemDefinition';
        case SysMLElementKind.ItemUsage: return 'ItemUsage';
        case SysMLElementKind.AllocationDef: return 'AllocationDefinition';
        case SysMLElementKind.AllocationUsage: return 'AllocationUsage';
        case SysMLElementKind.UseCaseDef: return 'UseCaseDefinition';
        case SysMLElementKind.UseCaseUsage: return 'UseCaseUsage';
        case SysMLElementKind.IncludeUseCaseUsage: return 'IncludeUseCaseUsage';
        case SysMLElementKind.ActorUsage: return 'ActorUsage';  // SysML v2 doesn't have a dedicated ActorUsage metaclass, but this is conventional
        case SysMLElementKind.SubjectUsage: return 'SubjectUsage';
        case SysMLElementKind.StakeholderUsage: return 'StakeholderUsage';
        case SysMLElementKind.EnumDef: return 'EnumerationDefinition';
        case SysMLElementKind.EnumUsage: return 'EnumerationUsage';
        case SysMLElementKind.CalcDef: return 'CalculationDefinition';
        case SysMLElementKind.CalcUsage: return 'CalculationUsage';
        case SysMLElementKind.ViewDef: return 'ViewDefinition';
        case SysMLElementKind.ViewUsage: return 'ViewUsage';
        case SysMLElementKind.ViewpointDef: return 'ViewpointDefinition';
        case SysMLElementKind.ViewpointUsage: return 'ViewpointUsage';
        case SysMLElementKind.OccurrenceDef: return 'OccurrenceDefinition';
        case SysMLElementKind.OccurrenceUsage: return 'OccurrenceUsage';
        case SysMLElementKind.EventOccurrenceUsage: return 'EventOccurrenceUsage';
        case SysMLElementKind.RefUsage: return 'ReferenceUsage';
        case SysMLElementKind.MetadataDef: return 'MetadataDefinition';
        case SysMLElementKind.RenderingDef: return 'RenderingDefinition';
        case SysMLElementKind.AnalysisCaseDef: return 'AnalysisCaseDefinition';
        case SysMLElementKind.VerificationCaseDef: return 'VerificationCaseDefinition';
        case SysMLElementKind.Comment: return 'Comment';
        case SysMLElementKind.Doc: return 'Documentation';
        case SysMLElementKind.Alias: return 'Alias';
        case SysMLElementKind.Import: return 'Import';
        default: return 'Element';
    }
}
