import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import type { SysMLElementDTO } from '../../server/src/model/sysmlModelTypes.js';

/**
 * `sysml/model` reports the name and short name as written in an element's own
 * declaration (KerML 8.3.2.1.2 `declaredName`, `declaredShortName`) next to its
 * effective `name` and `shortName`: a usage without a name or short name of its
 * own declares neither, and is named after its naming feature (KerML 8.3.3.3.4).
 */
describe('sysml/model declared names', () => {
    const uri = 'file:///declared.sysml';

    /** The model's elements of `dm`'s document, depth first. */
    function elementsOf(dm: DocumentManager, version = 1): SysMLElementDTO[] {
        const model = new SysMLModelProvider(dm).getModel(uri, version, ['elements']);
        const all: SysMLElementDTO[] = [];
        const walk = (elements: SysMLElementDTO[]) => elements.forEach(e => { all.push(e); walk(e.children); });
        walk(model.elements!);
        return all;
    }

    /** Parses `text` in a fresh document manager and returns its elements. */
    function elements(text: string): SysMLElementDTO[] {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        return elementsOf(dm);
    }

    /**
     * The effective and declared names of each of `all`'s elements. An absent
     * `shortName` matches `shortName: undefined` in `toEqual`.
     */
    function names(all: SysMLElementDTO[]) {
        return all.map(({ name, shortName, declaredName, declaredShortName }) => ({ name, shortName, declaredName, declaredShortName }));
    }

    /** The effective and declared name of each of `all`'s elements. */
    function longNames(all: SysMLElementDTO[]) {
        return all.map(({ name, declaredName }) => ({ name, declaredName }));
    }

    /** The members of the element declared with `name` in `all`, in written order. */
    function membersOf(all: SysMLElementDTO[], name: string): SysMLElementDTO[] {
        return all.find(e => e.declaredName === name)!.children;
    }

    it('reports no declared name for a usage named after the feature it redefines', () => {
        const all = elements(`package N {
    part def V { part wheels; item payload; }
    part v : V {
        part :>> wheels;
        part redefines payload;
        part wheels2 :>> wheels;
    }
}
`);
        expect(names(membersOf(all, 'v'))).toEqual([
            { name: 'wheels', shortName: undefined, declaredName: null, declaredShortName: null },
            { name: 'payload', shortName: undefined, declaredName: null, declaredShortName: null },
            { name: 'wheels2', shortName: undefined, declaredName: 'wheels2', declaredShortName: null },
        ]);
    });

    it('reports the declared name of every element with one, equal to its name', () => {
        const all = elements(`package N {
    part def V { part wheels; item payload; }
    part v : V;
}
`);
        expect(names(all)).toEqual([
            { name: 'N', shortName: undefined, declaredName: 'N', declaredShortName: null },
            { name: 'V', shortName: undefined, declaredName: 'V', declaredShortName: null },
            { name: 'wheels', shortName: undefined, declaredName: 'wheels', declaredShortName: null },
            { name: 'payload', shortName: undefined, declaredName: 'payload', declaredShortName: null },
            { name: 'v', shortName: undefined, declaredName: 'v', declaredShortName: null },
        ]);
    });

    it('tells an effective short name from a declared one', () => {
        const all = elements(`package N {
    part def V { part <w> wheels; part <s> spare; part <o>; }
    part v : V {
        part :>> wheels;
        part <x> :>> spare;
        part <y> y2 :>> spare;
        part :>> o;
    }
}
`);
        expect(names(membersOf(all, 'v'))).toEqual([
            { name: 'wheels', shortName: 'w', declaredName: null, declaredShortName: null },
            { name: '', shortName: 'x', declaredName: null, declaredShortName: 'x' },
            { name: 'y2', shortName: 'y', declaredName: 'y2', declaredShortName: 'y' },
            { name: '', shortName: 'o', declaredName: null, declaredShortName: null },
        ]);
    });

    it('reports no declared name for a usage named after a feature it performs, exhibits, includes or varies', () => {
        const all = elements(`package N {
    action a;
    state s;
    use case u;
    part p {
        perform a;
        exhibit s;
        include u;
        perform action pa :> a;
    }
    part part1;
    variation part vp {
        variant part1;
        variant part vq;
    }
}
`);
        expect(names(membersOf(all, 'p'))).toEqual([
            { name: 'a', shortName: undefined, declaredName: null, declaredShortName: null },
            { name: 's', shortName: undefined, declaredName: null, declaredShortName: null },
            { name: 'u', shortName: undefined, declaredName: null, declaredShortName: null },
            { name: 'pa', shortName: undefined, declaredName: 'pa', declaredShortName: null },
        ]);
        expect(names(membersOf(all, 'vp'))).toEqual([
            { name: 'part1', shortName: undefined, declaredName: null, declaredShortName: null },
            { name: 'vq', shortName: undefined, declaredName: 'vq', declaredShortName: null },
        ]);
    });

    it('names a perform, exhibit or include usage that refers to no element after the feature it redefines (SysML 8.3.17.14)', () => {
        const all = elements(`package N {
    action a5;
    action a6;
    action p;
    state s5;
    use case u5;
    part def Base {
        perform action a5;
        perform action a6;
        exhibit state s5;
        include use case u5;
    }
    part def Owner :> Base {
        perform action :>> a5;
        perform action redefines a6;
        exhibit state :>> s5;
        include use case :>> u5;
        perform action;
    }
    part def Owner2 :> Base {
        perform action :>> a6, a5;
        perform N::p :>> a5;
    }
}
`);
        const effective = (name: string) => ({ name, shortName: undefined, declaredName: null, declaredShortName: null });
        expect(names(membersOf(all, 'Owner'))).toEqual([
            effective('a5'), effective('a6'), effective('s5'), effective('u5'),
            { name: '', shortName: undefined, declaredName: null, declaredShortName: null },
        ]);
        expect(membersOf(all, 'Owner').map(e => e.attributes.isAnonymous ?? false)).toEqual([false, false, false, false, true]);
        expect(names(membersOf(all, 'Owner2'))).toEqual([effective('a6'), effective('p')]);
    });

    it('leaves a perform, exhibit or include usage anonymous when the feature it redefines does not resolve (SysML 8.3.17.14, KerML 8.3.3.3.4)', () => {
        const all = elements(`package N {
    part def Dia14 { perform action :>> a14; exhibit state :>> s14; include use case :>> u14; }
    part def Base { perform action a5; }
    part def Owner :> Base { perform action redefines c5; perform action :>> a5; }
}
`);
        const none = { name: '', shortName: undefined, declaredName: null, declaredShortName: null };
        expect(names(membersOf(all, 'Dia14'))).toEqual([none, none, none]);
        expect(membersOf(all, 'Dia14').map(e => e.attributes.isAnonymous)).toEqual([true, true, true]);
        expect(names(membersOf(all, 'Owner'))).toEqual([none, { name: 'a5', shortName: undefined, declaredName: null, declaredShortName: null }]);
    });

    it('names a perform, exhibit or include usage whose owner is not a type after the feature its redefinition names as any name (KerML 8.2.3.5.1)', () => {
        const all = elements(`package Outer {
    action x; state s; use case u;
    package P { perform action :>> x; exhibit state :>> s; include use case :>> u; perform action :>> nope; }
}
`);
        expect(longNames(membersOf(all, 'P'))).toEqual([
            { name: 'x', declaredName: null }, { name: 's', declaredName: null }, { name: 'u', declaredName: null }, { name: '', declaredName: null },
        ]);
    });

    it('names a perform usage after the feature its redefinition names through an import, an alias, a global name or a member of its own package (KerML 7.2.5.2, 8.2.3.5.1)', () => {
        const all = elements(`package Lib { action k1; action k2; }
package Use {
    private import Lib::*;
    alias Al for Lib::k2;
    alias Al2 for Al;
    action k4;
    package In { action k4; perform action :>> $::Use::k4; }
    perform action :>> k1;
    perform action :>> Al2;
    perform action :>> k4;
}
`);
        expect(longNames(membersOf(all, 'In'))).toEqual([{ name: 'k4', declaredName: 'k4' }, { name: 'k4', declaredName: null }]);
        expect(longNames(membersOf(all, 'Use').slice(-3))).toEqual([
            { name: 'k1', declaredName: null }, { name: 'k2', declaredName: null }, { name: 'k4', declaredName: null },
        ]);
    });

    it('names a perform usage of a type without a general after a top-level or qualified feature, reached from its implicit general (KerML 8.2.3.5.1, 8.3.3.1.10)', () => {
        const all = elements(`action g1;
package Q { action z1; action z3; part def S { perform action :>> z2; } action z2; }
action def D { perform action :>> g1; perform action :>> Q::z1; perform action :>> $::Q::z3; perform action :>> z2; }
`);
        const none = { name: '', declaredName: null };
        expect(longNames(membersOf(all, 'D'))).toEqual([
            { name: 'g1', declaredName: null }, { name: 'z1', declaredName: null }, { name: 'z3', declaredName: null }, none,
        ]);
        expect(longNames(membersOf(all, 'S'))).toEqual([none]);
    });

    it('resolves the redefined feature of any usage from the global namespace and an alias\'s member element, never as the usage itself (KerML 7.2.5.2, 8.2.3.5.1, 8.3.3.1.10)', () => {
        const all = elements(`action k;
part x;
package Lib { part k2; }
alias A for Lib::k2;
part def D :> D { perform action :>> k; }
part def E :> E { action :>> m; }
part def F { part :>> x; part :>> A; }
`);
        const idOf = (qualifiedName: string) => all.find(e => e.qualifiedName === qualifiedName)!.symbolId;
        const redefined = (members: SysMLElementDTO[]) => members.map(e => ({
            name: e.name,
            target: e.relationships.find(r => r.type === 'redefinition' && r.sourceId === e.symbolId)?.targetId ?? null,
        }));
        // In a type that specializes itself, the usage is among its generals' features, but never its own redefined feature.
        expect(redefined(membersOf(all, 'D'))).toEqual([{ name: 'k', target: idOf('k') }]);
        expect(redefined(membersOf(all, 'E'))).toEqual([{ name: 'm', target: null }]);
        // Other usage kinds too: from a type without a general, and named after the alias's member element, not the alias.
        expect(redefined(membersOf(all, 'F'))).toEqual([{ name: 'x', target: idOf('x') }, { name: 'k2', target: idOf('Lib::k2') }]);
    });

    it('names a perform, exhibit or include usage after its first redefinition only, whatever the form of the redefinition (SysML 8.3.17.14, KerML 8.3.3.3.4)', () => {
        const all = elements(`package N {
    part def X { action a5; action b5; }
    part def Base { exhibit state s5; include use case u5; }
    part def Own :> Base { exhibit state redefines s5; include use case redefines u5; }
    part def V :> X { part w : X; perform action :>> w.nope; perform action :>> N::X::nope; perform action :>> N::X::b5; }
    part def T1 :> X { perform action :>> nope, a5; }
    part def T2 :> X { perform action :>> a5, nope; }
}
`);
        const none = { name: '', declaredName: null };
        expect(longNames(membersOf(all, 'Own'))).toEqual([{ name: 's5', declaredName: null }, { name: 'u5', declaredName: null }]);
        expect(longNames(membersOf(all, 'V').slice(1))).toEqual([none, none, { name: 'b5', declaredName: null }]);
        expect(longNames(membersOf(all, 'T1'))).toEqual([none]);
        expect(longNames(membersOf(all, 'T2'))).toEqual([{ name: 'a5', declaredName: null }]);
    });

    it('names a perform usage that refers to an element and redefines a feature after the element it refers to (SysML 8.3.17.14)', () => {
        const all = elements(`package N {
    action p;
    part def Base { perform action a5; }
    part def Owner :> Base { perform N::p :>> a5; }
}
`);
        const [performing] = membersOf(all, 'Owner');
        const [redefined] = membersOf(all, 'Base');
        const p = all.find(e => e.declaredName === 'p')!;
        expect(names([performing])).toEqual([{ name: 'p', shortName: undefined, declaredName: null, declaredShortName: null }]);
        expect(performing.relationships.filter(r => r.sourceId === performing.symbolId).map(r => [r.type, r.targetId]))
            .toEqual([['referenceSubsetting', p.symbolId], ['redefinition', redefined.symbolId]]);
    });

    it('names a perform or exhibit usage only after a redefinition in its own declaration, not one in its body (SysML 8.3.17.14)', () => {
        const all = elements(`package N {
    part def Base { perform action a5; exhibit state s5; }
    part def Owner :> Base {
        perform action { action :>> a5; }
        perform action :>> a5 { action :>> b5; }
        exhibit state :>> s5 { state :>> t; }
    }
}
`);
        const owned = membersOf(all, 'Owner');
        expect(longNames(owned)).toEqual([
            { name: '', declaredName: null },
            { name: 'a5', declaredName: null },
            { name: 's5', declaredName: null },
        ]);
        expect(owned.map(e => e.attributes.isAnonymous ?? false)).toEqual([true, false, false]);
        expect(owned.map(e => e.children.length)).toEqual([1, 1, 1]);
    });

    it('names an entry, do or exit action that only redefines after the feature it redefines, as a perform action usage (SysML 8.3.17.14)', () => {
        const all = elements(`package N {
    state def SB { entry action en; do action dn; exit action ex; }
    state def S :> SB { entry action :>> en; do action :>> dn; exit action :>> ex; }
}
`);
        const owned = membersOf(all, 'S');
        expect(owned.map(e => e.type)).toEqual(['perform action', 'perform action', 'perform action']);
        expect(longNames(owned)).toEqual([
            { name: 'en', declaredName: null },
            { name: 'dn', declaredName: null },
            { name: 'ex', declaredName: null },
        ]);
    });

    it('keeps a perform usage named after the feature it redefines its own performed action (SysML 8.3.17.14)', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, `package N {
    part def Base { perform action a5; }
    part def Owner :> Base { perform action :>> a5; }
}
`));
        const [redefining] = membersOf(elementsOf(dm), 'Owner');
        expect(redefining.relationships.filter(r => r.sourceId === redefining.symbolId).map(r => r.type)).toEqual(['redefinition']);
        const symbolTable = dm.getWorkspaceSymbolTable();
        const symbol = symbolTable.getSymbolsForUri(uri).find(s => s.symbolId === redefining.symbolId)!;
        expect(symbol.name).toBe('a5');
        expect(symbolTable.performedActionIdOf(symbol)).toBeUndefined();
    });

    it('reports no declared name whatever the form of the redefinition', () => {
        const all = elements(`package N {
    part def T;
    part def W { part sub; }
    part def V { part wheels : W; part spare; part 'spare wheel'; }
    part v : V {
        part :>> V::wheels;
        part :>> wheels : T;
        part :>> spare, wheels;
        part :>> 'spare wheel';
        part 'my wheel' :>> spare;
        part :>> wheels.sub;
        part :>> missing;
        ref part redefines spare [2];
    }
}
`);
        expect(names(membersOf(all, 'v'))).toEqual([
            { name: 'wheels', shortName: undefined, declaredName: null, declaredShortName: null },
            { name: 'wheels', shortName: undefined, declaredName: null, declaredShortName: null },
            { name: 'spare', shortName: undefined, declaredName: null, declaredShortName: null },
            { name: 'spare wheel', shortName: undefined, declaredName: null, declaredShortName: null },
            { name: 'my wheel', shortName: undefined, declaredName: 'my wheel', declaredShortName: null },
            { name: 'sub', shortName: undefined, declaredName: null, declaredShortName: null },
            { name: 'missing', shortName: undefined, declaredName: null, declaredShortName: null },
            { name: 'spare', shortName: undefined, declaredName: null, declaredShortName: null },
        ]);
    });

    it('reports no declared name for a parameter or attribute named after the feature it redefines', () => {
        const all = elements(`package N {
    attribute def Real;
    action def A { in x : Real; out y : Real; attribute k : Real; }
    action a : A {
        in :>> x;
        out redefines y;
        attribute :>> k = 1;
        in x2 :>> x;
    }
}
`);
        expect(longNames(membersOf(all, 'a'))).toEqual([
            { name: 'x', declaredName: null },
            { name: 'y', declaredName: null },
            { name: 'k', declaredName: null },
            { name: 'x2', declaredName: 'x2' },
        ]);
    });

    it('reports the declared names of the members of a redefining usage, not its own', () => {
        const all = elements(`package N {
    part def V { part wheels; }
    part v : V {
        part :>> wheels {
            part hub;
            part :>> wheels;
        }
    }
}
`);
        const [redefining] = membersOf(all, 'v');
        expect(longNames([redefining])).toEqual([{ name: 'wheels', declaredName: null }]);
        expect(longNames(redefining.children)).toEqual([
            { name: 'hub', declaredName: 'hub' },
            { name: 'wheels', declaredName: null },
        ]);
    });

    it('takes no declared name from a comment or documentation', () => {
        const all = elements(`package N {
    part def V { part wheels; part spare; }
    part v : V {
        // part wheels :>> wheels;
        part :>> wheels;
        /* part named :>> spare; */
        part /* named */ :>> spare;
        doc /* part other :>> wheels; */
    }
}
`);
        expect(longNames(membersOf(all, 'v'))).toEqual([
            { name: 'wheels', declaredName: null },
            { name: 'spare', declaredName: null },
        ]);
    });

    it('reports names spelled like keywords as declared names', () => {
        const all = elements(`package N {
    part def V { part 'redefines'; part 'part'; }
    part v : V {
        part :>> 'redefines';
        part 'part' :>> 'part';
    }
}
`);
        expect(longNames(membersOf(all, 'v'))).toEqual([
            { name: 'redefines', declaredName: null },
            { name: 'part', declaredName: 'part' },
        ]);
    });

    it('reports no declared name for an anonymous element', () => {
        const all = elements(`package N {
    part def P { port p; }
    part a : P;
    part b : P;
    part : P;
    connect a.p to b.p;
}
`);
        const anonymous = all.filter(e => e.attributes.isAnonymous === true);
        expect(anonymous.map(({ type, name, declaredName, declaredShortName }) => ({ type, name, declaredName, declaredShortName }))).toEqual([
            { type: 'part', name: '', declaredName: null, declaredShortName: null },
            { type: 'connection', name: '', declaredName: null, declaredShortName: null },
        ]);
    });

    it('reports the declared names of definitions, packages, aliases and transitions', () => {
        const all = elements(`package <np> N {
    part def <pd> PD;
    alias <al> AL for PD;
    state def S {
        state s1;
        state s2;
        transition <t> t1 first s1 then s2;
        transition first s2 then s1;
    }
}
`);
        const named = all.filter(e => e.type !== 'state');
        expect(named.map(({ type, name, shortName, declaredName, declaredShortName }) => ({ type, name, shortName, declaredName, declaredShortName }))).toEqual([
            { type: 'package', name: 'N', shortName: 'np', declaredName: 'N', declaredShortName: 'np' },
            { type: 'part def', name: 'PD', shortName: 'pd', declaredName: 'PD', declaredShortName: 'pd' },
            { type: 'alias', name: 'AL', shortName: 'al', declaredName: 'AL', declaredShortName: 'al' },
            { type: 'state def', name: 'S', shortName: undefined, declaredName: 'S', declaredShortName: null },
            { type: 'transition', name: 't1', shortName: 't', declaredName: 't1', declaredShortName: 't' },
            { type: 'transition', name: '', shortName: undefined, declaredName: null, declaredShortName: null },
        ]);
    });

    it('follows the declaration as the document changes, is closed and reopened', () => {
        const dm = new DocumentManager();
        const named = 'package N {\n    part def V { part wheels; }\n    part v : V { part wheels :>> wheels; }\n}\n';
        const unnamed = 'package N {\n    part def V { part wheels; }\n    part v : V { part :>> wheels; }\n}\n';
        const redefined = () => longNames(membersOf(elementsOf(dm, 1), 'v'));

        dm.parse(TextDocument.create(uri, 'sysml', 1, named));
        expect(redefined()).toEqual([{ name: 'wheels', declaredName: 'wheels' }]);
        dm.parse(TextDocument.create(uri, 'sysml', 2, unnamed));
        expect(redefined()).toEqual([{ name: 'wheels', declaredName: null }]);
        dm.remove(uri);
        dm.parse(TextDocument.create(uri, 'sysml', 2, named));
        expect(redefined()).toEqual([{ name: 'wheels', declaredName: 'wheels' }]);
        expect(redefined()).toEqual(longNames(membersOf(elements(named), 'v')));
    });
});
