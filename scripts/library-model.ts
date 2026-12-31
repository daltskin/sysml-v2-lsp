#!/usr/bin/env npx tsx
/**
 * Build the standard library's model (`sysml.library/.sysml-library-model.json`, schema in
 * `server/src/library/standardLibraryModel.ts`) from the release's XMI files.
 *
 * The XMI is the library's normative machine-readable form (KerML 9.1): every element has its standard
 * `elementId`, and every relationship names its target by `elementId`, as the reference implementation that
 * wrote the release resolved it. The model keeps the elements a name can resolve to, those the textual library
 * declares, unnamed ones included, and the owners of either: an element with an effective name or short name or a
 * declaration, or with such an element below it, and the aliases. It leaves out what is neither: comments and
 * documentation (kept as their owner's documentation), multiplicities, literals and expressions, feature values and
 * result expressions, and the features standing for feature chains (kept as their relationship's `chain`). An element
 * declared below one of these, such as a parameter of an expression body, has as its owner the nearest element kept,
 * which does not have it as a member: no name resolves to it there. This resolves no name.
 *
 * What the XMI does not record is derived: an effective name, by following naming features by ID (KerML
 * 8.3.3.3.4, SysML 8.3.6.4, 8.3.17.14); and each element's position, from the textual library, parsed
 * with the server's parser, each declaration matched to its element by structure (`libraryDeclarations.ts`), as the
 * textual library has no IDs. An element without a declaration of its own there has no position, only its document.
 *
 * The model is checked against the XMI itself (`checkLibraryModel`): every element of the XMI with a declared name
 * or short name, and every alias, is in the model with the XMI's ID, name, short name, kind and owner, unless the
 * model leaves its kind out. Any XMI construct the reader or the generator does not handle stops it, named.
 *
 * `update-library.ts` builds the model of each new release, from the XMI it has downloaded. On its own, it
 * builds the model again for the library as it is, after a change of the model's schema or of the parser.
 *
 * Usage (`make library-model`):
 *   npx tsx scripts/library-model.ts [<xmi-dir>] [--keep-cache]
 *       <xmi-dir>      the release's `sysml.library.xmi/`; default: that of the release the library records,
 *                      downloaded into `.sysml-library-cache/`, which is removed after a build that worked
 *                      unless --keep-cache is given
 */
import { readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    STANDARD_LIBRARY_MODEL_FILE, STANDARD_LIBRARY_MODEL_VERSION,
    type StandardLibraryModel, type StandardLibraryModelElement, type StandardLibraryModelImport, type StandardLibraryModelRelationship, type StandardLibraryRange, type StandardLibraryRelationshipKind,
} from '../server/src/library/standardLibraryModel.js';
import { elementKindOf } from '../server/src/library/standardLibraryElementKinds.js';
import { loadDFASnapshots } from '../server/src/parser/dfaLoader.js';
import type { SysMLSymbol } from '../server/src/symbols/sysmlElements.js';
import { splitQualifiedName, unquoteName } from '../server/src/utils/identUtils.js';
import { matchDeclarations } from './libraryDeclarations.js';
import { libraryElementIds, libraryFileOf } from './libraryElementIds.js';
import { downloadRelease, recordedRelease, withCache } from './libraryRelease.js';
import { nodesOf, readXmi, referencesOf, type XmiNode } from './xmiReader.js';

/** An XMI file or a document of the textual library: its path, relative to its directory, and its text. */
export interface SourceFile {
    path: string;
    content: string;
}

/** The memberships that own an element the model can keep (KerML 8.3.2.4, 8.3.3; SysML 8.3), by metaclass. */
const OWNING_MEMBERSHIPS = new Set([
    'OwningMembership', 'FeatureMembership', 'ParameterMembership', 'ReturnParameterMembership', 'EndFeatureMembership',
    'SubjectMembership', 'ObjectiveMembership', 'VariantMembership', 'TransitionFeatureMembership', 'RequirementConstraintMembership',
    'StateSubactionMembership', 'ActorMembership', 'StakeholderMembership', 'FramedConcernMembership', 'RequirementVerificationMembership',
    'ViewRenderingMembership', 'ElementFilterMembership', 'ConjugatedPortDefinitionMembership',
]);

/** The relationships owning elements the model leaves out, with everything below them: values and result expressions. */
const LEFT_OUT_RELATIONSHIPS = new Set(['FeatureValue', 'ResultExpressionMembership']);

/** The other relationships an element may own, which the model either records below or does not need. */
const OTHER_RELATIONSHIPS = new Set([
    'Membership', 'MembershipImport', 'NamespaceImport',
    'FeatureTyping', 'ConjugatedPortTyping', 'Subclassification', 'Specialization', 'Subsetting', 'Redefinition', 'ReferenceSubsetting',
    'CrossSubsetting', 'PortConjugation', 'Conjugation',
    'FeatureChaining', 'Disjoining', 'Intersecting', 'Unioning', 'Differencing', 'FeatureInverting', 'TypeFeaturing', 'Featuring', 'Annotation',
]);

/**
 * Whether the model leaves out an element of metaclass `metaclass`, with everything below it: comments and
 * documentation, literals and expressions other than the declared ones (`expr`, `bool`, `inv`), and
 * multiplicities unless `named` (`multiplicity exactlyOne [1..1]`, which a name resolves to).
 */
function isLeftOut(metaclass: string, named = false): boolean {
    return ['Comment', 'Documentation', 'TextualRepresentation', 'MetadataFeature', 'MetadataUsage'].includes(metaclass)
        || (!named && (metaclass === 'Multiplicity' || metaclass === 'MultiplicityRange'))
        || metaclass.startsWith('Literal')
        || (metaclass.endsWith('Expression') && metaclass !== 'Expression' && metaclass !== 'BooleanExpression');
}

/** Whether XMI element `node` has a declared name or short name. */
function isDeclaredNamed(node: XmiNode): boolean {
    return node.attributes.has('declaredName') || node.attributes.has('declaredShortName');
}

/** Each specialization the model records: its kind, and the reference naming its general, by metaclass (KerML 8.3.3; SysML 8.3.12.2). */
const SPECIALIZATIONS: Record<string, { kind: StandardLibraryRelationshipKind; general: string; specific: string }> = {
    FeatureTyping: { kind: 'typing', general: 'type', specific: 'typedFeature' },
    ConjugatedPortTyping: { kind: 'typing', general: 'conjugatedPortDefinition', specific: 'typedFeature' },
    Subclassification: { kind: 'specializes', general: 'superclassifier', specific: 'subclassifier' },
    Specialization: { kind: 'specializes', general: 'general', specific: 'specific' },
    Subsetting: { kind: 'subsetting', general: 'subsettedFeature', specific: 'subsettingFeature' },
    Redefinition: { kind: 'redefinition', general: 'redefinedFeature', specific: 'redefiningFeature' },
    ReferenceSubsetting: { kind: 'referenceSubsetting', general: 'referencedFeature', specific: 'referencingFeature' },
    CrossSubsetting: { kind: 'crossSubsetting', general: 'crossedFeature', specific: 'crossingFeature' },
    PortConjugation: { kind: 'conjugation', general: 'originalPortDefinition', specific: 'conjugatedType' },
};

/** The element properties the model keeps, as the XMI writes them (a value other than its default). */
const PROPERTIES = [
    'isAbstract', 'isSufficient', 'isComposite', 'isPortion', 'isEnd', 'isDerived', 'isConstant', 'isVariable',
    'isOrdered', 'isUnique', 'isStandard', 'isVariation', 'isIndividual', 'direction', 'kind',
];

/** The metaclass of an XMI element: its `xsi:type`, or for the root its tag (`sysml:Namespace`). */
function metaclassOf(node: XmiNode): string {
    return (node.attributes.get('xsi:type') ?? node.tag).replace(/^sysml:/, '');
}

/** What `buildLibraryModel` gives: the model, and what it found, for the report. */
export interface LibraryModelBuild {
    model: StandardLibraryModel;
    /** Counts of what was kept, matched and checked. */
    counts: Record<string, number>;
}

/**
 * Build the standard library's model from the XMI files `xmiFiles` of release `release` and the documents
 * `libraryFiles` of its textual library, checked against the element ID list `ids`. Throws, naming what it
 * found, when the XMI has a construct it does not handle, a reference to no element, or an element the check fails.
 */
export function buildLibraryModel(xmiFiles: readonly SourceFile[], libraryFiles: readonly SourceFile[], release: string): LibraryModelBuild {
    const problems = new Set<string>();
    const counts: Record<string, number> = {};
    const count = (key: string, by = 1) => { counts[key] = (counts[key] ?? 0) + by; };

    // Every XMI element with an `elementId`, of every file, by ID: elements and relationships.
    const roots = [...xmiFiles].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
        .map(file => ({ file, root: readXmi(file.content, file.path) }));
    const byId = new Map<string, XmiNode>();
    const fileOfNode = new Map<XmiNode, string>();
    for (const { file, root } of roots) {
        fileOfNode.set(root, file.path);
        for (const node of nodesOf(root)) {
            const id = node.attributes.get('elementId');
            if (id === undefined) continue;
            if (byId.has(id)) problems.add(`${file.path}: the elementId ${id} is used twice`);
            byId.set(id, node);
        }
    }
    const idOf = (node: XmiNode): string => node.attributes.get('elementId')!;
    const fileOf = (node: XmiNode): string => {
        let top = node;
        while (top.parent) top = top.parent;
        return fileOfNode.get(top)!;
    };
    const resolveId = (id: string, where: XmiNode): XmiNode | undefined => {
        const node = byId.get(id);
        if (!node) problems.add(`${fileOf(where)}:${where.line}: a reference to ${id}, which no XMI file has`);
        return node;
    };

    // The element each owning membership owns, and each owned element's membership.
    const ownedElementOf = (membership: XmiNode): XmiNode | undefined => membership.children.find(child => child.tag === 'ownedRelatedElement');
    /** The elements owned through the memberships of `node`, with their memberships, in order; unknown relationships reported. */
    const ownedThroughMemberships = (node: XmiNode): { membership: XmiNode; element: XmiNode }[] => {
        const owned: { membership: XmiNode; element: XmiNode }[] = [];
        for (const relationship of node.children) {
            if (relationship.tag !== 'ownedRelationship') continue;
            const metaclass = metaclassOf(relationship);
            if (OWNING_MEMBERSHIPS.has(metaclass)) {
                const element = ownedElementOf(relationship);
                if (element) owned.push({ membership: relationship, element });
            } else if (!LEFT_OUT_RELATIONSHIPS.has(metaclass) && !OTHER_RELATIONSHIPS.has(metaclass)) {
                problems.add(`${fileOf(relationship)}:${relationship.line}: a relationship ${metaclass} the generator does not handle`);
            }
        }
        return owned;
    };

    // Effective names (KerML 8.3.3.3.4 `effectiveName`, `namingFeature`; SysML 8.3.6.4, 8.3.17.14).
    const namingFeatureOf = (feature: XmiNode): XmiNode | undefined => {
        const owned = (metaclass: string) => feature.children.find(child => child.tag === 'ownedRelationship' && metaclassOf(child) === metaclass);
        const membership = feature.parent;
        // A variant is named by its referenced feature (SysML 8.3.6.4), as a perform action usage by its performed action (8.3.17.14).
        if ((membership && metaclassOf(membership) === 'VariantMembership') || metaclassOf(feature) === 'PerformActionUsage') {
            const reference = owned('ReferenceSubsetting');
            const [id] = reference ? referencesOf(reference, 'referencedFeature') : [];
            if (id !== undefined) return byId.get(id);
            if (metaclassOf(feature) !== 'PerformActionUsage') return undefined;
        }
        const redefinition = owned('Redefinition');
        const [id] = redefinition ? referencesOf(redefinition, 'redefinedFeature') : [];
        return id === undefined ? undefined : byId.get(id);
    };
    const effective = new Map<XmiNode, { name?: string; shortName?: string }>();
    const effectiveNamesOf = (node: XmiNode, visiting = new Set<XmiNode>()): { name?: string; shortName?: string } => {
        const known = effective.get(node);
        if (known) return known;
        const declaredName = node.attributes.get('declaredName');
        const declaredShortName = node.attributes.get('declaredShortName');
        let names: { name?: string; shortName?: string } = {};
        if (declaredName !== undefined || declaredShortName !== undefined) names = { name: declaredName, shortName: declaredShortName };
        else if (metaclassOf(node) === 'ConjugatedPortDefinition' && !visiting.has(node)) {
            // SysML 8.3.12.2 `effectiveName()`: `~` and the name of the original port definition, through its port conjugation.
            visiting.add(node);
            const conjugation = node.children.find(child => child.tag === 'ownedRelationship' && metaclassOf(child) === 'PortConjugation');
            const [id] = conjugation ? referencesOf(conjugation, 'originalPortDefinition') : [];
            const original = id === undefined ? undefined : byId.get(id);
            const originalName = original && effectiveNamesOf(original, visiting).name;
            if (originalName !== undefined) names = { name: `~${originalName}` };
        } else if (!visiting.has(node)) {
            visiting.add(node);
            const naming = namingFeatureOf(node);
            if (naming) names = effectiveNamesOf(naming, visiting);
        }
        effective.set(node, names);
        return names;
    };

    const isAlias = (relationship: XmiNode) => metaclassOf(relationship) === 'Membership'
        && (relationship.attributes.has('memberName') || relationship.attributes.has('memberShortName'));

    // The declaration of each element that has one in the textual library.
    const declarationOf = new Map<XmiNode, SysMLSymbol>();
    const contentOf = new Map(libraryFiles.map(file => [file.path.split(sep).join('/'), file.content]));
    for (const { file, root } of roots) {
        const path = libraryFileOf(file.path);
        const content = contentOf.get(path);
        if (content === undefined) continue;
        const { declarationOf: matched, unmatched } = matchDeclarations(path, content, root, {
            metaclassOf: node => isAlias(node) ? 'Alias' : metaclassOf(node),
            nameOf: node => {
                if (isAlias(node)) return node.attributes.get('memberName') ?? node.attributes.get('memberShortName');
                const { name, shortName } = effectiveNamesOf(node);
                return name ?? shortName;
            },
            ownsElement: relationship => OWNING_MEMBERSHIPS.has(metaclassOf(relationship)) || LEFT_OUT_RELATIONSHIPS.has(metaclassOf(relationship)),
            isTransparent: node => LEFT_OUT_RELATIONSHIPS.has(metaclassOf(node)) || isLeftOut(metaclassOf(node), isDeclaredNamed(node)),
        });
        for (const [node, declaration] of matched) declarationOf.set(node, declaration);
        if (unmatched.length > 0) count('declarations without an element found (left out)', unmatched.length);
    }
    /** The topmost declared elements below `node`, which the model leaves out, in document order. */
    const declaredBelow = (node: XmiNode): XmiNode[] => {
        const found: XmiNode[] = [];
        const pending = [...node.children].reverse();
        for (let current = pending.pop(); current; current = pending.pop()) {
            if (declarationOf.has(current)) found.push(current);
            else pending.push(...[...current.children].reverse());
        }
        return found;
    };

    // The elements kept: named ones, declared ones, aliases, and the owners of any.
    const keptBelow = new Map<XmiNode, boolean>();
    const keeps = (element: XmiNode): boolean => {
        const known = keptBelow.get(element);
        if (known !== undefined) return known;
        let kept = false;
        if (!isLeftOut(metaclassOf(element), isDeclaredNamed(element))) {
            const { name, shortName } = effectiveNamesOf(element);
            kept = name !== undefined || shortName !== undefined || declarationOf.has(element)
                || element.children.some(child => child.tag === 'ownedRelationship' && isAlias(child));
            for (const { membership, element: owned } of ownedThroughMemberships(element)) {
                if (!LEFT_OUT_RELATIONSHIPS.has(metaclassOf(membership)) && keeps(owned)) kept = true;
            }
        }
        keptBelow.set(element, kept);
        return kept;
    };

    /**
     * For `feature`, the general or specific of `relationship`: when it stands for a feature chain
     * written in the relationship (KerML 7.3.4.6), the relationship's own related element, its chained
     * features' IDs; none for any other feature. A declared feature with chainings of its own
     * (`feature self chains things.that`) is an element of its own, the relationship's target.
     */
    const chainOf = (feature: XmiNode, relationship: XmiNode): string[] | undefined => {
        if (feature.parent !== relationship) return undefined;
        const chainings = feature.children.filter(child => child.tag === 'ownedRelationship' && metaclassOf(child) === 'FeatureChaining');
        if (chainings.length === 0) return undefined;
        return chainings.flatMap(chaining => referencesOf(chaining, 'chainingFeature'));
    };
    /** The specialization `relationship` records, with its general by ID; none for another relationship. */
    const specializationOf = (relationship: XmiNode, standalone: boolean): StandardLibraryModelRelationship | undefined => {
        const rule = SPECIALIZATIONS[metaclassOf(relationship)];
        if (!rule) return undefined;
        const [generalId] = referencesOf(relationship, rule.general);
        const general = generalId === undefined ? undefined : resolveId(generalId, relationship);
        if (!general) {
            if (generalId === undefined) problems.add(`${fileOf(relationship)}:${relationship.line}: a ${metaclassOf(relationship)} without its ${rule.general}`);
            return undefined;
        }
        const chain = chainOf(general, relationship);
        const recorded: StandardLibraryModelRelationship = { id: idOf(relationship), kind: rule.kind, target: chain ? chain[chain.length - 1] : generalId! };
        if (chain) recorded.chain = chain;
        if (standalone) {
            const [specificId] = referencesOf(relationship, rule.specific);
            const specific = specificId === undefined ? undefined : resolveId(specificId, relationship);
            if (!specific) {
                problems.add(`${fileOf(relationship)}:${relationship.line}: a ${metaclassOf(relationship)} declared on its own without its ${rule.specific}`);
                return undefined;
            }
            const specificChain = chainOf(specific, relationship);
            if (specificChain) recorded.specificChain = specificChain;
            else recorded.specific = specificId;
        }
        return recorded;
    };
    /** The import `relationship` records, with its target by ID; none for another relationship. */
    const importOf = (relationship: XmiNode): StandardLibraryModelImport | undefined => {
        const metaclass = metaclassOf(relationship);
        if (metaclass !== 'MembershipImport' && metaclass !== 'NamespaceImport') return undefined;
        if (relationship.children.some(child => child.tag === 'ownedRelatedElement')) {
            problems.add(`${fileOf(relationship)}:${relationship.line}: a filtered import, which the generator does not handle`);
            return undefined;
        }
        const recursive = relationship.attributes.get('isRecursive') === 'true';
        const visibility = (relationship.attributes.get('visibility') ?? 'private') as StandardLibraryModelImport['visibility'];
        if (metaclass === 'NamespaceImport') {
            const [namespaceId] = referencesOf(relationship, 'importedNamespace');
            if (namespaceId === undefined || !resolveId(namespaceId, relationship)) return undefined;
            return { id: idOf(relationship), kind: recursive ? 'namespace-deep' : 'namespace-shallow', target: namespaceId, visibility };
        }
        const [membershipId] = referencesOf(relationship, 'importedMembership');
        const membership = membershipId === undefined ? undefined : resolveId(membershipId, relationship);
        if (!membership) return undefined;
        // The element imported: an alias is imported as itself; another membership as the element it owns or is for.
        const imported = isAlias(membership) ? membershipId!
            : OWNING_MEMBERSHIPS.has(metaclassOf(membership)) ? ownedElementOf(membership)?.attributes.get('elementId')
            : referencesOf(membership, 'memberElement')[0];
        if (imported === undefined) {
            problems.add(`${fileOf(relationship)}:${relationship.line}: an import of a membership with no element`);
            return undefined;
        }
        return { id: idOf(relationship), kind: recursive ? 'membership-deep' : 'membership', target: imported, visibility };
    };

    // Walk the kept elements of each file, owners first, in document order.
    const elements: StandardLibraryModelElement[] = [];
    const recorded = new Map<string, StandardLibraryModelElement>();
    const files = libraryFiles.map(file => file.path.split(sep).join('/')).sort();
    const fileIndex = new Map(files.map((path, index) => [path, index]));
    const unknownMetaclasses = new Map<string, number>();
    const record = (element: StandardLibraryModelElement): void => {
        if (recorded.has(element.id)) problems.add(`the element ${element.id} is reached twice`);
        recorded.set(element.id, element);
        elements.push(element);
    };
    const visit = (node: XmiNode, membership: XmiNode | undefined, ownerId: string | undefined, file: number | undefined): void => {
        const metaclass = metaclassOf(node);
        if (!elementKindOf(metaclass)) unknownMetaclasses.set(metaclass, (unknownMetaclasses.get(metaclass) ?? 0) + 1);
        const { name, shortName } = effectiveNamesOf(node);
        const element: StandardLibraryModelElement = { id: idOf(node), metaclass };
        const membershipMetaclass = membership && metaclassOf(membership);
        if (membershipMetaclass && membershipMetaclass !== 'OwningMembership' && membershipMetaclass !== 'FeatureMembership') element.membership = membershipMetaclass;
        if (name !== undefined) element.name = name;
        if (shortName !== undefined) element.shortName = shortName;
        if (ownerId !== undefined) element.owner = ownerId;
        const visibility = membership?.attributes.get('visibility');
        if (visibility === 'private' || visibility === 'protected') element.visibility = visibility;
        const properties: Record<string, string | boolean> = {};
        for (const property of PROPERTIES) {
            const value = node.attributes.get(property) ?? (property === 'kind' ? membership?.attributes.get('kind') : undefined);
            if (value !== undefined) properties[property] = value === 'true' ? true : value === 'false' ? false : value;
        }
        if (Object.keys(properties).length > 0) element.properties = properties;
        if (file !== undefined) element.file = file;
        record(element);

        const documentation: string[] = [];
        const members: string[] = [];
        const relationships: StandardLibraryModelRelationship[] = [];
        const imports: StandardLibraryModelImport[] = [];
        const owned: { membership: XmiNode; element: XmiNode }[] = [];
        /** The declared elements below `leftOut`, owned by this element but not its members. */
        const ownDeclaredBelow = (leftOut: XmiNode): void => {
            for (const declared of declaredBelow(leftOut)) owned.push({ membership: declared.parent!, element: declared });
        };
        for (const relationship of node.children) {
            if (relationship.tag !== 'ownedRelationship') continue;
            const relationshipMetaclass = metaclassOf(relationship);
            const ownedElement = ownedElementOf(relationship);
            if (OWNING_MEMBERSHIPS.has(relationshipMetaclass) && ownedElement) {
                const ownedMetaclass = metaclassOf(ownedElement);
                if (ownedMetaclass === 'Documentation') documentation.push(ownedElement.attributes.get('body') ?? '');
                else if (SPECIALIZATIONS[ownedMetaclass]) {
                    // A relationship declared on its own, a member of this namespace (KerML 8.2.4.1.2).
                    const standalone = specializationOf(ownedElement, true);
                    if (standalone) relationships.push(standalone);
                }
                if (keeps(ownedElement)) {
                    owned.push({ membership: relationship, element: ownedElement });
                    members.push(idOf(ownedElement));
                } else {
                    ownDeclaredBelow(ownedElement);
                }
                continue;
            }
            if (isAlias(relationship)) {
                const [targetId] = referencesOf(relationship, 'memberElement');
                if (targetId === undefined) problems.add(`${fileOf(relationship)}:${relationship.line}: an alias without its memberElement`);
                if (targetId === undefined || !resolveId(targetId, relationship)) continue;
                // Recorded after its owner, with the owned elements, in member order.
                owned.push({ membership: relationship, element: relationship });
                members.push(idOf(relationship));
                continue;
            }
            if (!OWNING_MEMBERSHIPS.has(relationshipMetaclass) && !LEFT_OUT_RELATIONSHIPS.has(relationshipMetaclass) && !OTHER_RELATIONSHIPS.has(relationshipMetaclass)) {
                problems.add(`${fileOf(relationship)}:${relationship.line}: a relationship ${relationshipMetaclass} the generator does not handle`);
                continue;
            }
            if (LEFT_OUT_RELATIONSHIPS.has(relationshipMetaclass)) ownDeclaredBelow(relationship);
            const specialization = specializationOf(relationship, false);
            if (specialization) relationships.push(specialization);
            const imported = importOf(relationship);
            if (imported) imports.push(imported);
        }
        if (documentation.length > 0) element.documentation = documentation.join('\n\n');
        if (members.length > 0) element.members = members;
        if (relationships.length > 0) element.relationships = relationships;
        if (imports.length > 0) element.imports = imports;
        for (const { membership: ownedMembership, element: ownedNode } of owned) {
            if (ownedNode === ownedMembership) {
                // An alias: recorded here, after its owner, in member order.
                const [targetId] = referencesOf(ownedMembership, 'memberElement');
                const alias: StandardLibraryModelElement = { id: idOf(ownedMembership), metaclass: 'Alias', owner: idOf(node), target: targetId! };
                const memberName = ownedMembership.attributes.get('memberName');
                const memberShortName = ownedMembership.attributes.get('memberShortName');
                if (memberName !== undefined) alias.name = memberName;
                if (memberShortName !== undefined) alias.shortName = memberShortName;
                const aliasVisibility = ownedMembership.attributes.get('visibility');
                if (aliasVisibility === 'private' || aliasVisibility === 'protected') alias.visibility = aliasVisibility;
                if (file !== undefined) alias.file = file;
                record(alias);
            } else {
                visit(ownedNode, ownedMembership, idOf(node), file);
            }
        }
    };
    for (const { file, root } of roots) {
        if (metaclassOf(root) !== 'Namespace') problems.add(`${file.path}: its root is a ${metaclassOf(root)}, not a root namespace`);
        const document = fileIndex.get(libraryFileOf(file.path));
        if (document === undefined) problems.add(`${file.path}: no document ${libraryFileOf(file.path)} in the textual library`);
        for (const { membership, element } of ownedThroughMemberships(root)) visit(element, membership, undefined, document);
    }
    for (const [metaclass, n] of unknownMetaclasses) problems.add(`${n} kept element(s) of the metaclass ${metaclass}, which the server has no element kind for`);

    // Every relationship's general an element of the model, or counted.
    for (const element of elements) {
        for (const relationship of element.relationships ?? []) {
            for (const id of [relationship.target, ...relationship.chain ?? [], ...relationship.specific ? [relationship.specific] : [], ...relationship.specificChain ?? []]) {
                if (!recorded.has(id)) count('relationship targets outside the model');
            }
        }
        for (const imported of element.imports ?? []) if (!recorded.has(imported.target)) count('import targets outside the model');
        if (element.target !== undefined && !recorded.has(element.target)) count('alias targets outside the model');
    }

    // Positions, from the textual library: each declared element's.
    const rangeOf = (r: SysMLSymbol['range']): StandardLibraryRange => [r.start.line, r.start.character, r.end.line, r.end.character];
    for (const element of elements) {
        const declaration = declarationOf.get(byId.get(element.id)!);
        if (declaration) {
            element.range = rangeOf(declaration.range);
            element.selectionRange = rangeOf(declaration.selectionRange);
            count('elements with a declaration');
        } else {
            // No other element's position: a declaration that is not the element's would put it in an outline twice.
            count('elements without a declaration (no position)');
        }
    }

    if (problems.size > 0) throw new Error(`the library model cannot be built (${problems.size} problems):\n  ${[...problems].slice(0, 40).join('\n  ')}`);
    count('elements', elements.length);
    const model: StandardLibraryModel = { version: STANDARD_LIBRARY_MODEL_VERSION, release, files, elements };
    for (const [key, n] of Object.entries(checkLibraryModel(model, xmiFiles))) count(key, n);
    return { model, counts };
}

/**
 * Check `model` against the XMI files `xmiFiles` it was built from, the library's normative form (KerML 9.1): every
 * element of the XMI with a declared name or short name, and every alias, is in the model with the XMI's ID, name,
 * short name, metaclass and owner, and an alias with its target, unless the model leaves its kind out or it is below
 * what the model leaves out. The expected elements are read from the XMI on their own (`libraryElementIds`), not from
 * the model's build. Gives the counts of the check; throws, naming each difference, when the model differs.
 */
export function checkLibraryModel(model: StandardLibraryModel, xmiFiles: readonly SourceFile[]): Record<string, number> {
    const problems = new Set<string>();
    const counts: Record<string, number> = {};
    const count = (key: string) => { counts[key] = (counts[key] ?? 0) + 1; };
    const recorded = new Map(model.elements.map(element => [element.id, element]));
    const byId = new Map<string, XmiNode>();
    for (const file of xmiFiles) {
        for (const node of nodesOf(readXmi(file.content, file.path))) {
            const id = node.attributes.get('elementId');
            if (id !== undefined) byId.set(id, node);
        }
    }
    /** Whether every element from the root down to `node` is one the model can keep. */
    const keepsAll = (node: XmiNode): boolean => {
        for (let current: XmiNode | undefined = node; current; current = current.parent) {
            if (current.tag === 'ownedRelationship' && LEFT_OUT_RELATIONSHIPS.has(metaclassOf(current))) return false;
            if (current.tag === 'ownedRelatedElement' && isLeftOut(metaclassOf(current), isDeclaredNamed(current))) return false;
        }
        return true;
    };
    const check = (id: string, what: string, expected: { name?: string; shortName?: string; kind?: string; ownerId?: string; targetId?: string }) => {
        const element = recorded.get(id);
        if (!element) {
            const node = byId.get(id);
            if (node && expected.kind !== undefined && isLeftOut(expected.kind, isDeclaredNamed(node))) count('XMI elements of a kind the model leaves out');
            else if (node && !keepsAll(node)) count('XMI elements below what the model leaves out');
            else problems.add(`${what} (${id}) is not in the model`);
            return;
        }
        if (expected.name !== undefined && element.name !== expected.name && element.shortName !== expected.name) problems.add(`${what}: the model names it ${element.name}`);
        if (expected.shortName !== undefined && element.shortName !== expected.shortName) problems.add(`${what}: the model's short name is ${element.shortName}`);
        if (expected.kind !== undefined && element.metaclass !== expected.kind) problems.add(`${what}: the model's metaclass is ${element.metaclass}, the XMI's ${expected.kind}`);
        if (expected.ownerId !== undefined && element.owner !== expected.ownerId) problems.add(`${what}: the model's owner is ${element.owner}, the XMI's ${expected.ownerId}`);
        if (expected.targetId !== undefined && element.target !== expected.targetId) problems.add(`${what}: the model's target is ${element.target}, the XMI's ${expected.targetId}`);
        count('XMI elements and aliases checked');
    };
    const { elements, aliases } = libraryElementIds(xmiFiles);
    for (const [qualifiedName, entry] of Object.entries(elements)) {
        const names = splitQualifiedName(qualifiedName).map(unquoteName);
        check(entry.elementId, qualifiedName, { name: names[names.length - 1], shortName: entry.shortName, kind: entry.kind, ownerId: entry.ownerId });
    }
    for (const [qualifiedName, entry] of Object.entries(aliases)) {
        check(entry.elementId, `the alias ${qualifiedName}`, { shortName: entry.shortName, ownerId: entry.ownerId, targetId: entry.targetId });
    }
    if (problems.size > 0) throw new Error(`the library model differs from the XMI (${problems.size} problems):\n  ${[...problems].slice(0, 40).join('\n  ')}`);
    return counts;
}

/** The files under `dir` with one of `extensions`, relative to it, in order. */
function filesUnder(dir: string, extensions: RegExp): SourceFile[] {
    return (readdirSync(dir, { recursive: true, withFileTypes: true }))
        .filter(entry => entry.isFile() && extensions.test(entry.name))
        .map(entry => relative(dir, join(entry.parentPath, entry.name)))
        .sort()
        .map(path => ({ path, content: readFileSync(join(dir, path), 'utf8') }));
}

/**
 * Build the model of the library in `libraryDir` from the XMI files in `xmiDir` (the `sysml.library.xmi/` of
 * release `release`, the library's) and write it to `.sysml-library-model.json` there. Gives the counts of the build.
 */
export function writeLibraryModel(xmiDir: string, libraryDir: string, release: string): Record<string, number> {
    loadDFASnapshots();
    const { model, counts } = buildLibraryModel(filesUnder(xmiDir, /\.(kermlx|sysmlx)$/), filesUnder(libraryDir, /\.(kerml|sysml)$/), release);
    const file = join(libraryDir, STANDARD_LIBRARY_MODEL_FILE);
    writeFileSync(`${file}.tmp`, `${JSON.stringify(model)}\n`);
    renameSync(`${file}.tmp`, file);
    return counts;
}

/** Build the model of release `release` from `xmiDir` into `libraryDir`, and report what was built. */
function build(xmiDir: string, libraryDir: string, release: string): void {
    const started = Date.now();
    const counts = writeLibraryModel(xmiDir, libraryDir, release);
    console.log(`Wrote ${STANDARD_LIBRARY_MODEL_FILE} in ${Date.now() - started} ms:`);
    for (const [key, n] of Object.entries(counts).sort()) console.log(`  ${key}: ${n}`);
}

async function main(): Promise<void> {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const libraryDir = join(root, 'sysml.library');
    const arguments_ = process.argv.slice(2);
    const keepCache = arguments_.includes('--keep-cache');
    const [xmiDir] = arguments_.filter(argument => argument !== '--keep-cache');
    const release = recordedRelease(libraryDir);
    if (!release) throw new Error('the library records no release: run make update-library first');
    if (xmiDir) {
        build(xmiDir, libraryDir, release);
        return;
    }
    // The recorded release's XMI, downloaded into the cache, which is removed again after a build that worked, as
    // `update-library` does, unless `--keep-cache`.
    const cacheDir = join(root, '.sysml-library-cache');
    await withCache(cacheDir, keepCache, async () => build((await downloadRelease(release, cacheDir)).xmi, libraryDir, release));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main().catch((error: Error) => {
        console.error(`Error: ${error.message}`);
        process.exit(1);
    });
}
