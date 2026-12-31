import { describe, expect, it } from 'vitest';
import { DiagnosticSeverity } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { handleValidate, McpContext } from '../../server/src/mcpCore.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { HoverProvider } from '../../server/src/providers/hoverProvider.js';
import { SemanticValidator } from '../../server/src/providers/semanticValidator.js';
import { NamespaceResolver } from '../../server/src/symbols/namespaceResolver.js';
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

/** Where an alias qualifies a name or is redefined, what it is for, and when it is for nothing (KerML 7.2.5.2, 8.2.3.5.1). */
describe('names that go through an alias', () => {
    /** One server with `documents`, by file name. */
    function serverOf(documents: Record<string, string>) {
        const dm = new DocumentManager();
        const uriOf = (file: string) => `file:///${file}`;
        const open = (file: string, text: string, version = 1) => {
            const language = file.endsWith('.kerml') ? 'kerml' : 'sysml';
            expect(dm.parse(TextDocument.create(uriOf(file), language, version, text)).errors).toEqual([]);
        };
        for (const [file, text] of Object.entries(documents)) open(file, text);
        const [main] = Object.keys(documents);
        const model = () => new SysMLModelProvider(dm).getModel(uriOf(main), 1, ['relationships', 'diagnostics']);
        const nameOf = (id: string | undefined) => {
            const registry = dm.getWorkspaceSymbolTable().getElementRegistry();
            const element = id === undefined ? undefined : registry.getElement(id);
            return element && registry.symbolsOf(element)[0].qualifiedName;
        };
        return {
            dm, open, uri: uriOf(main),
            /** The qualified names of the targets of `source`'s relationships of `type`. */
            targets: (source: string, type: RelationshipDTO['type']) => model().relationships!
                .filter(r => r.type === type && nameOf(r.sourceId) === source).map(r => nameOf(r.targetId)),
            /** The code and element of each diagnostic about an alias or name, which the editor and the model must agree on. */
            issues: () => {
                const codes = ['unresolved-type', 'ambiguous-alias', 'circular-alias', 'alias-too-deep'];
                const inModel = model().diagnostics!.filter(d => codes.includes(d.code)).map(d => `${d.code} ${d.elementName}`);
                const inEditor = new SemanticValidator(dm).validate(uriOf(main)).filter(d => codes.includes(String(d.code)))
                    .map(d => `${d.code} ${d.data.elementName}`);
                expect(inEditor.sort()).toEqual(inModel.sort());
                return inModel;
            },
        };
    }
    const sysml = (text: string) => serverOf({ 'main.sysml': text });
    const kerml = (text: string) => serverOf({ 'main.kerml': text });

    it.each([
        ['before', 'alias E for Engine; part def Engine { part def Piston; }'],
        ['after', 'part def Engine { part def Piston; } alias E for Engine;'],
    ])('continues in the element for a typing, a specialization and an import, with the alias %s it', (_, members) => {
        const { targets, issues } = sysml(`package P { ${members}
            part a : E::Piston;
            part def D :> E::Piston;
            part def C { private import E::*; part c : Piston; }
            part def M { private import E::Piston; part m : Piston; }
        }`);
        expect(targets('P::a', 'typing')).toEqual(['P::Engine::Piston']);
        expect(targets('P::D', 'specializes')).toEqual(['P::Engine::Piston']);
        expect(targets('P::C::c', 'typing')).toEqual(['P::Engine::Piston']);
        expect(targets('P::M::m', 'typing')).toEqual(['P::Engine::Piston']);
        expect(issues()).toEqual([]);
    });

    it('continues in a package, also of another document or the standard library', () => {
        const { targets, issues } = serverOf({
            'main.sysml': 'package P { alias L for Lib; alias S for ScalarValues; part a : L::Engine; attribute r : S::Real; }',
            'lib.sysml': 'package Lib { part def Engine; }',
        });
        expect(targets('P::a', 'typing')).toEqual(['Lib::Engine']);
        expect(targets('P::r', 'typing')).toEqual(['ScalarValues::Real']);
        expect(issues()).toEqual([]);
    });

    describe('an import through an alias of the namespace it is in, with no other name resolved there before', () => {
        it.each([
            ['all members', 'private import PDa::*;'],
            ['one member', 'private import PDa::E;'],
            ['all members, recursively', 'private import PDa::**;'],
        ])('brings in %s', (_, imported) => {
            for (const members of [`alias PDa for PD; ${imported}`, `${imported} alias PDa for PD;`]) {
                const { targets, issues } = sysml(`package R { package PD { part def E; } ${members} part e : E; }`);
                expect(targets('R::e', 'typing')).toEqual(['R::PD::E']);
                expect(issues()).toEqual([]);
            }
        });

        it('keeps the general and the type that are named by the alias', () => {
            const general = sysml('package P { part def V; alias Va for V; part def C :> Va { part def E; } private import C::*; part e : E; }');
            expect(general.targets('P::C', 'specializes')).toEqual(['P::V']);
            expect(general.targets('P::e', 'typing')).toEqual(['P::C::E']);
            const type = sysml('package P { part def V { part w; } alias Va for V; part car : Va; private import car::*; part x :> w; }');
            expect(type.targets('P::car', 'typing')).toEqual(['P::V']);
            expect(type.targets('P::x', 'subsetting')).toEqual(['P::V::w']);
        });

        it('takes the imported element before an outer one of its name', () => {
            const { targets } = sysml(`part def T; package S {
                package Lib { part def T; } alias L for Lib; private import L::*; alias Q for T; part a : Q;
            }`);
            expect(targets('S::Q', 'alias')).toEqual(['S::Lib::T']);
            expect(targets('S::a', 'typing')).toEqual(['S::Lib::T']);
        });

        it('for a standard library package, and in KerML', () => {
            expect(sysml('package P { alias SV for ScalarValues; private import SV::*; attribute r : Real; }').targets('P::r', 'typing'))
                .toEqual(['ScalarValues::Real']);
            expect(kerml('package R { package PD { class E; } alias PDa for PD; private import PDa::*; feature e : E; }').targets('R::e', 'typing'))
                .toEqual(['R::PD::E']);
        });

        it('whichever document is opened first', () => {
            const documents = {
                'main.sysml': 'package S { private import R::*; part e : E; }',
                'other.sysml': 'package R { package PD { part def E; } alias PDa for PD; public import PDa::*; }',
            };
            expect(serverOf(documents).targets('S::e', 'typing')).toEqual(['R::PD::E']);
            const { dm, open, targets } = serverOf({ 'main.sysml': 'package S;', 'other.sysml': documents['other.sysml'] });
            new SysMLModelProvider(dm).getModel('file:///other.sysml', 1, ['relationships', 'diagnostics']);
            open('main.sysml', documents['main.sysml'], 2);
            expect(targets('S::e', 'typing')).toEqual(['R::PD::E']);
        });

        it('follows a change of the alias', () => {
            const text = (name: string) => `package R { package A { part def E; } package B { part def E; } alias X for ${name}; private import X::*; part e : E; }`;
            const { open, targets } = sysml(text('A'));
            expect(targets('R::e', 'typing')).toEqual(['R::A::E']);
            open('main.sysml', text('B'), 2);
            expect(targets('R::e', 'typing')).toEqual(['R::B::E']);
        });
    });

    it('continues in a feature chain, in its first name and in a later one', () => {
        const { targets } = sysml(`package P {
            part def V { part eng { part cyl; } alias e for eng; }
            part v : V; alias w for v;
            part a :> v.e.cyl; part b :> w.eng.cyl; part c :> w.e.cyl;
        }`);
        for (const name of ['P::a', 'P::b', 'P::c']) expect(targets(name, 'subsetting')).toEqual(['P::V::eng::cyl']);
    });

    it('does not reach a private alias from outside its namespace', () => {
        expect(sysml('package P { part def V { part def E { part def I; } private alias pe for E; } part a : V::pe::I; }')
            .targets('P::a', 'typing')).toEqual([undefined]);
    });

    it.each(['f', 'fa'])('does not inherit a feature that is redefined, nor its alias, when it is redefined as %s', name => {
        const { targets } = sysml(`package P {
            part def Base { action f; alias fa for f; action other; alias oa for other; }
            part def Sub :> Base { action g :>> ${name}; action h1 :> f; action h2 :> fa; action h3 :> oa; }
        }`);
        expect(targets('P::Sub::g', 'redefinition')).toEqual(['P::Base::f']);
        expect(targets('P::Sub::h1', 'subsetting')).toEqual([undefined]);
        expect(targets('P::Sub::h2', 'subsetting')).toEqual([undefined]);
        expect(targets('P::Sub::h3', 'subsetting')).toEqual(['P::Base::other']);
    });

    it('lets a feature have the name of the alias it redefines, as in the examples of the release', () => {
        const { targets, issues } = sysml(`package P {
            part def P1 { port porig; alias po for porig; }
            part p1 : P1 { port po :>> po; }
            ref r :> p1.po;
        }`);
        expect(targets('P::p1::po', 'redefinition')).toEqual(['P::P1::porig']);
        expect(targets('P::r', 'subsetting')).toEqual(['P::p1::po']);
        expect(issues()).toEqual([]);
    });

    describe('the name of a feature that a usage subsets or redefines is no missing type when it resolves (KerML 8.2.3.5.1)', () => {
        const base = 'part def Base { part original; alias Alias for original; part Upper; }';

        it.each([
            ['an alias, by a usage without a name', 'part :>> Alias;', 'P::Base::original'],
            ['an alias, by a usage with a name', 'part x :>> Alias;', 'P::Base::original'],
            ['a feature', 'part x :>> Upper;', 'P::Base::Upper'],
        ])('for %s', (_, usage, target) => {
            const { dm, uri, issues } = sysml(`package P { ${base} part def Test :> Base { ${usage} } }`);
            const { relationships } = new SysMLModelProvider(dm).getModel(uri, 1, ['relationships']);
            const registry = dm.getWorkspaceSymbolTable().getElementRegistry();
            expect(relationships!.filter(r => r.type === 'redefinition').map(r => registry.symbolsOf(registry.getElement(r.targetId!)!)[0].qualifiedName))
                .toEqual([target]);
            expect(issues()).toEqual([]);
        });

        it.each([
            ['a missing type next to it', 'part x : Missing :>> Alias;', 'x'],
            ['a typing by the same name', 'part x : Alias :>> Alias;', 'x'],
            ['a redefinition of a missing feature', 'part x :>> Nope;', 'x'],
            ['a subsetting of the redefined feature, which is not inherited', 'part x :>> Alias; part z :> Alias;', 'z'],
        ])('but %s is still reported', (_, usages, name) => {
            expect(sysml(`package P { ${base} part def Test :> Base { ${usages} } }`).issues()).toEqual([`unresolved-type ${name}`]);
        });
    });

    it('holds in KerML', () => {
        const { targets, issues } = kerml(`package P {
            class Engine { class Piston; } alias E for Engine; alias Gone for Nope;
            feature a : E::Piston;
            classifier B { feature f; alias fa for f; } classifier S :> B { feature g :>> fa; feature h :> f; }
        }`);
        expect(targets('P::a', 'typing')).toEqual(['P::Engine::Piston']);
        expect(targets('P::S::h', 'subsetting')).toEqual([undefined]);
        expect(targets('P::E', 'alias')).toEqual(['P::Engine']);
        expect(issues()).toEqual(['unresolved-type Gone']);
    });

    it('follows the features that a redefinition declared on its own removes in KerML', () => {
        const text = (last: string) => `package P { classifier G { feature f; } classifier T specializes G { feature g; } alias al for T::f;
            specialization r1 redefinition T::g redefines G::f; ${last} }`;
        expect(kerml(text('')).targets('P::al', 'alias')).toEqual([undefined]);
        expect(kerml(text('specialization s2 subset al subsets G::f;')).targets('P::al', 'alias')).toEqual([undefined]);
    });

    it('reports an alias as a relationship to the element it is for, with the target as written', () => {
        const { targets, dm, uri } = sysml(`package P {
            part def T; alias A for T; alias B for A; alias R for ScalarValues::Real; alias G for $::P::T; alias N for Nope;
        }`);
        expect(targets('P::A', 'alias')).toEqual(['P::T']);
        expect(targets('P::B', 'alias')).toEqual(['P::T']);
        expect(targets('P::R', 'alias')).toEqual(['ScalarValues::Real']);
        expect(targets('P::N', 'alias')).toEqual([undefined]);
        const { relationships } = new SysMLModelProvider(dm).getModel(uri, 1, ['relationships']);
        expect(relationships!.filter(r => r.type === 'alias').map(r => r.target)).toEqual(['T', 'A', 'ScalarValues::Real', '$::P::T', 'Nope']);
    });

    describe('an alias without an element', () => {
        it('is reported when its target does not exist, unqualified or qualified', () => {
            expect(sysml('package P { part def T; alias A for Nope; alias B for P::Nope; alias C for ScalarValues::Nope; alias D for T; }').issues())
                .toEqual(['unresolved-type A', 'unresolved-type B', 'unresolved-type C']);
        });

        it.each([
            ['a comment', 'comment X /* c */'],
            ['a documentation', 'doc X /* c */'],
            ['a dependency', 'part a; part b; dependency X from a to b;'],
            ['a metadata usage', 'metadata def M; metadata X : M;'],
            ['an accept action', 'action act { action X accept n; }'],
            ['a loop variable', 'action act { for X in (1, 2) { } }'],
            ['a connector end', 'part a; part b; connection c connect X ::> a to y ::> b;'],
        ])('is not reported for %s, which the server has no element for', (_, declaration) => {
            const owner = declaration.startsWith('action act {') ? declaration.replace(/ }$/, ' alias A for X; }') : `${declaration} alias A for X;`;
            expect(sysml(`package P { ${owner} }`).issues()).toEqual([]);
        });

        it('is reported in a definition or usage, and qualified by one, when no library type has a member of the name', () => {
            expect(sysml(`package P { part def V { part hub; alias A for Nope; package Q { alias B for Nope; } }
                part w : V { alias C for Nope; } alias D for V::Typo; alias E for w::hubb; }`).issues())
                .toEqual(['A', 'B', 'C', 'D', 'E'].map(name => `unresolved-type ${name}`));
        });

        it('is not reported in a view, whose exposed names are not known (SysML 7.26.2)', () => {
            expect(sysml('package P { package Q { part p1; } view v { expose Q::*; alias a for p1; } }').issues()).toEqual([]);
        });

        it('is reported as missing, not as circular, when it is imported or next to an import through a circular alias', () => {
            expect(sysml('package P { alias X for Nope; private import X::*; }').issues()).toEqual(['unresolved-type X']);
            expect(sysml('package P { alias C for C; private import C::*; alias X for Nope; }').issues()).toEqual(['circular-alias C', 'unresolved-type X']);
        });

        it.each(['a', 'p1', 'p2', 'sp', 'tp', 'subp', 'oSP', 'basisDirection'])(
            'is reported in a type when only a parameter of an expression body in the standard library has its name, %s, which no type inherits', name => {
                expect(sysml(`package P { part def T { alias A for ${name}; } alias B for T::${name}; }`).issues())
                    .toEqual(['unresolved-type A', 'unresolved-type B']);
            });

        it('is not reported in a type, which may inherit the name from the standard library (SysML 8.4.1)', () => {
            expect(sysml('package P { action def T { alias A for start; } alias B for T::start; }').issues()).toEqual([]);
        });
    });

    describe('an alias for a name of more than one element is reported, not resolved', () => {
        const packages = 'package A { part v; part only; } package B { part v; }';
        const imports = 'private import A::*; private import B::*;';

        it.each([
            ['imported from two packages', `${packages} package U { ${imports} alias S for v; }`, ['S']],
            ['also through another alias', `${packages} package U { ${imports} alias S for v; alias S2 for S; }`, ['S', 'S2']],
            ['declared twice in its namespace', 'part def X; attribute def X; alias S for X;', ['S']],
        ])('%s', (_, members, names) => {
            expect(sysml(`package P { ${members} }`).issues()).toEqual(names.map(name => `ambiguous-alias ${name}`));
        });

        it('but not when it is qualified, is imported once, or is one element imported twice', () => {
            const { targets, issues } = sysml(`package P { ${packages} package C { public import A::*; }
                package U { ${imports} alias Q for A::v; alias O for only; }
                package W { private import A::*; private import C::*; alias T for v; }
            }`);
            expect(targets('P::U::Q', 'alias')).toEqual(['P::A::v']);
            expect(targets('P::U::O', 'alias')).toEqual(['P::A::only']);
            expect(targets('P::W::T', 'alias')).toEqual(['P::A::v']);
            expect(issues()).toEqual([]);
        });

        it.each([
            ['a parameter', 'action def F { in scene; out image; } action f : F { in scene; out image; } alias A for f::image;', 'P::f::image'],
            ['a parameter, inside the usage', 'action def F { out image; } action f : F { out image; alias A for image; }', 'P::f::image'],
            ['a result', 'calc def F { return r; } calc f : F { return r; } alias A for f::r;', 'P::f::r'],
            ['a subject', 'requirement def F { subject s; } requirement f : F { subject s; } alias A for f::s;', 'P::f::s'],
            ['an end', 'connection def F { end a; end b; } connection def G :> F { end a; end b; } alias A for G::a;', 'P::G::a'],
            ['a feature that redefines the same one', 'attribute f; part def F { attribute f :>> P::f; } part def G :> F { attribute f :>> P::f; } alias A for G::f;', 'P::G::f'],
        ])('but not for %s that a type or usage declares again (KerML 8.3.3.3.4, SysML 7.17.2)', (_, members, target) => {
            const { dm, uri, issues } = sysml(`package P { ${members} }`);
            const registry = dm.getWorkspaceSymbolTable().getElementRegistry();
            const [alias] = new SysMLModelProvider(dm).getModel(uri, 1, ['relationships']).relationships!.filter(r => r.type === 'alias');
            expect(alias.targetId && registry.symbolsOf(registry.getElement(alias.targetId)!)[0].qualifiedName).toBe(target);
            expect(issues()).toEqual([]);
        });

        it('but not for an end that a KerML association declares again', () => {
            const { targets, issues } = kerml('package P { assoc F { end feature a; end feature b; } assoc G :> F { end feature a; end feature b; } alias A for G::a; }');
            expect(targets('P::A', 'alias')).toEqual(['P::G::a']);
            expect(issues()).toEqual([]);
        });

        it.each(['sysml', 'kerml'])('with a warning at the name of the alias, the same in the editor, `sysml/model` and the MCP tools, in %s', language => {
            const feature = language === 'kerml' ? 'feature' : 'part';
            const text = `package P {\npackage A { ${feature} v; }\npackage B { ${feature} v; }\n${imports}\nalias S for v;\nalias S2 for S;\n}`;
            const { dm, uri, targets } = serverOf({ [`main.${language}`]: text });
            expect(targets('P::S', 'alias')).toEqual([undefined]);
            const messageOf = (name: string) => `Alias '${name}' is not resolved: 'v' is the name of more than one member. Use a qualified name, or rename one of them.`;
            const expected = [['S', 4], ['S2', 5]].map(([name, line]) => ({ message: messageOf(String(name)), line: Number(line), character: 6 }));
            const at = ({ message, range }: { message: string; range: { start: { line: number; character: number } } }) => ({ message, ...range.start });
            const inEditor = new SemanticValidator(dm).validate(uri).filter(d => d.code === 'ambiguous-alias');
            expect(inEditor.map(at)).toEqual(expected);
            expect(inEditor.map(d => d.severity)).toEqual([DiagnosticSeverity.Warning, DiagnosticSeverity.Warning]);
            const inModel = new SysMLModelProvider(dm).getModel(uri, 1, ['diagnostics']).diagnostics!.filter(d => d.code === 'ambiguous-alias');
            expect(inModel.map(at)).toEqual(expected);
            expect(inModel.map(d => d.severity)).toEqual(['warning', 'warning']);
            expect(handleValidate(new McpContext(), text, uri).semanticIssues.filter(d => d.code === 'ambiguous-alias'))
                .toEqual(expected.map(({ message, line, character }) => ({ code: 'ambiguous-alias', message, severity: 'warning', line: line + 1, column: character + 1 })));
        });

        it('and shown in the hover', () => {
            const { dm, uri } = sysml(`package P { ${packages} ${imports}\nalias S for v;\n}`);
            const hover = new HoverProvider(dm).provideHover({ textDocument: { uri }, position: { line: 1, character: 6 } })!;
            expect((hover.contents as { value: string }).value).toContain('Alias for: `v`, which is ambiguous');
        });
    });

    describe('a name shared by an alias and another member is a clash by the kind of the element the alias is for (KerML 8.3.2.4.3)', () => {
        /** The code and name of each clash diagnostic of the editor; `sysml/model` reports the errors, and the same ones. */
        function clashesOf(language: string, text: string) {
            const { dm, uri } = serverOf({ [`main.${language}`]: text });
            const inEditor = new SemanticValidator(dm).validate(uri)
                .filter(d => d.code === 'ambiguous-namespace-name' || d.code === 'duplicate-definition')
                .map(d => `${d.code} ${d.message.slice(0, d.message.indexOf(':'))}`);
            const inModel = new SysMLModelProvider(dm).getModel(uri, 1, ['diagnostics']).diagnostics!
                .filter(d => d.code === 'ambiguous-namespace-name').map(d => `${d.code} ${d.message.slice(0, d.message.indexOf(':'))}`);
            expect(inModel).toEqual(inEditor.filter(clash => clash.startsWith('ambiguous-namespace-name')));
            return inEditor;
        }
        const error = (name: string) => `ambiguous-namespace-name Ambiguous name '${name}'`;
        const warning = (name: string) => `duplicate-definition Duplicate name '${name}'`;

        it.each([
            ['an element of the same kind', 'part def A; part def B; alias B for A;', 'B'],
            ['an element of a kind it conforms to', 'part def A; item def B; alias B for A;', 'B'],
            ['an element of the same kind, for a standard library element', 'attribute def R; alias R for ScalarValues::Integer;', 'R'],
            ['an alias for the same element', 'part def A; alias x for A; alias x for A;', 'x'],
            ['a package, for a package', 'package H; package K; alias H for K;', 'H'],
        ])('is an error with %s', (_, members, name) => {
            expect(clashesOf('sysml', `package P { ${members} }`)).toEqual([error(name), error(name)]);
        });

        it.each([
            ['an element of a distinguishable kind', 'part def A; part b; alias b for A;', 'b'],
            ['an alias for an element of a distinguishable kind', 'part def A; attribute def C; alias x for A; alias x for C;', 'x'],
            ['a package, for a definition', 'package H; part def K; alias H for K;', 'H'],
            ['another element, without an element of its own', 'part def B; alias B for Nope;', 'B'],
            ['a usage that is named after it', 'action go; alias g for go; perform g;', 'g'],
        ])('is a warning with %s', (_, members, name) => {
            expect(clashesOf('sysml', `package P { ${members} }`)).toEqual([warning(name), warning(name)]);
        });

        it('is an error on the short name of an element of the same kind', () => {
            expect(clashesOf('sysml', 'package P { part def <s> A; part def C; alias s for C; }'))
                .toEqual(["ambiguous-namespace-name Ambiguous short name 's'", error('s')]);
        });

        it('holds in KerML', () => {
            expect(clashesOf('kerml', 'package P { class A; class B; alias B for A; }')).toEqual([error('B'), error('B')]);
            expect(clashesOf('kerml', 'package P { class A; datatype D; alias x for A; alias x for D; }')).toEqual([warning('x'), warning('x')]);
        });

        it('leaves packages of one name one package, and a package and a definition of one name a warning', () => {
            expect(clashesOf('sysml', 'package P { package Z {} package Z {} package Q; part def Q; }')).toEqual([warning('Q'), warning('Q')]);
        });
    });

    describe('a circle or long chain of aliases is reported, not resolved', () => {
        it.each([
            ['itself', 'alias A for A;', ['A']],
            ['another alias', 'alias A for B; alias B for A;', ['A', 'B']],
            ['two others', 'alias A for B; alias B for C; alias C for A;', ['A', 'B', 'C']],
            ['a circle it is not on', 'alias A for B; alias B for A; alias C for A;', ['A', 'B', 'C']],
            ['a qualifier', 'alias A for B::x; alias B for A::y;', ['A', 'B']],
            ['itself, although an outer element has its name', 'part def T; part def D { alias T for T; }', ['T']],
        ])('to %s', (_, members, names) => {
            const expected = names.map(name => `circular-alias ${name}`);
            expect(sysml(`package P { ${members} }`).issues()).toEqual(expected);
            const reversed = members.split(/(?<=;) (?=alias)/).reverse().join(' ');
            expect(sysml(`package P { ${reversed} }`).issues()).toEqual(expected);
        });

        it('follows five aliases, and no more, whichever is resolved first', () => {
            const aliases = ['alias A1 for T;', ...[2, 3, 4, 5, 6, 7].map(i => `alias A${i} for A${i - 1};`)];
            for (const order of [aliases, [...aliases].reverse()]) {
                const { targets, issues } = sysml(`package P { part def T { part def I; } ${order.join(' ')} part a : A5::I; part b : A6; }`);
                expect(targets('P::A5', 'alias')).toEqual(['P::T']);
                expect(targets('P::a', 'typing')).toEqual(['P::T::I']);
                expect(targets('P::A6', 'alias')).toEqual([undefined]);
                expect(targets('P::b', 'typing')).toEqual([undefined]);
                expect(issues()).toEqual(['alias-too-deep A6', 'alias-too-deep A7']);
            }
        });

        // Each package imports the next one's definition through its own alias, so an import is nested in the one before.
        it.each([
            ['a chain', 7, false],
            ['a ring', 7, true],
        ])('is not one of aliases that the imports of other packages go through, in %s of packages, in any lookup order', (_, count, ring) => {
            const indices = Array.from({ length: count }, (_unused, i) => i);
            const next = (i: number) => (i + 1) % count;
            const importing = ring ? indices : indices.slice(0, -1);
            const { dm, issues } = sysml(indices.map(i => `package P${i} { part def Actual { part T${i}; } ${
                importing.includes(i) ? `alias A for P${next(i)}::Actual; public import A::*; ` : ''}}`).join('\n'));
            const table = dm.getWorkspaceSymbolTable();
            const indexes = table.getIndexes();
            for (const first of importing) {
                // A fresh resolver has nothing cached, so `first` decides what is computed within what.
                const resolver = new NamespaceResolver();
                const order = [first, ...importing.filter(i => i !== first)];
                const found = order.map(i => resolver.resolveNameIn(table.getSymbol(`P${i}`), `T${next(i)}`, indexes)?.qualifiedName);
                expect(found).toEqual(order.map(i => `P${next(i)}::Actual::T${next(i)}`));
            }
            expect(issues()).toEqual([]);
        });

        it('is not two packages that import each other through aliases, in either lookup order', () => {
            const { dm, issues } = sysml(`
                package P0 { part def D0 { part T0; } alias A0 for P1::A1; public import A0::*; }
                package P1 { part def D1; alias A1 for P0::D0; public import A1::*; }`);
            const table = dm.getWorkspaceSymbolTable();
            const indexes = table.getIndexes();
            for (const order of [['P0', 'P1'], ['P1', 'P0']]) {
                const resolver = new NamespaceResolver();
                expect(order.map(name => resolver.resolveNameIn(table.getSymbol(name), 'T0', indexes)?.qualifiedName))
                    .toEqual(['P0::D0::T0', 'P0::D0::T0']);
            }
            expect(issues()).toEqual([]);
        });

        it('is no reason to lose what a package imports through it, when the alias is resolved first', () => {
            const { dm, issues } = sysml(`
                package Lib { part def D { part f; } }
                package P0 { alias A for P1::D; }
                package P1 { public import Lib::*; public import P0::A::*; part g :> P1::f; }`);
            const table = dm.getWorkspaceSymbolTable();
            const indexes = table.getIndexes();
            for (const aliasFirst of [true, false]) {
                const resolver = new NamespaceResolver();
                if (aliasFirst) expect(resolver.aliasedElementOf(table.getSymbol('P0::A')!, indexes).symbol?.qualifiedName).toBe('Lib::D');
                expect(resolver.resolveNameIn(table.getSymbol('P1'), 'f', indexes)?.qualifiedName).toBe('Lib::D::f');
            }
            expect(issues()).toEqual([]);
        });

        it.each([
            ['outside every package', 'A', 'alias A for M::T;'],
            ['in another package', 'Q::A', 'package Q { alias A for M::T; }'],
        ])('is no reason to lose what a package imports through it from an element the package owns, for an alias %s', (_, alias, declaration) => {
            const { dm, issues } = sysml(`
                ${declaration}
                package M { part def T { part def I; } private import ${alias}::*; part i : I; }`);
            const table = dm.getWorkspaceSymbolTable();
            const indexes = table.getIndexes();
            for (const aliasFirst of [true, false]) {
                const resolver = new NamespaceResolver();
                if (aliasFirst) expect(resolver.aliasedElementOf(table.getSymbol(alias)!, indexes).symbol?.qualifiedName).toBe('M::T');
                expect(resolver.resolveNameIn(table.getSymbol('M'), 'I', indexes)?.qualifiedName).toBe('M::T::I');
            }
            expect(issues()).toEqual([]);
        });

        it('is not an alias whose target is not visible, when a type around it goes through circular ones', () => {
            const { dm, uri } = sysml(`package P {
                alias L for M; alias M for L;
                part def Outer :> L { part def Sub { part def D { protected part def prot; } alias A for D::prot; } }
            }`);
            // Validated before anything else resolves `Outer`'s general, which the check of the protected `prot` does then.
            const codes = ['circular-alias', 'unresolved-type'];
            expect(new SemanticValidator(dm).validate(uri).filter(d => codes.includes(String(d.code))).map(d => `${d.code} ${d.data.elementName}`).sort())
                .toEqual(['circular-alias L', 'circular-alias M', 'unresolved-type A']);
        });

        it('resolves a name in the first of 1500 packages that each import the next one\'s definition through an alias', () => {
            const last = 1499;
            const { dm } = sysml(Array.from({ length: last + 1 }, (_, i) => `package P${i} { part def D { part T${i}; } ${
                i < last ? `alias A for P${i + 1}::D; public import A::*; ` : ''}}`).join('\n'));
            const table = dm.getWorkspaceSymbolTable();
            expect(table.getResolver().resolveNameIn(table.getSymbol('P0'), 'T1', table.getIndexes())?.qualifiedName).toBe('P1::D::T1');
        });

        // Each package has an alias for an alias of every other one. The time grew about threefold with each package.
        it('ends for 16 packages that all import one another through aliases for aliases', () => {
            const count = 16;
            const indices = Array.from({ length: count }, (_, i) => i);
            const { dm } = sysml(indices.map(i => `package P${i} { part def D${i}; ${indices.filter(j => j !== i)
                .map(j => `alias A${i}_${j} for P${j}::A${j}_${(j + 1) % count}; public import A${i}_${j}::*;`).join(' ')} }`).join('\n'));
            const table = dm.getWorkspaceSymbolTable();
            const resolve = (name: string) => table.getResolver().resolveNameIn(table.getSymbol('P0'), name, table.getIndexes())?.qualifiedName;
            expect(resolve('Nope')).toBeUndefined();
            expect(resolve('D0')).toBe('P0::D0');
        });

        describe.each(['sysml', 'kerml'])('in %s', language => {
            const aliases = ['A for B', 'B for A', ...[1, 2, 3, 4, 5, 6].map(i => `C${i} for ${i === 1 ? 'P' : `C${i - 1}`}`)];
            const text = `package P {\n${aliases.map(alias => `alias ${alias};`).join('\n')}\n}`;
            const circular = (name: string) => `Circular alias '${name}': its target leads back to an alias. Use the name of an element.`;
            const tooDeep = "Alias 'C6' is not resolved: it goes through more than 5 aliases. Use the name of an element.";
            const isAliasIssue = (d: { code?: unknown }) => d.code === 'circular-alias' || d.code === 'alias-too-deep';

            it('is a warning at the name of the alias, the same in the editor and `sysml/model`', () => {
                const { dm, uri } = serverOf({ [`main.${language}`]: text });
                const at = (line: number, length: number) => ({ start: { line, character: 6 }, end: { line, character: 6 + length } });
                const expected = [
                    { code: 'circular-alias', message: circular('A'), range: at(1, 1) },
                    { code: 'circular-alias', message: circular('B'), range: at(2, 1) },
                    { code: 'alias-too-deep', message: tooDeep, range: at(8, 2) },
                ];
                expect(new SemanticValidator(dm).validate(uri).filter(isAliasIssue)
                    .map(({ code, message, range, severity }) => ({ code, message, range, severity })))
                    .toEqual(expected.map(issue => ({ ...issue, severity: DiagnosticSeverity.Warning })));
                expect(new SysMLModelProvider(dm).getModel(uri, 1, ['diagnostics']).diagnostics!.filter(isAliasIssue)
                    .map(({ code, message, range, severity }) => ({ code, message, range, severity })))
                    .toEqual(expected.map(issue => ({ ...issue, severity: 'warning' })));
            });

            it('is a warning in the validation of the MCP tools', () => {
                const { syntaxErrors, semanticIssues } = handleValidate(new McpContext(), text, `file:///main.${language}`);
                expect(syntaxErrors).toEqual([]);
                expect(semanticIssues.filter(isAliasIssue)).toEqual([
                    { code: 'circular-alias', message: circular('A'), severity: 'warning', line: 2, column: 7 },
                    { code: 'circular-alias', message: circular('B'), severity: 'warning', line: 3, column: 7 },
                    { code: 'alias-too-deep', message: tooDeep, severity: 'warning', line: 9, column: 7 },
                ]);
            });
        });

        it('is reported when symbols are validated without their table', () => {
            const { dm, uri } = sysml('package P { alias A for A; alias N for Nope; }');
            const symbols = dm.getWorkspaceSymbolTable().getSymbolsForUri(uri);
            const issues = SemanticValidator.validateSymbols(symbols, new Set(symbols.map(symbol => symbol.name)));
            expect(issues.filter(d => d.code === 'circular-alias' || d.code === 'unresolved-type').map(d => [d.code, d.data.elementName]))
                .toEqual([['circular-alias', 'A'], ['unresolved-type', 'N']]);
        });

        it('warns of a cycle of specializations through an alias, and not of a name shared with another package', () => {
            const { dm, uri } = sysml(`package P {
                part def A :> BA; part def B :> A; alias BA for B;
                calc def '*' :> DataFunctions::'*';
            }`);
            expect(new SemanticValidator(dm).validate(uri).filter(d => d.code === 'circular-specialization').map(d => d.message))
                .toEqual(['Circular specialization: A :> B :> A', 'Circular specialization: B :> A :> B']);
        });

        it('answers for redefinitions through aliases on a ring of 30 types', () => {
            // An unnamed redefinition now takes the name f (KerML 8.3.3.3.4), which would clash with its sibling.
            const types = Array.from({ length: 30 }, (_, i) => `part def T${i} :> T${(i + 1) % 30} { part f; alias al for f; part replacement :>> al; }`);
            expect(sysml(`package P { ${types.join(' ')} }`).targets('P::T0::al', 'alias')).toContain('P::T0::f');
        });

        it('reports an alias as ambiguous when a redefinition takes a sibling feature\'s name (KerML 8.3.3.3.4)', () => {
            const { dm, uri, targets } = sysml(`package P {
    part def Base { part f; alias A for f; }
    part def T :> Base { part f; alias al for f; part :>> Base::A; }
}`);
            expect(dm.getWorkspaceSymbolTable().getAllSymbols().filter(s => s.qualifiedName === 'P::T::f')).toHaveLength(2);
            expect(targets('P::T::al', 'alias')).toEqual([undefined]);
            expect(new SemanticValidator(dm).validate(uri).filter(d => d.code === 'ambiguous-alias'))
                .toHaveLength(1);
        });
    });

    it('shows in the hover which element an alias is for, or that it is not resolved', () => {
        const { dm, uri } = sysml('package P {\npart def T;\nalias A for T;\nalias N for Nope;\nalias R for ScalarValues::Real;\n}');
        const hover = (line: number) => (new HoverProvider(dm).provideHover({ textDocument: { uri }, position: { line, character: 6 } })!
            .contents as { value: string }).value;
        expect(hover(2)).toContain('Alias for: **PartDefinition** `P::T`');
        expect(hover(3)).toContain('Alias for: `Nope`, which is not resolved');
        expect(hover(4)).toContain('Alias for: **DataType** `ScalarValues::Real`');
    });

    it('follows the current text over open, change, remove and reopen', () => {
        const { dm, open, targets } = serverOf({
            'main.sysml': 'package P { alias L for Lib; part a : L::T; }',
            'lib.sysml': 'package Lib { part def T; }',
        });
        expect(targets('P::a', 'typing')).toEqual(['Lib::T']);
        open('lib.sysml', 'package Lib { part def U; }', 2);
        expect(targets('P::a', 'typing')).toEqual([undefined]);
        dm.remove('file:///lib.sysml');
        expect(targets('P::L', 'alias')).toEqual([undefined]);
        open('lib.sysml', 'package Lib { part def T; }', 1);
        expect(targets('P::a', 'typing')).toEqual(['Lib::T']);
    });

    it('follows the current texts of packages that import one another\'s definitions through aliases, over the files of two folders', () => {
        const fileOf = (i: number) => `${i % 2 === 0 ? 'folderA' : 'folderB'}/p${i}.sysml`;
        // Package `i` imports the next one's definition, which has a part `member`, through its own alias.
        const textOf = (i: number, member = `T${i}`) =>
            `package P${i} { part def Actual { part ${member}; } ${i < 6 ? `alias A for P${i + 1}::Actual; public import A::*; ` : ''}}`;
        const current = new Map([0, 1, 2, 3, 4, 5, 6].map(i => [fileOf(i), textOf(i)]));
        const server = serverOf(Object.fromEntries(current));
        /** What `T1` to `T6`, and `New1` to `New6`, are in the package before theirs, by the server's own resolver and its cached tables. */
        const membersOf = ({ dm }: { dm: DocumentManager }) => {
            const table = dm.getWorkspaceSymbolTable();
            return [1, 2, 3, 4, 5, 6].flatMap(i => [`T${i}`, `New${i}`].map(name => {
                const namespace = table.getSymbol(`P${i - 1}`);
                return namespace && table.getResolver().resolveNameIn(namespace, name, table.getIndexes())?.qualifiedName;
            })).filter(name => name !== undefined);
        };
        const expectMembers = (expected: string[]) => {
            expect(membersOf(server)).toEqual(expected);
            expect(membersOf(serverOf(Object.fromEntries(current)))).toEqual(expected);
        };
        const open = (i: number, text: string, version: number) => {
            current.set(fileOf(i), text);
            server.open(fileOf(i), text, version);
        };
        /** Every package's member, `renamed` called `New` in its own. */
        const all = (renamed?: number) => [1, 2, 3, 4, 5, 6].map(i => `P${i}::Actual::${i === renamed ? 'New' : 'T'}${i}`);
        expectMembers(all());

        open(3, textOf(3, 'New3'), 2);
        expectMembers(all(3));

        // Without the packages of the second folder, no alias of the first one has an element.
        for (const i of [1, 3, 5]) {
            current.delete(fileOf(i));
            server.dm.remove(`file:///${fileOf(i)}`);
        }
        expectMembers([]);
        expect(server.targets('P0::A', 'alias')).toEqual([undefined]);

        // Opened again at the version they had, one of them with another text.
        open(1, textOf(1, 'New1'), 1);
        open(3, textOf(3), 2);
        open(5, textOf(5), 1);
        expectMembers(all(1));
        expect(server.targets('P0::A', 'alias')).toEqual(['P1::Actual']);
    });
});
