import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { libraryElementIds, readLibraryElementIds, xmiElements } from '../../scripts/libraryElementIds.js';
import { isReleaseTag, recordedRelease } from '../../scripts/libraryRelease.js';
import { NAMESPACE_URL, uuidV5 } from '../../server/src/utils/uuid.js';

const LIBRARY = resolve(__dirname, '..', '..', 'sysml.library');

/** An XMI document of a library model: a root namespace, and the `body` of its one top-level package `name`. */
function xmi(name: string, body: string, id = 'top'): string {
    return `<?xml version="1.0" encoding="ASCII"?>
<sysml:Namespace xmi:version="2.0" xmi:id="root" elementId="root">
  <ownedRelationship xsi:type="sysml:OwningMembership" elementId="m-${id}">
    <ownedRelatedElement xsi:type="sysml:LibraryPackage" declaredName="${name}" elementId="${id}">
${body}
    </ownedRelatedElement>
  </ownedRelationship>
</sysml:Namespace>`;
}

/** The membership of an element `type` named `name`, with `id` and the XMI `inner` in it. */
function member(type: string, name: string, id: string, inner = ''): string {
    return `<ownedRelationship xsi:type="sysml:OwningMembership" elementId="m-${id}">
<ownedRelatedElement xsi:type="sysml:${type}" declaredName="${name}" elementId="${id}">${inner}</ownedRelatedElement>
</ownedRelationship>`;
}

describe('library element IDs', () => {
    it('reads the IDs of the elements that have a qualified name from the XMI, in file order', () => {
        const text = xmi('A', member('PartDefinition', 'P', 'p', member('AttributeUsage', 'x', 'x')) + member('PartUsage', 'q', 'q'));
        expect(xmiElements(text).elements).toEqual([
            { qualifiedName: 'A', elementId: 'top', kind: 'LibraryPackage', topId: 'top', isTopLevel: true },
            { qualifiedName: 'A::P', elementId: 'p', kind: 'PartDefinition', ownerId: 'top', topId: 'top', isTopLevel: false },
            { qualifiedName: 'A::P::x', elementId: 'x', kind: 'AttributeUsage', ownerId: 'p', topId: 'top', isTopLevel: false },
            { qualifiedName: 'A::q', elementId: 'q', kind: 'PartUsage', ownerId: 'top', topId: 'top', isTopLevel: false },
        ]);
    });

    it('lists no relationship, no element without a declared name and nothing below one', () => {
        const unnamed = `<ownedRelationship xsi:type="sysml:OwningMembership" elementId="m-u"><ownedRelatedElement xsi:type="sysml:Feature" elementId="u">${member('Feature', 'inner', 'inner')}</ownedRelatedElement></ownedRelationship>`;
        const alias = '<ownedRelationship xsi:type="sysml:Membership" elementId="al" memberName="Alias"><memberElement href="x.sysmlx#p"/></ownedRelationship>';
        const names = xmiElements(xmi('A', member('PartUsage', 'p', 'p') + unnamed + alias)).elements.map(element => element.qualifiedName);
        expect(names).toEqual(['A', 'A::p']);
    });

    it('takes the short name of an element without a name, unescapes entities, quotes a name that is not basic', () => {
        const text = xmi('A', `<ownedRelationship elementId="m1"><ownedRelatedElement declaredShortName="sn" elementId="s"/></ownedRelationship>
<ownedRelationship elementId="m2"><ownedRelatedElement declaredName="a &amp; b" elementId="e"/></ownedRelationship>
<ownedRelationship elementId="m3"><ownedRelatedElement declaredName="all" elementId="k"/></ownedRelationship>`);
        expect(xmiElements(text).elements.map(element => element.qualifiedName)).toEqual(['A', 'A::sn', "A::'a & b'", 'A::all']);
    });

    it('gives a top-level package its URL and the NameSpace_URL UUID, any other element its top-level package and path()', () => {
        const { elements: ids } = libraryElementIds([
            { path: 'Systems Library/A.sysmlx', content: xmi('A', member('PartDefinition', 'P', 'p', member('AttributeUsage', 'x', 'x')), 'a') },
            { path: 'Kernel Libraries/Kernel Data Type Library/K.kermlx', content: xmi('K', member('DataType', 'D', 'd'), 'k') },
        ]);
        expect(Object.keys(ids)).toEqual(['A', 'A::P', 'A::P::x', 'K', 'K::D']);
        expect(ids['A']).toEqual({ namespaceId: NAMESPACE_URL, name: 'https://www.omg.org/spec/SysML/A', elementId: 'a', kind: 'LibraryPackage', baseUrl: 'https://www.omg.org/spec/SysML/', file: 'Systems Library/A.sysml' });
        expect(ids['A::P::x']).toEqual({ namespaceId: 'a', name: 'A::P::x', elementId: 'x', kind: 'AttributeUsage', ownerId: 'p' });
        expect(ids['K']).toEqual({ namespaceId: NAMESPACE_URL, name: 'https://www.omg.org/spec/KerML/K', elementId: 'k', kind: 'LibraryPackage', baseUrl: 'https://www.omg.org/spec/KerML/', file: 'Kernel Libraries/Kernel Data Type Library/K.kerml' });
        expect(ids['K::D'].namespaceId).toBe('k');
    });

    it('lists the short name next to the name, and an element with a short name only by it', () => {
        const text = xmi('A', `<ownedRelationship elementId="m1"><ownedRelatedElement xsi:type="sysml:AttributeDefinition" declaredName="volt" declaredShortName="V" elementId="v"/></ownedRelationship>
<ownedRelationship elementId="m2"><ownedRelatedElement declaredShortName="sn" elementId="s"/></ownedRelationship>`);
        const { elements } = libraryElementIds([{ path: 'a.sysmlx', content: text }]);
        expect(elements['A::volt']).toMatchObject({ elementId: 'v', shortName: 'V' });
        expect(elements['A::sn'].shortName).toBeUndefined();
    });

    it('lists an alias, its membership, with the element it is for: by attribute in the same file, by href in another', () => {
        const text = xmi('A', member('PartUsage', 'p', 'p')
            + '<ownedRelationship xsi:type="sysml:Membership" elementId="al1" memberElement="p" memberName="alias1"/>'
            + '<ownedRelationship xsi:type="sysml:Membership" elementId="al2" memberName="alias2" memberShortName="a2"><memberElement xsi:type="sysml:Feature" href="../B.kermlx#t2"/></ownedRelationship>'
            + '<ownedRelationship xsi:type="sysml:Membership" elementId="al3" memberName="noTarget"/>');
        const { aliases } = libraryElementIds([{ path: 'a.sysmlx', content: text }]);
        expect(aliases).toEqual({
            'A::alias1': { elementId: 'al1', targetId: 'p', ownerId: 'top' },
            'A::alias2': { elementId: 'al2', targetId: 't2', ownerId: 'top', shortName: 'a2' },
        });
    });

    it('does not depend on the order of the files', () => {
        const files = [
            { path: 'Systems Library/A.sysmlx', content: xmi('A', member('PartUsage', 'p', 'p'), 'a') },
            { path: 'Systems Library/B.sysmlx', content: xmi('B', member('PartUsage', 'q', 'q'), 'b') },
        ];
        expect(libraryElementIds([...files].reverse())).toEqual(libraryElementIds(files));
    });

    it('fails, naming the element, when two elements have one qualified name or one ID', () => {
        const twice = xmi('A', member('PartUsage', 'x', 'x1') + member('PartUsage', 'x', 'x2'));
        expect(() => libraryElementIds([{ path: 'a.sysmlx', content: twice }])).toThrow(/A::x is listed twice/);
        const same = xmi('A', member('PartUsage', 'x', 'dup') + member('PartUsage', 'y', 'dup'));
        expect(() => libraryElementIds([{ path: 'a.sysmlx', content: same }])).toThrow(/have the ID dup/);
    });

    it('fails, naming the element, when a named element has no ID, and lists no incomplete result', () => {
        const noId = member('PartDefinition', 'P', 'p').replace(' elementId="p"', '');
        const content = xmi('A', noId + member('PartUsage', 'q', 'q'));
        expect(xmiElements(content).unidentified).toEqual(['A::P']);
        expect(() => libraryElementIds([{ path: 'a.sysmlx', content }])).toThrow(/A::P has no elementId/);
        const bare = xmi('A', '<ownedRelationship xsi:type="sysml:OwningMembership"><ownedRelatedElement xsi:type="sysml:PartDefinition" declaredName="P"/></ownedRelationship>');
        expect(() => libraryElementIds([{ path: 'a.sysmlx', content: bare }])).toThrow(/A::P has no elementId/);
    });

    // The list is committed with the library by `make update-library`; until it has run, there is none to check.
    describe.skipIf(!existsSync(join(LIBRARY, '.element-ids.json')))('the committed list', () => {
        const list = existsSync(join(LIBRARY, '.element-ids.json')) ? readLibraryElementIds(LIBRARY) : undefined!;

        it('records the release and the library it comes from', () => {
            expect(isReleaseTag(list.library.release)).toBe(true);
            expect(list.library.release).toBe(recordedRelease(LIBRARY));
            expect(list.library.repository).toBe('Systems-Modeling/SysML-v2-Release');
            expect(list.library.uri).toBe(`https://github.com/${list.library.repository}/tree/${list.library.release}/sysml.library`);
            expect(Object.keys(list.library.projects).length).toBeGreaterThan(5);
            for (const project of Object.values(list.library.projects)) {
                expect(project.name).toBeTruthy();
                expect(project.version).toBeTruthy();
            }
            expect(list.namespaceId).toBe('6ba7b811-9dad-11d1-80b4-00c04fd430c8');
        });

        it('has a name space identifier and name each element\'s ID is constructed from (KerML 9.1, SysML 9.1)', () => {
            const entries = Object.entries(list.elements);
            expect(entries.length).toBeGreaterThan(1000);
            for (const [qualifiedName, entry] of entries) {
                expect(entry.kind, qualifiedName).toBeTruthy();
                expect(entry.ownerId === undefined, qualifiedName).toBe(entry.baseUrl !== undefined);
                expect(entry.file !== undefined, qualifiedName).toBe(entry.baseUrl !== undefined);
            }
            for (const [qualifiedName, entry] of entries) {
                expect(uuidV5(entry.namespaceId, entry.name), qualifiedName).toBe(entry.elementId);
                if (entry.baseUrl === undefined) {
                    expect(entry.name).toBe(qualifiedName);
                    expect(list.elements[qualifiedName.split('::')[0]].elementId).toBe(entry.namespaceId);
                } else {
                    expect(entry.namespaceId).toBe(list.namespaceId);
                    expect(entry.name).toBe(`${entry.baseUrl}${qualifiedName}`);
                }
            }
            expect(new Set(entries.map(([, entry]) => entry.elementId)).size).toBe(entries.length);
        });

        it('has the short names and aliases of the release, an alias for an element of the list', () => {
            expect(Object.values(list.elements).filter(entry => entry.shortName).length).toBeGreaterThan(400);
            expect(list.elements['CauseAndEffect::CauseMetadata'].shortName).toBe('cause');
            const ids = new Set(Object.values(list.elements).map(entry => entry.elementId));
            expect(Object.keys(list.aliases).length).toBeGreaterThan(200);
            for (const [qualifiedName, alias] of Object.entries(list.aliases)) {
                expect(ids.has(alias.targetId), qualifiedName).toBe(true);
                expect(ids.has(alias.ownerId), qualifiedName).toBe(true);
            }
            expect(list.aliases['Attributes::AttributeValue'].targetId).toBe(list.elements['Base::DataValue'].elementId);
        });

        it('has the IDs of the release', () => {
            expect(list.elements['ScalarValues'].elementId).toBe('40bb440c-5036-58e1-8675-5afccb8b8f1d');
            expect(list.elements['ScalarValues::Real'].elementId).toBe('14c0aa22-5489-59b5-b438-ded26e83ba31');
            expect(list.elements['ScalarValues'].name).toBe('https://www.omg.org/spec/KerML/ScalarValues');
            expect(list.elements['Actions'].name).toBe('https://www.omg.org/spec/SysML/Actions');
            // A reserved word is not quoted in the name the release's ID is constructed from.
            expect(list.elements['BaseFunctions::all'].elementId).toBe('f53a4d1a-b2da-5806-af64-2877e7bc4014');
        });
    });
});
