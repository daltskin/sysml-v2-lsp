/**
 * Name resolution through inherited memberships (KerML 7.3.2.1, 7.3.2.2,
 * 8.2.3.5.3, 8.3.3.1.10 `Type::inheritedMemberships`): a definition's or
 * usage's members include the non-private members of the types it
 * specializes, less the features redefined there, and a redefined feature is
 * resolved from the generals of the redefining feature's owner (8.2.3.5.1) --
 * not to an unrelated element of the same name elsewhere.
 */
import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { NameReferences } from '../../server/src/symbols/nameReferences.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';

/** The declaration line go-to-definition finds for the first `name` after `marker` in `text`. */
async function definitionLine(text: string, marker: string, name: string, uri = 'test://inherited.sysml'): Promise<string | undefined> {
    const { TextDocument } = await import('vscode-languageserver-textdocument');
    const { DocumentManager } = await import('../../server/src/documentManager.js');
    const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
    const doc = TextDocument.create(uri, uri.endsWith('.kerml') ? 'kerml' : 'sysml', 1, text);
    const dm = new DocumentManager();
    dm.parse(doc);
    const offset = text.indexOf(name, text.indexOf(marker)) + 1;
    const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position: doc.positionAt(offset) });
    return location ? text.split('\n')[location.range.start.line].trim() : undefined;
}

/** The resolved members of the namespace named `qualifiedName`, by name, as their qualified names. */
async function resolvedMembers(text: string, qualifiedName: string): Promise<Map<string, (string | undefined)[]>> {
    const { TextDocument } = await import('vscode-languageserver-textdocument');
    const { DocumentManager } = await import('../../server/src/documentManager.js');
    const { buildSymbolIndexes, NamespaceResolver } = await import('../../server/src/symbols/namespaceResolver.js');
    const dm = new DocumentManager();
    dm.parse(TextDocument.create('test://inherited.sysml', 'sysml', 1, text));
    const symbolTable = dm.getWorkspaceSymbolTable();
    const indexes = buildSymbolIndexes(symbolTable.getAllSymbols());
    const members = new NamespaceResolver().getResolvedMembers(symbolTable.getSymbol(qualifiedName)!, indexes);
    return new Map([...members].map(([name, entries]) => [name, entries.map(entry => entry.symbol.qualifiedName)]));
}

/** What `name`, redefined by a feature of the type named `owningType`, resolves to (KerML 8.2.3.5.1). */
async function redefinedFeature(text: string, owningType: string, name: string): Promise<string | undefined> {
    const { TextDocument } = await import('vscode-languageserver-textdocument');
    const { DocumentManager } = await import('../../server/src/documentManager.js');
    const { buildSymbolIndexes, NamespaceResolver } = await import('../../server/src/symbols/namespaceResolver.js');
    const dm = new DocumentManager();
    dm.parse(TextDocument.create('test://inherited.sysml', 'sysml', 1, text));
    const symbolTable = dm.getWorkspaceSymbolTable();
    const indexes = buildSymbolIndexes(symbolTable.getAllSymbols());
    return new NamespaceResolver().resolveRedefinedFeature(symbolTable.getSymbol(owningType)!, name, indexes).symbol?.qualifiedName;
}

/**
 * What the first `name` after `marker` in `text` refers to, as `keyword qualifiedName`; 'ambiguous';
 * or undefined when unresolved. Unlike `definitionLine`, this is name resolution itself, with no
 * fallback to a symbol of that name elsewhere.
 */
function referenceTo(text: string, marker: string, name: string, uri = 'test://inherited.sysml'): string | undefined {
    const doc = TextDocument.create(uri, uri.endsWith('.kerml') ? 'kerml' : 'sysml', 1, text);
    const dm = new DocumentManager();
    dm.parse(doc);
    const reference = new NameReferences(dm).at(uri, doc.positionAt(text.indexOf(name, text.indexOf(marker)) + 1));
    if (!reference) return undefined;
    return reference.isAmbiguous ? 'ambiguous' : reference.symbol && `${reference.symbol.kind.keyword} ${reference.symbol.qualifiedName}`;
}

describe('name resolution through inherited memberships (KerML 7.3.2.1, 8.2.3.5.3)', () => {
    // A root-level `part2` the unqualified name must not resolve to.
    const subsetting = (redefinition: string) => `package Decoy {
    part part2;
}
package Redefinition {
    part def Part2;
    part def Part2R :> Part2;
    part part1 {
        part part2 : Part2 [0..*];
    }
    part part1S :> part1 {
        part part2R : Part2R ${redefinition} part2;
    }
}`;

    it('resolves a redefined feature to the one inherited through subsetting, `:>>` and `redefines` alike', async () => {
        expect(await definitionLine(subsetting(':>>'), 'part2R', 'part2;')).toBe('part part2 : Part2 [0..*];');
        expect(await definitionLine(subsetting('redefines'), 'part2R', 'part2;')).toBe('part part2 : Part2 [0..*];');
    });

    it('resolves the redefined feature of the SysML v2 spec\'s example (Table 4, "Redefinition")', async () => {
        // The spec's textual notation, with its definitions, beside a same-named `part2` declared elsewhere.
        const text = `package Other {
    part part2;
}
package Example {
    part def Part1;
    part def Part1S :> Part1;
    part def Part2;
    part def Part2R :> Part2;
    part part1 : Part1 [0..*] {
        part part2 : Part2 [0..*];
    }
    part part1S : Part1S [1] :> part1 {
        part part2R : Part2R :>> part2;
    }
}`;
        expect(await definitionLine(text, 'part2R', 'part2;')).toBe('part part2 : Part2 [0..*];');
        expect(await redefinedFeature(text, 'Example::part1S', 'part2')).toBe('Example::part1::part2');
        // part2R redefines part2, so part1S doesn't inherit it (`removeRedefinedFeatures`).
        const members = await resolvedMembers(text, 'Example::part1S');
        expect(members.get('part2R')).toEqual(['Example::part1S::part2R']);
        expect(members.has('part2')).toBe(false);
    });

    it('resolves a feature inherited through a usage\'s typing by a definition', async () => {
        const text = `package P {
    part wheels;
    part def Vehicle {
        part wheels [4];
    }
    part car : Vehicle {
        part spare :> wheels;
    }
}`;
        expect(await definitionLine(text, 'spare', 'wheels;')).toBe('part wheels [4];');
    });

    it('resolves a feature inherited through two levels of specialization', async () => {
        const text = `package P {
    part p [2];
    part def A {
        part p;
    }
    part def B :> A;
    part b : B {
        part q :>> p;
    }
}`;
        expect(await definitionLine(text, 'part q', 'p;')).toBe('part p;');
    });

    it('resolves a feature an anonymous usage inherits from its type', async () => {
        const text = `package P {
    part wheels;
    part def Vehicle {
        part wheels [4];
    }
    part : Vehicle {
        part spare :> wheels;
    }
}`;
        expect(await definitionLine(text, 'spare', 'wheels;')).toBe('part wheels [4];');
    });

    it('resolves an inherited feature by its short name, as by its name (KerML 8.2.3.5.3)', async () => {
        const text = `package P {
    part <w> wheel;
    part def Vehicle {
        part <w> wheels [4];
    }
    part car : Vehicle {
        part spare :> w;
    }
}`;
        expect(await definitionLine(text, 'spare', 'w;')).toBe('part <w> wheels [4];');
        expect((await resolvedMembers(text, 'P::car')).get('w')).toEqual(['P::Vehicle::wheels']);
    });

    it('does not inherit a feature an owned feature redefines, even under the same name', async () => {
        const text = `package P {
    part def A {
        part p;
        part r;
    }
    part def B :> A {
        part p :>> A::p;
    }
}`;
        const members = await resolvedMembers(text, 'P::B');
        expect(members.get('p')).toEqual(['P::B::p']);
        expect(members.get('r')).toEqual(['P::A::r']);
    });

    it('resolves a plain reference to a feature redefined under another name outward, not to the inherited one', async () => {
        const text = `package P {
    part old;
    part def A {
        part old [1];
    }
    part def B :> A {
        part renamed :>> old;
        part copy :> old;
    }
}`;
        expect(await definitionLine(text, 'renamed', 'old;')).toBe('part old [1];');
        expect(await definitionLine(text, 'copy', 'old;')).toBe('part old;');
    });

    it('resolves a reference in a redefining feature\'s body by normal name resolution, not as its redefinition target', async () => {
        const text = `package P {
    part old;
    part def A {
        part old [1];
    }
    part def B :> A {
        part renamed :>> old {
            part copy :> old;
        }
    }
}`;
        expect(await definitionLine(text, 'renamed', 'old {')).toBe('part old [1];');
        expect(await definitionLine(text, 'copy', 'old;')).toBe('part old;');
    });

    it('resolves a quoted redefinition target with the spaces in its name', async () => {
        const text = `package P {
    part 'old feature';
    part def A {
        part 'old feature' [1];
    }
    part def B :> A {
        part renamed :>> 'old feature';
    }
}`;
        expect(await definitionLine(text, 'renamed', '\'old feature\';')).toBe('part \'old feature\' [1];');
    });

    it('keeps variant naming and redefinition targets consistent across documents after a target rename', async () => {
        const { TextDocument } = await import('vscode-languageserver-textdocument');
        const { DocumentManager } = await import('../../server/src/documentManager.js');
        const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
        const { DocumentSymbolProvider } = await import('../../server/src/providers/documentSymbolProvider.js');
        const { SysMLModelProvider } = await import('../../server/src/model/sysmlModelProvider.js');
        const libUri = 'file:///ws/lib.sysml';
        const uri = 'file:///ws/variation.sysml';
        const libText = `package Lib {
    part '  wheel  ';
    part def Base {
        part '  wheel  ' [1];
    }
    part def Derived :> Base {
        part <s> spare :>> '  wheel  ';
    }
    part p : Derived;
}`;
        const text = `package Demo {
    private import Lib::*;
    variation part choice {
        variant p.s;
    }
}`;
        const dm = new DocumentManager();
        const libDoc = TextDocument.create(libUri, 'sysml', 1, libText);
        const doc = TextDocument.create(uri, 'sysml', 1, text);
        dm.parse(libDoc);
        dm.parse(doc);
        expect(dm.get(libUri)!.errors).toEqual([]);
        expect(dm.get(uri)!.errors).toEqual([]);
        const definition = new DefinitionProvider(dm);
        const redefined = definition.provideDefinition({
            textDocument: { uri: libUri },
            position: libDoc.positionAt(libText.indexOf("'  wheel  '", libText.indexOf('spare')) + 3),
        });
        expect(redefined).toMatchObject({ uri: libUri, range: { start: { line: 3 } } });
        const variantPosition = doc.positionAt(text.indexOf('p.s') + 2);
        expect(definition.provideDefinition({ textDocument: { uri }, position: variantPosition }))
            .toMatchObject({ uri: libUri, range: { start: { line: 6 } } });

        const outline = new DocumentSymbolProvider(dm);
        const model = new SysMLModelProvider(dm);
        const names = () => [
            outline.provideDocumentSymbols({ textDocument: { uri } })[0].children![0].children![0].name,
            model.getModel(uri, 1, ['elements']).elements![0].children[0].children[0].name,
        ];
        // The outline shows the short name the variant takes from `<s> spare` too (KerML 8.3.3.3.4).
        expect(names()).toEqual(['<s> spare', 'spare']);
        dm.parse(TextDocument.create(libUri, 'sysml', 2, libText.replace('spare', 'replacement')));
        expect(names()).toEqual(['<s> replacement', 'replacement']);
        expect(definition.provideDefinition({ textDocument: { uri }, position: variantPosition }))
            .toMatchObject({ uri: libUri, range: { start: { line: 6 } } });
    });

    it('resolves a quoted name with leading and trailing spaces, not the trimmed name', async () => {
        const text = `package P {
    part '  old feature   ';
    part 'old feature';
    part def A {
        part '  old feature   ' [1];
    }
    part def B :> A {
        part renamed :>> '  old feature   ';
        part copy :> '  old feature   ';
    }
}`;
        expect(await definitionLine(text, 'renamed', 'old feature   \';')).toBe('part \'  old feature   \' [1];');
        expect(await definitionLine(text, 'copy', 'old feature   \';')).toBe('part \'  old feature   \';');
    });

    it('resolves a qualified redefinition or subsetting target to the named member, not the inherited one', async () => {
        const text = `package P {
    part old;
    part ' my name ';
    part def A {
        part old [1];
        part ' my name ' [1];
    }
    part def B :> A {
        part renamed :>> P::old;
        part copy :> P::old;
        part renamedQuoted :>> P::' my name ';
        part copyQuoted :> P::' my name ';
        part renamedInherited :>> A::' my name ';
    }
}`;
        expect(await definitionLine(text, 'renamed ', 'old;')).toBe('part old;');
        expect(await definitionLine(text, 'copy ', 'old;')).toBe('part old;');
        expect(await definitionLine(text, 'renamedQuoted', 'my name \';')).toBe('part \' my name \';');
        expect(await definitionLine(text, 'copyQuoted', 'my name \';')).toBe('part \' my name \';');
        expect(await definitionLine(text, 'renamedInherited', 'my name \';')).toBe('part \' my name \' [1];');
        expect(await definitionLine(text, 'renamedQuoted', 'P::')).toBe('package P {');
    });

    it('does not inherit a feature that another inherited feature redefines', async () => {
        const text = `package P {
    part def A {
        part p;
    }
    part def B :> A {
        part q :>> p;
    }
    part def C :> A, B;
}`;
        const members = await resolvedMembers(text, 'P::C');
        expect(members.has('p')).toBe(false);
        expect(members.get('q')).toEqual(['P::B::q']);
    });

    it('lets an inherited member hide an imported one of the same name (KerML 7.3.2.1)', async () => {
        const text = `package Lib {
    part p;
}
package P {
    part def A {
        part p;
    }
    part def B :> A {
        private import Lib::*;
    }
}`;
        expect((await resolvedMembers(text, 'P::B')).get('p')).toEqual(['P::A::p']);
    });

    it('does not inherit a private member', async () => {
        const text = `package P {
    part def A {
        private part secret;
        protected part shared;
    }
    part def B :> A;
}`;
        const members = await resolvedMembers(text, 'P::B');
        expect(members.has('secret')).toBe(false);
        expect(members.get('shared')).toEqual(['P::A::shared']);
    });

    it('stops at a type that specializes itself', async () => {
        const text = `package P {
    part def A :> A {
        part p;
    }
}`;
        expect((await resolvedMembers(text, 'P::A')).get('p')).toEqual(['P::A::p']);
    });
});

describe('features inherited from KerML types (KerML 8.3.3.1)', () => {
    type ModelElement = { name: string; type: string; symbolId: string; children: ModelElement[]; relationships: { type: string; target: string; targetId?: string }[] };
    const elementsOf = (dm: DocumentManager, uri: string): ModelElement[] => {
        const flat = (elements: ModelElement[]): ModelElement[] => elements.flatMap(e => [e, ...flat(e.children)]);
        return flat(new SysMLModelProvider(dm).getModel(uri, 1, ['elements']).elements as ModelElement[]);
    };

    it('resolves a redefinition to a feature its owner inherits from a KerML type (KerML 8.3.3.1), through every general', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///i/k.kerml', 'kerml', 1, `package K {
    metaclass Meta { feature annotatedElement; }
    classifier A { feature x; }
    classifier B :> A;
    classifier C :> B { feature redefines x; }
    feature f : A { feature redefines x; }
}
`));
        dm.parse(TextDocument.create('file:///i/s.sysml', 'sysml', 1, `package S {
    private import K::*;
    metadata def M :> Meta { ref :>> annotatedElement; }
    part def D :> C { attribute :>> x; }
}
`));
        const kerml = elementsOf(dm, 'file:///i/k.kerml');
        const idOf = (owner: string, name: string) => {
            const parent = kerml.find(e => e.name === owner)!;
            return parent.children.find(e => e.name === name)!.symbolId;
        };
        const redefined = (elements: ModelElement[], owner: string) =>
            elements.find(e => e.name === owner)!.children.flatMap(e => e.relationships).find(r => r.type === 'redefinition')?.targetId;
        // Within KerML: through one and two generals, and from a feature's type.
        expect(redefined(kerml, 'C')).toBe(idOf('A', 'x'));
        expect(redefined(kerml, 'f')).toBe(idOf('A', 'x'));
        // From SysML: a definition specializing a KerML metaclass or classifier.
        const sysml = elementsOf(dm, 'file:///i/s.sysml');
        expect(redefined(sysml, 'M')).toBe(idOf('Meta', 'annotatedElement'));
        // `C`'s feature, named `x` after the feature it redefines (KerML 8.3.3.3.4), takes the place of `A`'s.
        expect(kerml.find(e => e.name === 'C')!.children.map(e => e.name)).toEqual(['x']);
        expect(redefined(sysml, 'D')).toBe(idOf('C', 'x'));
    });

    type ModelRelationship = { type: string; source?: string; sourceId?: string; target: string; targetId?: string };
    const relationshipsOf = (dm: DocumentManager, uri: string): ModelRelationship[] =>
        elementsOf(dm, uri).flatMap(e => e.relationships as ModelRelationship[]);
    const idOf = (elements: ModelElement[], owner: string, name?: string) => {
        const parent = elements.find(e => e.name === owner)!;
        return name === undefined ? parent.symbolId : parent.children.find(e => e.name === name)!.symbolId;
    };

    it('inherits through a type\'s specializations (KerML 8.2.4.1.1 `SpecializationPart`)', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///i/t.kerml', 'kerml', 1, `package K {
    class A { feature fa; }
    type T1 :> A;
    type T specializes A, T1 { feature :>> fa; }
}
`));
        const elements = elementsOf(dm, 'file:///i/t.kerml');
        const specializations = elements.find(e => e.name === 'T')!.relationships.filter(r => r.type === 'specializes');
        expect(specializations.map(r => [r.target, r.targetId])).toEqual([['A', idOf(elements, 'A')], ['T1', idOf(elements, 'T1')]]);
        const redefinition = elements.find(e => e.name === 'T')!.children[0].relationships.find(r => r.type === 'redefinition');
        expect(redefinition?.targetId).toBe(idOf(elements, 'A', 'fa'));
    });

    it('relates a relationship declared on its own from its specific to its general, without the specific inheriting through it (KerML 7.3.2.3, 8.2.4.1.2, 8.2.4.2.2, 8.2.4.3)', () => {
        const relationships = [
            'subclassifier B :> A;',
            'specialization S subtype D specializes A;',
            'typing x : A;',
            'subset C::g :> C::f;',
            'redefinition E::h :>> A::fa;',
        ];
        const types = 'class A { feature fa; } class B; class D; class C { feature f; feature g; } class E :> A { feature h; } feature x { feature :>> fa; }';
        const users = 'class B2 :> B { feature :>> fa; } class D2 :> D { feature :>> fa; }';
        // Declared before or after the elements they relate.
        for (const text of [`${types} ${relationships.join(' ')} ${users}`, `${relationships.join(' ')} ${users} ${types}`]) {
            const dm = new DocumentManager();
            dm.parse(TextDocument.create('file:///i/r.kerml', 'kerml', 1, `package K { ${text} }\n`));
            const elements = elementsOf(dm, 'file:///i/r.kerml');
            const standalone = relationshipsOf(dm, 'file:///i/r.kerml').filter(r => r.source !== undefined && ['B', 'D', 'x', 'C::g', 'E::h'].includes(r.source));
            const fa = idOf(elements, 'A', 'fa');
            expect(standalone.map(r => [r.type, r.source, r.sourceId, r.target, r.targetId]), text).toEqual([
                ['specializes', 'B', idOf(elements, 'B'), 'A', idOf(elements, 'A')],
                ['specializes', 'D', idOf(elements, 'D'), 'A', idOf(elements, 'A')],
                ['typing', 'x', idOf(elements, 'x'), 'A', idOf(elements, 'A')],
                ['subsetting', 'C::g', idOf(elements, 'C', 'g'), 'C::f', idOf(elements, 'C', 'f')],
                ['redefinition', 'E::h', idOf(elements, 'E', 'h'), 'A::fa', fa],
            ]);
            // The relationship is owned by the package, not by its specific: the specific inherits nothing through it.
            for (const owner of ['B2', 'D2', 'x']) {
                const redefinition = elements.find(e => e.name === owner)!.children[0].relationships.find(r => r.type === 'redefinition');
                expect(redefinition, `${owner}: ${text}`).toBeDefined();
                expect(redefinition!.targetId, `${owner}: ${text}`).toBeUndefined();
            }
        }
        // Through its own specializations, the same types inherit `fa`.
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///i/o.kerml', 'kerml', 1, 'package K { class A { feature fa; } class B :> A; class D specializes A; feature x : A { feature :>> fa; } class B2 :> B { feature :>> fa; } class D2 :> D { feature :>> fa; } }\n'));
        const owned = elementsOf(dm, 'file:///i/o.kerml');
        for (const owner of ['B2', 'D2', 'x']) {
            expect(owned.find(e => e.name === owner)!.children[0].relationships.find(r => r.type === 'redefinition')?.targetId, owner).toBe(idOf(owned, 'A', 'fa'));
        }
    });

    it('resolves neither an owned redefinition nor a protected member through a relationship declared on its own (KerML 8.2.3.5.1, 7.3.2.3)', () => {
        const declarations = 'class A { protected feature pf; feature f; }';
        const targets = (text: string) => {
            const dm = new DocumentManager();
            dm.parse(TextDocument.create('file:///i/p.kerml', 'kerml', 1, `package K { ${text} }\n`));
            const elements = elementsOf(dm, 'file:///i/p.kerml');
            const e = elements.find(element => element.name === 'E')!;
            return [e.children[0].relationships.find(r => r.type === 'redefinition'), e.children[1].relationships.find(r => r.type === 'subsetting')]
                .map(relationship => {
                    expect(relationship).toBeDefined();
                    return relationship!.targetId === undefined ? undefined : relationship!.targetId === idOf(elements, 'A', 'f') ? 'A::f' : relationship!.targetId === idOf(elements, 'A', 'pf') ? 'A::pf' : 'other';
                });
        };
        const user = 'class E { feature redefines f; feature q :> pf; }';
        for (const text of [`${declarations} ${user} subclassifier E :> A;`, `subclassifier E :> A; ${user} ${declarations}`]) {
            expect(targets(text), text).toEqual([undefined, undefined]);
        }
        expect(targets(`${declarations} class E :> A { feature redefines f; feature q :> pf; }`)).toEqual(['A::f', 'A::pf']);
    });

    it('gives the last feature of a feature chain declared as a specific no general (KerML 7.3.4.6)', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///i/ch.kerml', 'kerml', 1, `package K {
    class B { feature fb; }
    class A { feature p; }
    class O { feature a : A; feature b : B; subset a.p :> b; }
    class X :> A { feature :>> p { feature :>> fb; } }
}
`));
        const elements = elementsOf(dm, 'file:///i/ch.kerml');
        const [subset] = relationshipsOf(dm, 'file:///i/ch.kerml').filter(r => r.source === 'a.p');
        // The chained feature is no element of the model: no `sourceId`; its general still resolves.
        expect([subset.sourceId, subset.targetId]).toEqual([undefined, idOf(elements, 'O', 'b')]);
        // `A::p` doesn't inherit `B`'s features through it.
        const p = elements.find(e => e.name === 'X')!.children[0];
        expect(p.children[0].relationships.find(r => r.type === 'redefinition')?.targetId).toBeUndefined();
    });

    it('resolves a specific through the own specializations of its qualifier only, not through another relationship declared on its own (KerML 7.3.2.3, 8.2.3.5.1)', () => {
        const parts = ['class Base { class Inner; }', 'class Sub;', 'subclassifier Sub :> Base;', 'class G { feature g; }', 'subclassifier Sub::Inner :> G;', 'class W :> Base::Inner { feature :>> g; }'];
        for (const order of [[0, 1, 2, 3, 4, 5], [4, 2, 5, 3, 1, 0]]) {
            const dm = new DocumentManager();
            dm.parse(TextDocument.create('file:///i/si.kerml', 'kerml', 1, `package SI { ${order.map(i => parts[i]).join(' ')} }\n`));
            const elements = elementsOf(dm, 'file:///i/si.kerml');
            // `Sub` inherits no `Inner`: the specific is unresolved, and `W` inherits no `g`.
            const [relationship] = relationshipsOf(dm, 'file:///i/si.kerml').filter(r => r.source === 'Sub::Inner');
            expect([relationship.sourceId, relationship.targetId], order.join()).toEqual([undefined, idOf(elements, 'G')]);
            const redefinition = elements.find(e => e.name === 'W')!.children[0].relationships.find(r => r.type === 'redefinition');
            expect(redefinition, order.join()).toBeDefined();
            expect(redefinition!.targetId, order.join()).toBeUndefined();
        }
        // With `Sub :> Base` its own specialization, `Sub::Inner` is `Base::Inner`; the relationship still gives no inheritance.
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///i/so.kerml', 'kerml', 1, `package SI { class Base { class Inner; } class Sub :> Base; class G { feature g; } subclassifier Sub::Inner :> G; class W :> Base::Inner { feature :>> g; } }\n`));
        const elements = elementsOf(dm, 'file:///i/so.kerml');
        const [relationship] = relationshipsOf(dm, 'file:///i/so.kerml').filter(r => r.source === 'Sub::Inner');
        expect(relationship.sourceId).toBe(idOf(elements, 'Base', 'Inner'));
        expect(elements.find(e => e.name === 'W')!.children[0].relationships.find(r => r.type === 'redefinition')!.targetId).toBeUndefined();
    });

    it('inherits through an anonymous type (KerML 8.2.4.1.1)', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///i/an.kerml', 'kerml', 1, 'package K { class A { feature f; } type :> A { feature :>> f; } }\n'));
        const elements = elementsOf(dm, 'file:///i/an.kerml');
        const type = elements.find(e => e.type === 'type')!;
        expect(type.children[0].relationships.find(r => r.type === 'redefinition')?.targetId).toBe(idOf(elements, 'A', 'f'));
    });

    it('relates a relationship declared on its own across documents, whatever their order', () => {
        for (const order of [[0, 1], [1, 0]]) {
            const documents = [
                ['file:///i/a.kerml', 'package A { class Base { feature fb; } class Sub; }\n'],
                ['file:///i/b.kerml', 'package B { subclassifier A::Sub :> A::Base; class User :> A::Sub { feature :>> fb; } }\n'],
            ];
            const dm = new DocumentManager();
            for (const i of order) dm.parse(TextDocument.create(documents[i][0], 'kerml', 1, documents[i][1]));
            const a = elementsOf(dm, 'file:///i/a.kerml');
            const [relationship] = relationshipsOf(dm, 'file:///i/b.kerml').filter(r => r.source === 'A::Sub');
            expect([relationship.sourceId, relationship.targetId], order.join()).toEqual([idOf(a, 'Sub'), idOf(a, 'Base')]);
            // `Sub` inherits nothing through it, so neither does `User`.
            const user = elementsOf(dm, 'file:///i/b.kerml').find(e => e.name === 'User')!;
            const redefinition = user.children[0].relationships.find(r => r.type === 'redefinition');
            expect(redefinition, order.join()).toBeDefined();
            expect(redefinition!.targetId, order.join()).toBeUndefined();
        }
    });

    it('inherits through the typing of a connector, binding and succession (KerML 8.2.5.5)', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///i/c.kerml', 'kerml', 1, `package K {
    assoc A { end feature e1; end feature e2; feature fa; }
    feature a; feature b;
    connector n : A from a to b { feature :>> fa; }
    connector n3 : A (a, b) { feature :>> fa; }
    binding bb : A of a = b { feature :>> fa; }
    succession ss : A first a then b { feature :>> fa; }
}
`));
        const elements = elementsOf(dm, 'file:///i/c.kerml');
        for (const name of ['n', 'n3', 'bb', 'ss']) {
            const element = elements.find(e => e.name === name)!;
            expect(element.relationships.filter(r => r.type === 'typing').map(r => r.targetId), name).toEqual([idOf(elements, 'A')]);
            expect(element.children[0].relationships.find(r => r.type === 'redefinition')?.targetId, name).toBe(idOf(elements, 'A', 'fa'));
        }
    });
});

describe('features a redefinition declared on its own removes from inherited memberships (KerML 8.3.3.1.10 `removeRedefinedFeatures`)', () => {
    type Element = { name: string; symbolId: string; children: Element[]; relationships: { type: string; source?: string; sourceId?: string; targetId?: string }[] };
    /** Every element of `documents` (parsed in the given order) by qualified name, and the relationships of the elements. */
    const modelOf = (documents: [string, string][]) => {
        const dm = new DocumentManager();
        for (const [path, text] of documents) dm.parse(TextDocument.create(`file:///h/${path}`, path.endsWith('.kerml') ? 'kerml' : 'sysml', 1, `${text}\n`));
        const byName = new Map<string, Element>();
        const all: Element[] = [];
        const walk = (elements: Element[], prefix: string) => {
            for (const element of elements) {
                const name = `${prefix}${element.name}`;
                all.push(element);
                if (element.name) byName.set(name, element);
                walk(element.children, `${name}::`);
            }
        };
        for (const [path] of documents) walk(new SysMLModelProvider(dm).getModel(`file:///h/${path}`, 1, ['elements']).elements as Element[], '');
        const qualifiedNameOf = (id: string | undefined) => id === undefined ? undefined : [...byName].find(([, element]) => element.symbolId === id)?.[0];
        return {
            /** The qualified name of the target of `element`'s one relationship of `type`; undefined when unresolved. */
            targetOf: (element: string, type: string) => {
                const relationships = byName.get(element)!.relationships.filter(r => r.type === type);
                expect(relationships, element).toHaveLength(1);
                return qualifiedNameOf(relationships[0].targetId);
            },
            /** The qualified name of the specific of the relationship declared on its own written as `source`. */
            specificOf: (source: string) => {
                const relationships = all.flatMap(e => e.relationships).filter(r => r.source === source);
                expect(relationships, source).toHaveLength(1);
                return qualifiedNameOf(relationships[0].sourceId);
            },
        };
    };
    const kerml = (text: string) => modelOf([['k.kerml', `package P { ${text} }`]]);

    it('removes the redefined feature from the members of the redefining feature\'s owner, declared before or after it', () => {
        const declarations = 'class A { feature f; } class B :> A { feature g; } feature p :> B::f; feature q :> B::g;';
        for (const text of [`${declarations} redefinition B::g redefines A::f;`, `redefinition B::g redefines A::f; ${declarations}`]) {
            const model = kerml(text);
            expect(model.targetOf('P::p', 'subsetting'), text).toBeUndefined();
            expect(model.targetOf('P::q', 'subsetting'), text).toBe('P::B::g');
        }
        // Without the relationship, `B::f` is `A::f`.
        expect(kerml(declarations).targetOf('P::p', 'subsetting')).toBe('P::A::f');
    });

    it('removes it from the owner\'s specializations too, as the owned redefinition does', () => {
        for (const redefinition of ['class B :> A { feature g; } redefinition B::g redefines A::f;', 'class B :> A { feature g redefines f; }']) {
            const model = kerml(`class A { feature f; } ${redefinition} class C :> B; feature p :> C::f; class D :> B { feature redefines f; }`);
            expect(model.targetOf('P::p', 'subsetting'), redefinition).toBeUndefined();
            expect(model.targetOf('P::D::f', 'redefinition'), redefinition).toBeUndefined();
        }
    });

    it('removes the features of a chain of such redefinitions, and those of several redefining one feature', () => {
        const chain = kerml('class A { feature f; } class B :> A { feature g; } class C :> B { feature h; } redefinition C::h :>> B::g; redefinition B::g :>> A::f; feature pf :> C::f; feature pg :> C::g; feature ph :> C::h;');
        expect([chain.targetOf('P::pf', 'subsetting'), chain.targetOf('P::pg', 'subsetting'), chain.targetOf('P::ph', 'subsetting')]).toEqual([undefined, undefined, 'P::C::h']);
        const several = kerml('class A { feature f; } class B :> A { feature g1; feature g2; } redefinition B::g1 :>> A::f; redefinition B::g2 :>> A::f; feature pf :> B::f; feature p1 :> B::g1; feature p2 :> B::g2;');
        expect([several.targetOf('P::pf', 'subsetting'), several.targetOf('P::p1', 'subsetting'), several.targetOf('P::p2', 'subsetting')]).toEqual([undefined, 'P::B::g1', 'P::B::g2']);
    });

    it('keeps the feature inherited through another general, as an inherited feature\'s redefined features are its own redefinitions\' only (`allRedefinedFeatures`)', () => {
        // `C` inherits `A::f` from `A`, and `B::g`, which redefines `A::f` by a relationship declared on its own: `A::f` stays.
        expect(kerml('class A { feature f; } class B :> A { feature g; } redefinition B::g :>> A::f; class C :> A, B; feature p :> C::f;').targetOf('P::p', 'subsetting')).toBe('P::A::f');
        // By its own redefinition, `B::g` removes `A::f` from `C` too.
        expect(kerml('class A { feature f; } class B :> A { feature g redefines f; } class C :> A, B; feature p :> C::f;').targetOf('P::p', 'subsetting')).toBeUndefined();
    });

    it('removes it across documents and languages, in both document orders', () => {
        const documents: [string, string][] = [
            ['s.sysml', 'package S { part def A { attribute f; } part def B :> A { attribute g; } }'],
            ['r.kerml', 'package R { redefinition S::B::g redefines S::A::f; feature p :> S::B::f; feature q :> S::B::g; }'],
        ];
        for (const order of [documents, [...documents].reverse()]) {
            const model = modelOf(order);
            expect([model.targetOf('R::p', 'subsetting'), model.targetOf('R::q', 'subsetting')], order[0][0]).toEqual([undefined, 'S::B::g']);
        }
    });

    it('resolves a specific again once such a redefinition removed the feature it named, in both orders', () => {
        const relationships = ['redefinition C::g :>> A::f;', 'subset C::f :> Z::z;'];
        for (const order of [relationships, [...relationships].reverse()]) {
            const model = kerml(`class A { feature f; } class C :> A { feature g; } class Z { feature z; } ${order.join(' ')}`);
            expect([model.specificOf('C::g'), model.specificOf('C::f')], order.join(' ')).toEqual(['P::C::g', undefined]);
        }
    });

    it('ends on a redefinition naming the feature it removes, and on a cycle of two, with one result in every order', () => {
        const self = ['class A { feature f; } class B :> A { feature g; }', 'redefinition B::g redefines B::f;', 'feature p :> B::f;'];
        const cycle = ['class A { feature f; } class B :> A { feature g; } class C :> A { feature h; }', 'redefinition B::g :>> C::h;', 'redefinition C::h :>> B::g;', 'feature pb :> B::f; feature pc :> C::f;'];
        const outcomes = (parts: string[], read: (model: ReturnType<typeof kerml>) => unknown) => {
            const orders = parts.length === 3 ? [[0, 1, 2], [2, 1, 0], [1, 0, 2]] : [[0, 1, 2, 3], [3, 2, 1, 0], [2, 1, 3, 0]];
            return new Set(orders.map(order => JSON.stringify(read(kerml(order.map(i => parts[i]).join(' '))))));
        };
        expect(outcomes(self, model => [model.specificOf('B::g'), model.targetOf('P::p', 'subsetting')]).size).toBe(1);
        // `B::g` and `C::h` redefine features of the other type, which neither inherits: `A::f` stays in both.
        expect([...outcomes(cycle, model => [model.specificOf('B::g'), model.specificOf('C::h'), model.targetOf('P::pb', 'subsetting'), model.targetOf('P::pc', 'subsetting')])])
            .toEqual([JSON.stringify(['P::B::g', 'P::C::h', 'P::A::f', 'P::A::f'])]);
    });
});

describe('a redefinition in a portion resolves from the featuring instance it portions (SysML 8.3.9.4, 8.2.2.9.2)', () => {
    it('resolves a feature a snapshot redefines in a timeslice of an individual to the feature the individual inherits', async () => {
        const text = `package Demo {
    part def Context { attribute time; }
    individual def HomeContext :> Context;
    individual a : HomeContext {
        attribute t0 redefines time;
        timeslice m {
            snapshot s {
                attribute t1 redefines time;
            }
        }
    }
}
`;
        expect(await redefinedFeature(text, 'Demo::a::m::s', 'time')).toBe('Demo::Context::time');
        expect(await redefinedFeature(text, 'Demo::a', 'time')).toBe('Demo::Context::time');
    });

    it('resolves a feature a portion redefines to a feature declared in the enclosing part (the release example\'s `elapseTime`)', async () => {
        const text = `package Demo {
    part def Transport {
        attribute elapseTime;
        timeslice life {
            snapshot start {
                attribute e redefines elapseTime;
            }
        }
    }
}
`;
        expect(await redefinedFeature(text, 'Demo::Transport::life::start', 'elapseTime')).toBe('Demo::Transport::elapseTime');
    });

    it('resolves through several nested portions to the featuring instance of the outermost one, in either document order', async () => {
        const inOrder = (contextFirst: boolean) => {
            const context = 'part def Context { attribute time; }';
            const individual = `individual def HomeContext :> Context;
individual a : HomeContext {
    timeslice m {
        timeslice n {
            snapshot s {
                attribute t1 redefines time;
            }
        }
    }
}`;
            return `package Demo {\n    ${contextFirst ? `${context}\n    ${individual}` : `${individual}\n    ${context}`}\n}\n`;
        };
        for (const text of [inOrder(true), inOrder(false)]) {
            expect(await redefinedFeature(text, 'Demo::a::m::n::s', 'time')).toBe('Demo::Context::time');
        }
    });

    it('prefers a feature of the portion\'s own general to one of the featuring instance', async () => {
        const text = `package Demo {
    part def Context { attribute time; }
    part def Other { attribute time; }
    individual def HomeContext :> Context;
    individual a : HomeContext {
        timeslice m :> Other {
            attribute t1 redefines time;
        }
    }
}
`;
        expect(await redefinedFeature(text, 'Demo::a::m', 'time')).toBe('Demo::Other::time');
    });

    it('does not resolve a feature through a nested usage that is not a portion to the enclosing part\'s members', async () => {
        const text = `package Demo {
    part def Context { attribute time; }
    part def P :> Context {
        part q {
            attribute t redefines time;
        }
    }
}
`;
        expect(await redefinedFeature(text, 'Demo::P::q', 'time')).toBeUndefined();
    });
});

describe('a flow\'s body member and its payload of one name', () => {
    it('goes to the body member, not the payload, from a redefinition target of a flow that specializes the flow', () => {
        // A redefinition target is inherited from the redefining feature's owner's generals (KerML 8.2.3.5.1).
        const text = `package P {
    part def A;
    part a { port e; }
    part b { port e; }
    flow f1 of x : A from a.e to b.e { attribute x; }
    flow f2 :> f1 from a.e to b.e { attribute t :>> x; }
}`;
        expect(referenceTo(text, 't :>> x', 'x')).toBe('attribute P::f1::x');
    });

    it('goes to the body member, not the payload, from a `subsets` target, in SysML and KerML', () => {
        const sysml = `package P {
    part def A;
    part a { port e; }
    part b { port e; }
    flow f of x : A from a.e to b.e {
        attribute x;
        attribute w subsets x;
    }
}`;
        const kerml = `package P {
    class A;
    feature a { out feature e; }
    feature b { in feature e; }
    flow f : A of x : A from a.e to b.e {
        feature x;
        feature w subsets x;
    }
}`;
        expect(referenceTo(sysml, 'w subsets x', 'x')).toBe('attribute P::f::x');
        expect(referenceTo(kerml, 'w subsets x', 'x', 'test://inherited.kerml')).toBe('feature P::f::x');
    });
});

describe('an import through a flow with a body member and a payload of one name', () => {
    const flow = `package P {
    part def Fuel { attribute fa; }
    part a { port o; }
    part b { port i; }
    flow f of x : Fuel from a.o to b.i { part x { part c; } }
}`;

    for (const target of ['P::f::x::*', 'P::f::x::**', 'P::f::x']) {
        it(`resolves each segment of \`private import ${target}\` as without the payload`, () => {
            const text = `${flow}\npackage Q { private import ${target}; }`;
            expect(referenceTo(text, 'import', 'P')).toBe('package P');
            expect(referenceTo(text, 'import', 'f')).toBe('flow P::f');
            expect(referenceTo(text, 'import', 'x')).toBe('part P::f::x');
        });
    }

    it('imports the body member\'s members only, not the members its payload\'s type gives the payload', () => {
        const text = `${flow}\npackage Q { private import P::f::x::*; part y :> c; part z :> fa; }`;
        expect(referenceTo(text, 'part y', 'c')).toBe('part P::f::x::c');
        expect(referenceTo(text, 'part z', 'fa')).toBeUndefined();
    });

    it('resolves the same in KerML', () => {
        const text = `package P {
    class A;
    feature a { out feature e; }
    feature b { in feature e; }
    flow f : A of x : A from a.e to b.e { feature x { feature c; } }
}
package Q { private import P::f::x::*; }`;
        const uri = 'test://inherited.kerml';
        expect(referenceTo(text, 'import', 'P', uri)).toBe('package P');
        expect(referenceTo(text, 'import', 'x', uri)).toBe('feature P::f::x');
    });

    it('resolves an import inside the flow to the body member', () => {
        const text = `package P {
    part def Fuel;
    part a { port o; }
    part b { port i; }
    flow f of x : Fuel from a.o to b.i {
        part x { part c; }
        private import x::*;
        part y :> c;
    }
}`;
        expect(referenceTo(text, 'import x', 'x')).toBe('part P::f::x');
        expect(referenceTo(text, 'part y', 'c')).toBe('part P::f::x::c');
    });
});

describe('features inherited from standard library types over a document\'s lifetime', () => {
    /** The qualified names of the member `self` of `W::D`, resolved by `dm` after `text` is opened. */
    function selfOf(dm: DocumentManager, text: string): (string | undefined)[] {
        dm.parse(TextDocument.create('file:///w/lifetime.sysml', 'sysml', 1, text));
        const symbolTable = dm.getWorkspaceSymbolTable();
        const members = symbolTable.getResolver().getResolvedMembers(symbolTable.getSymbol('W::D')!, symbolTable.getIndexes());
        return (members.get('self') ?? []).map(entry => entry.symbol.qualifiedName);
    }

    // KerML 8.3.3.1.10: a library feature redefined by another inherited one (`Item::self` by `Part::self`) is not
    // inherited, and an owned redefinition replaces both; the same over open, change, close and reopen as fresh.
    it('inherits the same members as a fresh server after each open, change, close and reopen', () => {
        const part = 'package W { part def D :> Parts::Part; }';
        const item = 'package W { item def D :> Items::Item; }';
        const owned = 'package W { part def D :> Parts::Part { ref self : D :>> Parts::Part::self; } }';
        const dm = new DocumentManager();
        const steps: [string, string[]][] = [[part, ['Parts::Part::self']], [item, ['Items::Item::self']], [owned, ['W::D::self']]];
        for (const [text, expected] of steps) {
            expect(selfOf(dm, text)).toEqual(expected);
            expect(selfOf(new DocumentManager(), text)).toEqual(expected);
        }
        dm.remove('file:///w/lifetime.sysml');
        expect(selfOf(dm, part)).toEqual(['Parts::Part::self']);
    });
});

describe('parameters redefined by position (KerML 7.4.7.2, 7.4.7.3)', () => {
    const kerml = (behaviors: string, step: string) => `package Demo {
    ${behaviors}
    behavior Outer {
        in things; in index; in extra;
        ${step}
    }
}`;
    const insert = 'behavior Insert { in list; in index; }';
    const indexIn = (text: string) => referenceTo(text, 'value = ', 'index', 'test://parameters.kerml');

    it.each([
        ['a parameter at the same position under another name', insert, 'step s : Insert { in list; in value = index; }', 'Demo::Outer::index'],
        ['a step with fewer parameters, which inherits the rest', insert, 'step s : Insert { in value = index; }', 'Demo::Insert::index'],
        ['a written redefinition of another parameter', insert, 'step s : Insert { in list; in value redefines list = index; }', 'Demo::Insert::index'],
        ['a result parameter, which has no position', 'function F { in list; return r; in index; }', 'step s : F { in list; in value = index; }', 'Demo::Outer::index'],
        ['each of two generals', 'behavior A { in a; in other; } behavior Insert { in list; in index; }', 'step s : A, Insert { in list; in value = index; }', 'Demo::Outer::index'],
        ['a chain of generals that rename it', 'behavior Base { in list; in index; } behavior Insert specializes Base { in l; in i; }', 'step s : Insert { in list; in value = index; }', 'Demo::Outer::index'],
        ['a general that declares fewer parameters than it inherits', 'behavior Base { in list; in index; } behavior Middle specializes Base { in items; }', 'step s : Middle { in x; in value = index; }', 'Demo::Outer::index'],
        ['generals that specialize each other', 'behavior Insert specializes Other { in list; in index; } behavior Other specializes Insert { in l; in i; }', 'step s : Insert { in list; in value = index; }', 'Demo::Outer::index'],
    ])('resolves a value with %s', (_case, behaviors, step, expected) => {
        expect(indexIn(kerml(behaviors, step))).toMatch(new RegExp(` ${expected}$`));
    });

    it('resolves the same way for SysML actions', () => {
        const text = `package Demo {
    action def Insert { in list; in index; }
    action def Outer {
        in things; in index;
        action s : Insert { in list; in value = index; }
    }
}`;
        expect(referenceTo(text, 'value = ', 'index')).toMatch(/ Demo::Outer::index$/);
    });
});
