import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import type { RelationshipDTO, SysMLElementDTO } from '../../server/src/model/sysmlModelTypes.js';

/**
 * A name that resolves to an alias resolves to the alias's member element (KerML 7.2.5.2, 8.2.3.5.1), in
 * every relationship that names it: the alias is a membership, not an element that can be satisfied or subset.
 */
describe('targets named by an alias', () => {
    const uri = 'file:///main.sysml';

    function modelOf(documents: Record<string, string>) {
        const dm = new DocumentManager();
        for (const [u, text] of Object.entries(documents)) {
            expect(dm.parse(TextDocument.create(u, 'sysml', 1, text)).errors).toEqual([]);
        }
        const provider = new SysMLModelProvider(dm);
        const paths = new Map<string, string>();
        for (const u of Object.keys(documents)) {
            const walk = (list: SysMLElementDTO[], prefix: string) => list.forEach(e => {
                paths.set(e.symbolId, prefix + e.name);
                walk(e.children, `${prefix}${e.name}::`);
            });
            walk(provider.getModel(u, 1, ['elements']).elements!, '');
        }
        const relationships = provider.getModel(uri, 1, ['relationships']).relationships!;
        const pathOf = (id: string | undefined) => id === undefined ? undefined : paths.get(id);
        /** The paths of the source and target elements of each relationship of `type`. */
        const ends = (type: RelationshipDTO['type']) => relationships.filter(r => r.type === type)
            .map(r => [pathOf(r.sourceId), pathOf(r.targetId)]);
        return { ends, relationships, table: dm.getWorkspaceSymbolTable() };
    }
    const main = (text: string) => modelOf({ [uri]: text });

    it('gives a satisfy the requirement and the subject the aliases are for, and keeps the text as written', () => {
        const { ends, relationships, table } = main(`package P {
    requirement r; alias rr for r;
    part a; alias aa for a;
    satisfy rr by aa;
}`);
        expect(ends('satisfy')).toEqual([['P::a', 'P::r']]);
        expect(relationships.find(r => r.type === 'satisfy')).toMatchObject({ source: 'aa', target: 'rr' });
        // So the requirement itself counts as satisfied.
        expect([...table.satisfiedRequirementIds()]).toEqual([table.getSymbol('P::r')!.symbolId]);
    });

    it('gives a verify the requirement the alias is for, which then counts as verified', () => {
        const { ends, table } = main(`package P {
    requirement r; alias rr for r;
    verification def V { objective { verify rr; } }
}`);
        expect(ends('verify')).toEqual([['P::V', 'P::r']]);
        expect([...table.verifiedRequirementIds()]).toEqual([table.getSymbol('P::r')!.symbolId]);
    });

    it('gives a subsetting, a redefinition and the last feature of a chain the feature the alias is for', () => {
        const { ends } = main(`package P {
    part def A { part x; alias y for x; }
    part a : A; alias z for a;
    part b :> z;
    part c :> a.y;
    part def B :> A { part w :>> y; }
}`);
        expect(ends('subsetting')).toEqual([['P::b', 'P::a'], ['P::c', 'P::A::x']]);
        expect(ends('redefinition')).toEqual([['P::B::w', 'P::A::x']]);
    });

    it('inherits through the feature the alias is for', () => {
        const { ends } = main(`package P {
    part def A { part x; }
    part a : A; alias z for a;
    part b :> z;
    part c :> b.x;
}`);
        expect(ends('subsetting')).toContainEqual(['P::c', 'P::A::x']);
    });

    it('gives a relationship declared on its own both its types (KerML 8.2.4.1.2)', () => {
        const dm = new DocumentManager();
        const kerml = 'file:///main.kerml';
        dm.parse(TextDocument.create(kerml, 'kerml', 1, `package P {
    classifier A; classifier B; alias AA for A; alias BB for B;
    specialization s subclassifier AA specializes BB;
}`));
        const model = new SysMLModelProvider(dm).getModel(kerml, 1, ['relationships']);
        const id = (name: string) => dm.getWorkspaceSymbolTable().getSymbol(name)!.symbolId;
        expect(model.relationships!.filter(r => r.type === 'specializes')).toMatchObject([
            { source: 'AA', sourceId: id('P::A'), target: 'BB', targetId: id('P::B') },
        ]);
    });

    it('follows an alias for an alias in another document', () => {
        const { ends } = modelOf({
            [uri]: 'package P { private import Q::*; part a; satisfy two by a; }',
            'file:///other.sysml': 'package Q { requirement r; alias one for r; alias two for one; }',
        });
        expect(ends('satisfy')).toEqual([['P::a', 'Q::r']]);
    });

    it.each([
        ['to nothing', 'alias rr for missing;'],
        ['back to itself', 'alias rr for ss; alias ss for rr;'],
    ])('gives no target to a name whose alias leads %s, so nothing is satisfied', (_, alias) => {
        const { ends, table } = main(`package P { ${alias} part a; satisfy rr by a; }`);
        expect(ends('satisfy')).toEqual([['P::a', undefined]]);
        expect(table.satisfiedRequirementIds().size).toBe(0);
    });
});
