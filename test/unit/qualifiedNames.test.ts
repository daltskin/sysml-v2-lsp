import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { ElementLookupProvider } from '../../server/src/model/elementLookupProvider.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import type { SysMLElementDTO } from '../../server/src/model/sysmlModelTypes.js';

/**
 * `sysml/model` reports each element's qualified name (KerML 8.3.2.1.2
 * `Element::qualifiedName`), escaped as the textual notation writes it, as
 * `resolvedTypes` and `sysml/elementLookup` already do; null for an element
 * without one (an anonymous element, or any member of one).
 */
describe('sysml/model qualified names', () => {
    /** Parses `text` as `uri` in a fresh document manager. */
    function parse(text: string, uri = 'file:///qn.sysml'): DocumentManager {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, uri.endsWith('.kerml') ? 'kerml' : 'sysml', 1, text));
        return dm;
    }

    /** The model's elements of `uri`'s document in `dm`, depth first. */
    function elementsOf(dm: DocumentManager, uri = 'file:///qn.sysml'): SysMLElementDTO[] {
        const model = new SysMLModelProvider(dm).getModel(uri, 1, ['elements']);
        const all: SysMLElementDTO[] = [];
        const walk = (elements: SysMLElementDTO[]) => elements.forEach(e => { all.push(e); walk(e.children); });
        walk(model.elements!);
        return all;
    }

    /** The displayed name and qualified name of each of `all`'s elements. */
    function names(all: SysMLElementDTO[]) {
        return all.map(({ displayName, qualifiedName }) => ({ displayName, qualifiedName }));
    }

    it('reports the qualified name of every named element, nested at any depth', () => {
        const all = elementsOf(parse(`package P {
    part def A { part b; }
    package Q { item def I; }
}
`));
        expect(names(all)).toEqual([
            { displayName: 'P', qualifiedName: 'P' },
            { displayName: 'A', qualifiedName: 'P::A' },
            { displayName: 'b', qualifiedName: 'P::A::b' },
            { displayName: 'Q', qualifiedName: 'P::Q' },
            { displayName: 'I', qualifiedName: 'P::Q::I' },
        ]);
    });

    it('escapes a name that is not a basic name, or is a reserved keyword of the document\'s language', () => {
        const sysml = elementsOf(parse(`package P { part def A { part 'frame'; part 'a b'; part 'it\\'s'; } }`));
        expect(sysml.slice(2).map(e => e.qualifiedName)).toEqual(["P::A::'frame'", "P::A::'a b'", "P::A::'it\\'s'"]);

        // `frame` and `part` are SysML keywords, not KerML ones (KerML 8.2.2.1).
        const kermlUri = 'file:///qn.kerml';
        const kerml = elementsOf(parse(`package P { classifier part; feature 'frame'; }`, kermlUri), kermlUri);
        expect(kerml.map(e => e.qualifiedName)).toEqual(['P', 'P::part', 'P::frame']);
    });

    it('names an element by its short name when it declares no name (KerML 8.3.2.1.2 escapedName)', () => {
        const all = elementsOf(parse(`package P { part def <'X-1'>; part def <'X-2'> Named; }`));
        expect(all.slice(1).map(({ shortName, qualifiedName }) => ({ shortName, qualifiedName }))).toEqual([
            { shortName: 'X-1', qualifiedName: "P::'X-1'" },
            { shortName: 'X-2', qualifiedName: 'P::Named' },
        ]);
    });

    it('reports the effective name of a usage named after the feature it redefines (KerML 8.3.3.3.4)', () => {
        const all = elementsOf(parse(`package P { part def A { part b; } part v : A { part :>> b; } }`));
        const redefining = all.find(e => e.declaredName === null && e.name === 'b')!;
        expect(redefining.qualifiedName).toBe('P::v::b');
    });

    it('reports null for an anonymous element and every member of one', () => {
        const all = elementsOf(parse(`package P {
    part def A { part b; }
    part : A { part c; }
    part v : A;
    connect v.b to v.b;
}
`));
        expect(all.map(({ type, displayName, qualifiedName }) => ({ type, displayName, qualifiedName }))).toEqual([
            { type: 'package', displayName: 'P', qualifiedName: 'P' },
            { type: 'part def', displayName: 'A', qualifiedName: 'P::A' },
            { type: 'part', displayName: 'b', qualifiedName: 'P::A::b' },
            { type: 'part', displayName: ': A', qualifiedName: null },
            { type: 'part', displayName: 'c', qualifiedName: null },
            { type: 'part', displayName: 'v', qualifiedName: 'P::v' },
            { type: 'connection', displayName: 'v.b→v.b', qualifiedName: null },
        ]);
    });

    it('gives each declaration of a package declared twice the same qualified name', () => {
        const all = elementsOf(parse(`package P { part def A; }\npackage P { part def B; }\n`));
        expect(names(all)).toEqual([
            { displayName: 'P', qualifiedName: 'P' },
            { displayName: 'A', qualifiedName: 'P::A' },
            { displayName: 'P', qualifiedName: 'P' },
            { displayName: 'B', qualifiedName: 'P::B' },
        ]);
    });

    it('reports null for a later owned member with an earlier one\'s name, even of a distinguishable kind (KerML 8.3.2.1.2)', () => {
        const all = elementsOf(parse(`package P { part def X; attribute def X; part def Y; }`));
        expect(all.map(({ type, qualifiedName }) => ({ type, qualifiedName }))).toEqual([
            { type: 'package', qualifiedName: 'P' },
            { type: 'part def', qualifiedName: 'P::X' },
            { type: 'attribute def', qualifiedName: null },
            { type: 'part def', qualifiedName: 'P::Y' },
        ]);
        // Each is its own element.
        expect(new Set(all.map(e => e.symbolId)).size).toBe(all.length);
    });

    it('reports null for every member, at any depth, of a later same-named member', () => {
        const all = elementsOf(parse(`package P {
    part def A { part x; }
    part def A { part y { part z; } }
}
`));
        expect(names(all)).toEqual([
            { displayName: 'P', qualifiedName: 'P' },
            { displayName: 'A', qualifiedName: 'P::A' },
            { displayName: 'x', qualifiedName: 'P::A::x' },
            { displayName: 'A', qualifiedName: null },
            { displayName: 'y', qualifiedName: null },
            { displayName: 'z', qualifiedName: null },
        ]);
    });

    it('applies the same rule to KerML members, and to top-level elements of one document', () => {
        const kermlUri = 'file:///dup.kerml';
        const kerml = elementsOf(parse(`package P { classifier A { feature x; } classifier A { feature y; } }`, kermlUri), kermlUri);
        expect(names(kerml)).toEqual([
            { displayName: 'P', qualifiedName: 'P' },
            { displayName: 'A', qualifiedName: 'P::A' },
            { displayName: 'x', qualifiedName: 'P::A::x' },
            { displayName: 'A', qualifiedName: null },
            { displayName: 'y', qualifiedName: null },
        ]);

        const top = elementsOf(parse(`part def T;\nattribute def T;\n`));
        expect(top.map(e => e.qualifiedName)).toEqual(['T', null]);
    });

    it('compares names only: an element with just a short name is not a same-named member', () => {
        const all = elementsOf(parse(`package P { part def <X>; part def X; }`));
        expect(all.slice(1).map(e => e.qualifiedName)).toEqual(['P::X', 'P::X']);
    });

    it('keeps a reopened package one element: its declarations keep its name, its members are compared across them', () => {
        const all = elementsOf(parse(`package P { part def A; }\npackage P { part def B; attribute def A; }\n`));
        expect(names(all)).toEqual([
            { displayName: 'P', qualifiedName: 'P' },
            { displayName: 'A', qualifiedName: 'P::A' },
            { displayName: 'P', qualifiedName: 'P' },
            { displayName: 'B', qualifiedName: 'P::B' },
            { displayName: 'A', qualifiedName: null },
        ]);
    });

    it('agrees with resolvedTypes and sysml/elementLookup for the same element', () => {
        const text = `package P {
    part def A { part 'frame'; }
    part def <'X-1'>;
    part v : A;
}
`;
        const dm = parse(text);
        const model = new SysMLModelProvider(dm).getModel('file:///qn.sysml', 1, ['elements', 'resolvedTypes']);
        const all: SysMLElementDTO[] = [];
        const walk = (elements: SysMLElementDTO[]) => elements.forEach(e => { all.push(e); walk(e.children); });
        walk(model.elements!);

        // Every key of resolvedTypes is the qualified name of an element, written the same way.
        const typed = Object.keys(model.resolvedTypes!);
        expect(typed).toEqual(expect.arrayContaining(['P::A', "P::'X-1'", 'P::v']));
        for (const q of typed) expect(all.map(e => e.qualifiedName), q).toContain(q);

        const { results } = new ElementLookupProvider(dm).elementLookup({
            queries: all.map(e => ({ name: e.qualifiedName!, kind: 'qualifiedName' as const })),
        });
        for (const e of all) {
            expect(results[e.qualifiedName!].map(m => m.symbolId), e.qualifiedName!).toContain(e.symbolId);
        }
    });

    it('adds qualifiedName after declaredShortName, and keeps every other field and its order', () => {
        const [pkg, def] = elementsOf(parse(`package P { part def <'s'> A; }`));
        expect(Object.keys(pkg)).toEqual([
            'type', 'language', 'name', 'declaredName', 'declaredShortName', 'qualifiedName',
            'displayName', 'symbolId', 'range', 'children', 'attributes', 'relationships',
        ]);
        expect(Object.keys(def)).toEqual([
            'type', 'language', 'name', 'shortName', 'declaredName', 'declaredShortName', 'qualifiedName',
            'displayName', 'symbolId', 'range', 'children', 'attributes', 'relationships',
        ]);
        expect(def).toMatchObject({ type: 'part def', name: 'A', shortName: 's', declaredName: 'A', declaredShortName: 's' });
    });
});
