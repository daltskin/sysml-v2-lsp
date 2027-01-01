import { KerMLParser } from '../generated/KerMLParser.js';
import { SysMLv2Parser } from '../generated/SysMLv2Parser.js';
import { KerMLLexer } from '../generated/KerMLLexer.js';
import { SysMLv2Lexer } from '../generated/SysMLv2Lexer.js';
import { ErrorNode, ParserRuleContext, ParseTree, TerminalNode, Token } from 'antlr4ng';
import { Range } from 'vscode-languageserver/node';
import { RuleSet, TokenSet } from '../language/grammarBinding.js';
import { type LanguageDefinition } from '../language/languages.js';
import { ParseResult } from '../parser/parseDocument.js';
import { contextToRange, tokenToRange } from '../parser/positionUtils.js';
import { conjugatePrefixKeywords, escapedName, joinQualifiedName, joinReference, scanQualifiedNames, splitFeatureChain, splitQualifiedName, unquoteName as decodeName } from '../utils/identUtils.js';
import { ElementRegistry, type GivenIdOf, type RegistryElement, type RegistryRelationship } from './elementRegistry.js';
import { bodyItemOf, bodyOf, hasDeclarationError, isReadUsage, isTargetSuccession, itemSourceOf, occurrenceUsageOf, shorthandSourceOf, startsWithBareThen, UNREAD, type ShorthandSource } from './successionShorthand.js';
import { rejectedThen } from '../parser/thenShorthand.js';
import { buildSymbolIndexes, NamespaceResolver, type SymbolIndexes } from './namespaceResolver.js';
import { FilterExpr, ImportTarget, OwnedSpecialization, PERFORMING_USAGE_KINDS, ReferenceChain, WrittenReferenceChain, KerMLElementKind, SysMLSymbol, type ControlFlow, displayName, isActionStep, isAnonymous, isDefinition, isFlow, isPayloadFeature, isUsage as isUsageKind, memberNamesOf, nameText, SysMLElementKind, isKerMLClassifier, isKerMLFeature, isType, kindLanguage, referenceSubsettingOf, verifyingCaseOf } from './sysmlElements.js';

/** The ends of a succession, as the elements declared next to it, or as the names it gives them (`SymbolTable.shorthandEndsOf`). */
export interface ShorthandEnds {
    source?: SysMLSymbol;
    /** The name a `first` item gives the source, where it isn't a declaration. */
    sourceChain?: ReferenceChain;
    target?: SysMLSymbol;
    /** The name of the target, where the `then` names it instead of declaring it. */
    targetChain?: ReferenceChain;
}

/**
 * The action nodes other than control nodes (SysML 8.2.2.17.4 to 8.2.2.17.7), also as a state's action (8.2.2.18.1). Those of `STRUCTURED_NODE_RULES` hold the
 * items of other actions, their bodies.
 */
const ACTION_NODE_RULES = RuleSet.matching(ruleName => ['sendNode', 'acceptNode', 'assignmentNode', 'terminateNode',
    'ifNode', 'whileLoopNode', 'forLoopNode', 'stateSendActionUsage', 'stateAcceptActionUsage', 'stateAssignmentActionUsage'].includes(ruleName));
const STRUCTURED_NODE_RULES = RuleSet.matching(ruleName => ['ifNode', 'whileLoopNode', 'forLoopNode'].includes(ruleName));

/** The parameters and bodies an action node owns inside its declaration: other elements, with declarations of their own. */
const ACTION_NODE_PARAMETER_RULES = RuleSet.matching(ruleName => ['payloadParameterMember', 'nodeParameterMember',
    'emptyParameterMember', 'assignmentTargetMember', 'expressionParameterMember', 'actionBodyParameterMember',
    'ifNodeParameterMember', 'forVariableDeclarationMember'].includes(ruleName));

/** The keywords that make an action an action node of `ACTION_NODE_RULES`. */
const ACTION_NODE_KEYWORD_TOKENS = new TokenSet({
    kerml: [KerMLLexer.IF, KerMLLexer.FOR],
    sysml: [SysMLv2Lexer.SEND, SysMLv2Lexer.ACCEPT, SysMLv2Lexer.ASSIGN, SysMLv2Lexer.TERMINATE, SysMLv2Lexer.WHILE, SysMLv2Lexer.LOOP],
});

/** The rules between an action node and the declaration of its own name and type (SysML 8.2.2.17.2 `ActionNodeUsageDeclaration`). */
const ACTION_NODE_DECLARATION_RULES = RuleSet.matching(ruleName => ['actionNodeUsageDeclaration', 'actionUsageDeclaration'].includes(ruleName));

// ── ruleIndex-based lookup tables ───────────────────────────────────
// These replace the toLowerCase() + string-comparison chains with O(1)
// numeric lookups, eliminating hundreds of thousands of short-lived
// string allocations during multi-file symbol table construction.

/** Rules that are an element's body (`...Body`), where its declaration ends */
const BODY_RULES = RuleSet.matching(ruleName => ruleName.endsWith('Body'));

/** The names of the rules between a body and its imports: its items, elements and parts (`calculationBodyPart`, `actionBodyItem`, `typeBodyElement`, ...). */
export const BODY_ITEM_RULE_NAME = /Body(Item|Element|Part)$/;
const BODY_ITEM_RULES = RuleSet.matching(ruleName => BODY_ITEM_RULE_NAME.test(ruleName));

/**
 * The bodies whose items may be imports: package, namespace and type bodies (KerML 8.2.3.4.1,
 * 8.2.4.1.1), a function's body (KerML 8.2.5.7.1), and SysML's definition, interface, action,
 * state, calculation, requirement, case and view bodies (SysML 8.2.2), and a metadata body
 * (SysML 8.2.2.27 MetadataBody). Enumeration and relationship bodies allow none.
 */
export const IMPORT_OWNING_BODY_RULE_NAMES: readonly string[] = [
    'packageBody', 'namespaceBody', 'typeBody', 'functionBody', 'definitionBody', 'interfaceBody',
    'actionBody', 'stateDefBody', 'stateUsageBody', 'calculationBody', 'requirementBody', 'caseBody',
    'viewDefinitionBody', 'viewBody', 'metadataBody',
];
const IMPORT_OWNING_BODY_RULES = RuleSet.matching(ruleName => IMPORT_OWNING_BODY_RULE_NAMES.includes(ruleName));

/**
 * The items of a namespace's body that can be an import or a package's filter:
 * KerML's namespace and type body elements (KerML 8.2.3.4.1, 8.2.4.1.1), and
 * SysML's package body elements and definition body items (SysML 8.2.2.5.1, 8.2.2.6.2).
 */
const NAMESPACE_BODY_ITEM_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_namespaceBodyElement,                                      // 35
        KerMLParser.RULE_typeBodyElement,                                           // 63
    ],
    sysml: [
        SysMLv2Parser.RULE_packageBodyElement,                                      // 178
        SysMLv2Parser.RULE_definitionBodyItem,                                      // 188
    ],
});

/**
 * The declaration rules through which a usage's own `ValuePart` is reached
 * from its element rule (SysML v2 8.2.2.6.2 `UsageCompletion`, 8.2.2.14.2
 * `InterfaceUsageDeclaration`, 8.2.2.16 `FlowDeclaration`/`MessageDeclaration`,
 * 8.2.2.17.2 `ActionUsageDeclaration`/`PerformActionUsageDeclaration`, 8.2.2.20
 * `ConstraintUsageDeclaration`). Any other rule owns its own elements or values.
 */
const VALUE_DECLARATION_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_flowDeclaration,                 // 156
    ],
    sysml: [
        SysMLv2Parser.RULE_usage,                         // 201
        SysMLv2Parser.RULE_usageCompletion,               // 203
        SysMLv2Parser.RULE_actionUsageDeclaration,        // 288
        SysMLv2Parser.RULE_performActionUsageDeclaration, // 290
        SysMLv2Parser.RULE_constraintUsageDeclaration,    // 374
        SysMLv2Parser.RULE_interfaceUsageDeclaration,     // 260
        SysMLv2Parser.RULE_messageDeclaration,            // 271
    ],
});

/**
 * The bodies that may end with a result expression: a function's body (KerML 8.2.5.7.1), and a
 * calculation's or constraint's and a case's body (SysML 8.2.2.19, 8.2.2.20, 8.2.2.22).
 */
const RESULT_BODY_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_functionBody,
        KerMLParser.RULE_functionBodyPart,
    ],
    sysml: [
        SysMLv2Parser.RULE_calculationBody,
        SysMLv2Parser.RULE_calculationBodyPart,
        SysMLv2Parser.RULE_caseBody,
    ],
});

/**
 * A flow's payload and ends, and a message's events: they declare names and
 * types of their own, never the flow's.
 */
const FLOW_PART_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_payloadFeatureMember,       // 157
        KerMLParser.RULE_flowEndMember,              // 160
    ],
    sysml: [
        SysMLv2Parser.RULE_flowPayloadFeatureMember, // 276
        SysMLv2Parser.RULE_messageEventMember,       // 272
    ],
});

/**
 * The declaration rules through which an element's own `FeatureSpecialization`s
 * and `SubclassificationPart` are reached from its element rule (SysML v2
 * 8.2.2.6.1 `DefinitionDeclaration`, 8.2.2.6.2 `UsageDeclaration`, and the
 * kind-specific declarations wrapping it; a flow's declaration parses as a
 * KerML `FeatureDeclaration`). Any other rule owns its own elements.
 */
const SPECIALIZATION_DECLARATION_RULES = new RuleSet({
    kerml: [
        // A KerML type's and classifier's own specializations (KerML 8.2.4.1.1
        // `TypeDeclaration`, 8.2.4.2 `ClassifierDeclaration`).
        KerMLParser.RULE_typeDeclaration,           // 54
        KerMLParser.RULE_classifierDeclaration,     // 79
        KerMLParser.RULE_featureDeclaration,        // 90
        KerMLParser.RULE_featureSpecializationPart, // 96
        // The declarations wrapping a connector's, binding's and succession's
        // FeatureDeclaration (KerML 8.2.5.5 `ConnectorDeclaration`,
        // `BindingConnectorDeclaration`, `SuccessionDeclaration`).
        KerMLParser.RULE_connectorDeclaration,        // 127
        KerMLParser.RULE_binaryConnectorDeclaration,  // 128
        KerMLParser.RULE_naryConnectorDeclaration,    // 129
        KerMLParser.RULE_bindingConnectorDeclaration, // 135
        KerMLParser.RULE_successionDeclaration,       // 137
        KerMLParser.RULE_flowDeclaration,           // 156
        KerMLParser.RULE_payloadFeature,                   // 158
        KerMLParser.RULE_payloadFeatureSpecializationPart, // 159
    ],
    sysml: [
        SysMLv2Parser.RULE_definition,                    // 185
        SysMLv2Parser.RULE_definitionDeclaration,         // 186
        SysMLv2Parser.RULE_usage,                         // 201
        SysMLv2Parser.RULE_usageDeclaration,              // 202
        SysMLv2Parser.RULE_actionUsageDeclaration,        // 288
        SysMLv2Parser.RULE_performActionUsageDeclaration, // 290
        SysMLv2Parser.RULE_constraintUsageDeclaration,    // 374
        SysMLv2Parser.RULE_interfaceUsageDeclaration,     // 260
        SysMLv2Parser.RULE_allocationUsageDeclaration,    // 268
        SysMLv2Parser.RULE_messageDeclaration,            // 271
    ],
});

/**
 * The rules whose own `OwnedReferenceSubsetting` is the reference subsetting of
 * the usage they declare: the shorthands `perform a`, `exhibit s`, `include uc`,
 * `frame c`, `variant v`, `event a.b`, `render r` (SysML v2 8.2.2.6.3 `VariantReference`,
 * 8.2.2.9.2 `EventOccurrenceUsage`, 8.2.2.17.2 `PerformActionUsageDeclaration`,
 * 8.2.2.18.2 `ExhibitStateUsage`, 8.2.2.21.1 `FramedConcernUsage`, 8.2.2.25
 * `IncludeUseCaseUsage`, 8.2.2.26 `ViewRenderingUsage`, 7.24.2 `verify r;`).
 */
const REFERENCE_SHORTHAND_RULES = new RuleSet({
    sysml: [
        SysMLv2Parser.RULE_variantReference,              // 207
        SysMLv2Parser.RULE_eventOccurrenceUsage,          // 230
        SysMLv2Parser.RULE_performActionUsageDeclaration, // 290
        SysMLv2Parser.RULE_exhibitStateUsage,             // 350
        SysMLv2Parser.RULE_framedConcernUsage,            // 384
        SysMLv2Parser.RULE_includeUseCaseUsage,           // 411
        SysMLv2Parser.RULE_viewRenderingUsage,            // 416
        SysMLv2Parser.RULE_assertConstraintUsage,         // 373 (7.20.3)
        SysMLv2Parser.RULE_requirementConstraintUsage,    // 382 (7.21.2, 8.2.2.21.2)
        SysMLv2Parser.RULE_satisfyRequirementUsage,       // 390 (7.21.4, 8.2.2.20)
        SysMLv2Parser.RULE_requirementVerificationUsage,  // 408 (7.24.2)
    ],
});

/**
 * The usages whose shorthand reference (`assert c;`, `assume c;`, `satisfy r;`, `satisfy r by p;`)
 * is their only type: it is read from its own production, its reference subsetting, never from
 * the text of the declaration.
 */
const SHORTHAND_REFERENCE_TYPE_RULES = new RuleSet({
    sysml: [
        SysMLv2Parser.RULE_assertConstraintUsage,         // 373 (7.20.3)
        SysMLv2Parser.RULE_requirementConstraintUsage,    // 382 (7.21.2, 8.2.2.21.2)
        SysMLv2Parser.RULE_satisfyRequirementUsage,       // 390 (7.21.4, 8.2.2.20)
        SysMLv2Parser.RULE_requirementVerificationUsage,  // 408 (7.24.2)
    ],
});

/** A flow usage's declaration: a flow's, or a message's (8.2.2.16 `MessageDeclaration`). */
const FLOW_DECLARATION_RULES = new RuleSet({
    kerml: [KerMLParser.RULE_flowDeclaration],
    sysml: [SysMLv2Parser.RULE_messageDeclaration],
});

/** A usage's effective name and short name, those of the feature it is named after. */
interface EffectiveName {
    readonly name: string;
    readonly shortName?: string;
}

/**
 * Why a usage named after a feature it references (`namingReference`) has no
 * settled effective name (`SymbolTable.getNamingIssues`).
 */
export type NamingIssue =
    /** Its naming feature is, through usages named after features they reference, named after it; it keeps the names it has. */
    | { readonly reason: 'cycle'; readonly symbol: SysMLSymbol; readonly cycle: readonly SysMLSymbol[] }
    /** Its names change again to ones it already had, without ever settling. */
    | { readonly reason: 'unstable'; readonly symbol: SysMLSymbol }
    /** Its names still changed after the budget of rounds (`refreshNamingFeatures`) ran out. */
    | { readonly reason: 'limit'; readonly symbol: SysMLSymbol; readonly rounds: number };

/** The diagnostic code and message reporting `issue`. */
export function describeNamingIssue(issue: NamingIssue): { code: string; message: string } {
    const name = `'${displayName(issue.symbol)}'`;
    switch (issue.reason) {
        case 'cycle':
            return {
                code: 'circular-naming',
                message: `Circular naming: ${name} is named after itself through ${issue.cycle.map(s => `'${s.qualifiedName ?? displayName(s)}'`).join(' -> ')}.`,
            };
        case 'unstable':
            return { code: 'circular-naming', message: `Circular naming: the names of ${name} keep changing without settling.` };
        case 'limit':
            return {
                code: 'naming-resolution-limit',
                message: `The names of ${name} did not settle within ${issue.rounds} rounds of name resolution; it is named '${displayName(issue.symbol)}' for now.`,
            };
    }
}

/**
 * A perform action, exhibit state or include use case usage named after the feature its first owned
 * redefinition redefines, when that redefinition resolves to no feature or to more than one: the usage
 * has no naming feature (8.3.17.14, KerML 8.3.3.3.4), and the name has no resolution (KerML 8.2.3.5.1).
 */
export interface UnresolvedNamingRedefinition {
    /** The redefined feature's name as written. */
    readonly name: string;
    /** Where it is written. */
    readonly range: Range;
    /** Whether it resolves to more than one feature (KerML 8.2.3.5.3), not to none. */
    readonly ambiguous: boolean;
}

/** The diagnostic code and message reporting `redefinition`. */
export function describeUnresolvedNamingRedefinition(redefinition: UnresolvedNamingRedefinition): { code: string; message: string } {
    return {
        code: 'unresolved-redefinition',
        message: redefinition.ambiguous
            ? `Redefined feature '${redefinition.name}' is ambiguous: it names more than one feature (KerML 8.2.3.5.1, 8.2.3.5.3)`
            : `Redefined feature '${redefinition.name}' is not defined (KerML 8.2.3.5.1)`,
    };
}

/**
 * A result parameter as its direction diagnostic shows it, never with its direction or type: its name; else its
 * short name; else its value's expression (`a` for `return in : T = a;`); else its declaration (`assert x` for
 * `return in assert x;`).
 * Undefined if it has only a type (`return in : T;`), the keyword of its kind (`return in calc {...}`) or a direction.
 */
function resultParameterLabel(symbol: SysMLSymbol, direction: string): string | undefined {
    if (!isAnonymous(symbol)) return nameText(symbol);
    if (symbol.featureValue) return symbol.featureValue.expression;
    if (symbol.specialization) return undefined;
    // The direction is the first word of a declaration that has one (SysML 8.2.2.6.2 `RefPrefix`, KerML 8.2.4.3.1).
    const shown = displayName(symbol);
    const label = shown === symbol.declaration ? shown.slice(direction.length).trimStart() : shown;
    return label === symbol.kind.keyword ? undefined : label;
}

/**
 * The code, message and range of the diagnostic for a result parameter whose written direction is not
 * `out` (KerML 8.3.4.6.4 `validateParameterMembershipParameterDirection`, 8.3.4.7.8), for the editor's
 * diagnostics and those of `sysml/model`. Undefined for any other element.
 */
export function describeResultDirectionIssue(symbol: SysMLSymbol): { code: string; message: string; range: Range } | undefined {
    const written = symbol.resultDirection;
    if (!written || written.keyword === 'out') return undefined;
    const label = resultParameterLabel(symbol, written.keyword);
    return {
        code: 'invalid-parameter-direction',
        message: `The result parameter ${label ? `'${label}' ` : ''}must have direction out`,
        range: written.range,
    };
}

/** By document, its effective names keyed by `rangeKey`. */
type EffectiveNamesByUri = Map<string, Map<string, EffectiveName>>;

/** A declaration's key within its document: where its range starts. */
function rangeKey(range: Range): string {
    return `${range.start.line}:${range.start.character}`;
}

/** The effective names of all documents as one string, the same for the same names. */
function effectiveNamesState(effectiveNames: ReadonlyMap<string, ReadonlyMap<string, EffectiveName>>): string {
    const entries = [...effectiveNames]
        .flatMap(([uri, names]) => [...names].map(([key, { name, shortName }]) => [uri, key, name, shortName ?? null]))
        .sort((a, b) => `${a[0]}\0${a[1]}`.localeCompare(`${b[0]}\0${b[1]}`));
    return JSON.stringify(entries);
}

/** Whether two documents' effective names, either missing when it has none, are the same. */
function sameEffectiveNames(a: ReadonlyMap<string, EffectiveName> | undefined, b: ReadonlyMap<string, EffectiveName> | undefined): boolean {
    if ((a?.size ?? 0) !== (b?.size ?? 0)) return false;
    for (const [key, names] of a ?? []) {
        const other = b?.get(key);
        if (other?.name !== names.name || other.shortName !== names.shortName) return false;
    }
    return true;
}

/** The name of the last segment of a reference: the name of the feature it ends at. */
function lastSegmentName(reference: string): string | undefined {
    return [...scanQualifiedNames(reference)].at(-1)?.segments.at(-1)?.name;
}

/**
 * `symbol`'s effective names, named after `feature`: those of `feature`, or
 * undefined when they are the reference as written or `feature` is anonymous.
 */
function namedAfter(symbol: SysMLSymbol, feature: SysMLSymbol): EffectiveName | undefined {
    if (isAnonymous(feature)) return undefined;
    if (feature.name === lastSegmentName(symbol.namingReference!) && feature.shortName === undefined) return undefined;
    return { name: feature.name, shortName: feature.shortName };
}

/**
 * Each usage on a cycle of usages named after one another, with that cycle
 * starting at it; `features` maps each usage to its naming feature.
 */
function namingCycles(features: ReadonlyMap<SysMLSymbol, SysMLSymbol>): Map<SysMLSymbol, SysMLSymbol[]> {
    const cycles = new Map<SysMLSymbol, SysMLSymbol[]>();
    const visited = new Set<SysMLSymbol>();
    for (const start of features.keys()) {
        const path: SysMLSymbol[] = [];
        let symbol: SysMLSymbol | undefined = start;
        while (symbol && !visited.has(symbol)) {
            visited.add(symbol);
            path.push(symbol);
            symbol = features.get(symbol);
        }
        const at = symbol ? path.indexOf(symbol) : -1;
        if (at < 0) continue;
        const cycle = path.slice(at);
        cycle.forEach((member, i) => cycles.set(member, [...cycle.slice(i), ...cycle.slice(0, i)]));
    }
    return cycles;
}

/** Rules whose children contain a name (identification, name, qualifiedName) */
const NAME_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_identification,          // 20
        KerMLParser.RULE_name,                    // 19
        KerMLParser.RULE_qualifiedName,           // 42
    ],
});

/** Rules that are prefix/extension contexts — should be skipped in name extraction */
const PREFIX_EXTENSION_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_prefixMetadataAnnotation, // 175
        KerMLParser.RULE_prefixMetadataMember,     // 176
        KerMLParser.RULE_prefixMetadataFeature,    // 177
        KerMLParser.RULE_typePrefix,               // 53
        KerMLParser.RULE_featurePrefix,            // 86
        KerMLParser.RULE_basicFeaturePrefix,       // 85
        KerMLParser.RULE_endFeaturePrefix,         // 84
    ],
    sysml: [
        // EndUsagePrefix owns the cross feature, not the end's identification
        // or specialization (SysML 8.2.2.6.2, 7.13.2).
        SysMLv2Parser.RULE_endUsagePrefix,
        SysMLv2Parser.RULE_prefixMetadataUsage,        // 428
        SysMLv2Parser.RULE_definitionExtensionKeyword, // 183
        SysMLv2Parser.RULE_usageExtensionKeyword,      // 198
        SysMLv2Parser.RULE_occurrenceDefinitionPrefix, // 221
        SysMLv2Parser.RULE_occurrenceUsagePrefix,      // 225
        SysMLv2Parser.RULE_definitionPrefix,           // 184
        SysMLv2Parser.RULE_basicDefinitionPrefix,      // 182
    ],
});

/** The direction keywords (SysML 8.2.2.6.2 `FeatureDirection`, KerML 8.2.4.3.1). */
const DIRECTION_TOKENS = new TokenSet({
    kerml: [KerMLLexer.IN, KerMLLexer.OUT, KerMLLexer.INOUT],
});

/**
 * Keywords of an element's own prefix and multiplicity part (SysML 8.2.2.6.1
 * `BasicDefinitionPrefix`, 8.2.2.6.2 `RefPrefix`/`BasicUsagePrefix`/`EndUsagePrefix`,
 * 8.2.2.6.3 `ReferenceUsage`, 8.2.2.6.6 `MultiplicityPart`, 8.2.2.9 `isIndividual`;
 * KerML 8.2.4.1.1 `TypePrefix`, 8.2.4.3.1 `BasicFeaturePrefix`/`EndFeaturePrefix`).
 */
const PREFIX_KEYWORD_TOKENS = new TokenSet({
    kerml: [
        KerMLLexer.IN,
        KerMLLexer.OUT,
        KerMLLexer.INOUT,
        KerMLLexer.ABSTRACT,
        KerMLLexer.DERIVED,
        KerMLLexer.END,
        KerMLLexer.COMPOSITE, KerMLLexer.PORTION,
        KerMLLexer.VAR, KerMLLexer.CONST,
        KerMLLexer.ORDERED, KerMLLexer.NONUNIQUE,
    ],
    sysml: [
        SysMLv2Lexer.VARIATION,
        SysMLv2Lexer.INDIVIDUAL,
        SysMLv2Lexer.CONSTANT,
        SysMLv2Lexer.REF,
        SysMLv2Lexer.TIMESLICE,
        SysMLv2Lexer.SNAPSHOT,
    ],
});

/**
 * The rules entered from an element's own rule to read its prefix keywords:
 * its prefix, declaration and multiplicity productions. Names, references,
 * values, bodies and owned members are never among them, and none of these
 * rules has a `PREFIX_KEYWORD_TOKENS` token in a role other than a prefix keyword.
 * An end feature's `OwnedCrossFeature`, which has a prefix of its own (KerML
 * 8.2.4.3.1), and prefix metadata are not entered.
 */
const PREFIX_PATH_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_typePrefix,                   // 53
        KerMLParser.RULE_endFeaturePrefix,             // 84
        KerMLParser.RULE_basicFeaturePrefix,           // 85
        KerMLParser.RULE_featurePrefix,                // 86
        KerMLParser.RULE_featureDirection,             // 89
        KerMLParser.RULE_featureDeclaration,           // 90
        KerMLParser.RULE_featureSpecializationPart,    // 96
        KerMLParser.RULE_multiplicityPart,             // 97
        // A connector's, binding's and succession's own `FeatureDeclaration`
        // (KerML 8.2.5.5.1 to 8.2.5.5.3) sits under its declaration rule; its
        // `connectorEndMember`s are not entered.
        KerMLParser.RULE_connectorDeclaration,         // 127
        KerMLParser.RULE_binaryConnectorDeclaration,   // 128
        KerMLParser.RULE_naryConnectorDeclaration,     // 129
        KerMLParser.RULE_bindingConnectorDeclaration,  // 135
        KerMLParser.RULE_successionDeclaration,        // 137
        KerMLParser.RULE_flowDeclaration,              // 156
    ],
    sysml: [
        SysMLv2Parser.RULE_usagePrefix,                // 200
        SysMLv2Parser.RULE_unextendedUsagePrefix,      // 199
        SysMLv2Parser.RULE_basicUsagePrefix,           // 196
        SysMLv2Parser.RULE_endUsagePrefix,             // 197
        SysMLv2Parser.RULE_refPrefix,                  // 195
        SysMLv2Parser.RULE_occurrenceUsagePrefix,      // 225
        SysMLv2Parser.RULE_portionKind,                // 229
        SysMLv2Parser.RULE_controlNodePrefix,          // 295
        SysMLv2Parser.RULE_actionNodePrefix,           // 293
        SysMLv2Parser.RULE_actionNodeUsageDeclaration, // 292
        SysMLv2Parser.RULE_acceptNodeDeclaration,      // 301
        SysMLv2Parser.RULE_assignmentNodeDeclaration,  // 316
        SysMLv2Parser.RULE_sendNodeDeclaration,        // 309
        SysMLv2Parser.RULE_definitionPrefix,           // 184
        SysMLv2Parser.RULE_basicDefinitionPrefix,      // 182
        SysMLv2Parser.RULE_occurrenceDefinitionPrefix, // 221
        SysMLv2Parser.RULE_usage,                      // 201
        SysMLv2Parser.RULE_usageDeclaration,           // 202
        SysMLv2Parser.RULE_actionUsageDeclaration,     // 288
        SysMLv2Parser.RULE_performActionUsageDeclaration, // 290
        SysMLv2Parser.RULE_constraintUsageDeclaration, // 374
        SysMLv2Parser.RULE_interfaceUsageDeclaration,  // 260
        SysMLv2Parser.RULE_allocationUsageDeclaration, // 268
        SysMLv2Parser.RULE_messageDeclaration,         // 271
    ],
});

/** The alternatives through which an occurrence usage element selects its usage. */
const OCCURRENCE_USAGE_ELEMENT_RULES = new RuleSet({
    sysml: [
        SysMLv2Parser.RULE_occurrenceUsageElement, // 209
        SysMLv2Parser.RULE_structureUsageElement,  // 210
        SysMLv2Parser.RULE_behaviorUsageElement,   // 211
    ],
});

/**
 * The rules a `usageElement` (SysML 8.2.2.5.2, 8.2.2.6.4) or `featureElement` (KerML 8.2.3.4.3)
 * resolves through to the usage or feature it declares: each is a choice between alternatives, owning no element itself.
 */
const USAGE_ELEMENT_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_featureElement,
        ...OCCURRENCE_USAGE_ELEMENT_RULES.kerml,
    ],
    sysml: [
        SysMLv2Parser.RULE_usageElement,              // 181
        SysMLv2Parser.RULE_nonOccurrenceUsageElement, // 208
        ...OCCURRENCE_USAGE_ELEMENT_RULES.sysml,
    ],
});

/** The rules of a member declared with `return`, a result parameter (KerML 8.2.5.7.1, SysML 8.2.2.19). */
const RESULT_PARAMETER_MEMBER_RULES = new RuleSet({
    kerml: [KerMLParser.RULE_returnFeatureMember],
    sysml: [SysMLv2Parser.RULE_returnParameterMember],
});

/** Rules that represent :> subsetting / specializes / subclassification */
const TYPE_SPECIALIZATION_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_specialization,          // 64
        KerMLParser.RULE_ownedSpecialization,     // 65
        KerMLParser.RULE_subclassification,       // 81
        KerMLParser.RULE_ownedSubclassification,  // 82
        KerMLParser.RULE_subsetting,              // 109
        KerMLParser.RULE_ownedSubsetting,         // 110
        KerMLParser.RULE_specializationPart,      // 55
    ],
});

/**
 * Rules that represent : typing (feature typing).
 *
 * NOTE: `conjugation` and `disjoining` (KerML rules 68-71) are not strictly typing
 * relationships in SysML semantics — they are kept in the typing bucket by
 * exclusion (i.e. "everything name-bearing that is not a specialization")
 * so that existing `extractTypeNames` / `typeNames` behaviour is preserved
 * via the combined `TYPE_EXTRACTION_RULES` set.
 */
const TYPE_TYPING_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_typings,                 // 99
        KerMLParser.RULE_featureTyping,           // 107
        KerMLParser.RULE_ownedFeatureTyping,      // 108
        KerMLParser.RULE_conjugation,             // 68  (see NOTE above)
        KerMLParser.RULE_ownedConjugation,        // 69  (see NOTE above)
        KerMLParser.RULE_disjoining,              // 70  (see NOTE above)
        KerMLParser.RULE_ownedDisjoining,         // 71  (see NOTE above)
    ],
});

/** Combined set — all rules containing typing / specialization info */
const TYPE_EXTRACTION_RULES = new RuleSet({
    kerml: [
        ...TYPE_SPECIALIZATION_RULES.kerml,
        ...TYPE_TYPING_RULES.kerml,
    ],
    sysml: [
        ...TYPE_SPECIALIZATION_RULES.sysml,
        ...TYPE_TYPING_RULES.sysml,
    ],
});

/** Rules to recurse into when looking for type names */
const TYPE_RECURSE_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_featureSpecialization,            // 98
        KerMLParser.RULE_featureSpecializationPart,        // 96
        KerMLParser.RULE_featureDeclaration,               // 90
        KerMLParser.RULE_payloadFeatureSpecializationPart, // 159
        KerMLParser.RULE_superclassingPart,                // 80
    ],
    sysml: [
        SysMLv2Parser.RULE_usageCompletion,       // 203
        SysMLv2Parser.RULE_definition,            // 185
        SysMLv2Parser.RULE_usage,                 // 201
    ],
});

/** Rules containing documentation */
const DOC_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_comment,                 // 28
        KerMLParser.RULE_documentation,           // 29
    ],
});

/** Rules for prefix metadata in collectPrefixMetadata() */
const PREFIX_METADATA_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_prefixMetadataMember,     // 176
        KerMLParser.RULE_prefixMetadataAnnotation, // 175
    ],
});

/** Rules to recurse into for prefix metadata collection */
const PREFIX_METADATA_RECURSE_RULES = new RuleSet({
    kerml: [
        KerMLParser.RULE_prefixMetadataFeature,        // 177
        // A KerML type's and feature's PrefixMetadataMembers (KerML 8.2.4.1.1
        // `TypePrefix`, 8.2.4.3 `FeaturePrefix`). An end feature's
        // `ownedCrossFeatureMember` is a feature of its own, not entered.
        KerMLParser.RULE_typePrefix,                   // 53
        KerMLParser.RULE_featurePrefix,                // 86
    ],
    sysml: [
        SysMLv2Parser.RULE_prefixMetadataUsage,        // 428
        SysMLv2Parser.RULE_definitionExtensionKeyword, // 183
        SysMLv2Parser.RULE_usageExtensionKeyword,      // 198
        SysMLv2Parser.RULE_definitionPrefix,           // 184
        SysMLv2Parser.RULE_basicDefinitionPrefix,      // 182
        SysMLv2Parser.RULE_definition,                 // 185
        SysMLv2Parser.RULE_usage,                      // 201
        SysMLv2Parser.RULE_occurrenceDefinitionPrefix, // 221
        SysMLv2Parser.RULE_occurrenceUsagePrefix,      // 225
        SysMLv2Parser.RULE_usagePrefix,                // 200
        SysMLv2Parser.RULE_unextendedUsagePrefix,      // 199
        SysMLv2Parser.RULE_basicUsagePrefix,           // 196
    ],
});

// Pre-compiled regex patterns for extractTypeNames() — compiled once at import time
// Negative lookbehind (?<![A-Za-z_]) ensures keywords don't match mid-identifier
// (e.g. "connect" should not match inside "InterconnectionView")
const RE_KEYWORD_TRUNCATE = /(?<![A-Za-z_])(redefines|subsets|references|connect|bind|first|then|flow|allocate|assign|accept|send|decide|merge|join|fork|via|default)\b.*/i;
// Variant used by the specialization regex fallback: keeps `subsets` so that
// it can be matched as a specialization keyword (it is otherwise stripped by
// RE_KEYWORD_TRUNCATE because the typing regex must not greedily absorb it).
const RE_KEYWORD_TRUNCATE_SPEC = /(?<![A-Za-z_])(redefines|references|connect|bind|first|then|flow|allocate|assign|accept|send|decide|merge|join|fork|via|default)\b.*/i;
const RE_SPEC = /(?:specializes|:>|:>>)\s*('[^']+'|[A-Za-z_]\w*(?:::\w+)*)(?:\s*,\s*(?:'[^']+'|[A-Za-z_]\w*(?:::\w+)*))*/;
// Specialization fallback regex extended to cover the `subsets` keyword used
// by feature subsetting relationships.
const RE_SPEC_WITH_SUBSETS = /(?:specializes|subsets|:>|:>>)\s*('[^']+'|[A-Za-z_]\w*(?:::\w+)*)(?:\s*,\s*(?:'[^']+'|[A-Za-z_]\w*(?:::\w+)*))*/;
const RE_DEFINED_BY = /definedby\s*([A-Za-z_]\w*(?:::\w+)*(?:\s*,\s*[A-Za-z_]\w*(?:::\w+)*)*)/;

/**
 * Recursion-depth cap for `findOwnBodyRule`/`findRule`'s parse-tree search --
 * a safety net against an unexpectedly deep parse tree, consistent with the
 * same "don't go too deep" cap already used elsewhere in this file.
 */
export const MAX_RULE_SEARCH_DEPTH = 6;

// A typing `:` (SysML 8.2.2.6.2), neither half of a qualified name's `::` (KerML 8.2.3.4.1) nor of `:>`, `:>>`, `::>`.
const RE_TYPING = /(?<!:):(?![:>])\s*('[^']+'|[A-Za-z_]\w*(?:::\w+)*)/;
/**
 * A masked quoted name (`'0'`) ending the qualified name a part of a masked
 * declaration starts with (`'0'`, `SI::'0'`, `$::SI::'0'`), so a quoted name
 * in a feature value (`referenceUnit = '0'`) is never taken for a type. The
 * other segments are basic names (KerML 8.2.2.3): any other name is quoted,
 * so masked as well.
 */
const RE_QUOTED_NAME = /^\s*(?:\$::)?(?:(?:[A-Za-z_]\w*|'\d+')::)*'(\d+)'/;
const RE_IDENT_START = /^([A-Za-z_]\w*(?:::\w+)*)/;

/**
 * Builds a symbol table from a parsed SysML document.
 *
 * Walks the ANTLR parse tree to extract declarations, and builds the element
 * registry of the workspace (`ElementRegistry`) from them.
 */
export class SymbolTable {
    /** Each symbol's owner, as declared in the parse tree; `parentId` is derived from it */
    private owners = new WeakMap<SysMLSymbol, SysMLSymbol>();
    /** The model of the workspace by ID, built from the same declarations, and where their symbol IDs come from */
    private registry: ElementRegistry;
    /**
     * The IDs of the requirements the verify requirement usages verify, of `getAllSymbols()`'s current result, shared
     * until the table changes (`verifiedRequirementIds`). A projectId change rebuilds the table, so its IDs follow.
     */
    private verifiedIdCache: { symbols: SysMLSymbol[]; ids: ReadonlySet<string> } | undefined;
    /** The IDs of the requirements the satisfy requirement usages satisfy, cached as `verifiedIdCache` is. */
    private satisfiedIdCache: { symbols: SysMLSymbol[]; ids: ReadonlySet<string> } | undefined;
    /** The indexes of `getAllSymbols()`'s current result, shared until the table changes (`getIndexes`) */
    private sharedIndexes: { symbols: SysMLSymbol[]; indexes: SymbolIndexes } | undefined;
    /** One resolver for every consumer, so they share its member tables for the same indexes */
    private readonly resolver = new NamespaceResolver();
    /** All symbols indexed by URI for cross-file lookup */
    private symbolsByUri = new Map<string, SysMLSymbol[]>();
    /** All symbols indexed by simple name for O(1) lookup */
    private symbolsByName = new Map<string, SysMLSymbol[]>();
    /** Symbols sorted by (line, character) per URI for O(log n) positional lookup */
    private symbolsByPosition = new Map<string, SysMLSymbol[]>();
    /** Reverse index: type name → symbols that reference it in typeNames */
    private typeNameRefs = new Map<string, SysMLSymbol[]>();
    /**
     * One symbol per element of the registry, and by qualified name, built from
     * the registry when read after a change (`getAllSymbols`, `getSymbol`)
     */
    private allSymbolsCache: { all: SysMLSymbol[]; byQualifiedName: Map<string, SysMLSymbol> } | undefined;
    /** Each package declared more than once's view of all its declarations, while they don't change (`viewOf`) */
    private mergedPackages = new WeakMap<RegistryElement, { declarations: readonly SysMLSymbol[]; merged: SysMLSymbol }>();
    /** The symbol each parse tree node last gave, to find the ends of a succession shorthand (`relateShorthandEnds`) */
    private walkedSymbols = new WeakMap<ParserRuleContext, SysMLSymbol>();
    /** The ends of each succession shorthand, whose IDs are assigned when its document is built (`shorthandEndIdsOf`) */
    private shorthandEnds = new WeakMap<SysMLSymbol, ShorthandEnds>();
    /** The usages a control flow relates, where its succession doesn't name them (`flowEndsOf`) */
    private flowUsages = new WeakMap<ControlFlow, { source?: ParserRuleContext; target?: ParserRuleContext }>();
    /** The successions in the body of a loop or an if action, which are no steps of the action that lists them (`isStepOfOwner`) */
    private structuredSuccessions = new WeakSet<SysMLSymbol>();
    /** Each document's syntax errors that hide what is written, as the indexes of the tokens the parser rejected */
    private unreadTokens = new Map<string, number[]>();
    /** Each document's parse tree, to build it again with other effective names (`refreshNamingFeatures`) */
    private trees = new Map<string, ParserRuleContext>();
    /** Each document's language, whose grammar built its tree. */
    private languages = new Map<string, LanguageDefinition>();
    /** The language of the document being walked (`collect`). */
    private currentLanguage: LanguageDefinition | undefined;
    /** Of a parse tree, the names declared by elements that have no symbol (`isDeclaredWithoutSymbol`). */
    private readonly namesWithoutSymbol = new WeakMap<ParserRuleContext, ReadonlySet<string>>();
    /** Each document's effective names it was last built with (`resolveNamingFeatures`) */
    private effectiveNamesByUri = new Map<string, Map<string, EffectiveName>>();
    /** While a document is built: its effective names */
    private effectiveNames: Map<string, EffectiveName> | undefined;
    /** The usages whose effective names did not settle when last refreshed (`refreshNamingFeatures`) */
    private namingIssues: NamingIssue[] = [];
    /** Each view's filters, rendering and expose targets as declared, before inheritance (`inheritViewProperties`) */
    private ownViewProperties = new WeakMap<SysMLSymbol, ViewProperties>();

    /**
     * @param namingRounds the budget of rounds of `refreshNamingFeatures`,
     * instead of the one it derives from the usages it names
     * @param givenIdOf the ID a declaration's element already has, by the
     * declaration and its owner's ID, instead of the one the registry derives
     */
    constructor(private readonly namingRounds?: number, givenIdOf?: GivenIdOf) {
        this.registry = new ElementRegistry(symbol => this.owners.get(symbol), true, undefined, givenIdOf);
    }

    /**
     * Build the symbol table from a parse result.
     */
    build(uri: string, parseResult: ParseResult): void {
        this.buildDocument(uri, parseResult);
        this.refresh();
    }

    /** Build the symbol table from the parse results of several documents. */
    buildAll(documents: Iterable<[uri: string, parseResult: ParseResult]>): void {
        for (const [uri, parseResult] of documents) this.buildDocument(uri, parseResult);
        this.refresh();
    }

    /** Derive what depends on every document: effective names, then what views inherit. */
    private refresh(): void {
        this.refreshNamingFeatures();
        this.inheritViewProperties();
    }

    /** The language of the document being walked; its tree is only read while it is set. */
    private get language(): LanguageDefinition {
        if (!this.currentLanguage) throw new Error('No document language: a parse tree is read outside collect');
        return this.currentLanguage;
    }

    /** Build `uri`'s symbols, each named as written (`refreshNamingFeatures`). */
    private buildDocument(uri: string, parseResult: ParseResult): void {
        // Clear previous entries for this URI
        this.clearUri(uri);
        this.trees.delete(uri);
        this.languages.delete(uri);
        this.unreadTokens.delete(uri);
        this.effectiveNamesByUri.delete(uri);

        if (!parseResult.tree) {
            return;
        }

        this.trees.set(uri, parseResult.tree);
        this.languages.set(uri, parseResult.language);
        const { errors, tokenStream, language: { grammar } } = parseResult;
        // A `then` before a usage that is no occurrence usage is rejected, but what is written is known.
        this.unreadTokens.set(uri, errors.map(error => error.offendingSymbol?.tokenIndex ?? -1)
            .filter(index => index >= 0 && !rejectedThen(grammar, tokenStream, index)));
        this.collect(uri, parseResult.tree);
    }

    /** Walk `tree` for `uri`'s symbols, and give them their symbol IDs. */
    private collect(uri: string, tree: ParserRuleContext): void {
        const previousLanguage = this.currentLanguage;
        this.currentLanguage = this.languages.get(uri);
        try {
            this.collectWithLanguage(uri, tree);
        } finally {
            this.currentLanguage = previousLanguage;
        }
    }

    /** `collect`, with the document's language set. */
    private collectWithLanguage(uri: string, tree: ParserRuleContext): void {
        this.effectiveNames = this.effectiveNamesByUri.get(uri);
        try {
            this.walkTree(tree, uri, undefined);
        } finally {
            this.effectiveNames = undefined;
        }

        const declarations = this.symbolsByUri.get(uri) ?? [];
        for (const symbol of declarations) {
            if (isView(symbol)) this.ownViewProperties.set(symbol, viewPropertiesOf(symbol));
        }
        // SysML 7.5.5: a document's body is its root namespace's, its imports among them.
        this.registry.setDocument(uri, declarations, this.extractRootImports(tree));
        // The symbols by element follow the registry, which only now has this document.
        this.allSymbolsCache = undefined;
    }

    /**
     * Build again each document whose usages named after a feature they
     * reference (`namingReference`) now have other effective names
     * (`resolveNamingFeatures`), until none does: a document's names may
     * depend on another's. A round settles at least one more usage of an
     * acyclic chain of such usages, so the budget is a round per such usage,
     * and one more. It stops early when the names come back to ones it
     * already built with; either way, it records the usages left unsettled
     * (`getNamingIssues`).
     */
    private refreshNamingFeatures(): void {
        const budget = this.namingRounds
            ?? this.getAllSymbolsIncludingDuplicates().filter(s => s.namingReference !== undefined).length + 1;
        const built = new Set([effectiveNamesState(this.effectiveNamesByUri)]);
        for (let rounds = 0; ; rounds++) {
            const { effectiveNames, cycles } = this.resolveNamingFeatures();
            const state = effectiveNamesState(effectiveNames);
            const settled = state === effectiveNamesState(this.effectiveNamesByUri);
            if (settled || built.has(state) || rounds === budget) {
                const unsettled = settled ? [] : this.unsettledNamingUsages(effectiveNames);
                this.namingIssues = [
                    ...cycles,
                    ...unsettled.map((symbol): NamingIssue => built.has(state)
                        ? { reason: 'unstable', symbol }
                        : { reason: 'limit', symbol, rounds }),
                ];
                return;
            }
            built.add(state);
            for (const [uri, tree] of this.trees) {
                const names = effectiveNames.get(uri);
                if (sameEffectiveNames(names, this.effectiveNamesByUri.get(uri))) continue;
                this.clearUri(uri);
                if (names) this.effectiveNamesByUri.set(uri, names);
                else this.effectiveNamesByUri.delete(uri);
                this.collect(uri, tree);
            }
        }
    }

    /** The usages whose effective names in `effectiveNames` differ from the ones they were built with. */
    private unsettledNamingUsages(effectiveNames: EffectiveNamesByUri): SysMLSymbol[] {
        return [...this.trees.keys()].flatMap(uri => {
            const names = effectiveNames.get(uri);
            const builtNames = this.effectiveNamesByUri.get(uri);
            return this.getSymbolsForUri(uri).filter(symbol => {
                if (symbol.namingReference === undefined) return false;
                const key = rangeKey(symbol.range);
                const [a, b] = [names?.get(key), builtNames?.get(key)];
                return a?.name !== b?.name || a?.shortName !== b?.shortName;
            });
        });
    }

    /**
     * By document, the effective name and short name of each usage named after
     * a feature it references (`namingReference`) whose names differ from the
     * reference as written: those of that feature (7.6.5, 8.3.6.4, 8.3.17.14),
     * whichever of its names the reference uses. Keyed by `rangeKey`. A
     * reference to no feature in this table keeps its names as written, except
     * that of a usage that performs, exhibits or includes no other element and
     * whose redefinition resolves to no feature: it has no naming feature, so it is anonymous
     * (8.3.17.14, KerML 8.3.3.3.4). A usage on a cycle of usages named after
     * one another keeps the names it was built with, and is reported in `cycles`.
     */
    private resolveNamingFeatures(): { effectiveNames: EffectiveNamesByUri; cycles: NamingIssue[] } {
        const effectiveNames: EffectiveNamesByUri = new Map();
        const named = this.getAllSymbolsIncludingDuplicates().filter(s => s.namingReference !== undefined);
        if (named.length === 0) return { effectiveNames, cycles: [] };
        const indexes = this.getIndexes();
        const resolver = this.resolver;
        const features = new Map<SysMLSymbol, SysMLSymbol>();
        const unnamed: SysMLSymbol[] = [];
        for (const symbol of named) {
            const feature = resolver.resolveNamingFeature(symbol, indexes);
            if (feature) features.set(symbol, feature);
            else if (symbol.namedByRedefinition && PERFORMING_USAGE_KINDS.has(symbol.kind)) unnamed.push(symbol);
        }
        const cycles = namingCycles(features);
        const setName = (symbol: SysMLSymbol, effectiveName: EffectiveName) => {
            const names = effectiveNames.get(symbol.uri) ?? new Map<string, EffectiveName>();
            names.set(rangeKey(symbol.range), effectiveName);
            effectiveNames.set(symbol.uri, names);
        };
        for (const [symbol, feature] of features) {
            const effectiveName = cycles.has(symbol)
                ? this.effectiveNamesByUri.get(symbol.uri)?.get(rangeKey(symbol.range))
                : namedAfter(symbol, feature);
            if (effectiveName) setName(symbol, effectiveName);
        }
        for (const symbol of unnamed) setName(symbol, { name: '' });
        return {
            effectiveNames,
            cycles: [...cycles].map(([symbol, cycle]): NamingIssue => ({ reason: 'cycle', symbol, cycle })),
        };
    }

    /**
     * Whether a document declares an element by the name or short name `name` that has no symbol, such as a comment, a
     * dependency or an accept action. A reference to that name may be valid, although it doesn't resolve.
     */
    isDeclaredWithoutSymbol(name: string): boolean {
        for (const [uri, tree] of this.trees) {
            let names = this.namesWithoutSymbol.get(tree);
            if (!names) this.namesWithoutSymbol.set(tree, names = this.collectNamesWithoutSymbol(uri, tree));
            if (names.has(name)) return true;
        }
        return false;
    }

    /** The names and short names declared in `tree` that are not those of a symbol of `uri`, by their position. */
    private collectNamesWithoutSymbol(uri: string, tree: ParserRuleContext): ReadonlySet<string> {
        const grammar = this.languages.get(uri)?.grammar;
        const names = new Set<string>();
        if (!grammar) return names;
        const at = ({ start }: Range) => `${start.line}:${start.character}`;
        const known = new Set((this.symbolsByUri.get(uri) ?? [])
            .flatMap(symbol => [at(symbol.selectionRange), ...(symbol.shortNameRange ? [at(symbol.shortNameRange)] : [])]));
        const nameRule = grammar.kermlRule(KerMLParser.RULE_name);
        const qualifiedNameRule = grammar.kermlRule(KerMLParser.RULE_qualifiedName);
        const pending = [tree];
        for (let ctx = pending.pop(); ctx; ctx = pending.pop()) {
            // The names of a qualified name are a reference; any other name is declared where it is written.
            if (ctx.ruleIndex === qualifiedNameRule) continue;
            if (ctx.ruleIndex === nameRule) {
                if (!known.has(at(contextToRange(ctx)))) names.add(decodeName(ctx.getText()));
                continue;
            }
            for (let i = 0; i < ctx.getChildCount(); i++) {
                const child = ctx.getChild(i);
                if (child instanceof ParserRuleContext) pending.push(child);
            }
        }
        return names;
    }

    /** The usages of `uri` whose effective names did not settle when last built, and why. */
    getNamingIssues(uri: string): NamingIssue[] {
        return this.namingIssues.filter(issue => issue.symbol.uri === uri);
    }

    /**
     * Get a symbol by its qualified name.
     */
    getSymbol(qualifiedName: string): SysMLSymbol | undefined {
        return this.views().byQualifiedName.get(qualifiedName);
    }

    /** Get a symbol by its `symbolId`; for a package, its merged view across documents. */
    /**
     * The indexes of the current symbols, with this table's registry, built once
     * and shared by every consumer until the table changes. Name resolution
     * caches its member tables per indexes, so consumers sharing them, with
     * `getResolver`, resolve each namespace's members once.
     */
    getIndexes(): SymbolIndexes {
        const symbols = this.getAllSymbols();
        if (this.sharedIndexes?.symbols !== symbols) this.sharedIndexes = { symbols, indexes: buildSymbolIndexes(symbols, this.registry) };
        return this.sharedIndexes.indexes;
    }

    /** The name resolver every consumer of `getIndexes` shares. */
    getResolver(): NamespaceResolver {
        return this.resolver;
    }

    /** The model of the workspace by ID (`ElementRegistry`), from the same declarations as this table. */
    getElementRegistry(): ElementRegistry {
        return this.registry;
    }

    /**
     * The ID of the element the requirement of a satisfy requirement usage resolves to (SysML 7.21.4): its
     * typing, or its shorthand reference. Undefined for a usage with no requirement, a negated one (it
     * satisfies nothing), and a requirement that resolves to no element.
     */
    satisfiedRequirementIdOf(symbol: SysMLSymbol): string | undefined {
        if (!symbol.satisfaction?.requirement || symbol.isNegated) return undefined;
        const requirementId = this.requirementReferenceIdOf(symbol);
        // A `by` subject that names no element is no satisfying feature, so the usage satisfies nothing (SysML 7.21.4).
        if (requirementId === undefined || (symbol.satisfaction.subjectChain && this.satisfyingFeatureIdOf(symbol) === undefined)) return undefined;
        return requirementId;
    }

    /**
     * The subject a case inherits (SysML 7.22.2, 7.24.2): the first subject declared by a type it specializes, in
     * the order of its specializations (its typing, subclassifications, subsettings and redefinitions), else by the
     * types those specialize, in any document of the workspace. Undefined when no such type declares one. A subject
     * the case declares itself is not considered, and the search stops at the elements of a standard library package:
     * their subject (`VerificationCases::VerificationCase::subj`) is not one the model declares. A type that
     * declares a specialization naming more than one element gives no subject, rather than the subject of the
     * other specializations: which type it inherits from is not known.
     */
    inheritedSubjectOf(symbol: SysMLSymbol): SysMLSymbol | undefined {
        const indexes = this.getIndexes();
        const visited = new Set<SysMLSymbol>([symbol]);
        let ambiguous = false;
        const search = (type: SysMLSymbol): SysMLSymbol | undefined => {
            if (this.resolver.hasAmbiguousGeneral(type, indexes)) {
                ambiguous = true;
                return undefined;
            }
            for (const general of this.resolver.generalsOf(type, indexes)) {
                if (visited.has(general) || this.isInLibraryPackage(general)) continue;
                visited.add(general);
                const declared = this.getSymbolsForUri(general.uri)
                    .find(s => s.kind === SysMLElementKind.SubjectUsage && s.parentId === general.symbolId);
                const subject = declared ?? search(general);
                if (subject) return subject;
            }
            return undefined;
        };
        const subject = search(symbol);
        return ambiguous ? undefined : subject;
    }

    /**
     * Whether `symbol` is, or is owned by, a library package (`library package`, `standard library package`), or, with
     * `isStandard`, one of the standard library.
     */
    private isInLibraryPackage(symbol: SysMLSymbol, isStandard = false): boolean {
        const seen = new Set<SysMLSymbol>();
        for (let current: SysMLSymbol | undefined = symbol; current && !seen.has(current); current = current.parentId ? this.getSymbolById(current.parentId) : undefined) {
            if (isStandard ? current.isStandardLibraryPackage : current.isLibraryPackage) return true;
            seen.add(current);
        }
        return false;
    }

    /**
     * The IDs of the requirements the satisfy requirement usages of this table satisfy (SysML 7.21.4), by element ID,
     * computed once per symbol set and shared until the table changes.
     */
    satisfiedRequirementIds(): ReadonlySet<string> {
        const symbols = this.getAllSymbols();
        if (this.satisfiedIdCache?.symbols !== symbols) {
            const ids = new Set<string>();
            for (const symbol of symbols) {
                if (symbol.kind !== SysMLElementKind.SatisfyRequirementUsage) continue;
                const id = this.satisfiedRequirementIdOf(symbol);
                if (id !== undefined) ids.add(id);
            }
            this.satisfiedIdCache = { symbols, ids };
        }
        return this.satisfiedIdCache.ids;
    }

    /**
     * The IDs of the requirements the verify requirement usages of this table verify (SysML 7.24.2), by element ID,
     * computed once per symbol set and shared until the table changes.
     */
    verifiedRequirementIds(): ReadonlySet<string> {
        const symbols = this.getAllSymbols();
        if (this.verifiedIdCache?.symbols !== symbols) {
            const ids = new Set<string>();
            for (const symbol of symbols) {
                // A verify usage outside the objective of a verification case verifies nothing (SysML 8.3.24.2).
                if (verifyingCaseOf(symbol, id => this.getSymbolById(id)) === undefined) continue;
                const id = this.verifiedRequirementIdOf(symbol);
                if (id !== undefined) ids.add(id);
            }
            this.verifiedIdCache = { symbols, ids };
        }
        return this.verifiedIdCache.ids;
    }

    /**
     * The ID of the requirement a verify requirement usage verifies: the element its owned reference subsetting
     * resolves to (`verify r;`, `verify requirement vr : Q references r;`), and otherwise the usage itself
     * (SysML 8.3.21.7 referencedConstraint, which 8.3.24.2 redefines as verifiedRequirement), never its typing or
     * its other specializations (`subsets`, `:>`, `redefines`). Undefined for a usage whose reference resolves to no
     * element, and for a usage that is not a verify requirement usage.
     */
    verifiedRequirementIdOf(symbol: SysMLSymbol): string | undefined {
        if (!symbol.verification) return undefined;
        const reference = referenceSubsettingOf(symbol);
        if (!reference) return symbol.symbolId;
        const relationship = this.registry.relationshipOf(reference);
        return relationship ? this.resolver.resolveTarget(relationship, this.getIndexes()).targetId : undefined;
    }

    /**
     * The first owned redefinition of a perform action, exhibit state or include use case usage that is
     * named by it, when it resolves to no feature or to more than one (`UnresolvedNamingRedefinition`).
     * Undefined for any other usage and for one whose naming feature resolves.
     */
    unresolvedNamingRedefinitionOf(symbol: SysMLSymbol): UnresolvedNamingRedefinition | undefined {
        if (!symbol.namedByRedefinition || !PERFORMING_USAGE_KINDS.has(symbol.kind) || !isAnonymous(symbol)) return undefined;
        const range = symbol.redefinedFeatureTargetRanges?.[0];
        if (symbol.namingReference === undefined || range === undefined) return undefined;
        const indexes = this.getIndexes();
        const specialization = symbol.ownedSpecializations?.find(s => s.kind === 'redefinition');
        const relationship = specialization ? this.registry.relationshipOf(specialization) : undefined;
        const ambiguous = relationship ? this.resolver.resolveTarget(relationship, indexes).ambiguous : false;
        return { name: symbol.namingReference, range, ambiguous };
    }

    /**
     * The name of the requirement a satisfy or verify usage refers to by a shorthand reference (`satisfy r by p;`,
     * `verify r;`), when that reference resolves to no element (SysML 7.21.4, 7.24.2). Undefined for a typed usage,
     * whose typing is checked as any typing is, for a usage with no requirement, and for one whose requirement resolves.
     */
    unresolvedShorthandRequirementOf(symbol: SysMLSymbol): string | undefined {
        if (symbol.typeName) return undefined;
        const name = symbol.kind === SysMLElementKind.SatisfyRequirementUsage ? symbol.satisfaction?.requirement
            : symbol.kind === SysMLElementKind.VerifyRequirementUsage ? symbol.verification?.requirement
                : undefined;
        if (!name) return undefined;
        return this.requirementReferenceIdOf(symbol) === undefined ? name : undefined;
    }

    /**
     * The ID of the element a usage's typing, else its shorthand reference, resolves to: the requirement of
     * a satisfy or a verify usage (SysML 7.21.4, 7.24.2). A named usage with a typing is resolved through it,
     * whatever the order of its `references` clause.
     */
    private requirementReferenceIdOf(symbol: SysMLSymbol): string | undefined {
        const specialization = symbol.ownedSpecializations?.find(s => s.kind === 'typing') ?? referenceSubsettingOf(symbol);
        const relationship = specialization ? this.registry.relationshipOf(specialization) : undefined;
        return relationship ? this.resolver.resolveTarget(relationship, this.getIndexes()).targetId : undefined;
    }

    /**
     * The IDs of the elements a metadata usage annotates (SysML 7.27.2): each element of its `about` list,
     * resolved by ID from the namespace that owns the usage, not from inside it, in order; an `about`
     * name that resolves to no element gives none. Without an `about` clause, its owner (the root namespace
     * has none); with a malformed clause, or an owner that is no element here, no element.
     */
    annotatedElementIdsOf(symbol: SysMLSymbol): string[] {
        if (symbol.kind !== SysMLElementKind.MetadataUsage) return [];
        const chains = symbol.annotatedElements;
        if (chains === undefined) return symbol.parentId ? [symbol.parentId] : [];
        return chains.flatMap((chain, index) => {
            const relationship: RegistryRelationship = {
                symbolId: `${symbol.symbolId}#annotated-element-${index}`,
                kind: 'referenceSubsetting',
                ownerId: symbol.symbolId,
                sourceId: symbol.symbolId,
                target: chain.map(segment => joinQualifiedName(segment.names)).join('.'),
                chain,
                declarations: [{ uri: symbol.uri, range: symbol.range }],
            };
            const id = this.resolver.resolveTarget(relationship, this.getIndexes()).targetId;
            return id === undefined ? [] : [id];
        });
    }

    /**
     * The element `symbol`'s type names, by ID: the general of its first typing (SysML 7.6.3), else of its first
     * owned specialization of any other kind (a specialization, subsetting or redefinition, SysML 7.6.2, 7.6.5):
     * a workspace element's declaration, or a standard library element's symbol. Undefined without one, or when
     * it doesn't resolve.
     */
    typeTargetOf(symbol: SysMLSymbol): SysMLSymbol | undefined {
        const typing = symbol.ownedSpecializations?.find(s => s.kind === 'typing') ?? symbol.ownedSpecializations?.[0];
        const relationship = typing ? this.registry.relationshipOf(typing) : undefined;
        const targetId = relationship ? this.resolver.resolveTarget(relationship, this.getIndexes()).targetId : undefined;
        const target = targetId === undefined ? undefined : this.registry.getElement(targetId);
        return target ? this.registry.symbolsOf(target)[0] : undefined;
    }

    /**
     * The ID of the action a perform action usage performs (SysML 7.17.2): the element its reference subsetting
     * resolves to. Undefined for one that declares its own name, for one named after the feature it redefines,
     * which is its own performed action (8.3.17.14), and for one that names no element.
     */
    performedActionIdOf(symbol: SysMLSymbol): string | undefined {
        if (symbol.kind !== SysMLElementKind.PerformActionUsage || symbol.namingReference === undefined || symbol.namedByRedefinition) return undefined;
        const specialization = symbol.ownedSpecializations?.find(s => s.kind === 'referenceSubsetting');
        const relationship = specialization ? this.registry.relationshipOf(specialization) : undefined;
        return relationship ? this.resolver.resolveTarget(relationship, this.getIndexes()).targetId : undefined;
    }

    /**
     * The ID of the element the `by` subject of a satisfy requirement usage names (SysML 7.21.4): a feature
     * chain resolved from the usage's namespace, each segment after the first as a feature of the one before
     * (SysML 7.6.1). Undefined without a subject, or when the subject names no element.
     */
    satisfyingFeatureIdOf(symbol: SysMLSymbol): string | undefined {
        const chain = symbol.satisfaction?.subjectChain;
        if (!chain || chain.length === 0) return undefined;
        const relationship: RegistryRelationship = {
            symbolId: `${symbol.symbolId}#satisfying-feature`,
            kind: 'referenceSubsetting',
            ownerId: symbol.symbolId,
            sourceId: symbol.symbolId,
            target: symbol.satisfaction?.subject ?? '',
            chain,
            declarations: [{ uri: symbol.uri, range: symbol.range }],
        };
        return this.resolver.resolveTarget(relationship, this.getIndexes()).targetId;
    }

    /**
     * The action a succession end reaches, from its owning action `owner` by ID (SysML 7.6.1): the element a
     * qualified name or feature chain such as `p.q` resolves to, when that element is an action usage of any kind.
     * A single name, an unresolved chain, or a chain to another kind of feature (a port, say) gives none.
     */
    actionAtEnd(owner: SysMLSymbol, chain: ReferenceChain | undefined): SysMLSymbol | undefined {
        return this.actionPathAtEnd(owner, chain)?.at(-1);
    }

    /**
     * The features a succession end passes through to the action it reaches (`actionAtEnd`), that action last. Two paths
     * to one declared action are two actions: `n` of `p` and `n` of `q`, typed by one definition (SysML 7.6.1).
     */
    private actionPathAtEnd(owner: SysMLSymbol, chain: ReferenceChain | undefined): SysMLSymbol[] | undefined {
        if (!chain || chain.length < 2) return undefined;
        const [first, ...rest] = chain;
        if (first.global || first.names.length !== 1) return undefined;
        const indexes = this.getIndexes();
        // The first segment is a member of the owner, each later one a feature of the one before (SysML 7.6.1).
        let node = this.memberAtEnd(owner, [first]);
        const path = node ? [node] : [];
        for (const link of rest) {
            if (!node || link.global || link.names.length !== 1) return undefined;
            const feature = this.resolver.resolveFeatureReference(node, link.names[0], indexes).symbol;
            node = feature && this.resolver.aliasedElementOf(feature, indexes).symbol;
            if (node) path.push(node);
        }
        return node && isActionStep(node.kind) ? path : undefined;
    }

    /**
     * The declaration `symbol` is written in, in its document: its owner in the
     * parse tree, not a package's merged view; none for a top-level declaration.
     */
    getDeclaringOwner(symbol: SysMLSymbol): SysMLSymbol | undefined {
        return this.owners.get(symbol);
    }

    getSymbolById(id: string): SysMLSymbol | undefined {
        const element = this.registry.getElement(id);
        return element && this.viewOf(element);
    }

    /** Get `symbol`'s owner, by its `parentId`. */
    getOwner(symbol: SysMLSymbol): SysMLSymbol | undefined {
        return symbol.parentId ? this.getSymbolById(symbol.parentId) : undefined;
    }

    /**
     * Find a symbol by name (simple name, not qualified).
     */
    findByName(name: string): SysMLSymbol[] {
        const exact = this.symbolsByName.get(name);
        if (exact) return exact;
        const segments = splitQualifiedName(name);
        if (segments.length === 1) return this.symbolsByName.get(segments[0]) ?? [];
        const qualified = this.getSymbol(joinQualifiedName(segments));
        return qualified ? [qualified] : [];
    }

    /**
     * Find all symbols in a given URI.
     */
    getSymbolsForUri(uri: string): SysMLSymbol[] {
        return this.symbolsByUri.get(uri) ?? [];
    }

    /**
     * Get all symbols in the table.
     * Returns a cached array — invalidated on symbol add/remove.
     */
    getAllSymbols(): SysMLSymbol[] {
        return this.views().all;
    }

    /**
     * One symbol per element of the registry (`viewOf`), in the order the
     * documents were built, then by position, those with a qualified name
     * first; and by qualified name, the last of several elements sharing one.
     */
    private views(): { all: SysMLSymbol[]; byQualifiedName: Map<string, SysMLSymbol> } {
        if (!this.allSymbolsCache) {
            const seen = new Set<RegistryElement>();
            const qualified: SysMLSymbol[] = [];
            const unqualified: SysMLSymbol[] = [];
            const byQualifiedName = new Map<string, SysMLSymbol>();
            for (const declarations of this.symbolsByUri.values()) {
                for (const declaration of declarations) {
                    const element = this.registry.elementOf(declaration);
                    if (!element || seen.has(element)) continue;
                    seen.add(element);
                    const view = this.viewOf(element);
                    if (view.qualifiedName === undefined) unqualified.push(view);
                    else {
                        qualified.push(view);
                        byQualifiedName.set(view.qualifiedName, view);
                    }
                }
            }
            this.allSymbolsCache = { all: [...qualified, ...unqualified], byQualifiedName };
        }
        return this.allSymbolsCache;
    }

    /**
     * The symbol standing for `element`: its declaration, or, for a package
     * declared more than once, one view of all its declarations, its imports,
     * filters, metadata and view filters theirs together and its documentation
     * the first one's, the same object while its declarations don't change.
     */
    private viewOf(element: RegistryElement): SysMLSymbol {
        const declarations = this.registry.symbolsOf(element);
        if (declarations.length === 1 || element.kind !== KerMLElementKind.Package) return declarations[0];
        const cached = this.mergedPackages.get(element);
        if (cached && cached.declarations === declarations && cached.merged.symbolId === element.symbolId) return cached.merged;
        const collect = <T>(field: (d: SysMLSymbol) => readonly T[] | undefined): T[] | undefined => {
            const all = declarations.flatMap(d => field(d) ?? []);
            return all.length > 0 ? all : undefined;
        };
        const merged: SysMLSymbol = {
            ...declarations[declarations.length - 1],
            importTargets: collect(d => d.importTargets),
            filterConditions: collect(d => d.filterConditions),
            metadataAnnotations: collect(d => d.metadataAnnotations),
            viewFilters: collect(d => d.viewFilters),
            documentation: declarations.find(d => d.documentation)?.documentation,
        };
        this.mergedPackages.set(element, { declarations, merged });
        return merged;
    }

    /**
     * Get every registered symbol, one entry per declaration site — unlike
     * `getAllSymbols()`, two symbols sharing a `qualifiedName` (e.g. the same
     * name declared in two different files) both appear here. Backed by
     * `symbolsByUri`, which is never collapsed by qualified name.
     */
    getAllSymbolsIncludingDuplicates(): SysMLSymbol[] {
        return Array.from(this.symbolsByUri.values()).flat();
    }

    /**
     * Find the symbol at a given position in a document.
     * Uses a position-sorted index with binary search for O(log n) lookup.
     */
    findSymbolAtPosition(uri: string, line: number, character: number): SysMLSymbol | undefined {
        const sorted = this.symbolsByPosition.get(uri);
        if (!sorted || sorted.length === 0) return undefined;

        // Binary search: find the rightmost symbol whose start is <= (line, character)
        let lo = 0;
        let hi = sorted.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >>> 1;
            const r = sorted[mid].selectionRange.start;
            if (r.line < line || (r.line === line && r.character <= character)) {
                lo = mid;
            } else {
                hi = mid - 1;
            }
        }

        // Scan backwards from lo to find the best (smallest) containing symbol.
        // Symbols are sorted by start position; we only need to check symbols
        // whose start line is <= our target line.
        let best: SysMLSymbol | undefined;
        let bestSize = Infinity;

        for (let i = lo; i >= 0; i--) {
            const sym = sorted[i];
            const r = sym.selectionRange;
            // Early exit: if symbol starts on a line well before target,
            // no earlier symbol can contain the position (single-line selections).
            if (r.start.line < line - 1 && r.end.line < line) break;
            if (r.start.line < line && r.end.line < line) continue;

            if (
                line >= r.start.line &&
                line <= r.end.line &&
                (line > r.start.line || character >= r.start.character) &&
                (line < r.end.line || character <= r.end.character)
            ) {
                const size =
                    (r.end.line - r.start.line) * 10000 +
                    (r.end.character - r.start.character);
                if (size < bestSize) {
                    best = sym;
                    bestSize = size;
                }
            }
        }
        return best;
    }

    /**
     * Find all references to a symbol name across all documents.
     * Matches symbols whose name equals the target OR whose typeNames include it.
     * Uses a reverse index for O(1) typeName lookup.
     */
    findReferences(name: string): SysMLSymbol[] {
        const results: SysMLSymbol[] = [];
        // Start with symbols that share the name (O(1) lookup)
        const byName = this.symbolsByName.get(name);
        if (byName) results.push(...byName);
        // Also find symbols whose typeNames reference this name (O(1) lookup)
        const refs = this.typeNameRefs.get(name);
        if (refs) {
            for (const sym of refs) {
                if (!memberNamesOf(sym).includes(name)) {
                    results.push(sym);
                }
            }
        }
        return results;
    }

    /**
     * Count references to a symbol name without allocating a result array.
     */
    countReferences(name: string): number {
        let count = 0;
        const byName = this.symbolsByName.get(name);
        if (byName) count += byName.length;
        const refs = this.typeNameRefs.get(name);
        if (refs) {
            for (const sym of refs) {
                if (!memberNamesOf(sym).includes(name)) count++;
            }
        }
        return count;
    }

    // --------------------------------------------------------------------------
    // Private tree-walking
    // --------------------------------------------------------------------------

    /**
     * Remove all symbols for a given URI (public API for document close/eviction).
     */
    removeUri(uri: string): void {
        this.clearUri(uri);
        this.symbolsByUri.delete(uri);
        this.trees.delete(uri);
        this.languages.delete(uri);
        this.effectiveNamesByUri.delete(uri);
        this.unreadTokens.delete(uri);
        this.refresh();
    }

    private clearUri(uri: string): void {
        this.registry.removeDocument(uri);
        this.allSymbolsCache = undefined;
        const existing = this.symbolsByUri.get(uri);
        if (existing && existing.length > 0) {
            // Collect names and type names that need index updates
            const affectedNames = new Set<string>();
            const affectedTypeNames = new Set<string>();
            for (const sym of existing) {
                for (const name of memberNamesOf(sym)) affectedNames.add(name);
                for (const tn of sym.typeNames) {
                    affectedTypeNames.add(tn);
                }
            }
            // Rebuild affected name index entries by filtering out symbols from this URI
            for (const name of affectedNames) {
                const list = this.symbolsByName.get(name);
                if (list) {
                    const filtered = list.filter(s => s.uri !== uri);
                    if (filtered.length === 0) this.symbolsByName.delete(name);
                    else this.symbolsByName.set(name, filtered);
                }
            }
            // Rebuild affected type-name reference entries
            for (const tn of affectedTypeNames) {
                const list = this.typeNameRefs.get(tn);
                if (list) {
                    const filtered = list.filter(s => s.uri !== uri);
                    if (filtered.length === 0) this.typeNameRefs.delete(tn);
                    else this.typeNameRefs.set(tn, filtered);
                }
            }
            // Invalidate cached array
            this.allSymbolsCache = undefined;
        }
        this.symbolsByUri.set(uri, []);
        this.symbolsByPosition.set(uri, []);
    }

    /**
     * Give every view of the workspace what it inherits from the view
     * definitions it specializes, transitively (SysML 7.26.2): their filter
     * conditions after its own, their rendering unless it declares one, and
     * their expose targets unless it has its own, the nearest one first.
     * Derived from each view's own declaration and those of the definitions
     * it reaches, so neither document nor declaration order matters, and
     * every definition on a specialization cycle (KerML 8.2.3.5.1) has all of
     * the cycle's.
     */
    private inheritViewProperties(): void {
        const views = this.getAllSymbolsIncludingDuplicates().filter(isView);
        if (views.length === 0) return;
        const indexes = this.getIndexes();
        const viewDefGenerals = new Map<SysMLSymbol, SysMLSymbol[]>();
        const generalsOf = (view: SysMLSymbol): SysMLSymbol[] => {
            let generals = viewDefGenerals.get(view);
            if (!generals) {
                generals = this.resolver.generalsOf(view, indexes).filter(general => general.kind === SysMLElementKind.ViewDef);
                viewDefGenerals.set(view, generals);
            }
            return generals;
        };
        const effective = (view: SysMLSymbol): ViewProperties => {
            const own = this.ownViewProperties.get(view) ?? {};
            const result: ViewProperties = { ...own, viewFilters: own.viewFilters && [...own.viewFilters] };
            // Each view definition `view` reaches, once, depth-first in the order of its specializations.
            const reached = new Set<SysMLSymbol>([view]);
            const pending = [...generalsOf(view)].reverse();
            for (let general = pending.pop(); general; general = pending.pop()) {
                if (reached.has(general)) continue;
                reached.add(general);
                const parent = this.ownViewProperties.get(general) ?? {};
                for (const filter of parent.viewFilters ?? []) {
                    result.viewFilters ??= [];
                    if (!result.viewFilters.includes(filter)) result.viewFilters.push(filter);
                }
                result.viewRendering ??= parent.viewRendering;
                if (!result.exposeTargets?.length && parent.exposeTargets?.length) result.exposeTargets = [...parent.exposeTargets];
                pending.push(...[...generalsOf(general)].reverse());
            }
            return result;
        };
        for (const view of views) Object.assign(view, effective(view));
    }

    /**
     * Recursively walk the parse tree, extracting SysML element declarations.
     *
     * This is a generic tree walker that inspects rule names to identify
     * SysML elements. It works by pattern-matching on the ANTLR rule
     * context class names from the generated parser.
     */
    private walkTree(
        ctx: ParserRuleContext,
        uri: string,
        owner: SysMLSymbol | undefined,
    ): void {
        if (this.isMetadataDefinitionInKerML(ctx) || this.isMetadataUsageOfUnreportedRelationship(ctx)) return;
        const ruleName = this.getRuleName(ctx);

        // Try to extract a symbol from this context
        const symbol = this.tryExtractSymbol(ctx, uri, ruleName, owner);

        if (symbol) {
            if (owner) {
                this.owners.set(symbol, owner);
            }
            this.registerSymbol(symbol, uri);
        }
        const firstChild = (this.symbolsByUri.get(uri) ?? []).length;

        // Walk children. A bare `then` item's succession is not the owner of the usage it declares.
        const bareThen = symbol !== undefined && this.isBareThenItem(ctx);
        // The items in the body of a loop or an if action stay members of the action that holds it.
        const isTransparent = bareThen || STRUCTURED_NODE_RULES.has(this.language.grammar, ctx.ruleIndex);
        const childOwner = isTransparent ? owner : symbol ?? owner;
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof ParserRuleContext) {
                this.walkTree(child, uri, childOwner);
            }
        }

        if (symbol) this.walkedSymbols.set(ctx, symbol);
        if (symbol && bareThen) this.relateShorthandEnds(symbol, ctx);
        else if (symbol) this.relateNamedTarget(symbol, ctx);
        if (symbol?.kind === SysMLElementKind.SuccessionAsUsage && this.isInStructuredBody(ctx)) this.structuredSuccessions.add(symbol);

        if (symbol?.kind === SysMLElementKind.PortDef) {
            this.addConjugatedPortDefinition(symbol, (this.symbolsByUri.get(uri) ?? []).slice(firstChild), uri);
        }
    }

    /**
     * Give the succession of a bare `then` item its ends (SysML 7.13.5): the source the search of `successionShorthand.ts`
     * finds and the usage it declares, which are both walked by now. The end names of one between two action nodes
     * are read by `extractConnectorEnds`, as its flow's are.
     */
    private relateShorthandEnds(succession: SysMLSymbol, item: ParserRuleContext): void {
        const grammar = this.language.grammar;
        const source = this.knownSource(succession, item, shorthandSourceOf(grammar, item));
        const targetUsage = occurrenceUsageOf(grammar, item);
        const target = targetUsage && this.symbolOfUsage(targetUsage);
        const end = source && this.shorthandSourceEnd(source);
        this.shorthandEnds.set(succession, { ...end, target });
        if (succession.ends || !source || !target) return;
        const sourceName = 'reference' in source ? this.referenceName(source.reference.getText())
            : end?.source && this.endName(end.source);
        // A usage without an element of its own is still the nearest one: no other takes its place.
        if (!sourceName) return;
        succession.ends = [sourceName, this.endName(target)];
    }

    /**
     * Give a shorthand that names its target its ends (SysML 7.17.4, 7.17.5, 7.18.2). `extractConnectorEnds` reads the names of
     * one from an action node.
     */
    private relateNamedTarget(succession: SysMLSymbol, ctx: ParserRuleContext): void {
        if (!isTargetSuccession(this.language.grammar, ctx)) return;
        const found = this.knownSource(succession, ctx, this.targetSuccessionSource(ctx));
        const end = found && this.shorthandSourceEnd(found);
        const target = this.shorthandTarget(ctx);
        this.shorthandEnds.set(succession, { ...end, targetChain: this.shorthandTargetChain(ctx) });
        if (!succession.ends && end?.source && target) succession.ends = [this.endName(end.source), target];
    }

    /**
     * The source found for a shorthand, if it is known. A shorthand without one is marked, unless a syntax error comes
     * before it in its body: what the parser could not read there may be the source.
     */
    private knownSource(succession: SysMLSymbol, shorthand: ParserRuleContext, found: ShorthandSource | typeof UNREAD | undefined): ShorthandSource | undefined {
        if (found) return found === UNREAD ? undefined : found;
        const item = bodyItemOf(this.language.grammar, shorthand) ?? shorthand;
        const from = bodyOf(this.language.grammar, item)?.start?.tokenIndex ?? 0;
        const to = shorthand.start?.tokenIndex ?? 0;
        succession.lacksSource = !this.unreadTokens.get(succession.uri)?.some(index => index >= from && index <= to);
        return undefined;
    }

    /** The name a succession shows for an end declared next to it: its own, that of its node, or how it is displayed. */
    private endName(end: SysMLSymbol): string {
        return end.name || end.nodeName || displayName(end);
    }

    /**
     * The source of a target succession: the usage or `first` of its own item, else that of the items before it.
     * It is written directly after that usage, so a parameter is its source too.
     */
    private targetSuccessionSource(succession: ParserRuleContext): ShorthandSource | typeof UNREAD | undefined {
        const g = this.language.grammar;
        const item = bodyItemOf(g, succession);
        if (!item) return undefined;
        const usage = occurrenceUsageOf(g, item);
        return itemSourceOf(g, item) ?? (usage && isReadUsage(g, usage) ? { usage } : shorthandSourceOf(g, item));
    }

    /** A shorthand's source as an element, or, where a `first` item names it, as the reference it is resolved by. */
    private shorthandSourceEnd(source: ShorthandSource): Pick<ShorthandEnds, 'source' | 'sourceChain'> {
        return 'usage' in source ? { source: this.symbolOfUsage(source.usage) } : { sourceChain: this.referenceChainOf(source.reference.getText()) };
    }

    /** The symbol of a usage walked before: its own, or that of the usage a state's action member holds. */
    private symbolOfUsage(usage: ParserRuleContext): SysMLSymbol | undefined {
        const own = this.walkedSymbols.get(usage);
        if (own || usage.ruleIndex !== this.language.grammar.sysmlRule(SysMLv2Parser.RULE_stateActionUsage)) return own;
        for (const child of usage.children) {
            const symbol = child instanceof ParserRuleContext ? this.walkedSymbols.get(child) : undefined;
            if (symbol) return symbol;
        }
        return undefined;
    }

    /**
     * The IDs of the elements a succession shorthand relates, one before a declaration or one that names its target
     * (SysML 7.13.5, 7.17.4, 7.17.5, 7.18.2): its declared ends, and a target, or the source a `first` item gives, as
     * its name resolves. An end without an element, or whose name doesn't resolve to one feature, has none. Undefined
     * for a succession that writes both ends.
     */
    shorthandEndIdsOf(succession: SysMLSymbol): { sourceId?: string; targetId?: string } | undefined {
        const ends = this.shorthandEnds.get(succession);
        if (!ends) return undefined;
        const idOf = (chain: ReferenceChain | undefined, declared: SysMLSymbol | undefined) => chain
            ? this.resolver.resolveChainPath(succession, chain, this.getIndexes()).at(-1)?.targetId
            : declared?.symbolId;
        return { sourceId: idOf(ends.sourceChain, ends.source), targetId: idOf(ends.targetChain, ends.target) };
    }

    /** The ends of a succession shorthand (SysML 7.13.5, 7.17.4, 7.17.5, 7.18.2); undefined for any other succession. */
    shorthandEndsOf(succession: SysMLSymbol): ShorthandEnds | undefined {
        return this.shorthandEnds.get(succession);
    }

    /** The elements a control flow relates, where its succession is a shorthand that doesn't name them. */
    flowEndsOf(flow: ControlFlow): Pick<ShorthandEnds, 'source' | 'target'> {
        const usages = this.flowUsages.get(flow);
        return {
            source: usages?.source && this.symbolOfUsage(usages.source),
            target: usages?.target && this.symbolOfUsage(usages.target),
        };
    }

    /**
     * The elements a control flow of `owner` relates, however its succession writes them: next to it, or by a name, an
     * alias or a feature chain, which gives the action it reaches, else the member it starts with (SysML 7.5.2, 7.6.1).
     * Each as a path: the features the end passes through, the element last. None for an end that resolves to no element.
     */
    elementPathsAtFlowEnds(owner: SysMLSymbol, flow: ControlFlow): { source?: SysMLSymbol[]; target?: SysMLSymbol[] } {
        const { source, target } = this.flowEndsOf(flow);
        const pathAt = (declared: SysMLSymbol | undefined, chain: ReferenceChain | undefined): SysMLSymbol[] | undefined => {
            const element = declared ?? this.memberAtEnd(owner, chain);
            return (declared ? undefined : this.actionPathAtEnd(owner, chain)) ?? (element && [element]);
        };
        return { source: pathAt(source, flow.sourceChain), target: pathAt(target, flow.targetChain) };
    }

    /** Whether a succession orders the steps of the action that lists it, not those of a loop or an if action in it (SysML 7.17.11, 7.17.12). */
    isStepOfOwner(succession: SysMLSymbol): boolean {
        return !this.structuredSuccessions.has(succession);
    }

    /** The member of `owner` a succession end names, by the first name of its chain (SysML 7.6.1): for an alias, its element (SysML 7.5.2). */
    memberAtEnd(owner: SysMLSymbol, chain: ReferenceChain | undefined): SysMLSymbol | undefined {
        const first = chain?.[0];
        if (!first || first.global || first.names.length !== 1) return undefined;
        const indexes = this.getIndexes();
        const member = this.resolver.resolveNameIn(owner, first.names[0], indexes);
        return member && this.resolver.aliasedElementOf(member, indexes).symbol;
    }

    /** The types `type` inherits from, directly or indirectly, each once (SysML 7.6.1); none of the standard library. */
    inheritedTypesOf(type: SysMLSymbol): SysMLSymbol[] {
        const indexes = this.getIndexes();
        const reached = new Set<SysMLSymbol>([type]);
        for (const current of reached) {
            for (const general of this.resolver.generalsOf(current, indexes)) {
                if (!this.isInLibraryPackage(general, true)) reached.add(general);
            }
        }
        reached.delete(type);
        return [...reached];
    }

    /** The `symbolId` of a feature, and those of the features it redefines, directly or indirectly (SysML 7.6.1). */
    redefinitionIdsOf(feature: SysMLSymbol): string[] {
        return [...this.resolver.allRedefinedFeaturesOf(feature, this.getIndexes())].map(redefined => redefined.symbolId);
    }

    /**
     * The implicit conjugated port definition of a port definition (SysML 7.12.3, 8.3.12.2): named
     * `~` plus the original's name, owned by it, with the original's features and their directions
     * conjugated (`in` and `out` reversed, `inout` unchanged). It has no text of its own, so its ranges
     * are the original's. `descendants` are the symbols the original's body declared, in document order.
     */
    private addConjugatedPortDefinition(port: SysMLSymbol, descendants: SysMLSymbol[], uri: string): void {
        if (!port.name) return;
        const conjugate = this.conjugateSymbol(port, `~${port.name}`, SysMLElementKind.ConjugatedPortDef, port, undefined);
        // The conjugate inherits all the features of the original, the inherited ones included (SysML 8.3.12.2): it
        // specializes the conjugate of each general, through which those features reach it with their directions reversed.
        const generals = (port.ownedSpecializations ?? []).filter((specialization): specialization is OwnedSpecialization & { chain: ReferenceChain } =>
            specialization.kind === 'specializes' && specialization.chain !== undefined);
        if (generals.length > 0) conjugate.ownedSpecializations = generals.map(general => this.conjugatedGeneral(general));
        this.owners.set(conjugate, port);
        this.registerSymbol(conjugate, uri);
        const copies = new Map<SysMLSymbol, SysMLSymbol>([[port, conjugate]]);
        for (const feature of descendants) {
            const owner = this.owners.get(feature);
            const copyOwner = owner && copies.get(owner);
            if (!copyOwner || !(isUsageKind(feature.kind) || isKerMLFeature(feature.kind))) continue;
            const copy = this.conjugateSymbol(feature, feature.name, feature.kind, copyOwner, conjugatePrefixKeywords(feature.prefixKeywords));
            // A feature's declared short name is its own, so its conjugated copy keeps it (not the port's).
            if (feature.shortName !== undefined) {
                copy.shortName = feature.shortName;
                copy.shortNameRange = feature.shortNameRange;
            }
            // The conjugated feature has the original's types and specializations (SysML 8.3.12.2, 7.12.3). Only the
            // relationships are copied: the copy's name lists stay empty, so its text is not reported twice.
            if (feature.ownedSpecializations) {
                copy.ownedSpecializations = feature.ownedSpecializations.map(specialization => ({ ...specialization }));
            }
            // A copied metadata usage is shown by its declaration when it has no name, and keeps the elements it
            // names after `about`; without them it annotates its owner (SysML 7.27.2), the conjugate.
            if (feature.kind === SysMLElementKind.MetadataUsage) {
                copy.declaration = feature.declaration;
                copy.annotatedElements = feature.annotatedElements;
            }
            // Conjugation reverses direction only (SysML 8.3.12.4): the copy keeps the feature's multiplicity bounds.
            if (feature.multiplicity !== undefined) copy.multiplicity = feature.multiplicity;
            if (feature.multiplicityRange !== undefined) copy.multiplicityRange = { ...feature.multiplicityRange };
            copies.set(feature, copy);
            this.owners.set(copy, copyOwner);
            this.registerSymbol(copy, uri);
        }
    }

    /**
     * The specialization of a conjugated port definition to the conjugate of `general`: the general's written name,
     * flagged conjugated, so it resolves to the conjugate of the port definition it names, however that name is
     * written, short name included (SysML 8.2.2.12 Note 2, 8.3.12.2).
     */
    private conjugatedGeneral(general: OwnedSpecialization & { chain: ReferenceChain }): OwnedSpecialization {
        return { ...general, conjugated: true };
    }

    /**
     * A symbol the standard implies for `original` (`addConjugatedPortDefinition`): named `name`, of
     * `kind`, owned by `owner`, with `original`'s ranges and no text of its own (`conjugated`).
     */
    private conjugateSymbol(
        original: SysMLSymbol,
        name: string,
        kind: SysMLElementKind | KerMLElementKind,
        owner: SysMLSymbol,
        prefixKeywords: string[] | undefined,
    ): SysMLSymbol {
        const ownerName = owner.qualifiedName;
        return {
            name,
            symbolId: '',
            kind,
            language: 'sysml',
            qualifiedName: ownerName === undefined ? undefined : `${ownerName}::${joinQualifiedName([name])}`,
            range: original.range,
            selectionRange: original.selectionRange,
            uri: original.uri,
            typeNames: [],
            specializationNames: [],
            prefixKeywords: prefixKeywords && prefixKeywords.length > 0 ? prefixKeywords : undefined,
            children: [],
            visibility: 'public',
            conjugated: true,
        };
    }

    private registerSymbol(symbol: SysMLSymbol, uri: string): void {
        this.indexSymbol(symbol, uri);
    }

    /** Add a symbol to the per-URI, name, position and type-name indexes. */
    private indexSymbol(symbol: SysMLSymbol, uri: string): void {
        // Invalidate cached array
        this.allSymbolsCache = undefined;
        const uriSymbols = this.symbolsByUri.get(uri) ?? [];
        uriSymbols.push(symbol);
        this.symbolsByUri.set(uri, uriSymbols);
        // Maintain name index -- an anonymous element's declaration is not a name to look up
        if (!isAnonymous(symbol)) {
            for (const name of memberNamesOf(symbol)) {
                const nameList = this.symbolsByName.get(name) ?? [];
                // A flow's payload is listed after the other symbols of its name, as it is resolved and numbered after them.
                let at = nameList.length;
                if (!isPayloadFeature(symbol.kind)) while (at > 0 && isPayloadFeature(nameList[at - 1].kind)) at--;
                nameList.splice(at, 0, symbol);
                this.symbolsByName.set(name, nameList);
            }
        }
        // Maintain position-sorted index (insertion sort — symbols arrive
        // in document order so this is nearly always an append → O(1) amortized).
        // A conjugate has no text of its own and its ranges are its original's, so it is no symbol at a position:
        // the declaration there is the original, with its type.
        if (!symbol.conjugated) {
            const posList = this.symbolsByPosition.get(uri) ?? [];
            const startLine = symbol.selectionRange.start.line;
            const startChar = symbol.selectionRange.start.character;
            // Fast path: append if new symbol is after the last one
            if (
                posList.length === 0 ||
                startLine > posList[posList.length - 1].selectionRange.start.line ||
                (startLine === posList[posList.length - 1].selectionRange.start.line &&
                    startChar >= posList[posList.length - 1].selectionRange.start.character)
            ) {
                posList.push(symbol);
            } else {
                // Binary search for insertion point
                let lo = 0, hi = posList.length;
                while (lo < hi) {
                    const mid = (lo + hi) >>> 1;
                    const mr = posList[mid].selectionRange.start;
                    if (mr.line < startLine || (mr.line === startLine && mr.character < startChar)) {
                        lo = mid + 1;
                    } else {
                        hi = mid;
                    }
                }
                posList.splice(lo, 0, symbol);
            }
            this.symbolsByPosition.set(uri, posList);
        }
        // Maintain reverse type-name reference index
        for (const tn of symbol.typeNames) {
            const refList = this.typeNameRefs.get(tn) ?? [];
            refList.push(symbol);
            this.typeNameRefs.set(tn, refList);
        }
    }


    /**
     * Get the parser rule name from a context (e.g., "packageDeclaration").
     */
    private getRuleName(ctx: ParserRuleContext): string {
        const idx = ctx.ruleIndex;
        if (idx >= 0 && idx < this.language.grammar.ruleNames.length) {
            return this.language.grammar.ruleNames[idx];
        }
        // Fallback (should never happen)
        const ctorName = ctx.constructor.name;
        if (ctorName.endsWith('Context')) {
            return ctorName.slice(0, -'Context'.length);
        }
        return ctorName;
    }
    /**
     * Try to extract a SysMLSymbol from a parse tree context. Returns undefined
     * if it isn't a declaration, or is an anonymous one with no declaration to identify it by.
     */
    private tryExtractSymbol(
        ctx: ParserRuleContext,
        uri: string,
        ruleName: string,
        owner: SysMLSymbol | undefined,
    ): SysMLSymbol | undefined {
        // Map rule names to SysML element kinds
        const kind = this.inferKind(ruleName, ctx);
        if (kind === undefined) {
            return undefined;
        }
        // `verify r;` outside a requirement body: the parser drops `verify` and
        // reads `r;` as a usage without a kind keyword, which was never declared.
        if (ctx.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_defaultReferenceUsage) && this.followsSkippedTokens(ctx)) {
            return undefined;
        }

        // A name the parser took for the start of an action node, with no keyword after it, declares nothing: it may be
        // the target of an unfinished shorthand (SysML 7.17.4).
        if (this.lacksActionNodeKeyword(ctx)) return undefined;
        // A body usage made of what error recovery left was never declared.
        if (ctx.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_metadataBodyUsage) && this.isRecoveredMetadataBodyUsage(ctx)) {
            return undefined;
        }

        // Only a flow's payload is a payload feature here, not an accept action's payload parameter.
        if (kind === KerMLElementKind.PayloadFeature && !this.isFlowPayload(ctx)) {
            return undefined;
        }

        const range = contextToRange(ctx);
        const transition = kind === SysMLElementKind.TransitionUsage
            ? this.extractTransitionDetails(ctx)
            : undefined;
        const flowDetails = isFlow(kind)
            ? this.extractFlowDetails(ctx)
            : undefined;
        const satisfaction = kind === SysMLElementKind.SatisfyRequirementUsage
            ? this.extractSatisfaction(ctx)
            : undefined;
        const verification = kind === SysMLElementKind.VerifyRequirementUsage
            ? this.extractVerification(ctx)
            : undefined;
        const annotatedElements = kind === SysMLElementKind.MetadataUsage ? this.extractAnnotatedElements(ctx) : undefined;
        const requirementKind = kind === SysMLElementKind.RequirementConstraintUsage
            ? this.requirementConstraintKindOf(ctx)
            : undefined;

        // A bare `then` item's succession has no declaration of its own: the names, visibility and specializations
        // written after it are those of the usage it declares (SysML 7.13.5, 7.17.4).
        const bareThen = this.isBareThenItem(ctx);
        const effectiveName = bareThen ? undefined : this.effectiveNames?.get(rangeKey(range));
        const declaredName = bareThen ? undefined : effectiveName ? effectiveName.name
            : transition ? transition.declaredName : this.extractName(ctx);
        // The short name of the element's own declaration only: never one of a member,
        // a body element, or an inline-owned payload, end or parameter.
        const shortName = bareThen ? undefined : effectiveName ? effectiveName.shortName
            : transition ? transition.shortName
                : kind === KerMLElementKind.Alias ? this.aliasIdentification(ctx).shortName
                    : this.ownIdentification(ctx)?.shortName;
        // KerML 8.3.2.1.2: an element with a name or a short name is named (`escapedName()`).
        const identifier = declaredName || shortName;
        // An anonymous transition, flow, connection, interface or allocation usage still gets a
        // symbol, with an empty name and its declaration (`anonymousDeclaration`); without a
        // name or short name, only an element with a declaration to identify it by gets one.
        const declaration = identifier ? undefined : this.anonymousDeclaration(ctx, kind, transition);
        // The rendering usage of a view's `render` member written as a reference is labelled by its
        // declaration: the specialization part holds only what follows the reference.
        const namesReference = ctx.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewRenderingUsage)
            && this.childRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting)) !== undefined;
        const specializationPart = declaration === undefined || namesReference ? undefined
            // The specialization part of its own production: a feature's, a SysML definition's, a
            // KerML classifier's or a KerML type's (KerML 8.2.4.3, 8.2.4.2, 8.2.4.1.1).
            : this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_featureSpecializationPart))
                ?? this.findOwnHeaderRule(ctx, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_subclassificationPart))
                ?? this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_superclassingPart))
                ?? this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_specializationPart));
        if (!identifier && declaration === undefined) {
            return undefined;
        }
        const anonymous = !identifier;
        const name = declaredName ?? '';

        // KerML: only an element that is named, like all its owners, has a qualified name.
        const qualifiedName = anonymous || (owner && owner.qualifiedName === undefined)
            ? undefined
            : owner ? `${owner.qualifiedName}::${joinQualifiedName([identifier])}` : joinQualifiedName([identifier]);

        // An anonymous element has no name to select: its first token (`connect`, `transition`, ...)
        // stands for it, never a name in its declaration that refers to another element.
        const selectionRange = anonymous
            ? (ctx.start ? tokenToRange(ctx.start) : range)
            : this.eventNamingRange(ctx, kind) ?? this.extractNameRange(ctx) ?? range;
        // Only a short name the declaration writes; an effective one (`effectiveNames`) has no range here.
        const shortNameContext = effectiveName ? undefined : this.ownShortNameContext(ctx, kind);
        const shortNameRange = shortNameContext && contextToRange(shortNameContext);
        // A textual representation's production is its identification, language and body
        // (SysML 8.2.2.4.3, KerML 8.2.3.3.3): it declares no types, specializations, value,
        // multiplicity or prefix, and its body is text in another language, never notation.
        // The extractors below would otherwise read that text: in a SysML document, the
        // fallback of `extractTypeNames` matches typings in the declaration's text, body included.
        // Of the declarations holding a body (comments, documentation, textual representations),
        // only a textual representation is a symbol whose declaration is read, so this suffices.
        // A bare `then` item is its succession only: the type, multiplicity and documentation of the behavior
        // member it declares are that member's, not the succession's (an element's property comes only from its own declaration).
        const declaresFeatures = kind !== KerMLElementKind.TextualRepresentation && !bareThen;
        // Extract type names for both usages (typing) and definitions (specialization)
        const typeNames = !declaresFeatures ? []
            : isFlow(kind)
                ? this.extractFlowTypeNames(ctx)
                : kind === KerMLElementKind.PayloadFeature
                    ? this.extractPayloadTypeNames(ctx, true)
                    : transition
                        ? this.extractTransitionTypeNames(ctx)
                        : this.extractTypeNames(ctx);
        const specializationNames = declaresFeatures ? this.extractSpecializationNames(ctx) : [];
        const redefinitions = declaresFeatures ? this.findRedefinitions(ctx) : [];
        // A usage left anonymous by its effective name keeps the reference it would be named after.
        const naming = (anonymous && !effectiveName) || !declaresFeatures ? undefined : this.namingReference(ctx, kind);
        const namingReference = naming?.reference.getText();
        const typeName = typeNames[0];
        const documentation = declaresFeatures ? this.extractDocumentation(ctx) : undefined;
        const visibility = bareThen ? undefined : this.extractVisibility(ctx);
        const featureValue = declaresFeatures ? this.extractFeatureValue(ctx) : undefined;
        const resultExpression = declaresFeatures ? this.extractResultExpression(ctx) : undefined;
        const prefixTokens = declaresFeatures ? this.extractPrefixTokens(ctx) : [];
        const prefixKeywords = prefixTokens.map(token => token.getText());
        const isReturn = this.isReturnParameter(ctx);
        const ownedSpecializations = declaresFeatures ? this.extractOwnedSpecializations(ctx) : [];
        // Only extract multiplicity for usages
        const { multiplicity, multiplicityRange } = (isUsageKind(kind) || isKerMLFeature(kind)) && !bareThen ? this.extractMultiplicity(ctx) : {};
        // Extract prefix metadata annotations (#name)
        const metadataAnnotations = declaresFeatures ? this.extractPrefixMetadataAnnotations(ctx) : [];
        // Extract expose targets, filters, and rendering for view usages/definitions
        const isView = kind === SysMLElementKind.ViewUsage || kind === SysMLElementKind.ViewDef;
        const isPackage = kind === KerMLElementKind.Package;
        // A perform action is an action usage (SysML 7.17.2), so its body's successions are its control flows.
        // So is an action node with a body of its own; the steps in a loop or an if action are those of the action that holds it.
        const isAction = kind === SysMLElementKind.ActionDef || kind === SysMLElementKind.ActionUsage || kind === SysMLElementKind.PerformActionUsage
            || (ACTION_NODE_RULES.has(this.language.grammar, ctx.ruleIndex) && !STRUCTURED_NODE_RULES.has(this.language.grammar, ctx.ruleIndex));
        const exposeTargets = isView ? this.extractExposeTargets(ctx) : undefined;
        const viewFilters = (isView || isPackage) ? this.extractViewFilters(ctx) : undefined;
        const viewRendering = isView ? this.extractViewRendering(ctx) : undefined;
        const controlFlows = isAction ? this.extractControlFlows(ctx) : undefined;
        // §7.5.1: definitions and usages are namespaces too, as are KerML's
        // namespaces and types, so their own body can contain `import`
        // statements, not just a package's -- `filter` (§7.5.4), by contrast,
        // is grammar-restricted to package bodies only.
        const importTargets = (isPackage || kind === KerMLElementKind.Namespace || isType(kind)) ? this.extractImportTargets(ctx) : undefined;
        const filterConditions = isPackage ? this.extractPackageFilterConditions(ctx) : undefined;
        const connectorEndParts = this.extractConnectorEnds(ctx, kind);
        const connectorEnds = connectorEndParts?.ends;

        const isLibraryPackage = ctx.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_libraryPackage);
        return {
            name,
            declaration,
            // An anonymous succession is shown by its ends, not by its specialization part (SysML 7.17.4).
            specialization: declaration === undefined || this.isSuccessionRule(ctx) ? undefined : this.anonymousSpecialization(ctx, specializationPart),
            ends: connectorEnds,
            endHeads: this.extractEndHeads(ctx, connectorEnds),
            endChains: connectorEnds && kind === SysMLElementKind.SuccessionAsUsage ? this.extractEndChains(ctx) : undefined,
            endPaths: connectorEndParts?.paths,
            // A placeholder: the document's symbol IDs are assigned at the end of `build` (`ElementRegistry`).
            symbolId: '',
            shortName,
            kind,
            language: kindLanguage(kind),
            isLibraryPackage: isLibraryPackage || undefined,
            isStandardLibraryPackage: (isLibraryPackage && ctx.getChild(0)?.getText() === 'standard') || undefined,
            qualifiedName,
            range,
            selectionRange,
            shortNameRange,
            uri,
            typeName,
            typeNames,
            specializationNames,
            redefinedFeatureTargets: redefinitions.length > 0 ? redefinitions.map(target => target.getText()) : undefined,
            redefinedFeatureTargetRanges: redefinitions.length > 0 ? redefinitions.map(contextToRange) : undefined,
            namingReference,
            namedByRedefinition: naming?.byRedefinition || undefined,
            idDeclaration: naming?.byRedefinition && PERFORMING_USAGE_KINDS.has(kind)
                ? declaration ?? this.anonymousDeclaration(ctx, kind, transition) : undefined,
            aliasTarget: kind === KerMLElementKind.Alias ? this.aliasTarget(ctx) : undefined,
            documentation,
            visibility,
            featureValue,
            resultExpression,
            prefixKeywords: prefixKeywords.length > 0 ? prefixKeywords : undefined,
            isReturn: isReturn || undefined,
            resultDirection: isReturn ? this.writtenDirection(prefixTokens) : undefined,
            ownedSpecializations: ownedSpecializations.length > 0 ? ownedSpecializations : undefined,
            source: transition?.source,
            target: transition?.target,
            flowDetails,
            flowEndHeads: isFlow(kind) ? this.extractFlowEndHeads(ctx) : undefined,
            flowEndPaths: isFlow(kind) ? this.extractFlowEndPaths(ctx) : undefined,
            satisfaction,
            isNegated: this.isNegated(ctx, kind) || undefined,
            verification,
            annotatedElements,
            requirementKind,
            transitionTrigger: transition?.trigger,
            controlFlows: controlFlows && controlFlows.length > 0 ? controlFlows : undefined,
            nodeName: bareThen ? undefined : this.actionNodeName(ctx),
            terminatesOwner: ctx.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_terminateNode)
                && this.childRule(ctx, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_nodeParameterMember)) === undefined || undefined,
            isVariant: (!bareThen && this.isVariant(ctx)) || undefined,
            children: [],
            multiplicity,
            multiplicityRange,
            metadataAnnotations: metadataAnnotations.length > 0 ? metadataAnnotations : undefined,
            exposeTargets: exposeTargets && exposeTargets.length > 0 ? exposeTargets : undefined,
            viewFilters: viewFilters && viewFilters.length > 0 ? viewFilters : undefined,
            viewRendering,
            importTargets: importTargets && importTargets.length > 0 ? importTargets : undefined,
            filterConditions: filterConditions && filterConditions.length > 0 ? filterConditions : undefined,
        };
    }

    /**
     * Whether `ctx` is SysML's metadata definition (SysML 8.2.2.27) written in a KerML document, a syntax error
     * there. `def` is a name in KerML, so the parser reads a metadata feature typed by `def` and stops at what
     * follows. Neither that feature nor its body was declared. A metadata feature typed by a metaclass that is
     * named `def` has its `about` list or body right after the type (KerML 8.2.5.12 MetadataFeature).
     */
    private isMetadataDefinitionInKerML(ctx: ParserRuleContext): boolean {
        const g = this.language.grammar;
        if (this.language.id !== 'kerml' || ctx.ruleIndex !== g.kermlRule(KerMLParser.RULE_metadataFeature)) return false;
        if (g.token(ctx, g.kermlToken(KerMLLexer.METADATA)) === null) return false;
        const declaration = g.child(ctx, g.kermlRule(KerMLParser.RULE_metadataFeatureDeclaration));
        if (declaration?.getText() !== 'def') return false;
        const next = ctx.children[ctx.children.indexOf(declaration) + 1];
        return next === undefined || next instanceof ErrorNode || next.getText() === '';
    }

    /**
     * The body `ctx` is written in, when the construct that body belongs to declares no element here: a dependency,
     * an import, a control node without a symbol. The nearest element around `ctx` is then not its owner. Decided by
     * the bodies between them, so it holds for every such construct, and ends for one once it declares an element.
     */
    private bodyWithoutElement(ctx: ParserRuleContext): ParserRuleContext | undefined {
        const g = this.language.grammar;
        let body: ParserRuleContext | undefined;
        for (let node = ctx.parent; node; node = node.parent) {
            if (this.language.declaresElement(node.ruleIndex)) return undefined;
            // A structured body is a separate ActionUsage (SysML 8.2.2.17.7), not its if/loop node.
            // Until represented, its metadata has no namespace target here (KerML 8.3.2.3.2).
            if (node.ruleIndex === g.sysmlRule(SysMLv2Parser.RULE_actionBodyParameter)) return body ?? node;
            if (g.token(node, g.kermlToken(KerMLLexer.LBRACE)) === null) continue;
            if (body) return body;
            body = node;
        }
        return body;
    }

    /**
     * Whether `ctx` is a metadata usage in the body of a relationship that is no element here: a dependency, an
     * import, an expose, a `first` (SysML 8.2.2.2 `RelationshipBody`). The usage is owned by that relationship
     * (KerML 8.3.2.3.3), so it is no member of the namespace around it, and gets no symbol either.
     */
    private isMetadataUsageOfUnreportedRelationship(ctx: ParserRuleContext): boolean {
        return this.language.kindOf(ctx.ruleIndex) === SysMLElementKind.MetadataUsage
            && this.bodyWithoutElement(ctx)?.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_relationshipBody);
    }

    /**
     * Whether `ctx`, a `MetadataBodyUsage` (SysML 8.2.2.27), is no declaration of its own: it is the rest of the
     * member before it, or its redefinition (the feature it is named after, KerML 8.3.3.3.4) is missing or broken.
     * Only its own redefinition is read: an error in its body or value leaves the declaration valid.
     */
    private isRecoveredMetadataBodyUsage(ctx: ParserRuleContext): boolean {
        if (this.continuesSkippedTokens(ctx) || this.isUnreadValueOfPreviousUsage(ctx)) return true;
        const redefinition = this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_ownedRedefinition));
        return !redefinition || redefinition.getText() === '' || this.hasErrorNode(this.redefinitionAsWritten(redefinition));
    }

    /**
     * Whether the tokens skipped before `ctx`, a body member, belong to an unfinished member before it, whose rest
     * `ctx` is. Tokens skipped after a `;` or a brace don't: the member before them is complete, so `ctx` is one
     * of its own.
     */
    private continuesSkippedTokens(ctx: ParserRuleContext): boolean {
        const g = this.language.grammar;
        const memberEnds = [KerMLLexer.SEMI, KerMLLexer.LBRACE, KerMLLexer.RBRACE].map(token => g.kermlToken(token));
        let skipped = false;
        for (let leaf = this.previousLeaf(ctx); leaf; leaf = this.previousLeaf(leaf)) {
            if (memberEnds.includes(leaf.symbol.type)) return false;
            if (!(leaf instanceof ErrorNode)) return skipped;
            skipped = true;
        }
        return skipped;
    }

    /**
     * Whether `ctx`, a `MetadataBodyUsage`, is the name in the value of the usage before it. The parser gives up a
     * value that ends in an incomplete qualified name without skipping a token: it leaves the value unfinished and the
     * usage without an end, and reads the name as the next usage. A usage that starts with a keyword or a symbol
     * can't be a value, so it is one of its own.
     */
    private isUnreadValueOfPreviousUsage(ctx: ParserRuleContext): boolean {
        const g = this.language.grammar;
        if (!g.is(ctx.children[0], g.kermlRule(KerMLParser.RULE_ownedRedefinition))) return false;
        const member = ctx.parent;
        const siblings = member?.parent?.children ?? [];
        const previousMember = member ? siblings[siblings.indexOf(member) - 1] : undefined;
        if (!(previousMember instanceof ParserRuleContext)) return false;
        const previous = g.child(previousMember, g.sysmlRule(SysMLv2Parser.RULE_metadataBodyUsage));
        if (!previous || g.child(previous, g.kermlRule(KerMLParser.RULE_metadataBody))?.getText()) return false;
        // The value's last node: a rule without children is the expression that was not read, and an opening
        // parenthesis starts an argument list whose first argument was not read.
        let last: ParseTree | null | undefined = g.child(previous, g.kermlRule(KerMLParser.RULE_valuePart));
        if (!last) return false;
        while (last instanceof ParserRuleContext && last.children.length > 0) last = last.children[last.children.length - 1];
        return last instanceof ParserRuleContext || (last instanceof TerminalNode && last.symbol.type === g.kermlToken(KerMLLexer.LPAREN));
    }

    /**
     * The node that holds the name of a redefinition, a feature of a metadata body. After an unfinished member the
     * parser skips its `;` inside the next member's redefinition: the name is then what follows. Any other
     * node is returned as it is.
     */
    private redefinitionAsWritten(node: ParserRuleContext): ParserRuleContext {
        const g = this.language.grammar;
        if (!g.is(node, g.kermlRule(KerMLParser.RULE_ownedRedefinition)) || !g.is(node.parent, g.sysmlRule(SysMLv2Parser.RULE_metadataBodyUsage))) return node;
        const [qualifiedName, ...otherSegments] = node.children;
        if (otherSegments.length > 0 || !(qualifiedName instanceof ParserRuleContext)) return node;
        const [skipped, name, ...rest] = qualifiedName.children;
        return rest.length === 0 && skipped instanceof ErrorNode && skipped.symbol.type === g.kermlToken(KerMLLexer.SEMI)
            && name instanceof ParserRuleContext ? name : node;
    }

    /**
     * Whether `ctx`, a `PayloadFeature`, is a flow's payload (8.2.2.16 `FlowPayloadFeature`,
     * KerML 8.2.5.9.2 `PayloadFeatureMember`), not an accept action's payload parameter (8.2.2.18
     * `PayloadParameter`), a reference usage of its own, nor one of skipped tokens left by error recovery.
     */
    private isFlowPayload(ctx: ParserRuleContext): boolean {
        const g = this.language.grammar;
        const member = ctx.parent;
        return member instanceof ParserRuleContext
            && (member.ruleIndex === g.kermlRule(KerMLParser.RULE_payloadFeatureMember) || member.ruleIndex === g.sysmlRule(SysMLv2Parser.RULE_flowPayloadFeature))
            && !this.hasErrorNode(ctx) && !this.followsSkippedTokens(ctx);
    }

    /**
     * Whether the token right before `ctx` was skipped by the parser to
     * recover from a syntax error (an error node), so that `ctx` is the rest
     * of an invalid statement rather than a declaration of its own.
     */
    private followsSkippedTokens(ctx: ParserRuleContext): boolean {
        return this.previousLeaf(ctx) instanceof ErrorNode;
    }

    /** The token node right before `tree`, if there is one. */
    private previousLeaf(tree: ParserRuleContext | TerminalNode): TerminalNode | undefined {
        let node: ParseTree = tree;
        while (node.parent instanceof ParserRuleContext) {
            const parent: ParserRuleContext = node.parent;
            for (let i = parent.children.indexOf(node) - 1; i >= 0; i--) {
                const last = this.lastLeaf(parent.children[i]);
                if (last) return last;
            }
            node = parent;
        }
        return undefined;
    }

    /** The last token node of `tree`, if it has any. */
    private lastLeaf(tree: ParseTree): TerminalNode | undefined {
        if (tree instanceof TerminalNode) return tree;
        if (!(tree instanceof ParserRuleContext)) return undefined;
        for (let i = tree.children.length - 1; i >= 0; i--) {
            const leaf = this.lastLeaf(tree.children[i]);
            if (leaf) return leaf;
        }
        return undefined;
    }

    /**
     * Infer the SysML element kind from the ANTLR rule index.
     * Uses a pre-built Map for O(1) lookup — no string allocation.
     */
    private inferKind(
        _ruleName: string,
        ctx: ParserRuleContext,
    ): SysMLElementKind | KerMLElementKind | undefined {
        // A bare `then` before an occurrence usage is a succession from the one before it (SysML 7.13.5, 7.17.4).
        if (this.isBareThenItem(ctx)) {
            return SysMLElementKind.SuccessionAsUsage;
        }
        return this.language.kindOf(ctx.ruleIndex);
    }

    /** Extract a transition's declared name and short name, source, target, and accepter. */
    private extractTransitionDetails(ctx: ParserRuleContext): {
        declaredName?: string;
        shortName?: string;
        source?: string;
        target?: string;
        trigger?: string;
    } {
        let declaredName: string | undefined;
        let shortName: string | undefined;
        let source: string | undefined;
        let target: string | undefined;
        let trigger: string | undefined;

        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (!(child instanceof ParserRuleContext)) continue;

            if (child.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_usageDeclaration)) {
                // SysML 8.2.2.18.3: `'transition' ( UsageDeclaration 'first' )?`, named like any usage.
                const identification = this.childRule(child, this.language.grammar.kermlRule(KerMLParser.RULE_identification));
                ({ name: declaredName, shortName } = identification ? this.parseIdentification(identification) : {});
            } else if (child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_featureChainMember)) {
                source = this.cleanTransitionText(child.getText());
            } else if (child.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_transitionSuccessionMember)) {
                target = this.findRuleText(
                    child,
                    this.language.grammar.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting),
                );
            } else if (child.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_triggerActionMember)) {
                trigger = this.findRuleText(
                    child,
                    this.language.grammar.sysmlRule(SysMLv2Parser.RULE_payloadParameterMember),
                );
            }
        }

        return { declaredName, shortName, source, target, trigger };
    }

    /**
     * Whether an element of kind `kind` is negated (KerML 8.3.4.7.5 `Invariant::isNegated`): `not` in an
     * assert constraint usage (SysML 8.2.2.20) or a satisfy requirement usage (8.2.2.21.2), `false` in a
     * KerML invariant (KerML 8.2.5.7.4). Only the element's own keyword counts, a direct child of its
     * context, never one in its expression or body.
     */
    private isNegated(ctx: ParserRuleContext, kind: SysMLSymbol['kind']): boolean {
        const g = this.language.grammar;
        switch (kind) {
            case SysMLElementKind.AssertConstraintUsage:
            case SysMLElementKind.SatisfyRequirementUsage:
                return g.token(ctx, g.kermlToken(KerMLLexer.NOT)) !== null;
            case KerMLElementKind.Invariant:
                return g.token(ctx, g.kermlToken(KerMLLexer.FALSE)) !== null;
            default:
                return false;
        }
    }

    /**
     * A satisfy requirement usage's requirement and `by` subject (SysML 8.2.2.21.2): the typing of its
     * declaration (`satisfy requirement sr : RD`), or its shorthand reference (`satisfy viewpoint1;`,
     * `satisfy RD by p;`), and the subject's reference expression (7.21.4). Read from the parse tree only.
     */
    private extractSatisfaction(ctx: ParserRuleContext): SysMLSymbol['satisfaction'] {
        const declaration = this.findOwnHeaderRule(ctx, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_usageDeclaration));
        // The requirement: the typing of a named usage, else its reference (`satisfy requirement r references q`, 7.21.4).
        const reference = this.findOwnHeaderRule(declaration ?? ctx, this.language.grammar.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting));
        // The typing comes from the parse tree only: the text fallback of `extractTypeNames` would read a `:` in the declaration's text as a typing.
        const typingNames: string[] = [];
        if (declaration) this.collectTypeNamesFromTree(declaration, typingNames, 0);
        const typing = typingNames[0];
        const requirement = typing ?? (reference ? this.cleanTransitionText(reference.getText()) : undefined);
        const subjectMember = this.findOwnHeaderRule(ctx, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_satisfactionSubjectMember));
        const subjectExpression = subjectMember
            ? this.findRuleContext(subjectMember, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_satisfactionReferenceExpression))
            : undefined;
        const subject = subjectExpression ? this.cleanTransitionText(subjectExpression.getText()) : undefined;
        // The segments of the feature chain, split on the dots outside quotes, each cleaned on its own, so a
        // quoted name holding a dot stays one segment (SysML 7.6.1).
        const rawSegments = subjectExpression ? splitFeatureChain(subjectExpression.getText()) : undefined;
        const subjectPath = rawSegments?.map(segment => this.cleanTransitionText(segment) ?? '');
        // The same segments as a feature chain, resolved by ID (`satisfyingFeatureIdOf`); `$::` makes the first one global.
        const subjectChain: ReferenceChain | undefined = subjectExpression ? this.referenceChainOf(subjectExpression.getText()) : undefined;
        // The textual notation declares a satisfy with `assert` before `satisfy` (SysML 8.2.2.21.2).
        const asserted = this.language.grammar.token(ctx, this.language.grammar.sysmlToken(SysMLv2Lexer.ASSERT)) !== null;
        return { requirement, subject, subjectPath, subjectChain, asserted };
    }

    /**
     * The references of a metadata usage's `about` list, in order (SysML 8.2.2.27 MetadataUsage), read
     * from its own declaration, never from its body. Undefined without an `about` clause: the usage then
     * annotates its owner. Empty for a malformed list, whose valid entries are not known to be what was meant, and
     * without a clause in a construct that is no element here, such as a structured action-body parameter: the usage then annotates
     * no element, nor the one around that construct (`annotatedElementIdsOf`).
     */
    private extractAnnotatedElements(ctx: ParserRuleContext): ReferenceChain[] | undefined {
        const g = this.language.grammar;
        const about = g.token(ctx, g.kermlToken(KerMLLexer.ABOUT));
        if (about === null) return this.hasSkippedAbout(ctx) || this.bodyWithoutElement(ctx) ? [] : undefined;
        // Tokens skipped after `about` belong to the list: a missing end of the usage skips none.
        if (ctx.children.slice(ctx.children.indexOf(about) + 1).some(child => child instanceof ErrorNode)) return [];
        const annotations: ParserRuleContext[] = [];
        this.findOwnHeaderRules(ctx, g.kermlRule(KerMLParser.RULE_annotation), annotations);
        if (annotations.some(annotation => annotation.getText() === '' || this.hasErrorNode(annotation))) return [];
        return annotations.map(annotation => this.referenceChainOf(annotation.getText()));
    }

    /**
     * Whether error recovery skipped an `about` keyword inside the usage's declaration (`metadata m : about a;`): the
     * clause is written, if malformed, so the usage does not annotate its owner.
     */
    private hasSkippedAbout(ctx: ParserRuleContext): boolean {
        const g = this.language.grammar;
        const declaration = g.child(ctx, g.kermlRule(KerMLParser.RULE_metadataFeatureDeclaration));
        const pending: ParseTree[] = declaration ? [declaration] : [];
        for (let node = pending.pop(); node; node = pending.pop()) {
            if (node instanceof ErrorNode && node.symbol.type === g.kermlToken(KerMLLexer.ABOUT)) return true;
            if (node instanceof ParserRuleContext) pending.push(...node.children);
        }
        return false;
    }

    /**
     * A verify requirement usage's requirement (SysML 7.24.2): the typing of its declaration
     * (`verify requirement q : Q`), or its shorthand reference (`verify Q;`), as written. Read from the parse tree only.
     */
    private extractVerification(ctx: ParserRuleContext): SysMLSymbol['verification'] {
        const declaration = this.findOwnHeaderRule(ctx, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_constraintUsageDeclaration));
        const typingNames: string[] = [];
        if (declaration) this.collectTypeNamesFromTree(declaration, typingNames, 0);
        const reference = this.findOwnHeaderRule(declaration ?? ctx, this.language.grammar.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting));
        const requirement = typingNames[0] ?? (reference ? this.cleanTransitionText(reference.getText()) : undefined);
        return { requirement };
    }

    /**
     * The kind of an assumed or required constraint usage (SysML 8.3.21.6): `assume` gives an
     * assumption, `require` a requirement (7.21.2, 8.2.2.21.1 `RequirementKind`). Read from the
     * member that owns the usage, never from its body.
     */
    private requirementConstraintKindOf(ctx: ParserRuleContext): 'assumption' | 'requirement' | undefined {
        const member = ctx.parent;
        if (!(member instanceof ParserRuleContext)) return undefined;
        if (!this.language.grammar.is(member, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_requirementConstraintMember))) return undefined;
        const keyword = this.childRule(member, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_requirementKind))?.getText();
        if (keyword === 'assume') return 'assumption';
        if (keyword === 'require') return 'requirement';
        return undefined;
    }

    /** Extract the payload type and both endpoint paths from a flow declaration. */
    /** The event or end references of a flow's declaration, in order (`undefined` for a declaration-less element). */
    private flowEndContexts(ctx: ParserRuleContext): (ParserRuleContext | undefined)[] | undefined {
        const declaration = this.flowDeclarationOf(ctx);
        if (!declaration) return undefined;
        const flowEnds: ParserRuleContext[] = [];
        this.collectDescendantRules(declaration, this.language.grammar.kermlRule(KerMLParser.RULE_flowEndMember), flowEnds);
        this.collectDescendantRules(declaration, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_messageEventMember), flowEnds);
        return flowEnds.map(end => this.findOwnHeaderRule(end, this.language.grammar.kermlRule(KerMLParser.RULE_flowEnd))
            ?? this.findOwnHeaderRule(end, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_messageEvent)));
    }

    /** A flow's ends as feature chains as written (`writtenChainOf`); none for an end with a syntax error. */
    private extractFlowEndPaths(ctx: ParserRuleContext): SysMLSymbol['flowEndPaths'] {
        const ends = this.flowEndContexts(ctx);
        if (!ends) return undefined;
        const [source, target] = ends.map(flowEnd => flowEnd && !this.hasErrorNode(flowEnd) ? this.writtenChainOf(flowEnd) : undefined);
        return { ...(source?.length ? { source } : {}), ...(target?.length ? { target } : {}) };
    }

    /** The head names of a flow's ends, read from their raw references (a port gives its part). */
    private extractFlowEndHeads(ctx: ParserRuleContext): { source?: string; target?: string } | undefined {
        const ends = this.flowEndContexts(ctx);
        if (!ends) return undefined;
        const heads = ends.map(flowEnd => flowEnd ? this.headOfReference(flowEnd.getText()) : undefined);
        return { source: heads[0], target: heads[1] };
    }

    private extractFlowDetails(ctx: ParserRuleContext): SysMLSymbol['flowDetails'] {
        const declaration = this.flowDeclarationOf(ctx);
        if (!declaration) return undefined;

        // A flow's ends, or a message's source and target events.
        const endpoints = (this.flowEndContexts(ctx) ?? []).map(flowEnd => flowEnd ? this.cleanTransitionText(flowEnd.getText()) : undefined);

        const payload = this.findOwnHeaderRule(declaration, this.language.grammar.kermlRule(KerMLParser.RULE_payloadFeatureMember))
            ?? this.findOwnHeaderRule(declaration, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_flowPayloadFeatureMember));
        const payloadTypes = payload ? this.extractPayloadTypeNames(payload) : [];
        const identification = payload
            ? this.findRuleContext(payload, this.language.grammar.kermlRule(KerMLParser.RULE_identification))
            : undefined;
        const qualifiedName = payload
            ? this.findRuleContext(payload, this.language.grammar.kermlRule(KerMLParser.RULE_qualifiedName))
            : undefined;
        const itemType = payloadTypes[0]
            ?? (!identification && qualifiedName ? this.cleanTransitionText(qualifiedName.getText()) : undefined);

        return {
            itemType,
            payloadDeclared: payload !== undefined,
            source: endpoints[0],
            target: endpoints[1],
            // A message is a flow usage declared by the `Message` production (SysML 8.2.2.16),
            // told apart by the rule it was parsed from, not by its text.
            ...(ctx.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_message) ? { isMessage: true } : {}),
        };
    }

    /**
     * A flow payload's own types (8.2.2.16 `PayloadFeature`), as written: its typings only, never a
     * feature it subsets or redefines. From the flow's payload member, every typing below it; from
     * the payload feature itself (`own`), only those of its own declaration, never one in its value.
     */
    private extractPayloadTypeNames(payload: ParserRuleContext, own = false): string[] {
        const typings: ParserRuleContext[] = [];
        const typing = this.language.grammar.kermlRule(KerMLParser.RULE_ownedFeatureTyping);
        if (own) this.findOwnHeaderRules(payload, typing, typings);
        else this.collectDescendantRules(payload, typing, typings);
        const names: string[] = [];
        for (const typingContext of typings) this.collectQualifiedTypeNames(typingContext, names);
        return names;
    }

    /** A flow usage's own declaration: a flow's `flowDeclaration` or a message's `messageDeclaration`. */
    private flowDeclarationOf(ctx: ParserRuleContext): ParserRuleContext | undefined {
        for (const ruleIndex of FLOW_DECLARATION_RULES.in(this.language.grammar)) {
            const declaration = this.findOwnHeaderRule(ctx, ruleIndex);
            if (declaration) return declaration;
        }
        return undefined;
    }

    /** Extract the flow feature's own declared type without including its payload type. */
    private extractFlowTypeNames(ctx: ParserRuleContext): string[] {
        const declaration = this.flowDeclarationOf(ctx);
        const typeDeclaration = declaration && (
            this.findOwnHeaderRule(declaration, this.language.grammar.kermlRule(KerMLParser.RULE_featureDeclaration))
            ?? this.findOwnHeaderRule(declaration, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_usageDeclaration))
        );
        return typeDeclaration ? this.extractTypeNames(typeDeclaration) : [];
    }

    /**
     * A transition's own typing, then the types of the payload its trigger
     * accepts (`accept cmd : Command`, `accept Command`; TriggerAction ->
     * AcceptParameterPart -> PayloadParameter). Read from the parse tree only:
     * the regex fallback of `extractTypeNames` runs on whitespace-free text, where
     * the payload type runs into the guard, effect or target that follows it
     * (`Commandifcmd`, `Commandthenbusy`).
     */
    private extractTransitionTypeNames(ctx: ParserRuleContext): string[] {
        const names: string[] = [];
        this.collectTypeNamesFromTree(ctx, names, 0);
        const trigger = this.findOwnHeaderRule(ctx, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_triggerActionMember));
        const parameter = trigger && this.findRuleContext(trigger, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_payloadParameter));
        if (parameter) {
            const payload = this.findRuleContext(parameter, this.language.grammar.kermlRule(KerMLParser.RULE_payloadFeature)) ?? parameter;
            this.collectTypeNamesFromTree(payload, names, 0);
        }
        return names;
    }

    /** Find the first descendant of `ctx` with rule `ruleIndex`, in source order. */
    private findRuleContext(ctx: ParserRuleContext, ruleIndex: number): ParserRuleContext | undefined {
        const matches: ParserRuleContext[] = [];
        this.collectDescendantRules(ctx, ruleIndex, matches);
        return matches[0];
    }

    /** `ctx`'s first direct child of rule `ruleIndex`, if any. */
    private childRule(ctx: ParserRuleContext, ruleIndex: number): ParserRuleContext | undefined {
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof ParserRuleContext && child.ruleIndex === ruleIndex) return child;
        }
        return undefined;
    }

    /** `ctx`'s last direct child of rule `ruleIndex`, if any. */
    private lastChildRule(ctx: ParserRuleContext, ruleIndex: number): ParserRuleContext | undefined {
        for (let i = ctx.getChildCount() - 1; i >= 0; i--) {
            const child = ctx.getChild(i);
            if (child instanceof ParserRuleContext && child.ruleIndex === ruleIndex) return child;
        }
        return undefined;
    }

    /**
     * For an event occurrence usage without an identification, named after the feature it
     * redefines (KerML 8.3.3.3.4): the range of that name, the last `name` of its first owned
     * redefinition (`sent` in `event a.b :>> P::sent;`), never of the event it references (7.9.5).
     */
    private eventNamingRange(ctx: ParserRuleContext, kind: SysMLElementKind | KerMLElementKind): Range | undefined {
        if (kind !== SysMLElementKind.EventOccurrenceUsage) return undefined;
        const naming = this.namingReference(ctx, kind);
        const qualifiedName = naming && this.lastChildRule(naming.reference, this.language.grammar.kermlRule(KerMLParser.RULE_qualifiedName));
        const name = qualifiedName && this.lastChildRule(qualifiedName, this.language.grammar.kermlRule(KerMLParser.RULE_name));
        return name && contextToRange(name);
    }

    /** Find and clean the text of the first descendant with a given rule. */
    private findRuleText(ctx: ParserRuleContext, ruleIndex: number): string | undefined {
        if (ctx.ruleIndex === ruleIndex) {
            return this.cleanTransitionText(ctx.getText());
        }
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof ParserRuleContext) {
                const text = this.findRuleText(child, ruleIndex);
                if (text) return text;
            }
        }
        return undefined;
    }

    /** Remove SysML quoting while retaining qualified and dotted references. */
    private cleanTransitionText(text: string): string | undefined {
        const cleaned = text.replace(/'(?:\\.|[^'\\])*'/g,
            name => joinQualifiedName([decodeName(name)])).trim();
        return cleaned || undefined;
    }

    /** Extract explicit first/then successions owned by an action body. */
    private extractControlFlows(
        ctx: ParserRuleContext,
    ): ControlFlow[] {
        const flows: ControlFlow[] = [];
        const seen = new Set<string>();

        // `branch`: a guarded or an `else` succession, a branch of a decision (SysML 7.17.5), not a plain flow.
        // `chains`: the ends as feature chains, where an end is a qualified name or a feature chain (SysML 7.6.1).
        // `usages`: the ends a shorthand doesn't name, which tell two unnamed nodes of one kind apart.
        const addFlow = (
            source?: string, target?: string, guard?: string, branch = false,
            chains: Pick<ControlFlow, 'sourceChain' | 'targetChain'> = {}, usages: { source?: ParserRuleContext; target?: ParserRuleContext } = {},
        ): void => {
            if (!source || !target) return;
            const key = `${source}@${usages.source?.start?.start ?? ''}->${target}@${usages.target?.start?.start ?? ''}:${guard ?? ''}:${branch}`;
            if (seen.has(key)) return;
            seen.add(key);
            const flow: ControlFlow = { source, target, ...(guard ? { guard } : {}), ...(branch ? { branch } : {}), ...chains };
            this.flowUsages.set(flow, usages);
            flows.push(flow);
        };

        const visit = (node: ParserRuleContext): void => {
            // The successions of the action's own body only: a nested body owns its own (`perform`,
            // a usage's body, a succession's body), so it is not entered.
            if (this.isBodyRule(node) && node.parent !== ctx) return;

            if (node.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_successionAsUsage)) {
                // The ends' head names, as the flow of a port is its part's flow (SysML 8.2.2.13.3).
                const references: ParserRuleContext[] = [];
                this.collectDescendantRules(node, this.language.grammar.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting), references);
                const endpoints = references.map(reference => this.headOfReference(reference.getText()));
                const chains = references.map(reference => this.referenceChainOf(reference.getText()));
                addFlow(endpoints[0], endpoints[1], undefined, false, { sourceChain: chains[0], targetChain: chains[1] });
                return;
            }

            if (node.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_guardedSuccession)) {
                const source = this.findRuleText(node, this.language.grammar.kermlRule(KerMLParser.RULE_featureChainMember));
                const target = this.findRuleText(
                    node,
                    this.language.grammar.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting),
                );
                const [sourceChain, targetChain] = this.extractEndChains(node);
                addFlow(source, target, this.guardText(node), true, { sourceChain, targetChain });
                return;
            }

            if (node.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_actionBodyItem)) {
                const bare = this.bareThenFlow(node);
                if (bare) addFlow(bare.source, bare.target, undefined, false, { sourceChain: this.shorthandSourceChain(node) }, bare.usages);
            }

            // A shorthand succession (SysML 7.17.4, 7.17.5): its source comes from the body's order, its target from its connector end.
            if (node.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_actionTargetSuccession)) {
                const source = this.shorthandSourceNode(node);
                const target = this.shorthandTarget(node);
                const usages = { source: this.shorthandSourceUsage(node) };
                const branch = this.childRule(node, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_guardedTargetSuccession)) !== undefined
                    || this.childRule(node, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_defaultTargetSuccession)) !== undefined;
                addFlow(source, target, this.guardText(node), branch, { sourceChain: this.shorthandSourceChain(node), targetChain: this.shorthandTargetChain(node) }, usages);
                return;
            }

            for (let i = 0; i < node.getChildCount(); i++) {
                const child = node.getChild(i);
                if (child instanceof ParserRuleContext) visit(child);
            }
        };

        visit(ctx);
        return flows;
    }

    /**
     * The guard of a conditional succession, as written with its spacing and without its `if`
     * (SysML 7.17.5), or undefined when it has none.
     */
    private guardText(ctx: ParserRuleContext): string | undefined {
        const guards: ParserRuleContext[] = [];
        this.collectDescendantRules(ctx, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_guardExpressionMember), guards);
        const guard = guards[0];
        if (!guard) return undefined;
        // The first token of a guard is its `if` keyword.
        return this.cleanTransitionText(this.sourceTextOf(guard, true));
    }

    /**
     * Extract the declared name from a parse tree context.
     * Looks for an IDENT token or a name/identification sub-rule.
     */
    private extractName(ctx: ParserRuleContext): string | undefined {
        // A definition or usage may be anonymous (`part : P;`, `connect a.p to
        // b.p;`), where the first identifier below it names its type, a feature
        // it subsets or an end, not the element itself. Its name comes from its
        // own declaration only; without one, it is anonymous, and the symbol
        // builder keeps its declaration instead (`anonymousDeclaration`).
        const kind = this.language.kindOf(ctx.ruleIndex);
        if (kind !== undefined && (isDefinition(kind) || isUsageKind(kind) || isKerMLFeature(kind))) {
            return this.extractOwnName(ctx, kind);
        }
        if (kind === KerMLElementKind.Alias) return this.aliasIdentification(ctx).name;
        // A package's or any other KerML declaration's name is in its own
        // declaration's identification (KerML 8.2.3.1), never in its body.
        if (kind !== undefined && kindLanguage(kind) === 'kerml') return this.ownIdentification(ctx)?.name;

        // Walk children looking for a name-producing rule or IDENT token
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);

            // Direct terminal (identifier token or quoted name)
            if (child instanceof TerminalNode) {
                const token = child.symbol;
                // Skip keywords — we want identifier tokens only
                if (this.isNameTerminal(child)) {
                    return this.unquoteName(token.text ?? '');
                }
            }

            // Check child rules named 'identification', 'declarationUsageName', etc.
            if (child instanceof ParserRuleContext) {
                if (child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_identification)) {
                    // `identification: LT name GT name | LT name GT | name`: the
                    // declared name, if any; never the short name.
                    return this.parseIdentification(child).name;
                } else if (NAME_RULES.has(this.language.grammar, child.ruleIndex)) {
                    const name = this.extractTextFromSubtree(child);
                    if (name) return name;
                }
            }
        }

        return undefined;
    }

    /**
     * The declaration (`SysMLSymbol.declaration`) of a definition or usage
     * without a declared name, as written; its name is empty and it is
     * identified by its `symbolId`. Undefined, so no symbol, for any other
     * element and for an untyped transition without a source and target
     * state. A reference usage's may be empty, `{ ... }` or a lone `;`
     * (8.2.2.2, 8.2.2.6.2-8.2.2.6.3), and still gives it a symbol.
     */
    private anonymousDeclaration(
        ctx: ParserRuleContext,
        kind: SysMLElementKind | KerMLElementKind,
        transition: { source?: string; target?: string } | undefined,
    ): string | undefined {
        if (!isDefinition(kind) && !isUsageKind(kind) && !this.isKerMLDeclaration(kind)) return undefined;
        if (transition && !(transition.source && transition.target) && this.extractTransitionTypeNames(ctx).length === 0) return undefined;
        // A verify usage is identified by the requirement its reference names, as read from its parse tree, not by
        // its declaration text, which keeps the quotes of a quoted name and any clause the parser recovered.
        if (kind === SysMLElementKind.VerifyRequirementUsage) return this.extractVerification(ctx)?.requirement ?? '';
        // A succession shorthand declares its target inline (`then action a { ... }`): without both ends to show,
        // it is shown by its header, never by a fragment of the body (SysML 7.17.4).
        const tokens = this.declarationTokens(ctx);
        const body = this.isSuccessionRule(ctx) ? tokens.findIndex(token => token.type === this.language.grammar.kermlToken(KerMLLexer.LBRACE)) : -1;
        const declaration = this.tokensText(body < 0 ? tokens : tokens.slice(0, body));
        // A reference usage, an objective and a verify usage with no declaration text of their own (`objective { … }`)
        // are still elements: their body, or their reference, identifies them.
        return kind === SysMLElementKind.RefUsage || kind === SysMLElementKind.ObjectiveRequirementUsage
            ? declaration ?? '' : declaration;
    }

    /**
     * An anonymous element's specialization part as written (`SysMLSymbol.specialization`).
     * For an event occurrence usage declared by the event it references (`event a.b[*];`,
     * 8.2.2.9.2 EventOccurrenceUsage), that reference before it (`a.b[*]`), since it has no
     * name (7.9.5) and the reference is what identifies it; never its value.
     */
    private anonymousSpecialization(ctx: ParserRuleContext, specializationPart: ParserRuleContext | undefined): string | undefined {
        const grammar = this.language.grammar;
        const reference = ctx.ruleIndex === grammar.sysmlRule(SysMLv2Parser.RULE_eventOccurrenceUsage)
            ? this.childRule(ctx, grammar.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting))
            : undefined;
        const parts = [reference, specializationPart].filter((part): part is ParserRuleContext => part !== undefined);
        return this.tokensText(parts.flatMap(part => this.declarationTokens(part)));
    }

    /**
     * Whether a KerML element of `kind` may be anonymous and is identified by its
     * declaration: a type (KerML 8.2.4.1.1), a classifier, a feature (KerML
     * 8.3.3.2, 8.3.3.3), a relationship declared on its own (KerML 8.2.4) or a
     * textual representation (KerML 8.2.3.3.3, SysML 8.2.2.4), whose
     * identification is optional.
     */
    private isKerMLDeclaration(kind: SysMLElementKind | KerMLElementKind): boolean {
        return isKerMLClassifier(kind) || isKerMLFeature(kind) || kind.role === 'relationship'
            || kind === KerMLElementKind.Type || kind === KerMLElementKind.TextualRepresentation;
    }

    /**
     * A definition's or usage's name: the one it declares itself; without a
     * declared name or short name, the name of its naming feature (KerML
     * 8.3.3.3.4 `effectiveName()`, SysML 7.6.5) -- the element it performs,
     * exhibits or includes (8.3.17.14), the usage a variant reference names
     * (8.3.6.4), or the feature it redefines.
     */
    private extractOwnName(ctx: ParserRuleContext, kind: SysMLElementKind | KerMLElementKind): string | undefined {
        const identification = this.ownIdentification(ctx);
        if (identification) return identification.name;

        const naming = this.namingReference(ctx, kind);
        return naming ? this.lastNameSegment(naming.reference) : undefined;
    }

    /**
     * The declared short name and name of a definition or usage, from its own
     * declaration's identification; undefined when it declares neither.
     */
    private ownIdentification(ctx: ParserRuleContext): { shortName?: string; name?: string } | undefined {
        // A flow in the feature form (`flow f : F of ...`) names itself in a featureIdentification.
        const identification = this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_identification))
            ?? this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_featureIdentification));
        const declared = identification && this.parseIdentification(identification);
        return declared && (declared.name || declared.shortName) ? declared : undefined;
    }

    /**
     * The reference a usage or KerML feature without a declared name or short
     * name is named after (KerML 8.3.3.3.4 `namingFeature()`): for a usage, the
     * element it performs, exhibits or includes (8.3.17.14), or the usage a variant
     * reference names (8.3.6.4); else the feature its first owned redefinition
     * redefines (`byRedefinition`). A usage that performs, exhibits or includes
     * no other element is its own performed action, so it takes that default
     * too (8.3.17.14).
     */
    private namingReference(ctx: ParserRuleContext, kind: SysMLElementKind | KerMLElementKind): { reference: ParserRuleContext; byRedefinition: boolean } | undefined {
        if (!(isUsageKind(kind) || isKerMLFeature(kind)) || this.ownIdentification(ctx)) return undefined;
        if (PERFORMING_USAGE_KINDS.has(kind) || (isUsageKind(kind) && ctx.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_variantReference))) {
            const reference = this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting));
            if (reference) return { reference, byRedefinition: false };
        }
        const redefinition = this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_ownedRedefinition));
        return redefinition && { reference: this.redefinitionAsWritten(redefinition), byRedefinition: true };
    }

    /**
     * An alias's own short name and name (`ALIAS ( LT name GT )? ( name )? FOR
     * qualifiedName`, SysML 8.2.2.5.1 `AliasMember`): a `name` between `<` and
     * `>` is the short name, the one after it the name; never its target.
     */
    private aliasIdentification(ctx: ParserRuleContext): { shortName?: string; name?: string } {
        const { shortName, name } = this.aliasNameContexts(ctx);
        return {
            ...(shortName && { shortName: this.extractTextFromSubtree(shortName) }),
            ...(name && { name: this.extractTextFromSubtree(name) }),
        };
    }

    /**
     * An alias's target: the qualified name after `for` (SysML 8.2.2.5.1, KerML 8.2.3.4.1 `AliasMember`), with a
     * global `$::` (KerML 7.2.5.1). Undefined for a name missing after a syntax error.
     */
    private aliasTarget(ctx: ParserRuleContext): SysMLSymbol['aliasTarget'] {
        const g = this.language.grammar;
        const qualifiedName = g.child(ctx, g.kermlRule(KerMLParser.RULE_qualifiedName));
        const names = g.children(qualifiedName, g.kermlRule(KerMLParser.RULE_name)).map(name => name.getText());
        if (!qualifiedName || names.length === 0 || names.some(name => !name)) return undefined;
        return { global: g.token(qualifiedName, g.kermlToken(KerMLLexer.DOLLAR)) !== null, names: names.map(decodeName) };
    }

    /** The `name` nodes of an alias's own short name and name (SysML 8.2.2.5.1 `AliasMember`). */
    private aliasNameContexts(ctx: ParserRuleContext): { shortName?: ParserRuleContext; name?: ParserRuleContext } {
        const contexts: { shortName?: ParserRuleContext; name?: ParserRuleContext } = {};
        let inShortName = false;
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof TerminalNode) {
                if (child.symbol.type === this.language.grammar.kermlToken(KerMLLexer.LT)) inShortName = true;
                else if (child.symbol.type === this.language.grammar.kermlToken(KerMLLexer.GT)) inShortName = false;
                else if (child.symbol.type === this.language.grammar.kermlToken(KerMLLexer.FOR)) break;
            } else if (child instanceof ParserRuleContext && child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_name)) {
                if (inShortName) contexts.shortName = child;
                else contexts.name = child;
            }
        }
        return contexts;
    }

    /**
     * The first node of rule `ruleIndex` in `ctx`'s own declaration: never
     * inside a nested element, its body, its value, a flow's payload or ends,
     * a connector end's own multiplicity (`connect [2] a to b`), or a prefix
     * such as `#metadata`.
     */
    private findOwnHeaderRule(ctx: ParserRuleContext, ruleIndex: number): ParserRuleContext | undefined {
        const matches: ParserRuleContext[] = [];
        this.findOwnHeaderRules(ctx, ruleIndex, matches, true);
        return matches[0];
    }

    private findOwnHeaderRules(
        ctx: ParserRuleContext,
        ruleIndex: number,
        matches: ParserRuleContext[],
        firstOnly = false,
    ): void {
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (!(child instanceof ParserRuleContext)) continue;
            if (child.ruleIndex === ruleIndex) {
                matches.push(child);
                if (firstOnly) return;
                continue;
            }
            if (this.language.declaresElement(child.ruleIndex) || BODY_RULES.has(this.language.grammar, child.ruleIndex)
                || child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_valuePart) || FLOW_PART_RULES.has(this.language.grammar, child.ruleIndex)
                || child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_ownedCrossMultiplicityMember)
                || ACTION_NODE_PARAMETER_RULES.has(this.language.grammar, child.ruleIndex)
                || this.isPrefixOrExtensionContext(child)) continue;
            this.findOwnHeaderRules(child, ruleIndex, matches, firstOnly);
            if (firstOnly && matches.length > 0) return;
        }
    }

    private findRedefinitions(ctx: ParserRuleContext): ParserRuleContext[] {
        const targets: ParserRuleContext[] = [];
        this.findOwnHeaderRules(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_ownedRedefinition), targets);
        return targets.map(target => this.redefinitionAsWritten(target));
    }

    /**
     * A connection, interface, allocation, binding or succession usage's, or a
     * KerML connector's, binding connector's or succession's end reference paths, in declaration
     * order, read from its own end part, with their feature chains as written where they are
     * written as end members. Undefined for any other element, one
     * without ends, or one with an end member that has a syntax error or lacks
     * its reference.
     */
    private extractConnectorEnds(ctx: ParserRuleContext, kind: SysMLElementKind | KerMLElementKind): { ends: string[]; paths?: WrittenReferenceChain[] } | undefined {
        const g = this.language.grammar;
        // A bare `then` outside an action body gets its ends from its body (`relateShorthandEnds`): an end written in
        // its item is one of the usage it declares, or of a transition after that (SysML 7.13.5, 8.2.2.18.1).
        if (ctx.ruleIndex !== g.sysmlRule(SysMLv2Parser.RULE_actionBodyItem) && this.isBareThenItem(ctx)) return undefined;
        // SysML 8.2.2.13.2 `BindingConnectorAsUsage`: its two `connectorEndMember`s are its own
        // children, never those of its declaration or body.
        if (kind === SysMLElementKind.BindingConnectorAsUsage) {
            const own: ParserRuleContext[] = [];
            for (let i = 0; i < ctx.getChildCount(); i++) {
                const child = ctx.getChild(i);
                if (child instanceof ParserRuleContext && child.ruleIndex === g.kermlRule(KerMLParser.RULE_connectorEndMember)) own.push(child);
            }
            return this.endReferences(own);
        }
        if (ctx.ruleIndex === g.sysmlRule(SysMLv2Parser.RULE_actionBodyItem)) {
            // A bare `then` (SysML 7.17.4): from the action before it, to the node its behavior member declares.
            const flow = this.bareThenFlow(ctx);
            return flow ? { ends: [flow.source, flow.target] } : undefined;
        }
        if (ctx.ruleIndex === g.sysmlRule(SysMLv2Parser.RULE_guardedSuccession)) {
            // SysML 7.17.5: the source is written after `first`, before the guard, and the target after `then`.
            const source = this.findRuleText(ctx, g.kermlRule(KerMLParser.RULE_featureChainMember));
            const target = this.shorthandTarget(ctx);
            return source && target ? { ends: [source, target] } : undefined;
        }
        if (isTargetSuccession(g, ctx)) {
            const source = this.shorthandSourceNode(ctx);
            const target = this.shorthandTarget(ctx);
            return source && target ? { ends: [source, target] } : undefined;
        }
        const endPartRule = kind === SysMLElementKind.ConnectionUsage || kind === SysMLElementKind.AllocationUsage
            ? g.sysmlRule(SysMLv2Parser.RULE_connectorPart)
            : kind === SysMLElementKind.InterfaceUsage
                ? g.sysmlRule(SysMLv2Parser.RULE_interfacePart)
                // KerML 8.2.5.5.1 `ConnectorDeclaration`, 8.2.5.5.2 `BindingConnectorDeclaration`,
                // 8.2.5.5.3 `SuccessionDeclaration`.
                : kind === KerMLElementKind.Connector
                    ? g.kermlRule(KerMLParser.RULE_connectorDeclaration)
                    : kind === KerMLElementKind.BindingConnector
                        ? g.kermlRule(KerMLParser.RULE_bindingConnectorDeclaration)
                        : kind === KerMLElementKind.Succession
                            ? g.kermlRule(KerMLParser.RULE_successionDeclaration)
                            : undefined;
        // Each end member's own reference, never one of the feature declaration a
        // KerML declaration starts with, which can hold a reference subsetting of its own.
        const members: ParserRuleContext[] = [];
        if (kind === SysMLElementKind.SuccessionAsUsage) {
            // SysML 8.2.2.13.3: the two ends are the usage's own `first` and `then` members,
            // in its header, not in its body.
            this.findOwnHeaderRules(ctx, g.kermlRule(KerMLParser.RULE_connectorEndMember), members);
        } else {
            const endPart = endPartRule === undefined ? undefined : this.findOwnHeaderRule(ctx, endPartRule);
            if (!endPart) return undefined;
            this.collectDescendantRules(endPart, g.kermlRule(KerMLParser.RULE_connectorEndMember), members);
            this.collectDescendantRules(endPart, g.sysmlRule(SysMLv2Parser.RULE_interfaceEndMember), members);
        }
        return this.endReferences(members);
    }

    /**
     * The reference path of each end member, as written, and its feature chain. Undefined when there is none,
     * or when a member has a syntax error or lacks its reference, so no end takes the place of one written wrongly.
     */
    private endReferences(members: ParserRuleContext[]): { ends: string[]; paths: WrittenReferenceChain[] } | undefined {
        const g = this.language.grammar;
        const ends: string[] = [];
        const paths: WrittenReferenceChain[] = [];
        for (const member of members) {
            const references: ParserRuleContext[] = [];
            this.collectDescendantRules(member, g.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting), references);
            if (references.length === 0 || this.hasErrorNode(member)) return undefined;
            ends.push(this.referenceName(references[0].getText()));
            paths.push(this.writtenChainOf(references[0]));
        }
        return ends.length > 0 ? { ends, paths } : undefined;
    }

    /**
     * The feature chain a reference writes (SysML 7.6.6): each of its qualified names in order, one
     * per feature, with its text and range. A flow end's flow feature, written after its reference
     * (`a.b.out`), is its last: it redefines that feature of the reference (KerML 8.2.5.9.2, SysML
     * 8.2.2.16 `FlowEnd`, `FlowFeatureRedefinition`).
     */
    private writtenChainOf(reference: ParserRuleContext): WrittenReferenceChain {
        const names: ParserRuleContext[] = [];
        this.collectDescendantRules(reference, this.language.grammar.kermlRule(KerMLParser.RULE_qualifiedName), names);
        return names.map(name => {
            const text = name.getText();
            const [link] = this.referenceChainOf(text);
            return { global: link?.global ?? false, names: link?.names ?? [], text, range: contextToRange(name) };
        });
    }

    /** Whether `ctx` is an item of any body that starts with a bare `then`, with no syntax error before the body of its usage (SysML 7.13.5, 7.17.4). */
    private isBareThenItem(ctx: ParserRuleContext): boolean {
        const grammar = this.language.grammar;
        // After a rejected usage, error recovery leaves an item that holds the `then` alone.
        if (!startsWithBareThen(grammar, ctx)) return false;
        const usage = occurrenceUsageOf(grammar, ctx);
        return usage !== undefined && isReadUsage(grammar, usage) && !hasDeclarationError(grammar, ctx);
    }

    /**
     * The head name of a raw feature chain (SysML 7.6.1): its first segment, without its port, and
     * without a qualifier. Quotes are read by the utilities, so a quoted name with a dot stays whole.
     */
    private headOfReference(raw: string): string {
        const first = splitFeatureChain(raw)[0] ?? raw;
        return splitQualifiedName(first).at(-1) ?? first;
    }

    /** The head name of an end already read as a name: its last segment, without a qualifier. */
    private headOfName(name: string): string {
        return splitQualifiedName(name).at(-1) ?? name;
    }

    /**
     * The head names of a connector-like symbol's ends, aligned with `ends`. A succession usage's ends are
     * read from their raw references, where a port (`a.out`) can be written; the other ends are names.
     */
    private extractEndHeads(ctx: ParserRuleContext, ends: string[] | undefined): string[] | undefined {
        if (!ends) return undefined;
        if (ctx.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_successionAsUsage)) {
            const members: ParserRuleContext[] = [];
            this.findOwnHeaderRules(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_connectorEndMember), members);
            return members.map(member => {
                const references: ParserRuleContext[] = [];
                this.collectDescendantRules(member, this.language.grammar.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting), references);
                return this.headOfReference(references[0]?.getText() ?? '');
            });
        }
        return ends.map(end => this.headOfName(end));
    }

    /** The part of an action node that declares its own name and type, if it has one: `action t : T` in `action t : T accept s : Sig;`. */
    private actionNodeDeclaration(ctx: ParserRuleContext): ParserRuleContext | undefined {
        const pending = [ctx];
        for (const node of pending) {
            for (const child of node.children) {
                if (!(child instanceof ParserRuleContext) || ACTION_NODE_PARAMETER_RULES.has(this.language.grammar, child.ruleIndex)
                    || BODY_RULES.has(this.language.grammar, child.ruleIndex)) continue;
                if (ACTION_NODE_DECLARATION_RULES.has(this.language.grammar, child.ruleIndex)) return child;
                pending.push(child);
            }
        }
        return undefined;
    }

    /** Whether `ctx` is an action node of `ACTION_NODE_RULES` that the document gives no keyword: the parser expected one there. */
    private lacksActionNodeKeyword(ctx: ParserRuleContext): boolean {
        const g = this.language.grammar;
        if (!ACTION_NODE_RULES.has(g, ctx.ruleIndex)) return false;
        const keywords = ACTION_NODE_KEYWORD_TOKENS.in(g);
        const pending = [ctx];
        for (const node of pending) {
            for (const child of node.children) {
                if (child instanceof TerminalNode && child.symbol.tokenIndex >= 0 && keywords.has(child.symbol.type)) return false;
                if (child instanceof ParserRuleContext && !ACTION_NODE_PARAMETER_RULES.has(g, child.ruleIndex)
                    && !BODY_RULES.has(g, child.ruleIndex)) pending.push(child);
            }
        }
        return true;
    }

    /** Whether a parse tree node is the body of an action, a definition or a usage (SysML 7.13.4, 7.17.2). */
    private isBodyRule(node: ParserRuleContext): boolean {
        const g = this.language.grammar;
        return node.ruleIndex === g.sysmlRule(SysMLv2Parser.RULE_actionBody)
            || node.ruleIndex === g.sysmlRule(SysMLv2Parser.RULE_definitionBody)
            || node.ruleIndex === g.sysmlRule(SysMLv2Parser.RULE_usageBody);
    }

    /**
     * The text of a parse tree node's tokens, with a space where the source had white space or a
     * comment between two tokens, so an expression keeps its spacing (`level <= refill`).
     */
    private sourceTextOf(ctx: ParserRuleContext, skipFirst = false): string {
        const tokens: Token[] = [];
        const collect = (node: ParseTree): void => {
            if (node instanceof TerminalNode) {
                if (node.symbol.type !== Token.EOF) tokens.push(node.symbol);
                return;
            }
            for (let i = 0; i < node.getChildCount(); i++) {
                const child = node.getChild(i);
                if (child) collect(child);
            }
        };
        collect(ctx);
        let text = '';
        let previous: Token | undefined;
        for (const token of skipFirst ? tokens.slice(1) : tokens) {
            if (previous && token.start > previous.stop + 1) text += ' ';
            text += token.text ?? '';
            previous = token;
        }
        return text;
    }

    /**
     * The name of a node of an action flow view (SysML 7.17.2, 7.17.3), by which its flows refer to it: an action's own,
     * else its keyword. Undefined for a usage that is no step of an action (`isActionStep`).
     */
    private actionNodeName(usage: ParserRuleContext): string | undefined {
        const g = this.language.grammar;
        const kind = this.language.kindOf(usage.ruleIndex);
        if (kind === undefined || !isActionStep(kind) || this.lacksActionNodeKeyword(usage)) return undefined;
        const name = this.extractName(usage) || this.ownIdentification(usage)?.shortName;
        if (name) return name;
        if (usage.ruleIndex === g.sysmlRule(SysMLv2Parser.RULE_whileLoopNode)) {
            return usage.children.some(child => child instanceof TerminalNode && child.symbol.type === g.sysmlToken(SysMLv2Lexer.LOOP)) ? 'loop' : 'while';
        }
        return kind.keyword;
    }

    /** The flow a bare `then` between two action nodes gives: none when its source or the usage it declares is another usage. */
    private bareThenFlow(item: ParserRuleContext): { source: string; target: string; usages: { source?: ParserRuleContext; target?: ParserRuleContext } } | undefined {
        if (!this.isBareThenItem(item)) return undefined;
        const source = this.shorthandSourceNode(item);
        const usage = occurrenceUsageOf(this.language.grammar, item);
        const target = usage && this.actionNodeName(usage);
        return source && target ? { source, target, usages: { source: this.shorthandSourceUsage(item), target: usage } } : undefined;
    }

    /** What the search of `successionShorthand.ts` finds for a shorthand, a bare `then` item or a target succession. */
    private sourceOfShorthand(shorthand: ParserRuleContext): ShorthandSource | undefined {
        const g = this.language.grammar;
        const source = isTargetSuccession(g, shorthand) ? this.targetSuccessionSource(shorthand) : shorthandSourceOf(g, shorthand);
        return source === UNREAD ? undefined : source;
    }

    /** The usage a shorthand starts at; undefined where a `first` item names it. */
    private shorthandSourceUsage(shorthand: ParserRuleContext): ParserRuleContext | undefined {
        const source = this.sourceOfShorthand(shorthand);
        return source && 'usage' in source ? source.usage : undefined;
    }

    /** The reference a shorthand's source is named by, where a `first` item gives it. */
    private shorthandSourceChain(shorthand: ParserRuleContext): ReferenceChain | undefined {
        const source = this.sourceOfShorthand(shorthand);
        return source && 'reference' in source ? this.referenceChainOf(source.reference.getText()) : undefined;
    }

    /**
     * The name of the action node a succession shorthand starts at (SysML 7.17.4, 7.17.5). Undefined when its source is
     * no action node: no earlier action takes its place.
     */
    private shorthandSourceNode(shorthand: ParserRuleContext): string | undefined {
        const source = this.sourceOfShorthand(shorthand);
        if (!source) return undefined;
        return 'reference' in source ? this.referenceName(source.reference.getText()) : this.actionNodeName(source.usage);
    }

    /** Whether `ctx` is in the body of a loop or an if action, not of an action declared in that body. */
    private isInStructuredBody(ctx: ParserRuleContext): boolean {
        for (let node = ctx.parent; node instanceof ParserRuleContext && !this.isBodyRule(node); node = node.parent) {
            if (node.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_actionBodyParameterMember)) return true;
        }
        return false;
    }

    /** Whether `ctx` is the usage a `variant` member declares (SysML 8.2.2.6.1 `VariantUsageMember`), itself or as a behavior usage. */
    private isVariant(ctx: ParserRuleContext): boolean {
        const g = this.language.grammar;
        const element = g.is(ctx.parent, g.sysmlRule(SysMLv2Parser.RULE_behaviorUsageElement)) ? ctx.parent.parent : ctx.parent;
        return g.is(element, g.sysmlRule(SysMLv2Parser.RULE_variantUsageElement));
    }

    /**
     * The target of a succession shorthand in an action body (SysML 7.17.4, 7.17.5): the
     * reference of the connector end its `then`, or the `then` after its guard or `else`, names.
     */
    private shorthandTarget(ctx: ParserRuleContext): string | undefined {
        const g = this.language.grammar;
        const members: ParserRuleContext[] = [];
        this.collectDescendantRules(ctx, g.kermlRule(KerMLParser.RULE_connectorEndMember), members);
        const member = members[0];
        if (!member || this.hasErrorNode(member)) return undefined;
        const references: ParserRuleContext[] = [];
        this.collectDescendantRules(member, g.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting), references);
        const reference = references[0];
        return reference ? this.referenceName(reference.getText()) : undefined;
    }

    /** A reference with each quoted name decoded from its quotes (KerML 8.2.2.3); `::`, `.` and unquoted names are kept. */
    private referenceName(text: string): string {
        return text.replace(/'(?:[^'\\]|\\.)*'/g, quoted => decodeName(quoted));
    }

    /**
     * A reference as a feature chain (SysML 7.6.1): each segment split on the dots outside quotes, its quoted names
     * decoded, and `$::` making the first segment global.
     */
    private referenceChainOf(text: string): ReferenceChain {
        return splitFeatureChain(text).map(segment => {
            const global = segment.startsWith('$::');
            return { global, names: splitQualifiedName(global ? segment.slice(3) : segment).map(decodeName) };
        });
    }

    /** The feature chain of a shorthand's target end (SysML 7.17.4), as `shorthandTarget` reads its name. */
    private shorthandTargetChain(ctx: ParserRuleContext): ReferenceChain | undefined {
        const g = this.language.grammar;
        const members: ParserRuleContext[] = [];
        this.collectDescendantRules(ctx, g.kermlRule(KerMLParser.RULE_connectorEndMember), members);
        const member = members[0];
        if (!member || this.hasErrorNode(member)) return undefined;
        const references: ParserRuleContext[] = [];
        this.collectDescendantRules(member, g.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting), references);
        return references[0] ? this.referenceChainOf(references[0].getText()) : undefined;
    }

    /** The two ends of a succession usage as feature chains, in order (SysML 8.2.2.13.3), from its header. */
    private extractEndChains(ctx: ParserRuleContext): (ReferenceChain | undefined)[] {
        const g = this.language.grammar;
        if (ctx.ruleIndex === g.sysmlRule(SysMLv2Parser.RULE_guardedSuccession)) {
            // A conditional succession writes its source as a feature chain after `first` (SysML 7.17.5).
            const source = this.childRule(ctx, g.kermlRule(KerMLParser.RULE_featureChainMember));
            return [source && this.referenceChainOf(source.getText()), this.shorthandTargetChain(ctx)];
        }
        const members: ParserRuleContext[] = [];
        this.findOwnHeaderRules(ctx, g.kermlRule(KerMLParser.RULE_connectorEndMember), members);
        if (members.length === 0) {
            // A shorthand (SysML 7.17.4) writes only its target: its source is the action before it.
            return [undefined, this.shorthandTargetChain(ctx)];
        }
        return members.map(member => {
            const references: ParserRuleContext[] = [];
            this.collectDescendantRules(member, g.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting), references);
            return references[0] ? this.referenceChainOf(references[0].getText()) : undefined;
        });
    }

    /** Whether `ctx` is a succession usage, a shorthand or a long conditional succession (SysML 8.2.2.13.3, 7.17.4, 7.17.5). */
    private isSuccessionRule(ctx: ParserRuleContext): boolean {
        const g = this.language.grammar;
        return ctx.ruleIndex === g.sysmlRule(SysMLv2Parser.RULE_successionAsUsage)
            || isTargetSuccession(g, ctx)
            || ctx.ruleIndex === g.sysmlRule(SysMLv2Parser.RULE_guardedSuccession)
            || this.isBareThenItem(ctx);
    }

    /** Whether the parser's error recovery left an error node anywhere below `ctx`. */
    private hasErrorNode(ctx: ParserRuleContext): boolean {
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof ErrorNode) return true;
            if (child instanceof ParserRuleContext && this.hasErrorNode(child)) return true;
        }
        return false;
    }

    /** Every outermost node of rule `ruleIndex` below `ctx`, in source order, into `out`. */
    private collectDescendantRules(ctx: ParserRuleContext, ruleIndex: number, out: ParserRuleContext[]): void {
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (!(child instanceof ParserRuleContext)) continue;
            if (child.ruleIndex === ruleIndex) out.push(child);
            else this.collectDescendantRules(child, ruleIndex, out);
        }
    }

    /** The name of the feature a reference such as `a.b` or `P::a` ends at (`b`, `a`). */
    private lastNameSegment(reference: ParserRuleContext): string | undefined {
        return lastSegmentName(reference.getText());
    }

    private declarationTokens(ctx: ParserRuleContext, skipPrefixes = false): Token[] {
        const tokens: Token[] = [];
        // A textual representation's body, its production's last part (KerML 8.2.3.3.3,
        // SysML 8.2.2.4.3), is text in another language: the declaration ends before it.
        const textualRepresentation = this.language.grammar.kermlRule(KerMLParser.RULE_textualRepresentation);
        const visit = (node: ParserRuleContext): boolean => {
            for (let i = 0; i < node.getChildCount(); i++) {
                const child = node.getChild(i);
                if (child instanceof TerminalNode) {
                    if (child.symbol.type === this.language.grammar.kermlToken(KerMLLexer.SEMI)) return true;
                    if (node.ruleIndex === textualRepresentation && child.symbol.type === this.language.grammar.kermlToken(KerMLLexer.REGULAR_COMMENT)) return true;
                    tokens.push(child.symbol);
                } else if (child instanceof ParserRuleContext) {
                    if (skipPrefixes && this.isPrefixOrExtensionContext(child)) continue;
                    if (BODY_RULES.has(this.language.grammar, child.ruleIndex)
                        || child.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_actionBodyParameterMember) || visit(child)) return true;
                }
            }
            return false;
        };
        visit(ctx);
        return tokens;
    }

    /**
     * An element's declaration as written, without its body: its tokens up to
     * its body or closing `;`, each exactly as written (a quoted name keeps its
     * spaces), with one space wherever the source has whitespace or a comment
     * between two of them (`connect a.p to b.p`, `connection : Conn`).
     */
    private declarationText(ctx: ParserRuleContext): string | undefined {
        return this.tokensText(this.declarationTokens(ctx));
    }

    /** Every token of `ctx`, in source order: a whole expression, bodies and `;` included. */
    private subtreeTokens(ctx: ParserRuleContext, tokens: Token[] = []): Token[] {
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof TerminalNode) {
                if (child.symbol.tokenIndex >= 0) tokens.push(child.symbol);
            } else if (child instanceof ParserRuleContext) this.subtreeTokens(child, tokens);
        }
        return tokens;
    }

    /**
     * Tokens joined as written, with one space wherever the source has
     * whitespace or a comment between two of them.
     */
    private tokensText(tokens: Token[]): string | undefined {
        let text = '';
        tokens.forEach((token, i) => {
            if (i > 0 && token.start > tokens[i - 1].stop + 1) text += ' ';
            text += token.text ?? '';
        });
        return text || undefined;
    }

    /**
     * Splits an `identification` node (`LT name GT name | LT name GT | name`)
     * into its optional `<shortName>` alias and its primary declared name.
     * Without angle brackets the single `name` is the declared name; with
     * them, the first `name` is the declared short name and the second, if
     * any, the declared name (KerML 8.2.3.1, 8.3.2.1.2).
     */
    private parseIdentification(ctx: ParserRuleContext): { shortName?: string; name?: string } {
        const { shortName, name } = this.identificationContexts(ctx);
        return {
            ...(shortName && { shortName: this.extractTextFromSubtree(shortName) }),
            ...(name && { name: this.extractTextFromSubtree(name) }),
        };
    }

    /** The `name` nodes of an `identification` or `featureIdentification`'s short name and name (`parseIdentification`). */
    private identificationContexts(ctx: ParserRuleContext): { shortName?: ParserRuleContext; name?: ParserRuleContext } {
        let hasAngleBrackets = false;
        const nameCtxs: ParserRuleContext[] = [];
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof TerminalNode && child.symbol.type === this.language.grammar.kermlToken(KerMLLexer.LT)) {
                hasAngleBrackets = true;
            } else if (child instanceof ParserRuleContext && child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_name)) {
                nameCtxs.push(child);
            }
        }
        if (!hasAngleBrackets) return { name: nameCtxs[0] };
        return { shortName: nameCtxs[0], name: nameCtxs[1] };
    }

    /**
     * The `name` node of the short name an element's own declaration writes
     * (`identification`, `featureIdentification`, SysML 8.2.2.5.1
     * `AliasMember`, a transition's `UsageDeclaration`); never one of a
     * member, a body element or an inline-owned feature.
     */
    private ownShortNameContext(ctx: ParserRuleContext, kind: SysMLElementKind | KerMLElementKind): ParserRuleContext | undefined {
        if (kind === KerMLElementKind.Alias) return this.aliasNameContexts(ctx).shortName;
        const identification = kind === SysMLElementKind.TransitionUsage
            ? this.transitionIdentification(ctx)
            : this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_identification))
                ?? this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_featureIdentification));
        return identification && this.identificationContexts(identification).shortName;
    }

    /** A transition's own `identification` (SysML 8.2.2.18.3: `'transition' ( UsageDeclaration 'first' )?`). */
    private transitionIdentification(ctx: ParserRuleContext): ParserRuleContext | undefined {
        const declaration = this.childRule(ctx, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_usageDeclaration));
        return declaration && this.childRule(declaration, this.language.grammar.kermlRule(KerMLParser.RULE_identification));
    }

    /**
     * Extract visibility from the nearest owning membership's MemberPrefix.
     * Visibility is a property of the membership surrounding an element, not
     * a word that may occur anywhere in the element body or documentation.
     */
    private extractVisibility(
        ctx: ParserRuleContext,
    ): 'public' | 'private' | 'protected' | undefined {
        let current: ParserRuleContext | undefined = ctx;

        while (current instanceof ParserRuleContext) {
            for (let i = 0; i < current.getChildCount(); i++) {
                const child = current.getChild(i);
                if (!(child instanceof ParserRuleContext) ||
                    child.ruleIndex !== this.language.grammar.kermlRule(KerMLParser.RULE_memberPrefix)) {
                    continue;
                }

                const visibility = child.getText();
                if (visibility === 'public' ||
                    visibility === 'private' ||
                    visibility === 'protected') {
                    return visibility;
                }
                return undefined;
            }
            current = current.parent instanceof ParserRuleContext
                ? current.parent
                : undefined;
        }

        return undefined;
    }

    /**
     * `ctx`'s own feature value (SysML 7.13.4, 8.2.2.6.2 `ValuePart`, `FeatureValue`):
     * its expression as written, and whether it is a default (`default`) and an
     * initial (`:=`) value. Never a nested element's value; a cross subsetting
     * (`=> x`) is not a value. The expression is the whole `OwnedExpression`,
     * expression bodies included, with whitespace and comments as one space.
     */
    private extractFeatureValue(ctx: ParserRuleContext): SysMLSymbol['featureValue'] {
        const g = this.language.grammar;
        const featureValueCtx = g.child(this.findOwnValuePart(ctx), g.kermlRule(KerMLParser.RULE_featureValue));
        const expression = g.child(featureValueCtx, g.kermlRule(KerMLParser.RULE_ownedExpression));
        const text = expression && this.tokensText(this.subtreeTokens(expression));
        if (!featureValueCtx || !text) return undefined;
        return {
            expression: text,
            isDefault: g.token(featureValueCtx, g.kermlToken(KerMLLexer.DEFAULT)) !== null,
            isInitial: g.token(featureValueCtx, g.kermlToken(KerMLLexer.COLON_EQ)) !== null,
        };
    }

    /**
     * The result expression that ends `ctx`'s own body (KerML 8.2.5.7.1, SysML 8.2.2.19
     * `ResultExpressionMember`), as written, with whitespace and comments as one space. Only the
     * bodies between `ctx` and its result expression are entered, never a member of the body, so
     * a nested element's result expression is not taken for `ctx`'s.
     */
    private extractResultExpression(ctx: ParserRuleContext): string | undefined {
        const g = this.language.grammar;
        const pending: ParserRuleContext[] = [ctx];
        for (let current = pending.pop(); current; current = pending.pop()) {
            const member = g.child(current, g.kermlRule(KerMLParser.RULE_resultExpressionMember));
            const expression = g.child(member, g.kermlRule(KerMLParser.RULE_ownedExpression));
            if (expression) return this.tokensText(this.subtreeTokens(expression));
            for (let i = 0; i < current.getChildCount(); i++) {
                const child = current.getChild(i);
                if (child instanceof ParserRuleContext && RESULT_BODY_RULES.has(g, child.ruleIndex)) pending.push(child);
            }
        }
        return undefined;
    }

    /**
     * `ctx`'s own `ValuePart`: a direct child of its element rule, or of one of
     * its declaration rules (`VALUE_DECLARATION_RULES`). Never one of an
     * inline-owned element, e.g. a transition's accept payload or effect action.
     */
    private findOwnValuePart(ctx: ParserRuleContext): ParserRuleContext | undefined {
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (!(child instanceof ParserRuleContext)) continue;
            if (child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_valuePart)) return child;
            if (!VALUE_DECLARATION_RULES.has(this.language.grammar, child.ruleIndex)) continue;
            const valuePart = this.findOwnValuePart(child);
            if (valuePart) return valuePart;
        }
        return undefined;
    }

    /**
     * The specializations of `ctx`'s own declaration, one per target in written
     * order, read only from its `FeatureSpecialization`s (SysML v2 8.2.2.6.2),
     * `SubclassificationPart` (8.2.2.6.1) and a shorthand's reference
     * (`perform a`, `REFERENCE_SHORTHAND_RULES`), reached through
     * `SPECIALIZATION_DECLARATION_RULES`.
     */
    private extractOwnedSpecializations(ctx: ParserRuleContext): OwnedSpecialization[] {
        const standalone = this.standaloneSpecialization(ctx);
        if (standalone) return [standalone];
        const specializations: OwnedSpecialization[] = [];
        // A rule's accessors return null for a part missing after a syntax error.
        const add = (kind: OwnedSpecialization['kind'], targets: (ParserRuleContext | null | undefined)[], notation?: TerminalNode | null): void => {
            for (const targetCtx of targets) {
                const parsed = targetCtx && this.specializationTarget(targetCtx);
                if (!parsed) continue;
                const { target, chain, conjugated } = parsed;
                const range = contextToRange(this.redefinitionAsWritten(targetCtx!));
                specializations.push(notation
                    ? { kind, target, notation: notation.getText(), range, chain, conjugated: conjugated || undefined }
                    : { kind, target, range, chain, conjugated: conjugated || undefined });
            }
        };
        const g = this.language.grammar;
        const visit = (node: ParserRuleContext): void => {
            for (let i = 0; i < node.getChildCount(); i++) {
                const child = node.getChild(i);
                if (g.is(child, g.kermlRule(KerMLParser.RULE_featureSpecialization))) {
                    const typings = g.child(child, g.kermlRule(KerMLParser.RULE_typings));
                    const subsettings = g.child(child, g.kermlRule(KerMLParser.RULE_subsettings));
                    const references = g.child(child, g.kermlRule(KerMLParser.RULE_references));
                    const crosses = g.child(child, g.kermlRule(KerMLParser.RULE_crosses));
                    const redefinitions = g.child(child, g.kermlRule(KerMLParser.RULE_redefinitions));
                    if (typings) {
                        // A typing target is an OwnedFeatureTyping (KerML 8.2.4.3 `TypedBy`,
                        // `Typings`); SysML's FeatureTyping wraps it or a ConjugatedPortTyping
                        // (SysML 8.2.2.6.5).
                        const typedBy = g.child(typings, g.kermlRule(KerMLParser.RULE_typedBy));
                        const featureTyping = g.kermlRule(KerMLParser.RULE_featureTyping);
                        const ownedFeatureTyping = g.kermlRule(KerMLParser.RULE_ownedFeatureTyping);
                        const typingNodes = (node: ParserRuleContext | null) =>
                            node ? node.children.filter((c): c is ParserRuleContext => g.is(c, featureTyping) || g.is(c, ownedFeatureTyping)) : [];
                        add('typing', [typedBy ? typingNodes(typedBy)[0] : undefined, ...typingNodes(typings)]
                            .map(typing => typing && (g.is(typing, ownedFeatureTyping) ? typing
                                : g.child(typing, ownedFeatureTyping) ?? g.child(typing, g.sysmlRule(SysMLv2Parser.RULE_conjugatedPortTyping)))));
                    } else if (subsettings) {
                        const subsets = g.child(subsettings, g.kermlRule(KerMLParser.RULE_subsets));
                        add('subsetting', [subsets ? g.child(subsets, g.kermlRule(KerMLParser.RULE_ownedSubsetting)) : undefined, ...g.children(subsettings, g.kermlRule(KerMLParser.RULE_ownedSubsetting))], subsets && (g.token(subsets, g.kermlToken(KerMLLexer.COLON_GT)) ?? g.token(subsets, g.kermlToken(KerMLLexer.SUBSETS))));
                    } else if (references) {
                        add('referenceSubsetting', [g.child(references, g.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting))], g.token(references, g.kermlToken(KerMLLexer.COLON_COLON_GT)) ?? g.token(references, g.kermlToken(KerMLLexer.REFERENCES)));
                    } else if (crosses) {
                        add('crossSubsetting', [g.child(crosses, g.kermlRule(KerMLParser.RULE_ownedCrossSubsetting))], g.token(crosses, g.kermlToken(KerMLLexer.FAT_ARROW)) ?? g.token(crosses, g.kermlToken(KerMLLexer.CROSSES)));
                    } else if (redefinitions) {
                        const redefines = g.child(redefinitions, g.kermlRule(KerMLParser.RULE_redefines));
                        add('redefinition', [redefines ? g.child(redefines, g.kermlRule(KerMLParser.RULE_ownedRedefinition)) : undefined, ...g.children(redefinitions, g.kermlRule(KerMLParser.RULE_ownedRedefinition))], redefines && (g.token(redefines, g.kermlToken(KerMLLexer.COLON_GT_GT)) ?? g.token(redefines, g.kermlToken(KerMLLexer.REDEFINES))));
                    }
                } else if (g.is(child, g.kermlRule(KerMLParser.RULE_ownedFeatureTyping)) && g.is(node, g.kermlRule(KerMLParser.RULE_payloadFeature))) {
                    // A payload written as its typing alone (8.2.2.16 `PayloadFeature`).
                    add('typing', [child]);
                } else if (g.is(child, g.kermlRule(KerMLParser.RULE_metadataFeatureDeclaration))) {
                    // A metadata usage's typing, its metadata definition (SysML 8.2.2.27 MetadataUsageDeclaration).
                    add('typing', [g.child(child, g.kermlRule(KerMLParser.RULE_ownedFeatureTyping))]);
                } else if (g.is(child, g.kermlRule(KerMLParser.RULE_ownedRedefinition)) && g.is(node, g.sysmlRule(SysMLv2Parser.RULE_metadataBodyUsage))) {
                    // The feature a metadata body's reference usage redefines (SysML 8.2.2.27 MetadataBodyUsage).
                    add('redefinition', [child], g.token(node, g.kermlToken(KerMLLexer.COLON_GT_GT)) ?? g.token(node, g.kermlToken(KerMLLexer.REDEFINES)));
                } else if (g.is(child, g.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting)) && REFERENCE_SHORTHAND_RULES.has(g, node.ruleIndex)) {
                    add('referenceSubsetting', [child]);
                } else if (g.is(child, g.sysmlRule(SysMLv2Parser.RULE_subclassificationPart)) || g.is(child, g.kermlRule(KerMLParser.RULE_superclassingPart))) {
                    // A SysML definition's SubclassificationPart (SysML 8.2.2.6.1), a KerML
                    // classifier's SuperclassingPart (KerML 8.2.4.2).
                    add('specializes', g.children(child, g.kermlRule(KerMLParser.RULE_ownedSubclassification)), g.token(child, g.kermlToken(KerMLLexer.COLON_GT)) ?? g.token(child, g.kermlToken(KerMLLexer.SPECIALIZES)));
                } else if (g.is(child, g.kermlRule(KerMLParser.RULE_specializationPart))) {
                    // A KerML type's SpecializationPart (KerML 8.2.4.1.1).
                    add('specializes', g.children(child, g.kermlRule(KerMLParser.RULE_ownedSpecialization)), g.token(child, g.kermlToken(KerMLLexer.COLON_GT)) ?? g.token(child, g.kermlToken(KerMLLexer.SPECIALIZES)));
                } else if (child instanceof ParserRuleContext && SPECIALIZATION_DECLARATION_RULES.has(this.language.grammar, child.ruleIndex)) {
                    visit(child);
                }
            }
        };
        visit(ctx);
        return specializations;
    }

    /**
     * The specialization a relationship declared on its own declares: its
     * specific and general, read from its own production (KerML 8.2.4.1.2
     * `Specialization`: `specificType`, `generalType`; 8.2.4.2.2
     * `Subclassification`: its two qualified names; 8.2.4.3 `FeatureTyping`,
     * `Subsetting`, `Redefinition`). Undefined for any other rule, and for one
     * missing an end after a syntax error.
     */
    private standaloneSpecialization(ctx: ParserRuleContext): OwnedSpecialization | undefined {
        const g = this.language.grammar;
        const kinds: [number, OwnedSpecialization['kind'], number[]][] = [
            [KerMLParser.RULE_specialization, 'specializes', [KerMLLexer.COLON_GT, KerMLLexer.SPECIALIZES]],
            [KerMLParser.RULE_subclassification, 'specializes', [KerMLLexer.COLON_GT, KerMLLexer.SPECIALIZES]],
            // A typing has no notation, as in a declaration (`OwnedSpecialization.notation`).
            [KerMLParser.RULE_featureTyping, 'typing', []],
            [KerMLParser.RULE_subsetting, 'subsetting', [KerMLLexer.COLON_GT, KerMLLexer.SUBSETS]],
            [KerMLParser.RULE_redefinition, 'redefinition', [KerMLLexer.COLON_GT_GT, KerMLLexer.REDEFINES]],
        ];
        const match = kinds.find(([rule]) => g.is(ctx, g.kermlRule(rule)));
        // Only an element of this language's kinds: SysML's FeatureTyping production is part of a declaration.
        if (!match || this.language.kindOf(ctx.ruleIndex) === undefined) return undefined;
        const [rule, kind, notationTokens] = match;
        const qualifiedNames = g.children(ctx, g.kermlRule(KerMLParser.RULE_qualifiedName));
        // Subclassification and FeatureTyping write their specific as a qualified name, the others as a SpecificType.
        const specificCtx = rule === KerMLParser.RULE_specialization || rule === KerMLParser.RULE_subsetting || rule === KerMLParser.RULE_redefinition
            ? g.child(ctx, g.kermlRule(KerMLParser.RULE_specificType))
            : qualifiedNames[0];
        const generalCtx = rule === KerMLParser.RULE_subclassification ? qualifiedNames[1] : g.child(ctx, g.kermlRule(KerMLParser.RULE_generalType));
        const specific = specificCtx && this.specializationTarget(specificCtx);
        const general = generalCtx && this.specializationTarget(generalCtx);
        if (!specific || !general) return undefined;
        const notation = notationTokens.map(type => g.token(ctx, g.kermlToken(type))).find(token => token !== null);
        return {
            kind,
            target: general.target,
            ...(notation ? { notation: notation.getText() } : {}),
            range: contextToRange(generalCtx!),
            chain: general.chain,
            specific: { target: specific.target, chain: specific.chain },
        };
    }

    /**
     * The general type or feature a specialization's target rule names: its
     * qualified name, or its feature chain (`v.engine`), with a global `$::`
     * (KerML 7.2.5.1) and a conjugated port typing's `~` (`~P`, SysML 8.3.12.3).
     * Its names are written as in the textual notation (`joinReference`).
     * Undefined for a target missing after a syntax error.
     */
    private specializationTarget(ctx: ParserRuleContext): { target: string; chain: ReferenceChain; conjugated: boolean } | undefined {
        const g = this.language.grammar;
        // In the KerML grammar a target is a GeneralType: its qualified name, or a
        // feature chain of them (KerML 8.2.4.2 `GeneralType`, 8.2.4.3).
        const target = g.child(ctx, g.kermlRule(KerMLParser.RULE_generalType)) ?? ctx;
        // A relationship declared on its own may write an end as a single qualified name (KerML 8.2.4.2.2).
        const qualifiedNames = g.is(target, g.kermlRule(KerMLParser.RULE_qualifiedName))
            ? [target] : g.children(target, g.kermlRule(KerMLParser.RULE_qualifiedName));
        const written = qualifiedNames.map(qualifiedName => ({
            global: g.token(qualifiedName, g.kermlToken(KerMLLexer.DOLLAR)) !== null,
            names: g.children(qualifiedName, g.kermlRule(KerMLParser.RULE_name)).map(name => name.getText()),
        }));
        // A name missing after a syntax error has no text; an empty name is written `''`.
        if (written.length === 0 || written.some(({ names }) => names.length === 0 || names.some(name => !name))) return undefined;
        const chain = written.map(({ global, names }) => ({ global, names: names.map(decodeName) }));
        // SysML 8.2.2.12 Note 2: `~A::B::C` is resolved as `A::B::C::'~C'`, and `P::'~P'` names the same
        // conjugated port definition (7.12.3), so both are a conjugated port typing with that chain.
        // Only the production decides it: a quoted name such as `'~P'` is a plain typing (SysML 7.2.2).
        const last = chain[chain.length - 1];
        const conjugated = g.is(ctx, g.sysmlRule(SysMLv2Parser.RULE_conjugatedPortTyping));
        if (conjugated) {
            last.names = [...last.names, `~${last.names[last.names.length - 1]}`];
        }
        return { target: joinReference(chain, false, this.language.reservedKeywords), chain, conjugated };
    }

    /**
     * The keyword tokens of `ctx`'s own prefix and multiplicity part, in written
     * order (`in`, `abstract`, `constant`, `ref`, `end`, `ordered`, ...),
     * read only from the rules in `PREFIX_PATH_RULES`. An action node's own tokens are no prefix: the `in` of
     * a for loop comes before what it loops over (SysML 8.2.2.17.7).
     */
    private extractPrefixTokens(ctx: ParserRuleContext): TerminalNode[] {
        const tokens: TerminalNode[] = [];
        const isActionNodeRule = ACTION_NODE_RULES.has(this.language.grammar, ctx.ruleIndex);
        const visit = (node: ParserRuleContext): void => {
            for (let i = 0; i < node.getChildCount(); i++) {
                const child = node.getChild(i);
                if (child instanceof TerminalNode) {
                    if (isActionNodeRule && node === ctx) continue;
                    if (PREFIX_KEYWORD_TOKENS.in(this.language.grammar).has(child.symbol.type)) tokens.push(child);
                    continue;
                }
                if (child instanceof ParserRuleContext && PREFIX_PATH_RULES.has(this.language.grammar, child.ruleIndex)) visit(child);
            }
        };
        visit(ctx);
        return tokens;
    }

    /** The direction among an element's prefix tokens (SysML 8.2.2.6.2 `RefPrefix`), and where it is written. */
    private writtenDirection(prefixTokens: readonly TerminalNode[]): SysMLSymbol['resultDirection'] {
        const direction = prefixTokens.find(token => DIRECTION_TOKENS.in(this.language.grammar).has(token.symbol.type));
        return direction && { keyword: direction.getText(), range: tokenToRange(direction.symbol) };
    }

    /**
     * Whether `ctx` is the usage a `ReturnParameterMember` owns (`return : R;`,
     * SysML 8.2.2.19; in a case body as in the examples of 7.23.2 and 7.24.2),
     * or the feature a KerML `ReturnFeatureMember` owns (KerML 8.2.5.7.1):
     * the rule its `usageElement` or `featureElement` resolves to, reached only through that rule's
     * alternatives, never a member of its body.
     */
    private isReturnParameter(ctx: ParserRuleContext): boolean {
        let current = ctx.parent;
        while (current instanceof ParserRuleContext && USAGE_ELEMENT_RULES.has(this.language.grammar, current.ruleIndex)) {
            current = current.parent;
        }
        return current instanceof ParserRuleContext && current !== ctx.parent && RESULT_PARAMETER_MEMBER_RULES.has(this.language.grammar, current.ruleIndex);
    }

    /**
     * Extract the range of just the name token.
     */
    private extractNameRange(ctx: ParserRuleContext): Range | undefined {
        // An alias has no `identification`: its name, else its short name (SysML 8.2.2.5.1).
        if (ctx.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_aliasMember)) {
            const { shortName, name } = this.aliasNameContexts(ctx);
            const selected = name ?? shortName;
            return selected && contextToRange(selected);
        }
        if (ctx.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_identification) ||
            ctx.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_featureIdentification)) {
            let name: ParserRuleContext | undefined;
            for (let i = 0; i < ctx.getChildCount(); i++) {
                const child = ctx.getChild(i);
                if (child instanceof ParserRuleContext && child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_name)) {
                    name = child;
                }
            }
            if (name) return contextToRange(name);
        }
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof TerminalNode && this.isNameTerminal(child)) {
                return tokenToRange(child.symbol);
            }
            if (child instanceof ParserRuleContext) {
                // Skip prefix/extension contexts that contain annotation
                // identifiers rather than the element's own name.
                if (this.isPrefixOrExtensionContext(child)) continue;
                const result = this.extractNameRange(child);
                if (result) return result;
            }
        }
        return undefined;
    }

    /**
     * Extract a type name from specialization syntax (": TypeName" or ":> TypeName").
     */
    /**
     * Extract all type names from a context.
     * Handles both usage typing (`:` / `defined by`) and definition
     * specialization (`specializes` / `:>`).
     *
     * Examples:
     *   part x : A, B          → ['A', 'B']
     *   part x defined by A, B → ['A', 'B']
     *   part def X specializes A, B → ['A', 'B']
     *   part def X :> A, B     → ['A', 'B']
     */
    private extractTypeNames(ctx: ParserRuleContext): string[] {
        const names: string[] = [];
        // Try structured extraction from the parse tree first.
        // Walk children (recursing into declaration wrappers) looking for
        // specialization / typing rules whose names typically contain
        // "specialization", "typing", "conjugation", "subclassification", etc.
        this.collectTypeNamesFromTree(ctx, names, 0);

        // The fallback below reads SysML's textual notation; a KerML
        // declaration's types come from its parse tree only, and so do a view's
        // rendering usage's (the text would read a qualified reference as its last
        // name, losing its qualifier).
        // A binding's ends follow its declaration directly (SysML 8.2.2.13.2), so the text would read them too.
        if (names.length > 0 || this.language.id === 'kerml'
            || ctx.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewRenderingUsage)
            || ctx.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_bindingConnectorAsUsage)) return names;
        // A shorthand reference is the usage's type, read as a reference subsetting (see
        // SHORTHAND_REFERENCE_TYPE_RULES); the text below would read its `by` clause as a name.
        if (SHORTHAND_REFERENCE_TYPE_RULES.has(this.language.grammar, ctx.ruleIndex)
            && this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting))) return names;

        // Fallback: regex on the declaration portion only (before '{').
        // This avoids matching types from nested body content.
        const { text: declarationText, quotedName } = this.maskedDeclaration(ctx);
        let text = declarationText;

        // Truncate at SysML keywords that follow a usage declaration but appear
        // concatenated (getText() strips whitespace).  This prevents the regex
        // from greedily matching into connect/bind/first/then/flow/… clauses.
        // e.g. ":BrakeCableconnectfrontLever…" should stop at "connect".
        // Also truncate at redefines/subsets/references which follow a typing
        // and would otherwise be concatenated (e.g. "FuelCmdredefinespwrCmd").
        text = text.replace(RE_KEYWORD_TRUNCATE, '');

        // 1. "specializes A, B" or ":> A, B" (including quoted names)
        const specMatch = text.match(RE_SPEC);
        if (specMatch) {
            const specStr = text.substring(text.indexOf(specMatch[0]) + specMatch[0].indexOf(specMatch[1]));
            for (const part of specStr.split(',')) {
                const quoted = quotedName(part);
                if (quoted !== undefined) { names.push(joinQualifiedName([quoted])); continue; }
                const m = part.trim().match(RE_IDENT_START);
                if (m) names.push(m[1]);
            }
            return names;
        }

        // 2. "definedby A, B" — note getText() strips spaces
        const defByMatch = text.match(RE_DEFINED_BY);
        if (defByMatch) {
            for (const part of defByMatch[1].split(',')) {
                const m = part.trim().match(RE_IDENT_START);
                if (m) names.push(m[1]);
            }
            return names;
        }

        // 3. ": A, B" (typing shorthand, including quoted names)
        const typingMatch = text.match(RE_TYPING);
        if (typingMatch) {
            // Extract from after the colon
            const fullMatchIdx = text.indexOf(typingMatch[0]);
            const afterColon = text.substring(fullMatchIdx + 1).trim();
            for (const part of afterColon.split(',')) {
                const quoted = quotedName(part);
                if (quoted !== undefined) { names.push(joinQualifiedName([quoted])); continue; }
                const m = part.trim().match(RE_IDENT_START);
                if (m) names.push(m[1]);
            }
            return names;
        }

        return names;
    }

    /**
     * The declaration tokens after prefixes and before the value or body, with each lexer STRING token
     * replaced by a numbered placeholder (`'0'`, `'1'`, ...), and
     * `quotedName`, which turns a placeholder in a part of that text back into
     * the name, when it ends the qualified name the part starts with. SysML
     * 2.0 section 7.2.2 permits punctuation in unrestricted names (the STRING
     * lexer production), so fallback regexes must never see their `:`, `:>`,
     * `{` or keywords. Documentation is not a name token.
     */
    private maskedDeclaration(ctx: ParserRuleContext): { text: string; quotedName: (part: string) => string | undefined } {
        const quoted: string[] = [];
        // ValuePart follows FeatureSpecializationPart; its expressions are not type names.
        const valueStart = this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_valuePart))?.start?.tokenIndex;
        // A succession's declaration is its usage declaration only: its connector ends, and a
        // shorthand's or conditional succession's target, are not part of it (SysML 8.2.2.13.3).
        const declaration = this.isSuccessionRule(ctx)
            ? this.childRule(ctx, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_usageDeclaration))
            : ACTION_NODE_RULES.has(this.language.grammar, ctx.ruleIndex) ? this.actionNodeDeclaration(ctx) : ctx;
        const masked = (declaration ? this.declarationTokens(declaration, true) : [])
            .filter(token => valueStart === undefined || token.tokenIndex < valueStart)
            .map(token => {
                const text = token.text ?? '';
                return token.type === this.language.grammar.kermlToken(KerMLLexer.STRING) ? `'${quoted.push(decodeName(text)) - 1}'` : text;
            }).join('');
        return {
            text: masked,
            quotedName: (part) => {
                const qm = part.match(RE_QUOTED_NAME);
                return qm ? quoted[Number(qm[1])] : undefined;
            },
        };
    }

    /**
     * Extract only the specialization names (:> / specializes / subsets) from a context.
     * Uses the same tree-walk as extractTypeNames but restricted to
     * TYPE_SPECIALIZATION_RULES so that : typing names are excluded.
     * Falls back to a regex path that covers :> / :>> / specializes / subsets.
     */
    private extractSpecializationNames(ctx: ParserRuleContext): string[] {
        const names: string[] = [];
        this.collectNamesFromTree(ctx, names, 0, TYPE_SPECIALIZATION_RULES);
        if (names.length > 0) return names;

        // Regex fallback: look for :> / specializes / :>> / subsets.
        // Use the spec-aware truncate variant so that `subsets <name>` is not
        // stripped before we have a chance to match it.
        const { text: declarationText, quotedName } = this.maskedDeclaration(ctx);
        const text = declarationText.replace(RE_KEYWORD_TRUNCATE_SPEC, '');

        const specMatch = text.match(RE_SPEC_WITH_SUBSETS);
        if (specMatch) {
            const specStr = text.substring(text.indexOf(specMatch[0]) + specMatch[0].indexOf(specMatch[1]));
            for (const part of specStr.split(',')) {
                const quoted = quotedName(part);
                if (quoted !== undefined) { names.push(joinQualifiedName([quoted])); continue; }
                const m = part.trim().match(RE_IDENT_START);
                if (m) names.push(m[1]);
            }
        }
        return names;
    }

    /**
     * Recursively walk the parse tree to find typing / specialization rules.
     * Recurses into declaration wrappers (up to maxDepth) so that
     * `interfaceUsage → interfaceUsageDeclaration → usageDeclaration →
     *  featureSpecializationPart → featureSpecialization → typings` is found.
     */
    private collectTypeNamesFromTree(
        ctx: ParserRuleContext,
        names: string[],
        depth: number,
    ): void {
        this.collectNamesFromTree(ctx, names, depth, TYPE_EXTRACTION_RULES);
    }

    /**
     * Core recursive tree walker used by both collectTypeNamesFromTree and
     * extractSpecializationNames — parameterised on which extraction rule set to use.
     */
    private collectNamesFromTree(
        ctx: ParserRuleContext,
        names: string[],
        depth: number,
        extractionRules: RuleSet,
    ): void {
        if (depth > 6) return; // don't go too deep
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (!(child instanceof ParserRuleContext)) continue;
            const ri = child.ruleIndex;
            if (ACTION_NODE_PARAMETER_RULES.has(this.language.grammar, ri)) continue;
            if (extractionRules.has(this.language.grammar, ri)) {
                this.collectQualifiedTypeNames(child, names);
            } else if (
                // Recurse into declaration / part / body wrappers that may
                // contain nested typing rules (but NOT into body rules that
                // contain children — to avoid collecting types from members).
                TYPE_RECURSE_RULES.has(this.language.grammar, ri) ||
                // Also recurse into any rule whose name contains 'declaration'
                // (covers e.g. interfaceUsageDeclaration, usageDeclaration, etc.)
                this.language.grammar.ruleNames[ri]?.includes('eclaration')
            ) {
                this.collectNamesFromTree(child, names, depth + 1, extractionRules);
            }
        }
    }

    private collectQualifiedTypeNames(ctx: ParserRuleContext, names: string[]): void {
        // A conjugated port typing (`~P`, SysML 8.3.12.3) types its usage by the conjugated port definition,
        // named as its chain resolves (`P::~P`, see `specializationTarget`), not by the original alone.
        if (this.language.grammar.is(ctx, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_conjugatedPortTyping))) {
            const chain = this.specializationTarget(ctx)?.chain;
            if (chain) names.push(joinQualifiedName(chain.flatMap(({ names: segments }) => segments)));
            return;
        }
        if (ctx.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_qualifiedName)) {
            const name = this.extractTextFromSubtree(ctx);
            if (name) names.push(name);
            return;
        }
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof ParserRuleContext) this.collectQualifiedTypeNames(child, names);
        }
    }

    /**
     * Extract documentation owned by this element.
     *
     * Descend through structural wrappers, but stop at nested SysML elements
     * so their documentation cannot be attributed to an ancestor.
     */
    private extractDocumentation(ctx: ParserRuleContext): string | undefined {
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof ParserRuleContext) {
                if (DOC_RULES.has(this.language.grammar, child.ruleIndex)) {
                    const raw = child.getText();
                    return raw ? this.cleanDocumentationText(raw) : undefined;
                }

                // A mapped child starts a contained element with independent
                // documentation ownership. Do not cross that boundary.
                if (this.language.declaresElement(child.ruleIndex)) continue;
                if (child.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_actionBodyParameterMember)) continue;

                const nested = this.extractDocumentation(child);
                if (nested) return nested;
            }
        }
        return undefined;
    }

    /** Apply the REGULAR_COMMENT processing rules from KerML 8.2.3.3.2. */
    private cleanDocumentationText(raw: string): string {
        const commentStart = raw.indexOf('/*');
        const commentEnd = raw.lastIndexOf('*/');
        if (commentStart < 0 || commentEnd < commentStart + 2) {
            return raw.replace(/^(?:doc|comment)\s*/, '').replace(/^\/\/\s?/, '').trim();
        }

        const body = raw.substring(commentStart + 2, commentEnd);
        const lines = body.split(/\r?\n/);

        // Strip whitespace immediately following the opening delimiter.
        if (lines.length > 0) {
            lines[0] = lines[0].replace(/^\s+/, '');
        }

        // On each subsequent line: strip indentation, then one optional '*',
        // then one optional space, exactly as prescribed by the specification.
        for (let i = 1; i < lines.length; i++) {
            lines[i] = lines[i].replace(/^[^\S\r\n]*/, '');
            if (lines[i].startsWith('*')) lines[i] = lines[i].slice(1);
            if (lines[i].startsWith(' ')) lines[i] = lines[i].slice(1);
        }

        return lines.join('\n').trim();
    }

    /**
     * Extract multiplicity from a context's own declaration, never from a
     * nested element or its body.
     * Returns { multiplicity: "1..5", multiplicityRange: { lower: 1, upper: 5 } }
     */
    private extractMultiplicity(ctx: ParserRuleContext): { multiplicity?: string; multiplicityRange?: { lower: number; upper: number | '*' } } {
        // SysML's MultiplicityRange is the bracketed expressions (8.2.2.6.6);
        // KerML's named MultiplicityRange wraps MultiplicityBounds (8.2.5.11).
        const multCtx = this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_multiplicityBounds))
            ?? this.findOwnHeaderRule(ctx, this.language.grammar.kermlRule(KerMLParser.RULE_multiplicityRange));
        if (!multCtx) {
            return {};
        }

        const members = this.language.grammar.children(multCtx, this.language.grammar.kermlRule(KerMLParser.RULE_multiplicityExpressionMember));
        if (!members || members.length === 0) {
            return {};
        }

        // Extract values from the expression members
        // Note: We use getText() directly since multiplicity values are numeric literals,
        // not identifiers, so extractTextFromSubtree won't work here.
        const values: string[] = [];
        for (const member of members) {
            // Get raw text and clean it (remove whitespace)
            const rawText = member.getText()?.trim();
            if (rawText) {
                values.push(rawText);
            }
        }

        if (values.length === 0) {
            return {};
        }

        let lower: number;
        let upper: number | '*';
        let multiplicity: string;

        if (values.length === 1) {
            // Single value like [1] or [*]
            multiplicity = values[0];
            if (values[0] === '*') {
                lower = 0;
                upper = '*';
            } else {
                const num = parseInt(values[0], 10);
                if (isNaN(num)) {
                    return { multiplicity };
                }
                lower = num;
                upper = num;
            }
        } else {
            // Range like [1..*] or [2..5]
            multiplicity = `${values[0]}..${values[1]}`;
            lower = parseInt(values[0], 10);
            if (isNaN(lower)) {
                return { multiplicity };
            }
            if (values[1] === '*') {
                upper = '*';
            } else {
                upper = parseInt(values[1], 10);
                if (isNaN(upper)) {
                    return { multiplicity };
                }
            }
        }

        return {
            multiplicity,
            multiplicityRange: { lower, upper },
        };
    }

    /**
     * Whether a context is a prefix metadata or definition/usage prefix rule.
     * These contain annotation identifiers (e.g. from `#product`) that should
     * not be mistaken for the element's own declared name.
     */
    private isPrefixOrExtensionContext(ctx: ParserRuleContext): boolean {
        return PREFIX_EXTENSION_RULES.has(this.language.grammar, ctx.ruleIndex);
    }

    /**
     * Extract prefix metadata annotation names from a context.
     * Looks for `#name` patterns in prefixMetadataMember / prefixMetadataAnnotation children.
     */
    private extractPrefixMetadataAnnotations(ctx: ParserRuleContext): string[] {
        const annotations: string[] = [];
        this.collectPrefixMetadata(ctx, annotations, 0);
        return annotations;
    }

    private collectPrefixMetadata(ctx: ParserRuleContext, annotations: string[], depth: number): void {
        if (depth > 4) return;
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (!(child instanceof ParserRuleContext)) continue;
            const ri = child.ruleIndex;
            if (PREFIX_METADATA_RULES.has(this.language.grammar, ri)) {
                const name = this.extractTextFromSubtree(child);
                if (name) annotations.push(name);
            } else if (PREFIX_METADATA_RECURSE_RULES.has(this.language.grammar, ri)) {
                // Recurse into prefix/wrapper rules that may contain nested annotations
                this.collectPrefixMetadata(child, annotations, depth + 1);
            }
            // Stop recursing once we hit body/declaration rules
        }
    }

    /**
     * Check if a token is an identifier (not a keyword or punctuation).
     * Also accepts SysML quoted names ('single quoted strings').
     */
    private isIdentifierToken(token: Token): boolean {
        const text = token.text;
        if (!text) return false;
        // SysML quoted names: 'Activate rocket booster'
        if (this.isQuotedName(text)) return true;
        // Identifiers start with a letter or underscore
        return /^[a-zA-Z_]/.test(text) && !this.isKeyword(text);
    }

    /**
     * Whether a terminal is (part of) a name: an identifier, a quoted name, or
     * a KerML keyword such as `step` or `function` that the grammar parsed as a
     * name (`name : IDENTIFIER | STRING | unreservedKeyword`).
     */
    private isNameTerminal(node: TerminalNode): boolean {
        return this.isIdentifierToken(node.symbol)
            || (node.parent as ParserRuleContext | null)?.ruleIndex === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_unreservedKeyword);
    }

    /**
     * Check if text is a SysML quoted name (single-quoted string).
     */
    private isQuotedName(text: string): boolean {
        return text.length >= 3 && text.startsWith("'") && text.endsWith("'");
    }

    /**
     * Strip quotes from a SysML quoted name, returning the inner text.
     * Returns the text unchanged if not quoted.
     */
    private unquoteName(text: string): string {
        return decodeName(text);
    }

    /** Whether a text is a keyword of the document's language, from its grammar's lexer. */
    private isKeyword(text: string): boolean {
        return this.language.keywordSet.has(text);
    }

    /**
     * Extract `import` statements owned by an element's own body. Per §7.5.1, all kinds of
     * definitions and usages are namespaces, so an `import` in the body of any of them (§8.2.2:
     * definition, interface, action, state, calculation, requirement, case and view bodies; KerML
     * 8.2.5.7.1 function bodies) is a real import of that element, not a no-op. The search never
     * crosses into a nested named declaration (`findOwnBodyRule`, not the unbounded `findRule`), so
     * a nested package's imports are never attributed to the outer element.
     */
    private extractImportTargets(ctx: ParserRuleContext): ImportTarget[] {
        const body = this.findOwnBodyRule(ctx, IMPORT_OWNING_BODY_RULES.in(this.language.grammar));
        return body ? this.extractOwnImports(body) : [];
    }

    /**
     * The imports owned by an element's body: those among its body items, however deep the body's
     * own rules nest them (an action body's items reach `nonBehaviorBodyItem`, a calculation
     * body's reach `actionBodyItem`). The walk descends only through those item rules, so it needs
     * no depth limit and never enters an expression, a nested declaration or another body (a
     * metadata body, a relationship body), whose imports belong to that element.
     */
    private extractOwnImports(body: ParserRuleContext): ImportTarget[] {
        const g = this.language.grammar;
        const importRule = g.kermlRule(KerMLParser.RULE_importRule);
        const results: ImportTarget[] = [];
        const visit = (node: ParserRuleContext): void => {
            for (let i = 0; i < node.getChildCount(); i++) {
                const child = node.getChild(i);
                if (!(child instanceof ParserRuleContext)) continue;
                if (child.ruleIndex === importRule) {
                    const parsed = this.parseImportRule(child);
                    if (parsed) results.push({ ...parsed, range: contextToRange(child) });
                } else if (BODY_ITEM_RULES.has(g, child.ruleIndex)) {
                    visit(child);
                }
            }
        };
        visit(body);
        return results;
    }

    /**
     * As `findRule`, but never descends into a child that starts its own
     * named declaration (any rule mapped in `RULE_INDEX_TO_KIND`, e.g. a
     * nested `package`/definition/usage) -- the same boundary
     * `extractDocumentation` already enforces for the same reason ("a
     * mapped child starts a contained element with independent [...]
     * ownership"). Used to find a body rule that belongs to `ctx` itself,
     * never one nested inside it.
     */
    private findOwnBodyRule(ctx: ParserRuleContext, ruleIndexes: ReadonlySet<number>, depth = 0): ParserRuleContext | undefined {
        if (ruleIndexes.has(ctx.ruleIndex)) return ctx;
        if (depth > MAX_RULE_SEARCH_DEPTH) return undefined;
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (!(child instanceof ParserRuleContext)) continue;
            if (ruleIndexes.has(child.ruleIndex)) return child;
            if (this.language.declaresElement(child.ruleIndex)) continue;
            const found = this.findOwnBodyRule(child, ruleIndexes, depth + 1);
            if (found) return found;
        }
        return undefined;
    }

    /**
     * Scan a document's root namespace for its own imports: the direct items of the document's body
     * (SysML 7.5.5). An element's body is scanned by `extractOwnImports`.
     */
    private extractRootImports(body: ParserRuleContext): ImportTarget[] {
        const results: ImportTarget[] = [];
        for (let j = 0; j < body.getChildCount(); j++) {
            const bodyItem = body.getChild(j);
            if (!(bodyItem instanceof ParserRuleContext) || !NAMESPACE_BODY_ITEM_RULES.has(this.language.grammar, bodyItem.ruleIndex)) continue;
            for (let k = 0; k < bodyItem.getChildCount(); k++) {
                const maybeImportRule = bodyItem.getChild(k);
                if (maybeImportRule instanceof ParserRuleContext && maybeImportRule.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_importRule)) {
                    const parsed = this.parseImportRule(maybeImportRule);
                    if (parsed) results.push({ ...parsed, range: contextToRange(maybeImportRule) });
                }
            }
        }
        return results;
    }

    /**
     * Parse a single importRule context into an ImportTarget, distinguishing
     * membership vs. namespace imports and shallow vs. `::**` deep imports.
     */
    private parseImportRule(importRuleCtx: ParserRuleContext): ImportTarget | undefined {
        let declarationCtx: ParserRuleContext | undefined;
        for (let i = 0; i < importRuleCtx.getChildCount(); i++) {
            const child = importRuleCtx.getChild(i);
            if (child instanceof ParserRuleContext && child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_importDeclaration)) {
                declarationCtx = child;
                break;
            }
        }
        if (!declarationCtx) return undefined;

        const visibility = this.extractImportVisibility(importRuleCtx);

        // Filtered import: `import Owner::Target[filterExpr];` (§7.5.4) -- namespaceImport's
        // filterPackage alternative. Handled separately so its qualifiedName target and its
        // [filterExpr] brackets aren't squashed together by generic text extraction below.
        const filterPackageCtx = this.findRule(declarationCtx, this.language.grammar.kermlRule(KerMLParser.RULE_filterPackage));
        if (filterPackageCtx) return this.parseFilteredImport(filterPackageCtx, visibility);

        const isNamespaceImport = this.containsRule(declarationCtx, this.language.grammar.kermlRule(KerMLParser.RULE_namespaceImport));
        let text = this.extractFullExposeText(declarationCtx);
        if (!text) return undefined;

        const deep = text.endsWith('::**');
        if (deep) text = text.slice(0, -'::**'.length);

        if (isNamespaceImport) {
            // namespaceImport text is "Owner::*" (shallow) before the optional "::**" suffix.
            const owner = text.endsWith('::*') ? text.slice(0, -'::*'.length) : text;
            return { kind: deep ? 'namespace-deep' : 'namespace-shallow', target: owner, visibility };
        }
        return { kind: deep ? 'membership-deep' : 'membership', target: text, visibility };
    }

    /**
     * Visibility keyword on an importRule (`public`/`private`/`protected import ...`).
     * Defaults to 'private', the standard's default for imports (§7.5.3) -- unlike
     * plain member declarations, which default to 'public'.
     */
    private extractImportVisibility(importRuleCtx: ParserRuleContext): 'public' | 'private' | 'protected' {
        for (let i = 0; i < importRuleCtx.getChildCount(); i++) {
            const child = importRuleCtx.getChild(i);
            if (child instanceof ParserRuleContext && child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_visibilityIndicator)) {
                const text = child.getText();
                if (text === 'public' || text === 'private' || text === 'protected') return text;
            }
        }
        return 'private';
    }

    /**
     * Whether `ctx` or any descendant (depth-limited) is of the given rule index.
     */
    private containsRule(ctx: ParserRuleContext, ruleIndex: number, depth = 0): boolean {
        return this.findRule(ctx, ruleIndex, depth) !== undefined;
    }

    /**
     * First descendant of `ctx` (or `ctx` itself) of the given rule index, depth-limited.
     */
    private findRule(ctx: ParserRuleContext, ruleIndex: number, depth = 0): ParserRuleContext | undefined {
        if (ctx.ruleIndex === ruleIndex) return ctx;
        if (depth > MAX_RULE_SEARCH_DEPTH) return undefined;
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof ParserRuleContext) {
                const found = this.findRule(child, ruleIndex, depth + 1);
                if (found) return found;
            }
        }
        return undefined;
    }

    /**
     * Parse a filtered import (§7.5.4: `import Owner::Target[filterExpr];`),
     * the grammar's `filterPackage` alternative of `namespaceImport`. Its
     * target/kind come from the same membership/namespace-shallow logic as a
     * plain import; one or more `[filterExpr]` brackets are AND'd together
     * into a single `ImportTarget.filter`.
     */
    private parseFilteredImport(
        filterPackageCtx: ParserRuleContext,
        visibility: 'public' | 'private' | 'protected',
    ): ImportTarget | undefined {
        let importDeclCtx: ParserRuleContext | undefined;
        const filterExprs: FilterExpr[] = [];
        for (let i = 0; i < filterPackageCtx.getChildCount(); i++) {
            const child = filterPackageCtx.getChild(i);
            if (!(child instanceof ParserRuleContext)) continue;
            if (child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_filterPackageImportDeclaration)) {
                importDeclCtx = child;
            } else if (child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_filterPackageMember)) {
                const exprCtx = this.findRule(child, this.language.grammar.kermlRule(KerMLParser.RULE_ownedExpression));
                if (exprCtx) filterExprs.push(this.parseFilterExpression(exprCtx));
            }
        }
        if (!importDeclCtx) return undefined;

        const isNamespaceImport = this.containsRule(importDeclCtx, this.language.grammar.kermlRule(KerMLParser.RULE_namespaceImportDirect));
        let text = this.extractFullExposeText(importDeclCtx);
        if (!text) return undefined;

        const deep = text.endsWith('::**');
        if (deep) text = text.slice(0, -'::**'.length);

        const filter = filterExprs.length === 0
            ? undefined
            : filterExprs.reduce((left, right) => ({ kind: 'and', left, right }));

        if (isNamespaceImport) {
            const owner = text.endsWith('::*') ? text.slice(0, -'::*'.length) : text;
            return { kind: deep ? 'namespace-deep' : 'namespace-shallow', target: owner, visibility, filter };
        }
        return { kind: deep ? 'membership-deep' : 'membership', target: text, visibility, filter };
    }

    /**
     * Parse a `filter`/filtered-import boolean expression (§7.5.4) into a
     * FilterExpr, from an `ownedExpression` parse tree. Only the metadata
     * classification-test subset (`@Name`, `and`/`or`/`not`, simple
     * parenthesization) is modeled -- anything else (attribute-value
     * comparisons, etc.) parses to 'unsupported', which evaluates as passing.
     */
    private parseFilterExpression(ctx: ParserRuleContext): FilterExpr {
        const g = this.language.grammar;
        if (ctx.ruleIndex !== g.kermlRule(KerMLParser.RULE_ownedExpression)) return { kind: 'unsupported' };
        const expr = ctx;
        const children = g.children(expr, g.kermlRule(KerMLParser.RULE_ownedExpression));

        if (g.token(expr, g.kermlToken(KerMLLexer.AND)) && children.length === 2) {
            return { kind: 'and', left: this.parseFilterExpression(children[0]), right: this.parseFilterExpression(children[1]) };
        }
        if (g.token(expr, g.kermlToken(KerMLLexer.OR)) && children.length === 2) {
            return { kind: 'or', left: this.parseFilterExpression(children[0]), right: this.parseFilterExpression(children[1]) };
        }
        if (g.token(expr, g.kermlToken(KerMLLexer.NOT)) && children.length === 1) {
            return { kind: 'not', expr: this.parseFilterExpression(children[0]) };
        }
        const typeReference = g.child(expr, g.kermlRule(KerMLParser.RULE_typeReference));
        if (g.token(expr, g.kermlToken(KerMLLexer.AT_SIGN)) && typeReference && children.length === 0) {
            const qualifiedName = this.extractFullExposeText(typeReference);
            if (qualifiedName) {
                const simpleName = qualifiedName.includes('::') ? qualifiedName.split('::').pop()! : qualifiedName;
                return { kind: 'metadata', name: simpleName };
            }
        }
        // Parenthesized grouping: baseExpression -> LPAREN sequenceExpressionList RPAREN
        // with exactly one element, e.g. "(@Approval and @Deprecated)".
        const base = g.child(g.child(expr, g.kermlRule(KerMLParser.RULE_primaryExpression)), g.kermlRule(KerMLParser.RULE_baseExpression));
        if (base) {
            const seqList = this.findRule(base, this.language.grammar.kermlRule(KerMLParser.RULE_sequenceExpressionList), 1);
            if (seqList && seqList.getChildCount() === 1) {
                const inner = seqList.getChild(0);
                if (inner instanceof ParserRuleContext) return this.parseFilterExpression(inner);
            }
        }
        return { kind: 'unsupported' };
    }

    /**
     * Package-level `filter <expr>;` conditions (§7.5.4), applying to every
     * import of the package. Like imports, these are direct children of
     * packageBody, not nested arbitrarily.
     */
    private extractPackageFilterConditions(ctx: ParserRuleContext): FilterExpr[] {
        const results: FilterExpr[] = [];
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (!(child instanceof ParserRuleContext) || child.ruleIndex !== this.language.grammar.kermlRule(KerMLParser.RULE_packageBody)) continue;
            for (let j = 0; j < child.getChildCount(); j++) {
                const bodyItem = child.getChild(j);
                if (!(bodyItem instanceof ParserRuleContext)) continue;
                // KerML's package body has its filters as items of their own (KerML 8.2.5.13),
                // SysML's within its package body elements (SysML 8.2.2.5.1).
                const members = bodyItem.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_elementFilterMember) ? [bodyItem]
                    : NAMESPACE_BODY_ITEM_RULES.has(this.language.grammar, bodyItem.ruleIndex) ? Array.from({ length: bodyItem.getChildCount() }, (_, k) => bodyItem.getChild(k))
                    : [];
                for (const maybeFilterMember of members) {
                    if (maybeFilterMember instanceof ParserRuleContext && maybeFilterMember.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_elementFilterMember)) {
                        const exprCtx = this.findRule(maybeFilterMember, this.language.grammar.kermlRule(KerMLParser.RULE_ownedExpression));
                        if (exprCtx) results.push(this.parseFilterExpression(exprCtx));
                    }
                }
            }
        }
        return results;
    }

    /**
     * Extract expose target qualified names from a view body.
     * Walks viewBody/viewDefinitionBody children to find expose rules,
     * then extracts the qualified name from membershipExpose or namespaceExpose.
     */
    private extractExposeTargets(ctx: ParserRuleContext): string[] {
        const targets: string[] = [];
        this.collectExposeTargets(ctx, targets, 0);
        return targets;
    }

    private collectExposeTargets(ctx: ParserRuleContext, targets: string[], depth: number): void {
        if (depth > 6) return;
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (!(child instanceof ParserRuleContext)) continue;
            const ri = child.ruleIndex;
            if (ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_expose)) {
                // Extract the qualified name(s) from the expose's child
                // expose → EXPOSE (membershipExpose | namespaceExpose) relationshipBody
                const target = this.extractExposeQualifiedName(child);
                if (target) targets.push(target);
            } else if (
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewBody) ||
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewBodyItem) ||
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewDefinitionBody) ||
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewDefinitionBodyItem)
            ) {
                this.collectExposeTargets(child, targets, depth + 1);
            }
        }
    }

    /**
     * Extract the qualified name from an expose rule.
     * Handles both membershipExpose (single name, optionally ::**)
     * and namespaceExpose (name::* or name::**).
     */
    private extractExposeQualifiedName(exposeCtx: ParserRuleContext): string | undefined {
        for (let i = 0; i < exposeCtx.getChildCount(); i++) {
            const child = exposeCtx.getChild(i);
            if (!(child instanceof ParserRuleContext)) continue;
            const ri = child.ruleIndex;
            if (ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_membershipExpose) ||
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_namespaceExpose)) {
                // Both wrap membershipImport/namespaceImport which contain qualifiedName
                // Collect all terminal text to preserve ::, *, ** tokens
                return this.extractFullExposeText(child);
            }
        }
        return undefined;
    }

    /**
     * Extract the full text of an expose target including :: and wildcard tokens.
     * Returns e.g. "Vehicle::engine", "Pkg::*", "Pkg::**"
     */
    private extractFullExposeText(ctx: ParserRuleContext): string | undefined {
        const parts: string[] = [];
        this.collectExposeText(ctx, parts);
        return parts.length > 0 ? parts.join('') : undefined;
    }

    private collectExposeText(ctx: ParserRuleContext, parts: string[]): void {
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof TerminalNode) {
                const text = child.symbol.text;
                if (text) parts.push(child.symbol.type === this.language.grammar.kermlToken(KerMLLexer.STRING)
                    ? joinQualifiedName([decodeName(text)]) : text);
            } else if (child instanceof ParserRuleContext) {
                this.collectExposeText(child, parts);
            }
        }
    }

    /**
     * Extract element filter expressions from a view body.
     * Looks for elementFilterMember rules containing `filter @ QualifiedName`.
     */
    private extractViewFilters(ctx: ParserRuleContext): string[] {
        const filters: string[] = [];
        this.collectViewFilters(ctx, filters, 0);
        return filters;
    }

    private collectViewFilters(ctx: ParserRuleContext, filters: string[], depth: number): void {
        if (depth > 6) return;
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (!(child instanceof ParserRuleContext)) continue;
            const ri = child.ruleIndex;
            if (ri === this.language.grammar.kermlRule(KerMLParser.RULE_elementFilterMember)) {
                // elementFilterMember → memberPrefix FILTER ownedExpression SEMI
                // Extract the expression text (e.g., "@ SysML::PartUsage")
                const text = this.extractFullExposeText(child);
                if (text) {
                    // Clean up: remove 'filter' keyword prefix and semicolons
                    const cleaned = text.replace(/^filter/i, '').replace(/;$/g, '').trim();
                    if (cleaned) filters.push(cleaned);
                }
            } else if (
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewBody) ||
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewBodyItem) ||
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewDefinitionBody) ||
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewDefinitionBodyItem) ||
                ri === this.language.grammar.kermlRule(KerMLParser.RULE_packageBody) ||
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_packageBodyElement)
            ) {
                this.collectViewFilters(child, filters, depth + 1);
            }
        }
    }

    /**
     * A view's rendering (8.3.26.10 `referencedRendering`), from the first
     * `render` member of its body: the rendering it names, as the reference is
     * written, or the rendering usage it declares, by its name or short name.
     * An anonymous declared one is the view's own rendering, with no name to
     * report: `''`, which keeps the view from inheriting one
     * (`inheritViewProperties`) and which `sysml/model` omits.
     */
    private extractViewRendering(ctx: ParserRuleContext): string | undefined {
        return this.findViewRendering(ctx, 0);
    }

    private findViewRendering(ctx: ParserRuleContext, depth: number): string | undefined {
        if (depth > 6) return undefined;
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (!(child instanceof ParserRuleContext)) continue;
            const ri = child.ruleIndex;
            if (ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewRenderingMember)) {
                const usage = this.childRule(child, this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewRenderingUsage));
                if (!usage) continue;
                const reference = this.childRule(usage, this.language.grammar.kermlRule(KerMLParser.RULE_ownedReferenceSubsetting));
                if (reference) return this.specializationTarget(reference)?.target;
                const identification = this.ownIdentification(usage);
                const name = identification?.name ?? identification?.shortName;
                return name ? escapedName(name, this.language.reservedKeywords) : '';
            } else if (
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewBody) ||
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewBodyItem) ||
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewDefinitionBody) ||
                ri === this.language.grammar.sysmlRule(SysMLv2Parser.RULE_viewDefinitionBodyItem)
            ) {
                const found = this.findViewRendering(child, depth + 1);
                if (found !== undefined) return found;
            }
        }
        return undefined;
    }

    /**
     * Extract all text content from a subtree (concatenate terminal nodes).
     */
    private extractTextFromSubtree(ctx: ParserRuleContext): string | undefined {
        if (ctx.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_name)) return decodeName(ctx.getText());
        const parts: string[] = [];
        for (let i = 0; i < ctx.getChildCount(); i++) {
            const child = ctx.getChild(i);
            if (child instanceof TerminalNode) {
                const text = child.symbol.text;
                if (text && this.isNameTerminal(child)) {
                    parts.push(joinQualifiedName([this.unquoteName(text)]));
                }
            } else if (child instanceof ParserRuleContext) {
                const sub = this.extractTextFromSubtree(child);
                if (sub) parts.push(child.ruleIndex === this.language.grammar.kermlRule(KerMLParser.RULE_name)
                    ? joinQualifiedName([sub]) : sub);
            }
        }
        return parts.length > 0 ? parts.join('::') : undefined;
    }
}

/** The properties a view declares or inherits (SysML 7.26.2). */
type ViewProperties = Pick<SysMLSymbol, 'viewFilters' | 'viewRendering' | 'exposeTargets'>;

/** Whether `symbol` is a view definition or usage (SysML 7.26.2). */
function isView(symbol: SysMLSymbol): boolean {
    return symbol.kind === SysMLElementKind.ViewUsage || symbol.kind === SysMLElementKind.ViewDef;
}

/** The view properties `symbol` has now. */
function viewPropertiesOf(symbol: SysMLSymbol): ViewProperties {
    return { viewFilters: symbol.viewFilters, viewRendering: symbol.viewRendering, exposeTargets: symbol.exposeTargets };
}
