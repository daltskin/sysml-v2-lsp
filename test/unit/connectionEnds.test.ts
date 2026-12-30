import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';

/**
 * The ends of `connection` and `allocation` relationships in `sysml/model`: those of the usage's
 * connector part (SysML 8.2.2.13.1 `ConnectorPart`, 8.2.2.15), in every form the notation gives them.
 */
describe('sysml/model connection and allocation ends', () => {
    /** The type and ends of the connection and allocation relationships of `members`, which must parse. */
    function endsOf(members: string) {
        const uri = 'file:///ends.sysml';
        const dm = new DocumentManager();
        const { errors } = dm.parse(TextDocument.create(uri, 'sysml', 1, `package P {
    port def D;
    part def A { port p : D; }
    part a : A; part b : A; part 'CSC-05' : A; part 'x to y' : A;
    ${members}
}`));
        expect(errors).toEqual([]);
        return new SysMLModelProvider(dm).getModel(uri, 1, ['relationships']).relationships!
            .filter(r => r.type === 'connection' || r.type === 'allocation')
            .map(r => [r.type, r.source, r.target]);
    }

    it.each([
        ['a quoted name', `connect a.p to 'CSC-05'.p;`, 'a.p', 'CSC-05.p'],
        ['a quoted name holding the keyword', `connect 'x to y'.p to b.p;`, 'x to y.p', 'b.p'],
        ['spaces around the dot of a feature chain', 'connect a.p to b . p;', 'a.p', 'b.p'],
        ['a global and a qualified name', 'connect $::P::a.p to P::b.p;', '$::P::a.p', 'P::b.p'],
        ['named ends, which reference the features connected', 'connect e1 ::> a.p to e2 references b.p;', 'a.p', 'b.p'],
        ['end multiplicities', 'connect [1] a.p to [0..*] b.p;', 'a.p', 'b.p'],
        ['a declaration before the ends', 'connection c connect a.p to b.p { attribute n; }', 'a.p', 'b.p'],
    ])('gives the ends of a connection with %s', (_, text, source, target) => {
        expect(endsOf(text)).toEqual([['connection', source, target]]);
    });

    it('gives an allocation its ends, as `allocate` and as a declared allocation (SysML 8.2.2.15)', () => {
        expect(endsOf(`allocate a to 'CSC-05'; allocation al allocate a.p to b.p;`)).toEqual([
            ['allocation', 'a', 'CSC-05'], ['allocation', 'a.p', 'b.p'],
        ]);
    });

    it('takes no end from the text of the body', () => {
        expect(endsOf('connection c { doc /* connect a to b */ }')).toEqual([]);
        expect(endsOf('connection connect a.p to b.p { doc /* connect x to y */ }')).toEqual([['connection', 'a.p', 'b.p']]);
    });

    it('gives no relationship to a connection of more than two ends, which has no one source and target', () => {
        expect(endsOf(`connect (a.p, b.p, 'CSC-05'.p);`)).toEqual([]);
    });
});
