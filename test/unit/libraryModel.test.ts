import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readLibraryElementIds } from '../../scripts/libraryElementIds.js';
import { buildLibraryModel, checkLibraryModel, type SourceFile } from '../../scripts/library-model.js';
import { XmiReadError } from '../../scripts/xmiReader.js';
import { elementKindOf } from '../../server/src/library/standardLibraryElementKinds.js';
import { STANDARD_LIBRARY_MODEL_FILE, STANDARD_LIBRARY_MODEL_VERSION, type StandardLibraryModel, type StandardLibraryModelElement } from '../../server/src/library/standardLibraryModel.js';
import { KerMLElementKind, SysMLElementKind } from '../../server/src/symbols/sysmlElements.js';
import { splitQualifiedName, unquoteName } from '../../server/src/utils/identUtils.js';

const LIBRARY = resolve(__dirname, '..', '..', 'sysml.library');

/** An XMI file of a library model: a root namespace owning top-level package `name` (ID `id`), with `body` in it. */
function xmi(name: string, id: string, body: string): string {
    return `<?xml version="1.0" encoding="ASCII"?>
<sysml:Namespace xmi:version="2.0" xmi:id="root-${id}" elementId="root-${id}">
  <ownedRelationship xsi:type="sysml:OwningMembership" elementId="m-${id}">
    <ownedRelatedElement xsi:type="sysml:LibraryPackage" declaredName="${name}" elementId="${id}" isStandard="true">
${body}
    </ownedRelatedElement>
  </ownedRelationship>
</sysml:Namespace>`;
}

/** A membership of metaclass `membership` owning an element of metaclass `metaclass`, with `attributes` and `inner`. */
function owned(metaclass: string, id: string, attributes = '', inner = '', membership = 'OwningMembership'): string {
    return `<ownedRelationship xsi:type="sysml:${membership}" elementId="m-${id}"><ownedRelatedElement xsi:type="sysml:${metaclass}" elementId="${id}" ${attributes}>${inner}</ownedRelatedElement></ownedRelationship>`;
}

/** The library `P` of the tests: XMI and text, with `Q`, which it imports. */
const P_XMI = xmi('P', 'P', [
    owned('Documentation', 'doc', 'body="The package."'),
    '<ownedRelationship xsi:type="sysml:NamespaceImport" elementId="imp"><importedNamespace href="Q.sysmlx#Q"/></ownedRelationship>',
    '<ownedRelationship xsi:type="sysml:MembershipImport" elementId="imp2" visibility="public"><importedMembership href="Q.sysmlx#m-V"/></ownedRelationship>',
    owned('PartDefinition', 'Base', 'declaredName="Base" isAbstract="true"', owned('AttributeUsage', 'x', 'declaredName="x"', '', 'FeatureMembership')),
    owned('PartDefinition', 'Sub', 'declaredName="Sub"', [
        '<ownedRelationship xsi:type="sysml:Subclassification" elementId="sc" subclassifier="Sub" superclassifier="Base"/>',
        owned('AttributeUsage', 'x2', '', [
            '<ownedRelationship xsi:type="sysml:Redefinition" elementId="rd" redefiningFeature="x2" redefinedFeature="x"/>',
            '<ownedRelationship xsi:type="sysml:FeatureValue" elementId="fv"><ownedRelatedElement xsi:type="sysml:LiteralInteger" elementId="lit" value="1"/></ownedRelationship>',
        ].join(''), 'FeatureMembership'),
        owned('AttributeUsage', 'y', 'declaredName="y" direction="in"', '<ownedRelationship xsi:type="sysml:FeatureTyping" elementId="ty" typedFeature="y"><type href="Q.sysmlx#V"/></ownedRelationship>', 'FeatureMembership'),
    ].join('')),
    owned('Feature', 'u', '', owned('Feature', 'z', 'declaredName="z"', '', 'FeatureMembership')),
    owned('MultiplicityRange', 'one', 'declaredName="one"', owned('LiteralInteger', 'one-l', 'value="1"')),
    owned('MultiplicityRange', 'anonymous-m'),
    owned('Subsetting', 'standalone', 'subsettingFeature="y" subsettedFeature="x"'),
    owned('Subsetting', 'chained', 'subsettingFeature="ch" subsettedFeature="x"',
        `<ownedRelatedElement xsi:type="sysml:Feature" elementId="ch">
<ownedRelationship xsi:type="sysml:FeatureChaining" elementId="c1" chainingFeature="y"/><ownedRelationship xsi:type="sysml:FeatureChaining" elementId="c2" chainingFeature="x"/>
</ownedRelatedElement>`),
    '<ownedRelationship xsi:type="sysml:Membership" elementId="aB" memberName="B" memberShortName="b" visibility="private" memberElement="Base"/>',
].join('\n'));
const Q_XMI = xmi('Q', 'Q', owned('AttributeDefinition', 'V', 'declaredName="V"'));
const P_TEXT = `standard library package P {
    doc /* The package. */
    private import Q::*;
    public import Q::V;
    abstract part def Base {
        attribute x;
    }
    part def Sub :> Base {
        attribute :>> x = 1;
        in attribute y : V;
    }
    alias <b> B for Base;
}
`;
const Q_TEXT = `standard library package Q {
    attribute def V;
}
`;

/** The XMI files and the documents of the test library, with `p` as `P`'s XMI and `text` as its text. */
function library(p = P_XMI, text = P_TEXT): { xmiFiles: SourceFile[]; libraryFiles: SourceFile[] } {
    return {
        xmiFiles: [{ path: 'Lib/P.sysmlx', content: p }, { path: 'Lib/Q.sysmlx', content: Q_XMI }],
        libraryFiles: [{ path: 'Lib/P.sysml', content: text }, { path: 'Lib/Q.sysml', content: Q_TEXT }],
    };
}

/** The element ID list of XMI files `xmiFiles`, as `update-library` extracts it. */
/** Build the model of the test library, with `p` as `P`'s XMI; the model's elements by ID. */
function build(p = P_XMI): Map<string, StandardLibraryModelElement> {
    const { xmiFiles, libraryFiles } = library(p);
    const { model } = buildLibraryModel(xmiFiles, libraryFiles, '2026-04');
    return new Map(model.elements.map(element => [element.id, element]));
}

describe('library model', () => {
    it('keeps the named elements, their owners and the aliases, owners first, with members, IDs and kinds from the XMI', () => {
        const { xmiFiles, libraryFiles } = library();
        const { model } = buildLibraryModel(xmiFiles, libraryFiles, '2026-04');
        expect(model.version).toBe(STANDARD_LIBRARY_MODEL_VERSION);
        expect(model.release).toBe('2026-04');
        expect(model.files).toEqual(['Lib/P.sysml', 'Lib/Q.sysml']);
        expect(model.elements.map(element => element.id)).toEqual(['P', 'Base', 'x', 'Sub', 'x2', 'y', 'u', 'z', 'one', 'aB', 'Q', 'V']);
        const p = model.elements[0];
        expect(p).toMatchObject({ metaclass: 'LibraryPackage', name: 'P', documentation: 'The package.', properties: { isStandard: true }, members: ['Base', 'Sub', 'u', 'one', 'aB'] });
        expect(p.owner).toBeUndefined();
        expect(model.elements[1]).toMatchObject({ metaclass: 'PartDefinition', owner: 'P', properties: { isAbstract: true }, members: ['x'] });
    });

    it('leaves out values, literals, unnamed multiplicities and documentation, and keeps a named multiplicity', () => {
        const elements = build();
        for (const id of ['fv', 'lit', 'anonymous-m', 'one-l', 'doc', 'ch']) expect(elements.has(id)).toBe(false);
        expect(elements.get('one')).toMatchObject({ metaclass: 'MultiplicityRange', name: 'one' });
    });

    it('names a feature without a declared name after the feature its first redefinition redefines', () => {
        expect(build().get('x2')).toMatchObject({ name: 'x', owner: 'Sub', relationships: [{ id: 'rd', kind: 'redefinition', target: 'x' }] });
    });

    it('names a perform action usage after its performed action, and a variant after its referenced feature', () => {
        const performed = owned('ActionUsage', 'act', 'declaredName="act"')
            + owned('PerformActionUsage', 'perf', '', '<ownedRelationship xsi:type="sysml:ReferenceSubsetting" elementId="rs" referencedFeature="act"/>', 'FeatureMembership')
            + owned('PartUsage', 'variation', 'declaredName="variation" isVariation="true"',
                owned('PartUsage', 'variant', '', '<ownedRelationship xsi:type="sysml:ReferenceSubsetting" elementId="rs2" referencedFeature="act"/>', 'VariantMembership'));
        const elements = build(P_XMI.replace('</ownedRelatedElement>\n  </ownedRelationship>\n</sysml:Namespace>', `${performed}\n</ownedRelatedElement>\n  </ownedRelationship>\n</sysml:Namespace>`));
        expect(elements.get('perf')).toMatchObject({ name: 'act', relationships: [{ kind: 'referenceSubsetting', target: 'act' }] });
        expect(elements.get('variant')).toMatchObject({ name: 'act', membership: 'VariantMembership' });
    });

    it('gives each relationship its target by ID, in the same file and in another, and the imports theirs', () => {
        const elements = build();
        expect(elements.get('Sub')!.relationships).toEqual([{ id: 'sc', kind: 'specializes', target: 'Base' }]);
        expect(elements.get('y')).toMatchObject({ properties: { direction: 'in' }, relationships: [{ id: 'ty', kind: 'typing', target: 'V' }] });
        expect(elements.get('P')!.imports).toEqual([
            { id: 'imp', kind: 'namespace-shallow', target: 'Q', visibility: 'private' },
            { id: 'imp2', kind: 'membership', target: 'V', visibility: 'public' },
        ]);
        expect(elements.get('aB')).toEqual({ id: 'aB', metaclass: 'Alias', owner: 'P', target: 'Base', name: 'B', shortName: 'b', visibility: 'private', file: 0, range: expect.any(Array), selectionRange: expect.any(Array) });
    });

    it('records a relationship declared on its own in its namespace, with its specific, or a feature chain as specific', () => {
        expect(build().get('P')!.relationships).toEqual([
            { id: 'standalone', kind: 'subsetting', target: 'x', specific: 'y' },
            { id: 'chained', kind: 'subsetting', target: 'x', specificChain: ['y', 'x'] },
        ]);
    });

    it('records a feature chain as general by its chained features, its last one the target', () => {
        const chainTyped = owned('AttributeUsage', 'w', 'declaredName="w"', `<ownedRelationship xsi:type="sysml:Subsetting" elementId="sw" subsettingFeature="w" subsettedFeature="cw">
<ownedRelatedElement xsi:type="sysml:Feature" elementId="cw"><ownedRelationship xsi:type="sysml:FeatureChaining" elementId="cw1" chainingFeature="y"/><ownedRelationship xsi:type="sysml:FeatureChaining" elementId="cw2" chainingFeature="x"/></ownedRelatedElement>
</ownedRelationship>`);
        const elements = build(P_XMI.replace('</ownedRelatedElement>\n  </ownedRelationship>\n</sysml:Namespace>', `${chainTyped}\n</ownedRelatedElement>\n  </ownedRelationship>\n</sysml:Namespace>`));
        expect(elements.get('w')!.relationships).toEqual([{ id: 'sw', kind: 'subsetting', target: 'x', chain: ['y', 'x'] }]);
    });

    it('records a declared feature with chainings of its own as general by its own ID, not as a chain', () => {
        // As `feature self chains things.that` in Base, which `Occurrence::self` redefines.
        const chaining = owned('AttributeUsage', 's', 'declaredName="s"', '<ownedRelationship xsi:type="sysml:FeatureChaining" elementId="s1" chainingFeature="y"/><ownedRelationship xsi:type="sysml:FeatureChaining" elementId="s2" chainingFeature="x"/>');
        const redefining = owned('AttributeUsage', 'w', 'declaredName="w"', '<ownedRelationship xsi:type="sysml:Redefinition" elementId="rw" redefiningFeature="w" redefinedFeature="s"/>');
        const elements = build(P_XMI.replace('</ownedRelatedElement>\n  </ownedRelationship>\n</sysml:Namespace>', `${chaining}\n${redefining}\n</ownedRelatedElement>\n  </ownedRelationship>\n</sysml:Namespace>`));
        expect(elements.get('w')!.relationships).toEqual([{ id: 'rw', kind: 'redefinition', target: 's' }]);
    });

    it('takes each named element\'s position from its declaration in the textual library, and gives one without a declaration of its own none', () => {
        const elements = build();
        const base = elements.get('Base')!;
        expect(base.file).toBe(0);
        expect([base.range![0], base.range![2], base.selectionRange![0]]).toEqual([4, 6, 4]);
        const v = elements.get('V')!;
        expect([v.file, v.range![0], v.selectionRange![0]]).toEqual([1, 1, 1]);
        // An unnamed feature, and a member of it, have no declaration of their own: their document, no position.
        for (const id of ['u', 'z']) {
            expect(elements.get(id)!.file).toBe(0);
            expect([elements.get(id)!.range, elements.get(id)!.selectionRange]).toEqual([undefined, undefined]);
        }
    });

    describe('unnamed declarations', () => {
        const typed = (id: string, type: string) => `<ownedRelationship xsi:type="sysml:FeatureTyping" elementId="t-${id}" typedFeature="${id}" type="${type}"/>`;
        const parameter = (id: string) => owned('ReferenceUsage', id, 'declaredName="i" direction="in"', '', 'ParameterMembership');
        const expression = (id: string, inner: string) => owned('OperatorExpression', `op-${id}`, '', owned('Feature', `arg-${id}`, '',
            `<ownedRelationship xsi:type="sysml:FeatureValue" elementId="fv-${id}"><ownedRelatedElement xsi:type="sysml:FeatureReferenceExpression" elementId="ref-${id}">${owned('Expression', `body-${id}`, '', inner, 'FeatureMembership')}</ownedRelatedElement></ownedRelationship>`, 'ParameterMembership'), 'ResultExpressionMembership');
        const members = (second: string) => xmi('P', 'P', [
            owned('AttributeDefinition', 'V', 'declaredName="V"'),
            owned('PartDefinition', 'D', 'declaredName="D"', [
                owned('PartUsage', 'first', '', typed('first', 'D'), 'FeatureMembership'),
                owned('PartUsage', 'named', 'declaredName="named"', '', 'FeatureMembership'),
                second,
                owned('AssertConstraintUsage', 'check', '', expression('check', parameter('i')), 'FeatureMembership'),
            ].join('')),
        ].join(''));
        const TEXT = `standard library package P {
    attribute def V;
    part def D {
        part : D;
        part named;
        part : D;
        assert constraint { named->forAll { in i; true } }
    }
}
`;
        const buildText = (p: string) => {
            const { xmiFiles, libraryFiles } = library(p, TEXT);
            const { model, counts } = buildLibraryModel(xmiFiles.slice(0, 1), libraryFiles.slice(0, 1), '2026-04');
            return { counts, elements: new Map(model.elements.map(element => [element.id, element])) };
        };

        it('are kept with their IDs and positions, those of one kind in one owner in document order', () => {
            const { elements } = buildText(members(owned('PartUsage', 'second', '', typed('second', 'D'), 'FeatureMembership')));
            expect(elements.get('first')).toMatchObject({ metaclass: 'PartUsage', owner: 'D', range: [3, 8, 3, 17] });
            expect(elements.get('named')).toMatchObject({ name: 'named', range: [4, 8, 4, 19] });
            expect(elements.get('second')).toMatchObject({ metaclass: 'PartUsage', owner: 'D', range: [5, 8, 5, 17] });
            expect(elements.get('first')!.name).toBeUndefined();
            expect(elements.get('D')!.members).toEqual(['first', 'named', 'second', 'check']);
        });

        it('of an expression body belong to the nearest element kept, which does not have them as members', () => {
            const { elements } = buildText(members(owned('PartUsage', 'second', '', typed('second', 'D'), 'FeatureMembership')));
            expect(elements.get('i')).toMatchObject({ name: 'i', owner: 'check', membership: 'ParameterMembership' });
            expect(elements.get('i')!.range?.[0]).toBe(6);
            expect(elements.get('check')!.members).toBeUndefined();
            for (const id of ['op-check', 'arg-check', 'ref-check', 'body-check']) expect(elements.has(id)).toBe(false);
        });

        it('are left out and counted when the XMI has another number of them, never matched to another element', () => {
            const { elements, counts } = buildText(members(''));
            expect(counts['declarations without an element found (left out)']).toBe(2);
            expect(elements.has('first')).toBe(false);
            expect(elements.get('named')).toMatchObject({ range: [4, 8, 4, 19] });
        });
    });

    it('stops, naming it, at a relationship it does not handle, a reference to no element and a construct the XMI reader does not read', () => {
        const unknown = P_XMI.replace('<ownedRelationship xsi:type="sysml:NamespaceImport"', '<ownedRelationship xsi:type="sysml:Frobnication" elementId="f"/>\n<ownedRelationship xsi:type="sysml:NamespaceImport"');
        expect(() => build(unknown)).toThrow(/a relationship Frobnication the generator does not handle/);
        expect(() => build(P_XMI.replace('Q.sysmlx#V', 'Q.sysmlx#missing'))).toThrow(/a reference to missing, which no XMI file has/);
        expect(() => build(P_XMI.replace('<ownedRelationship xsi:type="sysml:NamespaceImport"', '<!-- note --><ownedRelationship xsi:type="sysml:NamespaceImport"'))).toThrow(XmiReadError);
    });

    it('stops at a filtered import', () => {
        const filtered = P_XMI.replace('<importedNamespace href="Q.sysmlx#Q"/>', '<ownedRelatedElement xsi:type="sysml:Package" elementId="filter"/>');
        expect(() => build(filtered)).toThrow(/a filtered import, which the generator does not handle/);
    });

    it('is checked against the XMI itself, not against a file: an element missing or differing from the XMI stops it', () => {
        const { xmiFiles, libraryFiles } = library();
        const { model, counts } = buildLibraryModel(xmiFiles, libraryFiles, '2026-04');
        expect(counts['XMI elements and aliases checked']).toBeGreaterThan(0);
        expect(checkLibraryModel(model, xmiFiles)['XMI elements and aliases checked']).toBe(counts['XMI elements and aliases checked']);
        const missing = { ...model, elements: model.elements.filter(element => element.id !== 'Base') };
        expect(() => checkLibraryModel(missing, xmiFiles)).toThrow(/P::Base \(Base\) is not in the model/);
        const renamed = { ...model, elements: model.elements.map(element => element.id === 'Base' ? { ...element, metaclass: 'ItemDefinition' } : element) };
        expect(() => checkLibraryModel(renamed, xmiFiles)).toThrow(/P::Base: the model's metaclass is ItemDefinition, the XMI's PartDefinition/);
        const moved = { ...model, elements: model.elements.map(element => element.id === 'Base' ? { ...element, owner: 'Q' } : element) };
        expect(() => checkLibraryModel(moved, xmiFiles)).toThrow(/P::Base: the model's owner is Q, the XMI's P/);
    });

    it('gives each metaclass its element kind', () => {
        expect(elementKindOf('LibraryPackage')).toBe(KerMLElementKind.Package);
        expect(elementKindOf('PartDefinition')).toBe(SysMLElementKind.PartDef);
        expect(elementKindOf('AcceptActionUsage')).toBe(SysMLElementKind.AcceptActionUsage);
        expect(elementKindOf('MultiplicityRange')).toBe(KerMLElementKind.Multiplicity);
        expect(elementKindOf('RequirementUsage', 'ObjectiveMembership')).toBe(SysMLElementKind.ObjectiveRequirementUsage);
        expect(elementKindOf('RequirementUsage')).toBe(SysMLElementKind.RequirementUsage);
        expect(elementKindOf('ReferenceUsage', 'SubjectMembership')).toBe(SysMLElementKind.SubjectUsage);
        expect(elementKindOf('ReferenceUsage')).toBe(SysMLElementKind.RefUsage);
        expect(elementKindOf('ConstraintUsage', 'RequirementConstraintMembership')).toBe(SysMLElementKind.RequirementConstraintUsage);
        expect(elementKindOf('ConstraintUsage')).toBe(SysMLElementKind.ConstraintUsage);
        expect(elementKindOf('Frobnication')).toBeUndefined();
    });
});

describe('the committed library model', () => {
    const model = JSON.parse(readFileSync(join(LIBRARY, STANDARD_LIBRARY_MODEL_FILE), 'utf8')) as StandardLibraryModel;
    const ids = readLibraryElementIds(LIBRARY);
    const byId = new Map(model.elements.map(element => [element.id, element]));

    it('names the conjugated port definition the XMI leaves unnamed after its original (SysML 8.3.12.2)', () => {
        const port = byId.get(ids.elements['Ports::Port'].elementId)!;
        const conjugates = (port.members ?? []).map(id => byId.get(id)!).filter(member => member.metaclass === 'ConjugatedPortDefinition');
        expect(conjugates.map(conjugate => conjugate.name)).toEqual(['~Port']);
        expect(conjugates[0].relationships).toEqual([expect.objectContaining({ kind: 'conjugation', target: port.id })]);
    });

    it('is of the server\'s version and of the library\'s recorded release', () => {
        expect(model.version).toBe(STANDARD_LIBRARY_MODEL_VERSION);
        expect(model.release).toBe(ids.library.release);
    });

    it('has every element and alias of the element ID list, with its ID, and a kind and a document for every element', () => {
        const listed = [...Object.values(ids.elements), ...Object.values(ids.aliases)].map(entry => entry.elementId);
        expect(listed.filter(id => !byId.has(id))).toEqual([]);
        expect(model.elements.filter(element => !elementKindOf(element.metaclass, element.membership)).map(element => element.metaclass)).toEqual([]);
        expect(model.elements.filter(element => element.file === undefined).map(element => element.id)).toEqual([]);
    });

    it('gives no two elements the same position, and an element without a declaration of its own none', () => {
        const positions = model.elements.filter(element => element.selectionRange).map(element => `${element.file}:${element.selectionRange!.join(',')}`);
        expect(positions.length - new Set(positions).size).toBe(0);
        // An owned cross feature (`end theCauses [*] occurrence theCause`) and the implied conjugated port definition (SysML 8.3.12.2).
        const causation = byId.get(ids.elements['CausationConnections::Causation'].elementId)!;
        const theCause = (causation.members ?? []).map(id => byId.get(id)!).find(member => member.name === 'theCause')!;
        const theCauses = (theCause.members ?? []).map(id => byId.get(id)!).find(member => member.name === 'theCauses')!;
        expect(theCause.selectionRange).toBeDefined();
        expect(theCauses.selectionRange).toBeUndefined();
        const port = byId.get(ids.elements['Ports::Port'].elementId)!;
        const conjugate = (port.members ?? []).map(id => byId.get(id)!).find(member => member.metaclass === 'ConjugatedPortDefinition')!;
        expect(conjugate.range).toBeUndefined();
    });

    it('selects each named element at its name or short name in the textual library', () => {
        const lines = model.files.map(file => readFileSync(join(LIBRARY, ...file.split('/')), 'utf8').split('\n'));
        const selectable = model.elements.filter(element => element.selectionRange);
        expect(selectable).toHaveLength(10801);
        const elsewhere: string[] = [];
        for (const element of selectable.filter(({ name, shortName }) => name !== undefined || shortName !== undefined)) {
            const [startLine, start, endLine, end] = element.selectionRange!;
            expect(endLine, element.id).toBe(startLine);
            const line = lines[element.file!][startLine];
            const selected = unquoteName(line.slice(start, end));
            const atName = selected === element.name || selected === element.shortName;
            // A feature named only by the feature it redefines (`attribute :>> Shell::edges::innerSpaceDimension`)
            // is selected at the first segment of that reference, not at the name ending it: a known problem.
            const reference = /^(?:'(?:[^'\\]|\\.)*'|\w+)(?:\s*::\s*(?:'(?:[^'\\]|\\.)*'|\w+))*/.exec(line.slice(start))?.[0] ?? '';
            const atReferenceEndingInName = splitQualifiedName(reference).at(-1) === element.name;
            expect(atName || atReferenceEndingInName, `${element.metaclass} ${element.name} selected at '${selected}'`).toBe(true);
            if (!atName) elsewhere.push(element.id);
        }
        expect(elsewhere).toHaveLength(67);
    });

    it('gives a subject parameter the subject kind (SysML 8.3.21.11)', () => {
        const subject = byId.get(ids.elements['TradeStudies::TradeStudy::studyAlternatives'].elementId)!;
        expect(elementKindOf(subject.metaclass, subject.membership)).toBe(SysMLElementKind.SubjectUsage);
    });

    it('has every target of a relationship, an import and an alias among its elements', () => {
        const targets = model.elements.flatMap(element => [
            ...(element.relationships ?? []).flatMap(r => [r.target, ...r.chain ?? [], ...r.specific ? [r.specific] : [], ...r.specificChain ?? []]),
            ...(element.imports ?? []).map(i => i.target),
            ...element.target ? [element.target] : [],
        ]);
        expect(targets.filter(id => !byId.has(id))).toEqual([]);
    });

    // The release's XMI is not committed: with SYSML_LIBRARY_XMI naming a `sysml.library.xmi/` of the recorded release,
    // the model is built again from it and compared with the committed one.
    const xmiDir = process.env.SYSML_LIBRARY_XMI;
    it.skipIf(!xmiDir || !existsSync(xmiDir))('is the model built from the release\'s XMI', async () => {
        const { buildLibraryModel: rebuild } = await import('../../scripts/library-model.js');
        const { readdirSync } = await import('node:fs');
        const { relative } = await import('node:path');
        const filesUnder = (dir: string, extensions: RegExp): SourceFile[] => readdirSync(dir, { recursive: true, withFileTypes: true })
            .filter(entry => entry.isFile() && extensions.test(entry.name))
            .map(entry => relative(dir, join(entry.parentPath, entry.name)))
            .sort()
            .map(path => ({ path, content: readFileSync(join(dir, path), 'utf8') }));
        const { model: rebuilt } = rebuild(filesUnder(xmiDir!, /\.(kermlx|sysmlx)$/), filesUnder(LIBRARY, /\.(kerml|sysml)$/), model.release);
        expect(rebuilt).toEqual(model);
    }, 120_000);
});
