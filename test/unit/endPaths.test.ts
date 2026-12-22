import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import type { ReferencePathHopDTO, RelationshipDTO, SysMLElementDTO } from '../../server/src/model/sysmlModelTypes.js';

/**
 * `sysml/model` gives each end of a connection, binding, succession and flow
 * its feature chain as written (SysML 7.6.6): one hop per
 * feature, with its text, its range, how it resolves, and, resolved, the
 * `symbolId` of the declaration it resolves to. `source` and `target` stay
 * the text as written.
 */
describe('sysml/model end paths', () => {
    /** The model of `text` as `uri`, with every element by its displayed name. */
    function modelOf(text: string, uri = 'file:///ends.sysml') {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, uri.endsWith('.kerml') ? 'kerml' : 'sysml', 1, text));
        const model = new SysMLModelProvider(dm).getModel(uri, 1, ['elements', 'relationships']);
        // Each element with the names of its owners and its own, joined by `::`.
        const elements: { path: string; element: SysMLElementDTO }[] = [];
        const walk = (list: SysMLElementDTO[], prefix: string) => list.forEach(e => {
            const path = prefix + e.name;
            elements.push({ path, element: e });
            walk(e.children, path + '::');
        });
        walk(model.elements!, '');
        /** The `symbolId` of the one element `path` names. */
        const idOf = (path: string) => {
            const found = elements.filter(e => e.path === path);
            expect(found, path).toHaveLength(1);
            return found[0].element.symbolId;
        };
        return { relationships: model.relationships!, elements, idOf };
    }

    /** Each hop's text, status and target, without its range. */
    const hops = (path: ReferencePathHopDTO[] | undefined) => path?.map(({ text, status, targetId }) => ({ text, status, targetId }));

    /** The one relationship of `type` among `relationships`. */
    function only(relationships: RelationshipDTO[], type: string): RelationshipDTO {
        const found = relationships.filter(r => r.type === type);
        expect(found, type).toHaveLength(1);
        return found[0];
    }

    const VEHICLE = `package P {
    port def Shaft;
    part def Engine { port outputShaft : Shaft; }
    part def Gearbox { port inputShaft : Shaft; }
    part def Vehicle { part engine : Engine; part transmission : Gearbox; }
    part vehicle : Vehicle;
    part assembly {
        connect vehicle.engine.outputShaft to vehicle.transmission.inputShaft;
    }
}
`;

    it('gives every hop of a connection end, each resolved to its declaration, also through a typing', () => {
        const { relationships, idOf } = modelOf(VEHICLE);
        const connection = only(relationships, 'connection');
        expect(connection).toMatchObject({ source: 'vehicle.engine.outputShaft', target: 'vehicle.transmission.inputShaft' });
        expect(hops(connection.sourcePath)).toEqual([
            { text: 'vehicle', status: 'resolved', targetId: idOf('P::vehicle') },
            // `engine` is a feature of `vehicle`'s type.
            { text: 'engine', status: 'resolved', targetId: idOf('P::Vehicle::engine') },
            { text: 'outputShaft', status: 'resolved', targetId: idOf('P::Engine::outputShaft') },
        ]);
        expect(hops(connection.targetPath)).toEqual([
            { text: 'vehicle', status: 'resolved', targetId: idOf('P::vehicle') },
            { text: 'transmission', status: 'resolved', targetId: idOf('P::Vehicle::transmission') },
            { text: 'inputShaft', status: 'resolved', targetId: idOf('P::Gearbox::inputShaft') },
        ]);
    });

    it('gives each hop the range of its name as written', () => {
        const { relationships } = modelOf(VEHICLE);
        const { sourcePath } = only(relationships, 'connection');
        // `        connect vehicle.engine.outputShaft to ...` on line 7.
        expect(sourcePath!.map(h => h.range)).toEqual([
            { start: { line: 7, character: 16 }, end: { line: 7, character: 23 } },
            { start: { line: 7, character: 24 }, end: { line: 7, character: 30 } },
            { start: { line: 7, character: 31 }, end: { line: 7, character: 42 } },
        ]);
    });

    it('reports an unresolved hop, and every hop after it, as unresolved, never with an ID', () => {
        const { relationships, idOf } = modelOf(`package P {
    part def A { part x; }
    part a : A;
    part b : A;
    connect a.missing.x to b.x;
}
`);
        expect(hops(only(relationships, 'connection').sourcePath)).toEqual([
            { text: 'a', status: 'resolved', targetId: idOf('P::a') },
            { text: 'missing', status: 'unresolved', targetId: undefined },
            { text: 'x', status: 'unresolved', targetId: undefined },
        ]);
    });

    it('reports an ambiguous hop as ambiguous, never with the ID of either candidate', () => {
        const { relationships, idOf } = modelOf(`package P {
    part def A { part x; part x; }
    part a : A;
    part b : A;
    connect a.x to b;
}
`);
        expect(hops(only(relationships, 'connection').sourcePath)).toEqual([
            { text: 'a', status: 'resolved', targetId: idOf('P::a') },
            { text: 'x', status: 'ambiguous', targetId: undefined },
        ]);
    });

    it('gives a qualified name as one hop, written as it is', () => {
        const { relationships, idOf } = modelOf(`package P {
    package Q { part def A { attribute x; } part a : A; }
    attribute b;
    bind Q::a.x = $::P::b;
}
`);
        const connection = only(relationships, 'binding');
        expect(hops(connection.sourcePath)).toEqual([
            { text: 'Q::a', status: 'resolved', targetId: idOf('P::Q::a') },
            { text: 'x', status: 'resolved', targetId: idOf('P::Q::A::x') },
        ]);
        expect(hops(connection.targetPath)).toEqual([{ text: '$::P::b', status: 'resolved', targetId: idOf('P::b') }]);
    });

    it('gives the paths of a flow\'s ends, its flow feature last', () => {
        const { relationships, idOf } = modelOf(`package P {
    part def A { out item o; }
    part def B { in item i; }
    part a : A;
    part b : B;
    flow of Integer from a.o to b.i;
}
`);
        const flow = only(relationships, 'flow');
        expect(flow).toMatchObject({ source: 'a.o', target: 'b.i' });
        expect(hops(flow.sourcePath)).toEqual([
            { text: 'a', status: 'resolved', targetId: idOf('P::a') },
            { text: 'o', status: 'resolved', targetId: idOf('P::A::o') },
        ]);
        expect(hops(flow.targetPath)).toEqual([
            { text: 'b', status: 'resolved', targetId: idOf('P::b') },
            { text: 'i', status: 'resolved', targetId: idOf('P::B::i') },
        ]);
    });

    it('gives the paths of a binding\'s and a succession usage\'s ends', () => {
        const { relationships, idOf } = modelOf(`package P {
    part def A { attribute v; }
    part a : A;
    part b : A;
    bind a.v = b.v;
    action act { action s1; action s2; succession first s1 then s2; }
}
`);
        const binding = only(relationships, 'binding');
        expect(hops(binding.sourcePath)).toEqual([
            { text: 'a', status: 'resolved', targetId: idOf('P::a') },
            { text: 'v', status: 'resolved', targetId: idOf('P::A::v') },
        ]);
        const succession = only(relationships, 'succession');
        expect(hops(succession.sourcePath)).toEqual([{ text: 's1', status: 'resolved', targetId: idOf('P::act::s1') }]);
        expect(hops(succession.targetPath)).toEqual([{ text: 's2', status: 'resolved', targetId: idOf('P::act::s2') }]);
    });

    it('gives the paths of a KerML connector\'s ends', () => {
        const uri = 'file:///ends.kerml';
        const { relationships, elements, idOf } = modelOf(`package P {
    classifier A { feature x; }
    feature a : A;
    feature b : A;
    connector c from a.x to b.x;
}
`, uri);
        const connector = elements.find(e => e.path === 'P::c')!.element;
        const connection = connector.relationships.find(r => r.type === 'connection')!;
        expect(hops(connection.sourcePath)).toEqual([
            { text: 'a', status: 'resolved', targetId: idOf('P::a') },
            { text: 'x', status: 'resolved', targetId: idOf('P::A::x') },
        ]);
        expect(relationships.find(r => r.type === 'connection')).toEqual(connection);
    });

    it('gives the paths of a message\'s ends, the event each references last', () => {
        const { relationships, idOf } = modelOf(`package P {
    part def A { event occurrence e; }
    part a : A; part b : A;
    message from a.e to b.e;
}
`);
        const message = only(relationships, 'flow');
        expect(hops(message.sourcePath)).toEqual([
            { text: 'a', status: 'resolved', targetId: idOf('P::a') },
            { text: 'e', status: 'resolved', targetId: idOf('P::A::e') },
        ]);
        expect(hops(message.targetPath)?.map(h => h.targetId)).toEqual([idOf('P::b'), idOf('P::A::e')]);
    });

    it('resolves a hop naming an alias to the element the alias is for, and the next hop in it', () => {
        const { relationships, idOf } = modelOf(`package P {
    part def A { part x; alias y for x; }
    part a : A; alias z for a; part b;
    connect z.x to b;
    bind a.y = b;
}
`);
        expect(hops(only(relationships, 'connection').sourcePath)).toEqual([
            { text: 'z', status: 'resolved', targetId: idOf('P::a') },
            { text: 'x', status: 'resolved', targetId: idOf('P::A::x') },
        ]);
        expect(hops(only(relationships, 'binding').sourcePath)).toEqual([
            { text: 'a', status: 'resolved', targetId: idOf('P::a') },
            { text: 'y', status: 'resolved', targetId: idOf('P::A::x') },
        ]);
    });

    it('reports a hop naming an element that is not a feature, and every hop after it, as unresolved', () => {
        const { relationships, idOf } = modelOf(`package P {
    package Q { }
    part def A { part x; part def D { part y; } }
    part a : A;
    connect A.x to a.D.y;
    bind Q = a;
}
`);
        const connection = only(relationships, 'connection');
        expect(hops(connection.sourcePath)).toEqual([
            { text: 'A', status: 'unresolved', targetId: undefined },
            { text: 'x', status: 'unresolved', targetId: undefined },
        ]);
        expect(hops(connection.targetPath)).toEqual([
            { text: 'a', status: 'resolved', targetId: idOf('P::a') },
            { text: 'D', status: 'unresolved', targetId: undefined },
            { text: 'y', status: 'unresolved', targetId: undefined },
        ]);
        expect(hops(only(relationships, 'binding').sourcePath)).toEqual([{ text: 'Q', status: 'unresolved', targetId: undefined }]);
    });

    it('gives no path for an end not written as a reference: a succession shorthand\'s source', () => {
        const { relationships } = modelOf(`package P {
    action act { action s1; then action s2; }
}
`);
        const succession = only(relationships, 'succession');
        expect(succession.sourcePath).toBeUndefined();
        expect(succession.targetPath).toBeUndefined();
    });

    it('gives no path where the ends the text gives are not those parsed: a connection with named ends', () => {
        const { relationships } = modelOf(`package P {
    part a; part b;
    connection c { end e1 ::> a; end e2 ::> b; }
}
`);
        const connection = only(relationships, 'connection');
        expect(connection).toMatchObject({ source: 'e1', target: 'e2' });
        expect(connection.sourcePath).toBeUndefined();
    });

    it('adds the paths after every existing field, which keep their names, values and order', () => {
        const { relationships } = modelOf(VEHICLE);
        expect(Object.keys(only(relationships, 'connection'))).toEqual([
            'type', 'language', 'source', 'target', 'name', 'symbolId', 'sourcePath', 'targetPath',
        ]);
    });
});
