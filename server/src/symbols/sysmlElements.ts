import { Range } from 'vscode-languageserver/node';

/** What an element kind is: its keyword, its metaclass and its role. */
export interface ElementKindInfo {
    /** The kind as the textual notation writes it, and as `sysml/model` reports it. */
    readonly keyword: string;
    /** The kind's metaclass in its language's abstract syntax. */
    readonly metaclass: string;
    /**
     * Its role: a SysML definition or usage (SysML 8.3.6), a KerML classifier,
     * feature or relationship (KerML 8.3.3, 8.3.4), or another element.
     */
    readonly role: 'definition' | 'usage' | 'classifier' | 'feature' | 'relationship' | 'other';
    /**
     * Its direct general classes, by metaclass name, in its language's abstract syntax (SysML 8.3,
     * KerML 8.3, "General Classes"); empty for a kind with none beyond `Element`. A kind conforms to
     * each of its generals, transitively (`conformsTo`).
     */
    readonly generals: readonly string[];
}

/** A kind object, written as its keyword when made a string. */
function kindOf<K extends string, M extends string, R extends ElementKindInfo['role']>(
    keyword: K, metaclass: M, role: R, generals: readonly string[],
): { readonly keyword: K; readonly metaclass: M; readonly role: R; readonly generals: readonly string[] } {
    return Object.freeze({ keyword, metaclass, role, generals, toString: () => keyword });
}

/**
 * The kinds of KerML's elements (KerML 8.3), which SysML takes over. A kind is
 * an object, compared by identity, so a KerML kind is never a SysML kind with
 * the same keyword (`flow`); its language is the table that declares it.
 */
export const KerMLElementKind = {
    Package: kindOf('package', 'Package', 'other', ['Namespace']),
    Namespace: kindOf('namespace', 'Namespace', 'other', ['Element']),
    Comment: kindOf('comment', 'Comment', 'other', ['AnnotatingElement']),
    Doc: kindOf('doc', 'Documentation', 'other', ['Comment']),
    TextualRepresentation: kindOf('rep', 'TextualRepresentation', 'other', ['AnnotatingElement']),
    Alias: kindOf('alias', 'Alias', 'other', []),
    Import: kindOf('import', 'Import', 'other', ['Relationship']),
    Dependency: kindOf('dependency', 'Dependency', 'relationship', ['Relationship']),
    Type: kindOf('type', 'Type', 'other', ['Namespace']),
    Classifier: kindOf('classifier', 'Classifier', 'classifier', ['Type']),
    Class: kindOf('class', 'Class', 'classifier', ['Classifier']),
    DataType: kindOf('datatype', 'DataType', 'classifier', ['Classifier']),
    Structure: kindOf('struct', 'Structure', 'classifier', ['Class']),
    Association: kindOf('assoc', 'Association', 'classifier', ['Classifier', 'Relationship']),
    AssociationStructure: kindOf('assoc struct', 'AssociationStructure', 'classifier', ['Association', 'Structure']),
    Behavior: kindOf('behavior', 'Behavior', 'classifier', ['Class']),
    Function: kindOf('function', 'Function', 'classifier', ['Behavior']),
    Predicate: kindOf('predicate', 'Predicate', 'classifier', ['Function']),
    Interaction: kindOf('interaction', 'Interaction', 'classifier', ['Behavior', 'Association']),
    Metaclass: kindOf('metaclass', 'Metaclass', 'classifier', ['Structure']),
    Feature: kindOf('feature', 'Feature', 'feature', ['Type']),
    Step: kindOf('step', 'Step', 'feature', ['Feature']),
    Expression: kindOf('expr', 'Expression', 'feature', ['Step']),
    BooleanExpression: kindOf('bool', 'BooleanExpression', 'feature', ['Expression']),
    Invariant: kindOf('inv', 'Invariant', 'feature', ['BooleanExpression']),
    Connector: kindOf('connector', 'Connector', 'feature', ['Relationship', 'Feature']),
    BindingConnector: kindOf('binding', 'BindingConnector', 'feature', ['Connector']),
    Succession: kindOf('succession', 'Succession', 'feature', ['Connector']),
    Flow: kindOf('flow', 'Flow', 'feature', ['Step', 'Connector']),
    SuccessionFlow: kindOf('succession flow', 'SuccessionFlow', 'feature', ['Flow', 'Succession']),
    PayloadFeature: kindOf('payload feature', 'PayloadFeature', 'feature', ['Feature']),
    Multiplicity: kindOf('multiplicity', 'Multiplicity', 'feature', ['Feature']),
    MetadataFeature: kindOf('metadata', 'MetadataFeature', 'feature', ['AnnotatingElement', 'Feature']),
    Specialization: kindOf('specialization', 'Specialization', 'relationship', ['Relationship']),
    Conjugation: kindOf('conjugation', 'Conjugation', 'relationship', ['Relationship']),
    Disjoining: kindOf('disjoining', 'Disjoining', 'relationship', ['Relationship']),
    Subclassification: kindOf('subclassifier', 'Subclassification', 'relationship', ['Specialization']),
    FeatureTyping: kindOf('typing', 'FeatureTyping', 'relationship', ['Specialization']),
    Subsetting: kindOf('subset', 'Subsetting', 'relationship', ['Specialization']),
    Redefinition: kindOf('redefinition', 'Redefinition', 'relationship', ['Subsetting']),
    FeatureInverting: kindOf('inverting', 'FeatureInverting', 'relationship', ['Relationship']),
    TypeFeaturing: kindOf('featuring', 'TypeFeaturing', 'relationship', ['Relationship']),
    /** An element of no kind the server tracks: KerML's `Element`. */
    Unknown: kindOf('unknown', 'Element', 'other', []),
} as const satisfies Record<string, ElementKindInfo>;

/** A KerML element kind. */
export type KerMLElementKind = (typeof KerMLElementKind)[keyof typeof KerMLElementKind];

/**
 * The kinds of the elements SysML adds to KerML: its definitions and usages
 * (SysML 8.3). KerML's own kinds are `KerMLElementKind`'s.
 */
export const SysMLElementKind = {
    PartDef: kindOf('part def', 'PartDefinition', 'definition', ['ItemDefinition']),
    PartUsage: kindOf('part', 'PartUsage', 'usage', ['ItemUsage']),
    AttributeDef: kindOf('attribute def', 'AttributeDefinition', 'definition', ['Definition', 'DataType']),
    AttributeUsage: kindOf('attribute', 'AttributeUsage', 'usage', ['Usage']),
    PortDef: kindOf('port def', 'PortDefinition', 'definition', ['Structure', 'OccurrenceDefinition']),
    ConjugatedPortDef: kindOf('conjugated', 'ConjugatedPortDefinition', 'other', ['PortDefinition']),
    PortUsage: kindOf('port', 'PortUsage', 'usage', ['OccurrenceUsage']),
    ConnectionDef: kindOf('connection def', 'ConnectionDefinition', 'definition', ['PartDefinition', 'AssociationStructure']),
    ConnectionUsage: kindOf('connection', 'ConnectionUsage', 'usage', ['PartUsage', 'ConnectorAsUsage']),
    BindingConnectorAsUsage: kindOf('binding', 'BindingConnectorAsUsage', 'usage', ['ConnectorAsUsage', 'BindingConnector']),
    InterfaceDef: kindOf('interface def', 'InterfaceDefinition', 'definition', ['ConnectionDefinition']),
    InterfaceUsage: kindOf('interface', 'InterfaceUsage', 'usage', ['ConnectionUsage']),
    FlowDef: kindOf('flow def', 'FlowDefinition', 'definition', ['ActionDefinition', 'Interaction']),
    FlowUsage: kindOf('flow', 'FlowUsage', 'usage', ['Flow', 'ActionUsage', 'ConnectorAsUsage']),
    SuccessionFlowUsage: kindOf('succession flow', 'SuccessionFlowUsage', 'usage', ['FlowUsage', 'SuccessionFlow']),
    SuccessionAsUsage: kindOf('succession', 'SuccessionAsUsage', 'usage', ['Succession', 'ConnectorAsUsage']),
    ActionDef: kindOf('action def', 'ActionDefinition', 'definition', ['Behavior', 'OccurrenceDefinition']),
    ActionUsage: kindOf('action', 'ActionUsage', 'usage', ['Step', 'OccurrenceUsage']),
    PerformActionUsage: kindOf('perform action', 'PerformActionUsage', 'usage', ['ActionUsage', 'EventOccurrenceUsage']),
    ForkNode: kindOf('fork', 'ForkNode', 'usage', ['ControlNode']),
    JoinNode: kindOf('join', 'JoinNode', 'usage', ['ControlNode']),
    MergeNode: kindOf('merge', 'MergeNode', 'usage', ['ControlNode']),
    DecisionNode: kindOf('decide', 'DecisionNode', 'usage', ['ControlNode']),
    AcceptActionUsage: kindOf('accept', 'AcceptActionUsage', 'usage', ['ActionUsage']),
    SendActionUsage: kindOf('send', 'SendActionUsage', 'usage', ['ActionUsage']),
    AssignmentActionUsage: kindOf('assign', 'AssignmentActionUsage', 'usage', ['ActionUsage']),
    TerminateActionUsage: kindOf('terminate', 'TerminateActionUsage', 'usage', ['ActionUsage']),
    IfActionUsage: kindOf('if', 'IfActionUsage', 'usage', ['ActionUsage']),
    WhileLoopActionUsage: kindOf('while', 'WhileLoopActionUsage', 'usage', ['LoopActionUsage']),
    ForLoopActionUsage: kindOf('for', 'ForLoopActionUsage', 'usage', ['LoopActionUsage']),
    StateDef: kindOf('state def', 'StateDefinition', 'definition', ['ActionDefinition']),
    StateUsage: kindOf('state', 'StateUsage', 'usage', ['ActionUsage']),
    ExhibitStateUsage: kindOf('exhibit state', 'ExhibitStateUsage', 'usage', ['PerformActionUsage', 'StateUsage']),
    TransitionUsage: kindOf('transition', 'TransitionUsage', 'usage', ['ActionUsage']),
    RequirementDef: kindOf('requirement def', 'RequirementDefinition', 'definition', ['ConstraintDefinition']),
    RequirementUsage: kindOf('requirement', 'RequirementUsage', 'usage', ['ConstraintUsage']),
    ConcernDef: kindOf('concern def', 'ConcernDefinition', 'definition', ['RequirementDefinition']),
    ConcernUsage: kindOf('concern', 'ConcernUsage', 'usage', ['RequirementUsage']),
    ConstraintDef: kindOf('constraint def', 'ConstraintDefinition', 'definition', ['Predicate', 'OccurrenceDefinition']),
    ConstraintUsage: kindOf('constraint', 'ConstraintUsage', 'usage', ['BooleanExpression', 'OccurrenceUsage']),
    AssertConstraintUsage: kindOf('assert constraint', 'AssertConstraintUsage', 'usage', ['Invariant', 'ConstraintUsage']),
    RequirementConstraintUsage: kindOf('requirement constraint', 'RequirementConstraintUsage', 'usage', ['ConstraintUsage']),
    SatisfyRequirementUsage: kindOf('satisfy requirement', 'SatisfyRequirementUsage', 'usage', ['AssertConstraintUsage', 'RequirementUsage']),
    ObjectiveRequirementUsage: kindOf('objective', 'RequirementUsage', 'usage', ['ConstraintUsage']),
    VerifyRequirementUsage: kindOf('verify requirement', 'RequirementUsage', 'usage', ['ConstraintUsage']),
    ItemDef: kindOf('item def', 'ItemDefinition', 'definition', ['Structure', 'OccurrenceDefinition']),
    ItemUsage: kindOf('item', 'ItemUsage', 'usage', ['OccurrenceUsage']),
    AllocationDef: kindOf('allocation def', 'AllocationDefinition', 'definition', ['ConnectionDefinition']),
    AllocationUsage: kindOf('allocation', 'AllocationUsage', 'usage', ['ConnectionUsage']),
    UseCaseDef: kindOf('use case def', 'UseCaseDefinition', 'definition', ['CaseDefinition']),
    UseCaseUsage: kindOf('use case', 'UseCaseUsage', 'usage', ['CaseUsage']),
    IncludeUseCaseUsage: kindOf('include use case', 'IncludeUseCaseUsage', 'usage', ['PerformActionUsage', 'UseCaseUsage']),
    ActorUsage: kindOf('actor', 'ActorUsage', 'usage', ['PartUsage']),
    SubjectUsage: kindOf('subject', 'SubjectUsage', 'usage', ['ReferenceUsage']),
    StakeholderUsage: kindOf('stakeholder', 'StakeholderUsage', 'usage', ['PartUsage']),
    EnumDef: kindOf('enum def', 'EnumerationDefinition', 'definition', ['AttributeDefinition']),
    EnumUsage: kindOf('enum', 'EnumerationUsage', 'usage', ['AttributeUsage']),
    CalcDef: kindOf('calc def', 'CalculationDefinition', 'definition', ['ActionDefinition', 'Function']),
    CalcUsage: kindOf('calc', 'CalculationUsage', 'usage', ['ActionUsage', 'Expression']),
    ViewDef: kindOf('view def', 'ViewDefinition', 'definition', ['PartDefinition']),
    ViewUsage: kindOf('view', 'ViewUsage', 'usage', ['PartUsage']),
    ViewpointDef: kindOf('viewpoint def', 'ViewpointDefinition', 'definition', ['RequirementDefinition']),
    ViewpointUsage: kindOf('viewpoint', 'ViewpointUsage', 'usage', ['RequirementUsage']),
    OccurrenceDef: kindOf('occurrence def', 'OccurrenceDefinition', 'definition', ['Definition', 'Class']),
    OccurrenceUsage: kindOf('occurrence', 'OccurrenceUsage', 'usage', ['Usage']),
    EventOccurrenceUsage: kindOf('event occurrence', 'EventOccurrenceUsage', 'usage', ['OccurrenceUsage']),
    RefUsage: kindOf('ref', 'ReferenceUsage', 'usage', ['Usage']),
    MetadataDef: kindOf('metadata def', 'MetadataDefinition', 'definition', ['ItemDefinition', 'Metaclass']),
    MetadataUsage: kindOf('metadata', 'MetadataUsage', 'usage', ['ItemUsage', 'MetadataFeature']),
    RenderingDef: kindOf('rendering def', 'RenderingDefinition', 'definition', ['PartDefinition']),
    RenderingUsage: kindOf('rendering', 'RenderingUsage', 'usage', ['PartUsage']),
    CaseDef: kindOf('case def', 'CaseDefinition', 'definition', ['CalculationDefinition']),
    CaseUsage: kindOf('case', 'CaseUsage', 'usage', ['CalculationUsage']),
    AnalysisCaseDef: kindOf('analysis case def', 'AnalysisCaseDefinition', 'definition', ['CaseDefinition']),
    AnalysisCaseUsage: kindOf('analysis case', 'AnalysisCaseUsage', 'usage', ['CaseUsage']),
    VerificationCaseDef: kindOf('verification def', 'VerificationCaseDefinition', 'definition', ['CaseDefinition']),
    VerificationCaseUsage: kindOf('verification', 'VerificationCaseUsage', 'usage', ['CaseUsage']),
} as const satisfies Record<string, ElementKindInfo>;

/** A SysML element kind. */
export type SysMLElementKind = (typeof SysMLElementKind)[keyof typeof SysMLElementKind];

/** A succession among an action's body items, by the names of its ends (`SysMLSymbol.controlFlows`). */
export interface ControlFlow {
    source: string;
    target: string;
    guard?: string;
    branch?: boolean;
    sourceChain?: ReferenceChain;
    targetChain?: ReferenceChain;
}

/**
 * A symbol entry in the symbol table: an element of a KerML or a SysML
 * document, its `language` telling which language defines its kind.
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
     * For a usage whose name depends on name resolution, a perform action,
     * exhibit state or include use case usage named after the feature it
     * redefines (SysML 8.3.17.14): its declaration as written, as `declaration`
     * gives it when it is anonymous. Its `symbolId` is derived from this, not
     * from its name, so the ID stays the same whether or not the redefined
     * feature resolves. Never shown.
     */
    idDeclaration?: string;
    /**
     * For an anonymous element only: its specialization part as written
     * (`: Engine`, `:> p0`, `: Wheel[4]`) -- what the standard's graphical
     * notation shows in place of a name (8.2.3.6). Absent when it has none.
     */
    specialization?: string;
    /**
     * For a connection, interface, allocation or binding usage, and a KerML
     * connector, binding connector or succession: the reference paths of its ends, in
     * declaration order (`['a.p', 'b.p']` for `connect a.p to b.p;`; an end
     * with its own name, `e ::> d.p`, gives `d.p`).
     */
    ends?: string[];
    /**
     * The element each end names, as its head name: a feature chain's first segment without its port
     * (`a` for `a.out`), and a quoted name with a dot kept whole (`a.b` for `'a.b'`). Aligned with `ends`.
     */
    endHeads?: string[];
    /** A succession usage's two ends as feature chains, resolved by ID where they are used (SysML 7.6.1). */
    endChains?: (ReferenceChain | undefined)[];
    /**
     * The feature chain of each end's reference as written, aligned with `ends`; absent for an
     * element whose ends are not written as end members (a succession shorthand, a bare `then`).
     */
    endPaths?: WrittenReferenceChain[];
    /** Whether this is the succession of a `then` with no occurrence usage before it in its body (SysML 7.13.5, 7.17.4). */
    lacksSource?: boolean;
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
    /** The kind of the element */
    kind: KerMLElementKind | SysMLElementKind;
    /**
     * The language whose abstract syntax defines the element's kind (KerML 8.3,
     * SysML 8.3), not its document's: a package in a SysML document is `kerml`.
     */
    language: 'kerml' | 'sysml';
    /**
     * For a package: whether it is a library package (`library package`,
     * `standard library package`), a `LibraryPackage` of its own (KerML
     * 8.3.4.13.3), though reported with the kind `Package`.
     */
    isLibraryPackage?: boolean;
    /** For a library package: whether it is one of the standard library, `standard library package` (SysML 8.2.2.5). */
    isStandardLibraryPackage?: boolean;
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
    /**
     * A conjugate of a port definition, which the standard implies without text of its own: the
     * conjugated port definition (SysML 7.12.3, 8.3.12.2) and the conjugated features it has
     * (8.3.12.4). Its ranges are the original's.
     * It is reported in `sysml/model`, but is no outline entry or navigation symbol of its own.
     */
    conjugated?: boolean;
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
    /**
     * For an alias: the qualified name after `for`, as written (KerML 7.2.5.2,
     * 8.2.3.4.1 `AliasMember`), which names the alias's member element.
     */
    aliasTarget?: { readonly global: boolean; readonly names: readonly string[] };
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
     * The result expression that ends the element's own body, as written, with whitespace and notes
     * between its parts as one space: the condition of a constraint, the result of a calculation,
     * case or KerML function or expression (SysML 8.2.2.19, 8.2.2.20, 8.2.2.22, KerML 8.2.5.7.1
     * `ResultExpressionMember`).
     */
    resultExpression?: string;
    /**
     * Keywords of the element's own prefix and multiplicity part, in written
     * order (`in`, `abstract`, `constant`, `ref`, `end`, `ordered`, ...).
     */
    prefixKeywords?: string[];
    /**
     * True for a result parameter: the usage owned by a `ReturnParameterMember`
     * (SysML 8.2.2.19, also in a case body, 7.23.2), or the feature owned by a
     * `ReturnFeatureMember` (KerML 8.2.5.7.1), whose direction is `out`
     * (KerML 8.3.4.7.8).
     */
    isReturn?: boolean;
    /** The direction keyword written in a result parameter's own prefix (`return in r`), and where; absent if none is. */
    resultDirection?: { readonly keyword: string; readonly range: Range };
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
    /** The head names of a flow's ends, as `endHeads` (a port gives its part, a quoted name with a dot stays whole). */
    flowEndHeads?: { source?: string; target?: string };
    /** Each of a flow's ends as a feature chain as written, its flow feature last (`a.b.out`); absent for an end with a syntax error. */
    flowEndPaths?: { source?: WrittenReferenceChain; target?: WrittenReferenceChain };
    /**
     * The requirement a satisfy requirement usage satisfies, and its `by` subject, as written
     * (SysML 8.2.2.21.2, 7.21.4): the typing of its declaration, or its shorthand reference.
     */
    satisfaction?: { requirement?: string; subject?: string; subjectPath?: string[]; subjectChain?: ReferenceChain; asserted?: boolean };
    /**
     * True for an assert constraint usage or a satisfy requirement usage declared with `not`
     * (SysML 7.20.3, 7.21.4), and a KerML invariant declared with `false` (KerML 8.2.5.7.4):
     * it asserts that its constraint is false (KerML 8.3.4.7.5 `Invariant::isNegated`).
     */
    isNegated?: boolean;
    /**
     * The requirement a verify requirement usage verifies (SysML 7.24.2, 8.2.2.21): the typing of its
     * declaration (`verify requirement q : Q`), or its shorthand reference (`verify Q;`), as written.
     */
    verification?: { requirement?: string };
    /**
     * The elements a metadata usage names after `about`, as written, each a reference to resolve
     * (`annotatedElementIdsOf`); undefined without an `about` clause, the usage then annotating its owner
     * (SysML 7.27.2, 8.2.2.27 MetadataUsage; KerML 8.2.3.3 Annotation).
     */
    annotatedElements?: ReferenceChain[];
    /**
     * For an assumed or required constraint usage of a requirement (SysML 8.3.21.6, 8.3.21.7): whether
     * the membership is an `assumption` (`assume`) or a `requirement` (`require`).
     */
    requirementKind?: 'assumption' | 'requirement';
    /** Accepter text used to trigger a transition usage. */
    transitionTrigger?: string;
    /** The successions among an action's body items; `branch` is a guarded or an `else` one, a branch of a decision. */
    controlFlows?: ControlFlow[];
    /** For an action node, the name its flows refer to it by: its own, else its keyword (`accept`, `merge`, SysML 7.17.3). */
    nodeName?: string;
    /** Whether a terminate action names no occurrence to end, so it ends the action that holds it (SysML 7.17.10, 8.3.17.16). */
    terminatesOwner?: boolean;
    /** Whether a usage is declared with `variant` (SysML 7.6.7, 8.3.6.5). */
    isVariant?: boolean;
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
    /**
     * View rendering reference (e.g., "Views::asElementTable"); `''` when the view declares
     * its own rendering without a name, so it inherits none.
     */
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
    /**
     * For a relationship declared on its own (KerML 8.2.4.1.2 `Specialization`,
     * 8.2.4.2.2 `Subclassification`, 8.2.4.3 `FeatureTyping`, `Subsetting`,
     * `Redefinition`): its specific type or feature as written, whose general
     * `target` is. Absent for a specialization of the declaring element itself.
     */
    specific?: { target: string; chain: ReferenceChain };
}

/**
 * The language defining a specialization: SysML for a conjugated port typing
 * (SysML 8.3.12.3), else KerML's typing, subclassification, subsetting or
 * redefinition (KerML 8.3.3).
 */
export function specializationLanguage(specialization: OwnedSpecialization): 'kerml' | 'sysml' {
    return specialization.conjugated ? 'sysml' : 'kerml';
}

/** A reference as parsed: a feature chain of qualified names, each with its names and whether it is global (`$::`). */
export type ReferenceChain = readonly { readonly global: boolean; readonly names: readonly string[] }[];

/**
 * A feature chain as written (SysML 7.6.6), one link per
 * feature: each link's qualified name, its text as written and its range.
 */
export type WrittenReferenceChain = readonly { readonly global: boolean; readonly names: readonly string[]; readonly text: string; readonly range: Range }[];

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
 * metadata usage `@` and its metadata definition, however it is written and
 * without its `about` list (SysML 8.2.2.27); for another anonymous
 * element its declaration without a name, as the standard's graphical
 * notation shows it (8.2.3.6) -- its specialization part (`: Engine`); else
 * what it connects: a transition's states, a flow's source and target, or a
 * binary connector's ends with an arrow for `to` (`s1→s2`, `a.p→b.p`), an n-ary connector's ends joined by
 * `-`; else its declaration as written.
 */
export function displayName(symbol: SysMLSymbol): string {
    if (symbol.shortName) return symbol.name ? `<${symbol.shortName}> ${symbol.name}` : `<${symbol.shortName}>`;
    if (symbol.name) return symbol.name;
    if (symbol.kind === SysMLElementKind.MetadataUsage) {
        const typing = symbol.ownedSpecializations?.find(specialization => specialization.kind === 'typing');
        if (typing) return `@${typing.target}`;
    }
    if (symbol.specialization) return symbol.specialization;
    if (symbol.source && symbol.target) return `${symbol.source}→${symbol.target}`;
    const flow = symbol.flowDetails;
    if (flow?.source && flow.target) return `${flow.source}→${flow.target}`;
    if (symbol.ends) return symbol.ends.join(symbol.ends.length === 2 ? '→' : '-');
    return symbol.declaration || symbol.kind.keyword;
}

/**
 * Usages that perform, exhibit or include an element: named after the element
 * they refer to when they declare no name of their own, and after the feature
 * they redefine when they refer to none (8.3.17.14).
 */
export const PERFORMING_USAGE_KINDS: ReadonlySet<SysMLElementKind | KerMLElementKind> = new Set([
    SysMLElementKind.PerformActionUsage,
    SysMLElementKind.ExhibitStateUsage,
    SysMLElementKind.IncludeUseCaseUsage,
]);

/** A SysML definition (SysML 8.3.6). */
export function isDefinition(kind: SysMLElementKind | KerMLElementKind): boolean {
    return kind.role === 'definition';
}

/** A SysML usage (SysML 8.3.6). */
export function isUsage(kind: SysMLElementKind | KerMLElementKind): boolean {
    return kind.role === 'usage';
}

/** A KerML classifier (KerML 8.3.3.2): a classifier, class, data type, structure, association, behavior, function, … */
export function isKerMLClassifier(kind: SysMLElementKind | KerMLElementKind): boolean {
    return kind.role === 'classifier';
}

/** A KerML feature (KerML 8.3.3.3): a feature, step, expression, connector, succession, flow, … */
export function isKerMLFeature(kind: SysMLElementKind | KerMLElementKind): boolean {
    return kind.role === 'feature';
}

/**
 * A type (KerML 8.3.3.1), which inherits the memberships of its generals: a
 * SysML definition or usage, or a KerML type, classifier or feature.
 */
export function isType(kind: SysMLElementKind | KerMLElementKind): boolean {
    return isDefinition(kind) || isUsage(kind) || isKerMLClassifier(kind) || isKerMLFeature(kind) || kind === KerMLElementKind.Type;
}

/** Whether an element is a regular or succession flow usage. */
export function isFlowUsage(kind: SysMLElementKind | KerMLElementKind): boolean {
    return kind === SysMLElementKind.FlowUsage || kind === SysMLElementKind.SuccessionFlowUsage;
}

/**
 * Whether an element is a succession of either language: a succession usage
 * (SysML 8.3.13.6) or a KerML succession (KerML 8.3.4.9.6). A succession orders
 * usages, so it is neither a caller nor a connector.
 */
export function isSuccession(kind: SysMLElementKind | KerMLElementKind): boolean {
    return kind === SysMLElementKind.SuccessionAsUsage || kind === KerMLElementKind.Succession;
}

/**
 * Whether `kind` is a flow's payload feature, which takes the ID and the name of a member of its
 * flow's name after it: numbered after it (`ElementRegistry`), found after it (`NamespaceResolver`) and
 * indexed by name after it (`SymbolTable`).
 */
export function isPayloadFeature(kind: KerMLElementKind | SysMLElementKind): boolean {
    return kind === KerMLElementKind.PayloadFeature;
}

/**
 * Whether an element is a flow of either language: a regular or succession
 * flow usage (SysML 8.3.16), or a KerML flow or succession flow (KerML 8.3.4.9).
 */
export function isFlow(kind: SysMLElementKind | KerMLElementKind): boolean {
    return isFlowUsage(kind) || kind === KerMLElementKind.Flow || kind === KerMLElementKind.SuccessionFlow;
}

const KERML_KINDS: ReadonlySet<SysMLElementKind | KerMLElementKind> = new Set(Object.values(KerMLElementKind));

/** The language whose abstract syntax defines an element kind: the table that declares it. */
export function kindLanguage(kind: SysMLElementKind | KerMLElementKind): 'kerml' | 'sysml' {
    return KERML_KINDS.has(kind) ? 'kerml' : 'sysml';
}

/** An element kind as the textual notation writes it, as `sysml/model` reports it. */
export function getKind(kind: SysMLElementKind | KerMLElementKind): string {
    return kind.keyword;
}

/** An element kind's metaclass name in its language's abstract syntax (KerML 8.3, SysML 8.3). */
export function toMetaclassName(kind: SysMLElementKind | KerMLElementKind): string {
    return kind.metaclass;
}

/**
 * A kind for each metaclass, for `metaclassesOf`. Kinds may share a metaclass (an objective, a verify requirement and a
 * requirement are all `RequirementUsage`); such kinds have the same generals, so the one kept gives the same answer.
 */
const KINDS_BY_METACLASS = new Map<string, SysMLElementKind | KerMLElementKind>(
    [...Object.values(SysMLElementKind), ...Object.values(KerMLElementKind)].map(kind => [kind.metaclass, kind]),
);

/**
 * The general classes of the abstract metaclasses that no kind has, and that a kind's conformance walk reaches:
 * each is read from its clause, so the walk does not stop at it.
 */
const ABSTRACT_GENERALS: ReadonlyMap<string, readonly string[]> = new Map([
    ['Usage', ['Feature']],                       // SysML 8.3.6.4
    ['ConnectorAsUsage', ['Connector', 'Usage']], // SysML 8.3.13.5
    ['ControlNode', ['ActionUsage']],             // SysML 8.3.17.6
    ['LoopActionUsage', ['ActionUsage']],         // SysML 8.3.17.12
    // KerML 8.3.4.4.3. A connection definition lists it as a general class (SysML 8.3.13.3), so the walk
    // from it reaches `Association`. Its `Structure` general is also reached through `PartDefinition`, so
    // for the clashes checked today it changes no answer; it is kept so the table matches the spec's generals.
    ['AssociationStructure', ['Association', 'Structure']],
]);

/** The general classes of a metaclass: its kind's, or for an abstract metaclass, its own. */
function generalsOf(metaclass: string): readonly string[] {
    return KINDS_BY_METACLASS.get(metaclass)?.generals ?? ABSTRACT_GENERALS.get(metaclass) ?? [];
}

const ancestorsByMetaclass = new Map<string, ReadonlySet<string>>();

/** A metaclass and every general class it has, directly or indirectly (KerML 8.3.2.4.3 `oclKindOf`). */
function metaclassesOf(metaclass: string): ReadonlySet<string> {
    let ancestors = ancestorsByMetaclass.get(metaclass);
    if (!ancestors) {
        const found = new Set<string>([metaclass]);
        const queue = [metaclass];
        for (const current of queue) {
            for (const general of generalsOf(current)) {
                if (found.has(general)) continue;
                found.add(general);
                queue.push(general);
            }
        }
        ancestors = found;
        ancestorsByMetaclass.set(metaclass, ancestors);
    }
    return ancestors;
}

/** Whether a kind conforms to another: its metaclass is that metaclass or one of its specializations (SysML 8.3, KerML 8.3). */
export function conformsTo(kind: SysMLElementKind | KerMLElementKind, general: SysMLElementKind | KerMLElementKind): boolean {
    return metaclassesOf(kind.metaclass).has(general.metaclass);
}

/**
 * Whether a usage of a kind is a step of an action (SysML 7.17.1): an action usage of any kind, but not a transition, a
 * flow or a message, which order or relate steps (SysML 7.16.1, 7.18.3).
 */
export function isActionStep(kind: SysMLElementKind | KerMLElementKind): boolean {
    return conformsTo(kind, SysMLElementKind.ActionUsage) && kind !== SysMLElementKind.TransitionUsage && !conformsTo(kind, SysMLElementKind.FlowUsage);
}

const CONTROL_NODES: ReadonlySet<SysMLElementKind | KerMLElementKind> = new Set([
    SysMLElementKind.MergeNode, SysMLElementKind.DecisionNode, SysMLElementKind.JoinNode, SysMLElementKind.ForkNode,
]);

/** Whether a kind is a control node (SysML 7.17.3): a merge, decision, join or fork node. */
export function isControlNode(kind: SysMLElementKind | KerMLElementKind): boolean {
    return CONTROL_NODES.has(kind);
}

const ACTION_NODES: ReadonlySet<SysMLElementKind | KerMLElementKind> = new Set([
    ...CONTROL_NODES,
    SysMLElementKind.SendActionUsage, SysMLElementKind.AcceptActionUsage, SysMLElementKind.AssignmentActionUsage,
    SysMLElementKind.TerminateActionUsage, SysMLElementKind.IfActionUsage, SysMLElementKind.WhileLoopActionUsage,
    SysMLElementKind.ForLoopActionUsage,
]);

/** Whether a kind is an action node with a keyword of its own (SysML 8.2.2.17.2 `ActionNode`): a control, send, accept, ... node. */
export function isActionNode(kind: SysMLElementKind | KerMLElementKind): boolean {
    return ACTION_NODES.has(kind);
}

const STATES: ReadonlySet<SysMLElementKind | KerMLElementKind> = new Set([
    SysMLElementKind.StateDef, SysMLElementKind.StateUsage, SysMLElementKind.ExhibitStateUsage,
]);

/** Whether a kind is a state definition or a state usage, exhibited ones included (SysML 7.18.2, 7.18.4). */
export function isState(kind: SysMLElementKind | KerMLElementKind): boolean {
    return STATES.has(kind);
}

/**
 * Whether two members of one namespace that share a name, or short name, are indistinguishable by
 * their kinds: one's kind conforms to the other's (KerML 8.3.2.4.3 `isDistinguishableFrom`). Two
 * kinds conform to themselves, so two members of one kind are indistinguishable.
 */
export function areIndistinguishable(kind: SysMLElementKind | KerMLElementKind, other: SysMLElementKind | KerMLElementKind): boolean {
    return conformsTo(kind, other) || conformsTo(other, kind);
}

/**
 * The verification case a verify requirement usage verifies for (SysML 7.24.2, 8.3.24.2): the
 * verification case definition or usage that owns the objective the usage is in. Undefined for any other owner, so a
 * verify usage outside the objective of a verification case verifies nothing.
 *
 * @param lookup resolves an element ID to its symbol, in the table or the document the usage is in.
 */
export function verifyingCaseOf(verify: SysMLSymbol, lookup: (symbolId: string) => SysMLSymbol | undefined): SysMLSymbol | undefined {
    if (verify.kind !== SysMLElementKind.VerifyRequirementUsage || !verify.parentId) return undefined;
    const objective = lookup(verify.parentId);
    if (objective?.kind !== SysMLElementKind.ObjectiveRequirementUsage || !objective.parentId) return undefined;
    const verificationCase = lookup(objective.parentId);
    return verificationCase?.kind === SysMLElementKind.VerificationCaseDef || verificationCase?.kind === SysMLElementKind.VerificationCaseUsage
        ? verificationCase
        : undefined;
}

/**
 * Whether `symbol` is a metadata usage, or a feature its body gives a value, at any depth (SysML 7.27.2, 8.2.2.27
 * `MetadataBodyUsage`). They annotate the model: they are no features of it, and the names of the features are
 * those the metadata definition declares.
 *
 * @param lookup resolves an element ID to its symbol, in the table or the document the symbol is in.
 */
export function isMetadataContent(symbol: SysMLSymbol, lookup: (symbolId: string) => SysMLSymbol | undefined): boolean {
    let current: SysMLSymbol | undefined = symbol;
    while (current?.kind === SysMLElementKind.RefUsage) current = current.parentId ? lookup(current.parentId) : undefined;
    return current?.kind === SysMLElementKind.MetadataUsage;
}

/**
 * The owned reference subsetting of a usage (SysML 8.3.21.7 `ownedReferenceSubsetting`): the `references` clause or
 * the shorthand reference of a satisfy or verify requirement usage. Undefined for a usage without one.
 */
export function referenceSubsettingOf(symbol: SysMLSymbol): OwnedSpecialization | undefined {
    return symbol.ownedSpecializations?.find(s => s.kind === 'referenceSubsetting');
}
