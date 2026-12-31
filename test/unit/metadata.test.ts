import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { getStandardLibrary } from '../../server/src/library/standardLibrary.js';
import { SemanticValidator } from '../../server/src/providers/semanticValidator.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { HoverProvider } from '../../server/src/providers/hoverProvider.js';
import { DefinitionProvider } from '../../server/src/providers/definitionProvider.js';
import { DocumentSymbolProvider } from '../../server/src/providers/documentSymbolProvider.js';
import { generateMermaidDiagram } from '../../server/src/mcp/mermaidGenerator.js';
import { displayName, SysMLElementKind, type SysMLSymbol } from '../../server/src/symbols/sysmlElements.js';

async function buildST(text: string, uri = 'test://test.sysml') {
    const { parseDocument } = await import('../../server/src/parser/parseDocument.js');
    const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
    const result = parseDocument(text);
    const st = new SymbolTable();
    st.build(uri, result);
    return { st, result };
}

describe('Metadata parsing', () => {
    it('should parse metadata def with short name', async () => {
        const text = `
package test{
    private import Metaobjects::SemanticMetadata;

    part def Product{
        attribute partNumber;
        part components : Product;
    }
    metadata def <product> :> SemanticMetadata {
        :>> baseType = Product meta SysML::Definition;
    }

    metadata def <component> :> SemanticMetadata {
        :>> baseType = Product::components meta SysML::Usage;
    }

    #product part def myProductType{
        attribute redefines partNumber = "101";
        #component part myComponent{
            attribute redefines partNumber = "111";
        }
    }

    part myProductUsage : myProductType;
}
`;
        const { st } = await buildST(text);

        const symbols = st.getSymbolsForUri('test://test.sysml');

        const metadataSymbols = symbols.filter(s => s.kind.keyword === 'metadata def');
        expect(metadataSymbols.length).toBe(2);
        // `metadata def <product>` declares a short name and no name (KerML 8.3.2.1.2).
        expect(metadataSymbols.map(s => [s.name, s.shortName])).toEqual([['', 'product'], ['', 'component']]);

        // Verify annotated elements have correct names (not annotation names)
        const myProductType = symbols.find(s => s.name === 'myProductType');
        expect(myProductType).toBeDefined();
        expect(myProductType!.kind.keyword).toBe('part def');
        expect(myProductType!.metadataAnnotations).toEqual(['product']);

        const myComponent = symbols.find(s => s.name === 'myComponent');
        expect(myComponent).toBeDefined();
        expect(myComponent!.kind.keyword).toBe('part');
        expect(myComponent!.metadataAnnotations).toEqual(['component']);

        // Verify non-annotated elements have no annotations
        const product = symbols.find(s => s.name === 'Product');
        expect(product).toBeDefined();
        expect(product!.metadataAnnotations).toBeUndefined();
    });
});

const uri = 'test://metadata-usage.sysml';

/** The symbols of `text`, the owner of each, and the model's `annotation` relationships. */
function analyse(text: string) {
    const dm = new DocumentManager();
    dm.parse(TextDocument.create(uri, 'sysml', 1, text));
    const symbols = dm.getSymbolTable(uri)!.getSymbolsForUri(uri);
    const byId = new Map(symbols.map(s => [s.symbolId, s] as const));
    const model = new SysMLModelProvider(dm).getModel(uri, 1, ['relationships', 'elements']);
    const annotations = (model.relationships ?? []).filter(r => r.type === 'annotation');
    const usages = symbols.filter(s => s.kind === SysMLElementKind.MetadataUsage);
    const ownerOf = (s: SysMLSymbol) => (s.parentId ? byId.get(s.parentId) : undefined);
    const childrenOf = (s: SysMLSymbol) => symbols.filter(c => c.parentId === s.symbolId);
    const named = (name: string) => {
        const found = symbols.filter(s => s.name === name);
        expect(found, name).toHaveLength(1);
        return found[0];
    };
    return { symbols, usages, ownerOf, childrenOf, named, annotations, model };
}

const EXAMPLE = `package Demo {
    metadata def MD { attribute level : Integer; }
    part p {
        metadata m1 : MD { :>> level = 1; }
        @MD { :>> level = 2; }
    }
}`;

describe('metadata usage symbols (SysML 7.27.2, 8.2.2.27)', () => {
    it('gives a named metadata usage a symbol typed by its definition, owned by its owner', () => {
        const { named, ownerOf, usages } = analyse(EXAMPLE);
        const m1 = named('m1');
        expect(m1.kind).toBe(SysMLElementKind.MetadataUsage);
        expect(m1.typeNames).toEqual(['MD']);
        expect(ownerOf(m1)?.name).toBe('p');
        expect(usages).toHaveLength(2);
    });

    it('gives an anonymous `@MD` usage a symbol with no name, shown by its declaration', () => {
        const { usages, ownerOf } = analyse(EXAMPLE);
        const anonymous = usages.find(u => u.name === '')!;
        expect(anonymous.typeNames).toEqual(['MD']);
        expect(anonymous.declaration).toBe('@MD');
        expect(ownerOf(anonymous)?.name).toBe('p');
    });

    it('owns the body features with their values; the owner gets none of them', () => {
        const { usages, childrenOf, named } = analyse(EXAMPLE);
        for (const usage of usages) {
            const features = childrenOf(usage);
            expect(features.map(f => f.name)).toEqual(['level']);
            expect(features[0].featureValue?.expression).toBe(usage.name === 'm1' ? '1' : '2');
        }
        expect(childrenOf(named('p')).map(c => c.kind)).toEqual([SysMLElementKind.MetadataUsage, SysMLElementKind.MetadataUsage]);
    });

    it('names a body feature after the feature it redefines, in each form the grammar allows (SysML 7.27.2, 8.2.2.27; KerML 8.3.3.3.4)', () => {
        const { usages, childrenOf } = analyse(`package Demo {
    metadata def MD { attribute a : Integer; attribute b : Integer; attribute c : Integer; }
    metadata m : MD {
        :>> a = 1;
        ref :>> b = 2;
        c = 3;
    }
}`);
        expect(usages).toHaveLength(1);
        const features = childrenOf(usages[0]);
        expect(features.map(f => [f.name, f.kind, f.redefinedFeatureTargets, f.featureValue?.expression])).toEqual([
            ['a', SysMLElementKind.RefUsage, ['a'], '1'],
            ['b', SysMLElementKind.RefUsage, ['b'], '2'],
            ['c', SysMLElementKind.RefUsage, ['c'], '3'],
        ]);
    });

    it('owns the imports of its body: the metadata usage, not its owner (SysML 8.2.2.27 MetadataBody)', () => {
        const { usages, named } = analyse(`package Demo {
    package Lib { attribute v : Integer = 1; }
    metadata def MD { attribute level : Integer; }
    part p {
        metadata m1 : MD { private import Lib::v; :>> level = 1; }
        @MD { public import Lib::*; }
    }
}`);
        const imports = Object.fromEntries(usages.map(u => [u.name, u.importTargets?.map(i => i.target)]));
        expect(imports).toEqual({ m1: ['Lib::v'], '': ['Lib'] });
        expect(named('p').importTargets).toBeUndefined();
    });

    it('keeps the imports of the owner of a metadata usage with the owner', () => {
        const { usages, named } = analyse(`package Demo {
    package Lib { attribute v : Integer = 1; }
    metadata def MD;
    part p {
        private import Lib::v;
        @MD;
    }
}`);
        expect(named('p').importTargets?.map(i => i.target)).toEqual(['Lib::v']);
        expect(usages).toHaveLength(1);
        expect(usages[0].importTargets).toBeUndefined();
    });

    /** The names the `unresolved-type` check reports in `text`. */
    function unresolvedTypes(text: string): string[] {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        return new SemanticValidator(dm).validate(uri).filter(d => d.code === 'unresolved-type').map(d => d.message);
    }

    it('resolves a body feature typed by a name its metadata body imports', () => {
        const lib = 'package Lib { part def Engine; }\nmetadata def MD { attribute level : ScalarValues::Integer; }\n';
        expect(unresolvedTypes(`package Demo {\n${lib}@MD { :>> level : Engine; }\n}`)).toHaveLength(1);
        expect(unresolvedTypes(`package Demo {\n${lib}@MD { private import Lib::Engine; :>> level : Engine; }\n}`)).toEqual([]);
        expect(unresolvedTypes(`package Demo {\n${lib}metadata m : MD { private import Lib::Engine; ref :>> level : Engine; }\n}`)).toEqual([]);
    });

    it('resolves body features typed by library types, plain or qualified with their library package, and keeps their values', () => {
        // The plain names need the import; the qualified ones resolve without it.
        const text = `package Demo {
    private import ScalarValues::*;
    metadata def MD {
        attribute b : Boolean; attribute r : Real; attribute s : String; attribute i : Integer; attribute n : Natural;
        attribute qb : ScalarValues::Boolean; attribute qr : ScalarValues::Real; attribute qs : ScalarValues::String; attribute qi : ScalarValues::Integer;
    }
    metadata m : MD {
        :>> b : Boolean = true;
        :>> r : Real = 1.5;
        :>> s : String = "text";
        :>> i : Integer = 3;
        :>> n : Natural = 5;
        :>> qb : ScalarValues::Boolean = false;
        :>> qr : ScalarValues::Real = 2.5;
        :>> qs : ScalarValues::String = "q";
        :>> qi : ScalarValues::Integer = 4;
    }
}`;
        expect(unresolvedTypes(text)).toEqual([]);
        const { usages, childrenOf } = analyse(text);
        expect(childrenOf(usages[0]).map(c => [c.name, c.typeNames, c.featureValue?.expression])).toEqual([
            ['b', ['Boolean'], 'true'], ['r', ['Real'], '1.5'], ['s', ['String'], '"text"'], ['i', ['Integer'], '3'], ['n', ['Natural'], '5'],
            ['qb', ['ScalarValues::Boolean'], 'false'], ['qr', ['ScalarValues::Real'], '2.5'],
            ['qs', ['ScalarValues::String'], '"q"'], ['qi', ['ScalarValues::Integer'], '4'],
        ]);
    });

    it('keeps the imports of a metadata body from its owner and from sibling usages', () => {
        const lib = 'package Lib { part def Engine; }\nmetadata def MD { attribute level : ScalarValues::Integer; }\n';
        expect(unresolvedTypes(`package Demo {\n${lib}part p {\n@MD { private import Lib::Engine; }\nattribute e : Engine;\n}\n}`)).toHaveLength(1);
        expect(unresolvedTypes(`package Demo {\n${lib}part p {\n@MD { private import Lib::Engine; }\n@MD { :>> level : Engine; }\n}\n}`)).toHaveLength(1);
    });

    it('lists the usages in the element tree of sysml/model', () => {
        const { model } = analyse(EXAMPLE);
        const p = model.elements![0].children!.find(c => c.name === 'p')!;
        const kinds = (p.children ?? []).map(c => c.type);
        expect(kinds).toEqual(['metadata', 'metadata']);
        expect((p.children![0].children ?? []).map(c => c.name)).toEqual(['level']);
    });

    it('annotates its owner without an `about` list, by ID', () => {
        const { annotations, named, usages } = analyse(EXAMPLE);
        expect(annotations).toHaveLength(2);
        // KerML's Annotation (KerML 8.3.2.3), which SysML reuses: `kerml` in a SysML document too.
        expect(annotations.map(a => a.language)).toEqual(['kerml', 'kerml']);
        for (const usage of usages) {
            const relationship = annotations.find(a => a.sourceId === usage.symbolId)!;
            expect(relationship.targetId).toBe(named('p').symbolId);
        }
    });

    it('annotates each element of an `about` list, by ID, in order', () => {
        const { annotations, named, usages } = analyse(`package Demo {
    metadata def MD;
    part def D;
    part a;
    part b : D;
    @MD about a, D;
    metadata m2 : MD about b;
}`);
        const anonymous = usages.find(u => u.name === '')!;
        expect(annotations.filter(a => a.sourceId === anonymous.symbolId).map(a => a.targetId))
            .toEqual([named('a').symbolId, named('D').symbolId]);
        expect(annotations.filter(a => a.sourceId === named('m2').symbolId).map(a => a.targetId)).toEqual([named('b').symbolId]);
        expect(annotations).toHaveLength(3);
    });

    it('resolves a qualified `about` name, and leaves an unresolved one out', () => {
        const { annotations, named, usages } = analyse(`package Demo {
    metadata def MD;
    package Inner { part deep; }
    @MD about Inner::deep, missing;
}`);
        expect(annotations.map(a => a.targetId)).toEqual([named('deep').symbolId]);
        expect(usages).toHaveLength(1);
    });

    it('names an annotated element of another document, as one of its own', () => {
        const dm = new DocumentManager();
        const open = (uri: string, version: number, text: string) => dm.parse(TextDocument.create(uri, 'sysml', version, text));
        const targets = () => (new SysMLModelProvider(dm).getModel('test://a.sysml', 1, ['relationships']).relationships ?? [])
            .filter(r => r.type === 'annotation').map(r => [r.target, r.targetId]);
        const idOf = (name: string) => dm.getSymbolTable('test://b.sysml')!.getSymbolsForUri('test://b.sysml').find(s => s.name === name || s.shortName === name)?.symbolId;
        open('test://b.sysml', 1, "package Other { part far; part <sh>; part 'far away'; }");
        open('test://a.sysml', 1, "package Demo { metadata def MD; part near; @MD about Other::far, near, Other::sh, Other::'far away', Other; }");
        expect(targets().map(([target]) => target)).toEqual(['far', 'near', 'sh', 'far away', 'Other']);
        expect(targets()[0][1]).toBe(idOf('far'));
        // The other document changes: a renamed element is no longer found, the others keep their names.
        open('test://b.sysml', 2, "package Other { part distant; part <sh>; part 'far away'; }");
        expect(targets().map(([target]) => target)).toEqual(['near', 'sh', 'far away', 'Other']);
    });

    it('marks the annotation of the owner as implied (KerML 8.3.2.1.3), and none of an `about` list, the owner in it included', () => {
        const { annotations } = analyse(`package Demo {
    metadata def MD;
    part a {
        metadata m1 : MD;
        metadata m2 : MD about a;
        metadata m3 : MD { @MD; }
    }
    port def P { metadata m4 : MD; metadata m5 : MD about a; }
}`);
        expect(annotations.map(r => [r.source, r.target, r.isImplied])).toEqual([
            ['m1', 'a', true], ['m2', 'a', undefined], ['m3', 'a', true], ['@MD', 'm3', true],
            ['m4', 'P', true], ['m5', 'a', undefined], ['m4', '~P', true], ['m5', 'a', undefined],
        ]);
        expect(annotations.filter(r => 'isImplied' in r)).toHaveLength(5);
    });

    it('annotates no element for a malformed `about` list, and not the owner', () => {
        for (const about of ['about ;', 'about 1x;', 'about , ;']) {
            const { annotations, usages } = analyse(`package Demo {\n    metadata def MD;\n    part p { @MD ${about} }\n}`);
            expect(usages, about).toHaveLength(1);
            expect(annotations, about).toEqual([]);
        }
    });

    it.each([
        'about a, ;', 'about a,, b;', 'about , a;', 'about a b;', 'about a b, c;', 'about a about b;', 'about a, 1;', 'about a:: ;', 'about a.b;',
    ])('annotates none of the valid names in a malformed list: `%s`', about => {
        const { annotations, usages } = analyse(`package Demo {
    metadata def MD;
    part a; part b; part c;
    part p { metadata m : MD ${about} }
}`);
        expect(usages).toHaveLength(1);
        expect(annotations).toEqual([]);
    });

    it('keeps a complete `about` list when only the end of the usage is missing', () => {
        const { annotations, named } = analyse(`package Demo {
    metadata def MD;
    part a; part b;
    metadata m : MD about a, b
    part z;
}`);
        expect(annotations.map(a => a.targetId)).toEqual([named('a').symbolId, named('b').symbolId]);
    });

    it('resolves an `about` name from the namespace that owns the usage, not from inside it', () => {
        const { annotations, symbols, usages } = analyse(`package Demo {
    metadata def MD { attribute level : Integer; }
    part p {
        part level;
        part m;
        metadata m : MD about m, level { :>> level = 1; }
    }
}`);
        const usage = usages[0];
        const parts = symbols.filter(s => s.kind === SysMLElementKind.PartUsage);
        const idOfPart = (name: string) => parts.find(s => s.name === name)!.symbolId;
        // `m` is the part, not the usage itself; `level` is the part, not the body's feature.
        expect(annotations.filter(a => a.sourceId === usage.symbolId).map(a => a.targetId))
            .toEqual([idOfPart('m'), idOfPart('level')]);
    });

    it('keeps the `about` list of a metadata usage nested in a metadata body with the nested usage', () => {
        const { annotations, symbols, usages, ownerOf } = analyse(`package Demo {
    metadata def Outer;
    metadata def Inner;
    part a;
    part b;
    @Outer about b {
        @Inner about a;
        @Inner;
    }
}`);
        expect(usages).toHaveLength(3);
        const [outer, aboutA, plain] = usages;
        const idOf = (name: string) => symbols.find(s => s.kind === SysMLElementKind.PartUsage && s.name === name)!.symbolId;
        const targets = (usage: SysMLSymbol) => annotations.filter(a => a.sourceId === usage.symbolId).map(a => a.targetId);
        expect(ownerOf(aboutA)).toBe(outer);
        expect(targets(outer)).toEqual([idOf('b')]);
        expect(targets(aboutA)).toEqual([idOf('a')]);
        // Without `about`, a nested usage annotates its owner: the enclosing metadata usage.
        expect(targets(plain)).toEqual([outer.symbolId]);
    });

    it('types a metadata usage by its metadata definition, and its body features by the features they redefine, by ID', () => {
        const { model, named, usages, childrenOf } = analyse(EXAMPLE);
        const relationships = model.relationships ?? [];
        const md = named('MD');
        const level = childrenOf(md)[0];
        for (const usage of usages) {
            expect(relationships.filter(r => r.type === 'typing' && r.sourceId === usage.symbolId).map(r => r.targetId), usage.name).toEqual([md.symbolId]);
            const feature = childrenOf(usage)[0];
            expect(relationships.filter(r => r.type === 'redefinition' && r.sourceId === feature.symbolId).map(r => r.targetId), usage.name).toEqual([level.symbolId]);
        }
    });

    it.each([
        ['without `:` or a name', 'metadata MD about d { level = 1; }'],
        ['with `typed by`', 'metadata m typed by MD about d;'],
        ['after a user-defined keyword', '#Tag @MD about d;'],
        ['with a user-defined keyword and a name', '#Tag metadata m : MD about d { level = 1; }'],
    ])('declares a metadata usage %s', (_, usage) => {
        const { annotations, named, usages } = analyse(`package Demo {
    metadata def Tag;
    metadata def MD { attribute level : Integer; }
    part d;
    ${usage}
}`);
        expect(usages).toHaveLength(1);
        expect(usages[0].typeNames).toEqual(['MD']);
        expect(annotations.map(a => a.targetId)).toEqual([named('d').symbolId]);
    });

    it('gives a metadata usage outside any namespace a symbol, and annotates nothing', () => {
        const { annotations, usages } = analyse('metadata def MD;\n@MD;\n');
        expect(usages).toHaveLength(1);
        expect(annotations).toEqual([]);
    });

    it.each([
        'action', 'action def', 'state', 'state def', 'calc', 'calc def', 'requirement', 'requirement def', 'constraint def',
        'use case', 'use case def', 'view', 'view def', 'enum def', 'metadata def', 'interface def', 'item def',
        'port', 'port def', 'connection def', 'flow def', 'allocation def', 'occurrence', 'occurrence def', 'item', 'attribute def',
        'analysis', 'analysis def', 'verification', 'verification def', 'concern def', 'package',
    ])('declares a metadata usage in the body of a %s, annotating it', owner => {
        const { annotations, named, ownerOf, usages } = analyse(`package Demo {
    metadata def MD;
    ${owner} X { @MD; }
}`);
        // A port definition's conjugate has a copy, listed after it.
        const [usage] = usages;
        expect(usages).toHaveLength(owner === 'port def' ? 2 : 1);
        expect(ownerOf(usage)).toBe(named('X'));
        expect(annotations[0].targetId).toBe(named('X').symbolId);
    });

    it('copies the metadata usages of a port definition to its conjugated port definition (SysML 7.12.3, 8.3.12.2)', () => {
        const { annotations, named, symbols, usages } = analyse(`package Demo {
    metadata def MD { attribute level : Integer; }
    part q;
    port def P {
        in attribute a : Integer;
        @MD { :>> level = 1; }
        metadata m : MD about q;
    }
}`);
        const port = named('P');
        const conjugate = symbols.find(s => s.name === '~P')!;
        const ownedBy = (owner: SysMLSymbol) => symbols.filter(s => s.parentId === owner.symbolId);
        // The conjugate has the original's directed feature and metadata usages, each owned by it, and the usages' body features.
        expect(ownedBy(conjugate).map(s => `${s.kind}:${s.name}`)).toEqual([
            `${SysMLElementKind.AttributeUsage}:a`, `${SysMLElementKind.MetadataUsage}:`, `${SysMLElementKind.MetadataUsage}:m`,
        ]);
        expect(usages).toHaveLength(4);
        const [copyOfAnonymous] = ownedBy(conjugate).filter(s => s.kind === SysMLElementKind.MetadataUsage);
        expect(copyOfAnonymous.declaration).toBe('@MD');
        expect(copyOfAnonymous.conjugated).toBe(true);
        expect(copyOfAnonymous.ownedSpecializations?.map(s => [s.kind, s.target])).toEqual([['typing', 'MD']]);
        expect(ownedBy(copyOfAnonymous).map(s => s.name)).toEqual(['level']);
        // Without `about`, a copy annotates its owner, the conjugate; with it, the elements it names, as the original does.
        const targets = (owner: SysMLSymbol, name: string) => annotations
            .filter(a => symbols.find(s => s.symbolId === a.sourceId)?.parentId === owner.symbolId && symbols.find(s => s.symbolId === a.sourceId)?.name === name)
            .map(a => a.targetId);
        expect(targets(port, '')).toEqual([port.symbolId]);
        expect(targets(conjugate, '')).toEqual([conjugate.symbolId]);
        expect(targets(port, 'm')).toEqual([named('q').symbolId]);
        expect(targets(conjugate, 'm')).toEqual([named('q').symbolId]);
    });

    it('reports an unresolved metadata definition, and no clash between anonymous usages', () => {
        expect(unresolvedTypes('package Demo { part p { @Missing; metadata m : Missing2; } }')).toHaveLength(2);
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, 'package Demo { metadata def MD; part p { @MD; @MD; metadata m : MD; } }'));
        expect(new SemanticValidator(dm).validate(uri).filter(d => ['ambiguous-namespace-name', 'duplicate-definition', 'unused-definition', 'unresolved-type'].includes(String(d.code)))).toEqual([]);
    });

    it('reports two named metadata usages of one name in one namespace as a clash', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, 'package Demo { metadata def MD; part p { metadata m : MD; metadata m : MD; } }'));
        expect(new SemanticValidator(dm).validate(uri).filter(d => d.code === 'ambiguous-namespace-name')).toHaveLength(2);
    });

    it('declares a metadata usage in a package, a definition and a usage', () => {
        const { usages, ownerOf } = analyse(`package Demo {
    metadata def MD;
    @MD;
    part def D { @MD; metadata md : MD; }
    part u { @MD; }
}`);
        expect(usages.map(u => ownerOf(u)?.name)).toEqual(['Demo', 'D', 'D', 'u']);
    });

    it('nests a metadata usage in the body of another one, owning its features', () => {
        const { usages, ownerOf, childrenOf } = analyse(`package Demo {
    metadata def Inner { attribute x : Integer; }
    metadata def Outer { attribute i : Inner; }
    @Outer { :>> i { :>> x = 1; } }
}`);
        expect(usages).toHaveLength(1);
        const i = childrenOf(usages[0]).find(c => c.name === 'i')!;
        expect(ownerOf(i)).toBe(usages[0]);
        expect(childrenOf(i).map(c => c.name)).toEqual(['x']);
    });

    it('keeps prefix metadata (`#MD`) an annotation of its element, not a symbol of its own', () => {
        const { usages, named, annotations } = analyse(`package Demo {
    metadata def MD;
    #MD part r;
}`);
        expect(usages).toHaveLength(0);
        expect(annotations).toHaveLength(0);
        expect(named('r').metadataAnnotations).toEqual(['MD']);
    });

    it('keeps prefix metadata of nested elements on each element: none leaks to its owner or a sibling', () => {
        const { usages, named } = analyse(`package Demo {
    metadata def MD;
    #MD part p { #MD attribute x; part q { #MD part def Z; } part s; }
    #MD action act { #MD action inner; }
}`);
        expect(usages).toHaveLength(0);
        const tagged = ['p', 'x', 'Z', 'act', 'inner'];
        for (const name of tagged) expect(named(name).metadataAnnotations, name).toEqual(['MD']);
        for (const name of ['q', 's']) expect(named(name).metadataAnnotations, name).toBeUndefined();
    });

    it('keeps the short name of a metadata usage', () => {
        const { named } = analyse(`package Demo {
    metadata def MD;
    metadata <s1> m3 : MD;
}`);
        expect(named('m3').shortName).toBe('s1');
    });
});

describe('metadata body error recovery (SysML 8.2.2.27 MetadataBodyUsage)', () => {
    const header = `package Demo {
    metadata def MD { attribute level : Integer; attribute other : Integer; }
`;

    it('creates no element for a body usage without a redefined feature', () => {
        const { usages, childrenOf } = analyse(`${header}    metadata m : MD { :>> ; :>> other = 2; }\n}`);
        expect(childrenOf(usages[0]).map(c => [c.name, c.featureValue?.expression])).toEqual([['other', '2']]);
    });

    it('creates no element from the tokens left after a skipped `meta` in a value', () => {
        const { usages, childrenOf } = analyse(`${header}    metadata m : MD { :>> level = 1 meta Integer; :>> other = 2; }\n}`);
        expect(childrenOf(usages[0]).map(c => [c.name, c.featureValue?.expression])).toEqual([['level', '1'], ['other', '2']]);
    });

    /** The features of the first metadata usage in `body`, with their values. */
    function features(body: string): [string, string | undefined][] {
        const { usages, childrenOf } = analyse(`${header}    enum def Kind { k; }\n    part p { @MD { ${body} } }\n}`);
        return childrenOf(usages[0]).map(c => [c.name, c.featureValue?.expression]);
    }

    it.each([
        'level = Kind::; other = 2;', 'level = Kind::k::; other = 2;', 'level default = Kind::; other = 2;',
        'level = Kind::; :>> other = 2;', 'level = Kind::; ref other = 2;',
    ])('creates no element from an incomplete name in a value, and keeps the next feature: `%s`', body => {
        expect(features(body)).toEqual([['level', undefined], ['other', '2']]);
    });

    it.each([
        ['level = Kind::', 'level'], ['level = -Kind::;', 'level'], ['level = (Kind::);', 'level'], ['level = f(Kind::);', 'level'],
        ['level = f(1, Kind::);', 'level'], ['level = f(x = Kind::);', 'level'], ['level = g(f(Kind::k::));', 'level'], ['level = new K(Kind::);', 'level'],
        ['level = l[Kind::];', 'level'], ['level = 1 + Kind::;', 'level'], ['level = Kind::1;', 'level'],
    ])('creates no element from an incomplete name at the end of a value: `%s`', (body, name) => {
        expect(features(body).map(([feature]) => feature)).toEqual([name]);
    });

    it('creates no element from an incomplete name in a nested metadata body', () => {
        const { usages, childrenOf } = analyse(`${header}    @MD { level { other = Kind::; x = 1; } }\n}`);
        expect(childrenOf(childrenOf(usages[0])[0]).map(c => c.name)).toEqual(['other', 'x']);
    });

    it('keeps the next feature when only the `;` after a complete value is missing', () => {
        expect(features('level = Kind::k other = 2;')).toEqual([['level', 'Kind::k'], ['other', '2']]);
        expect(features('level = f() other = 2;')).toEqual([['level', 'f()'], ['other', '2']]);
        expect(features('level = () other = 2;')).toEqual([['level', '()'], ['other', '2']]);
    });

    it.each([
        ':>> ; level = 1; other = 2;', '; level = 1; other = 2;', 'level = 1; ) other = 2;',
    ])('keeps the features after a skipped token that belongs to no feature: `%s`', body => {
        expect(features(body)).toEqual([['level', '1'], ['other', '2']]);
    });

    it('takes the name, target and range of a feature after an unfinished one from its own text', () => {
        const { usages, childrenOf, model } = analyse(`package Demo {
    metadata def MD { attribute level : Integer; }
    @MD { :>> ;
        level = 1; }
}`);
        const [level] = childrenOf(usages[0]);
        const range = { start: { line: 3, character: 8 }, end: { line: 3, character: 13 } };
        expect(level.selectionRange).toEqual(range);
        expect(level.redefinedFeatureTargets).toEqual(['level']);
        expect(level.redefinedFeatureTargetRanges).toEqual([range]);
        expect(level.ownedSpecializations?.map(s => [s.kind, s.target, s.range])).toEqual([['redefinition', 'level', range]]);
        expect(model.relationships!.filter(r => r.type === 'redefinition' && r.sourceId === level.symbolId)[0].targetId).toBeDefined();
    });

    it('keeps a body usage whose own redefinition is valid when its value is broken', () => {
        const { usages, childrenOf } = analyse(`${header}    metadata m : MD { :>> level = ; }\n}`);
        expect(childrenOf(usages[0]).map(c => [c.name, c.featureValue?.expression])).toEqual([['level', undefined]]);
    });
});

describe('metadata usage with a skipped `about` keyword (SysML 8.2.2.27, KerML 8.3.2.3)', () => {
    it('annotates no owner when error recovery skipped the `about` of its clause', () => {
        const { usages, ownerOf } = analyse(`package Demo {
    part a;
    metadata def MD;
    metadata e : about a;
}`);
        expect(usages).toHaveLength(1);
        expect(ownerOf(usages[0])?.name).toBe('Demo');
        expect(usages[0].annotatedElements).toEqual([]);
    });
});

describe('metadata usage in a construct that is no element (KerML 8.3.2.3.3)', () => {
    const members = 'metadata def MD { attribute level : Integer; } metadata def K; part x; part y;';

    it.each([
        ['dependency', 'dependency x to y { metadata r : MD { level = 1; } }'],
        ['import', 'private import K::* { metadata r : MD { level = 1; } }'],
        ['expose', 'view v { expose x { metadata r : MD { level = 1; } } }'],
        ['first', 'action act { action s; first s { metadata r : MD { level = 1; } } }'],
    ])('gives none in the body of a relationship: %s', (_, member) => {
        const { annotations, symbols, usages } = analyse(`package Demo { ${members} ${member} part z; }`);
        expect(usages).toEqual([]);
        expect(annotations).toEqual([]);
        expect(symbols.filter(s => s.name === 'level')).toHaveLength(1);
        expect(symbols.some(s => s.name === 'z')).toBe(true);
    });

    it('reports no clash between metadata usages of one name in two dependencies', () => {
        const uri = 'test://clash.sysml';
        const dm = new DocumentManager();
        const clashes = (version: number, text: string) => {
            dm.parse(TextDocument.create(uri, 'sysml', version, `package Demo { ${members} ${text} }`));
            return new SemanticValidator(dm).validate(uri).filter(d => d.code === 'ambiguous-namespace-name');
        };
        expect(clashes(1, 'dependency x to y { metadata r : MD; } dependency y to x { metadata r : MD; }')).toEqual([]);
        expect(clashes(2, 'metadata r : MD; metadata r : MD;')).toHaveLength(2);
    });

    it.each([
        ['if and else', 'if true { @MD; } else { @MD; }', 2], ['while', 'while true { @MD; }', 1], ['for', 'for i in (1, 2) { @MD; }', 1],
    ])('annotates nothing in an unrepresented structured action-body namespace: %s', (_, node, count) => {
        const { annotations, usages } = analyse(`package Demo { ${members} action act { ${node} } }`);
        expect(usages).toHaveLength(count);
        expect(annotations).toEqual([]);
    });

    it.each([
        { label: 'accept', node: 'accept x { @MD; }', kind: SysMLElementKind.AcceptActionUsage },
        { label: 'send', node: 'send 1 via y { @MD; }', kind: SysMLElementKind.SendActionUsage },
        { label: 'assign', node: 'assign z := 1 { @MD; }', kind: SysMLElementKind.AssignmentActionUsage },
    ])('annotates the modeled $label node, not its enclosing action', ({ node, kind }) => {
        const { annotations, symbols, usages } = analyse(`package Demo { ${members} action act { ${node} } }`);
        const owners = symbols.filter(symbol => symbol.kind === kind);
        expect(owners).toHaveLength(1);
        expect(usages).toHaveLength(1);
        expect(annotations.map(annotation => [annotation.targetId, annotation.isImplied]))
            .toEqual([[owners[0].symbolId, true]]);
    });

    it.each(['action', 'part'])('annotates a represented %s nested in a structured action body', kind => {
        const { annotations, named } = analyse(`package Demo {
    metadata def MD;
    action act { if true { ${kind} nested { @MD; } } }
}`);
        expect(annotations.map(annotation => [annotation.targetId, annotation.isImplied]))
            .toEqual([[named('nested').symbolId, true]]);
    });

    it('annotates nothing in the body of a definition or usage declared by a user-defined keyword alone', () => {
        const { annotations, usages } = analyse(`package Demo { ${members} #K def X { @MD; } #K u { @MD; } }`);
        expect(usages).toHaveLength(2);
        expect(annotations).toEqual([]);
    });

    it('annotates the elements of an `about` list there, as anywhere', () => {
        const { annotations, named } = analyse(`package Demo { ${members} action act { if true { @MD about x; } } }`);
        expect(annotations.map(a => [a.targetId, a.isImplied])).toEqual([[named('x').symbolId, undefined]]);
    });

    it('annotates the construct when it is an element: an alias, a control node, a succession, a transition, a binding', () => {
        const { annotations } = analyse(`package Demo { ${members}
    alias a for x { @MD; }
    action act { action s; merge m { @MD; } then s { @MD; } }
    state st { state s1; state s2; transition t first s1 then s2 { @MD; } }
    binding b bind x = y { @MD; }
}`);
        expect(annotations.map(a => a.target)).toEqual(['a', 'm', 'm→s', 't', 'b']);
        expect(annotations.every(a => a.isImplied)).toBe(true);
    });
});

describe('a metadata usage is no feature of its owner (SysML 7.27.2)', () => {
    const uri = 'test://features.sysml';
    function open(text: string) {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        return { dm, symbols: dm.getSymbolTable(uri)!.getSymbolsForUri(uri) };
    }

    it('is not in the features of its owner in `resolvedTypes`', () => {
        const { dm } = open('package Demo { metadata def MD; part def D { part inner; metadata m : MD; @MD; } part d : D { @MD; } }');
        const types = new SysMLModelProvider(dm).getModel(uri, 1, ['resolvedTypes']).resolvedTypes!;
        expect(types['Demo::D'].features.map(f => f.name)).toEqual(['inner']);
        expect(types['Demo::d'].features).toEqual([]);
        expect(types['Demo::D::m'].specializationChain).toEqual(['MD']);
    });

    it('gets no naming hint, nor do the features of its body, whose names its definition declares', () => {
        const { dm } = open(`package Demo {
    metadata def MD { attribute Level; attribute a; }
    metadata MyNote : MD;
    @MD { Level = 1; a { Level = 2; } }
    part Upper { ref Other; metadata def Q { ref Deep; } }
}`);
        const hints = new SemanticValidator(dm).validate(uri).filter(d => d.code === 'naming-convention');
        // The definition's own feature, and every other usage, keep their hint.
        expect(hints.map(d => (d.data as { name: string }).name)).toEqual(['Level', 'Upper', 'Other', 'Deep']);
        expect(hints[0].range.start.line).toBe(1);
    });

    it('is no node of the general diagram, nor are the features of its body', () => {
        const { symbols } = open('package Demo { metadata def MD { attribute level; } part def D { part inner; @MD { level = 1; } metadata note : MD; } }');
        const { diagram, elementCount } = generateMermaidDiagram(symbols, symbols, 'general');
        expect(diagram).not.toMatch(/@MD|note|<<Metadata>>|<<Ref>>/);
        expect(diagram).toContain('class MD');
        expect(elementCount).toBe(4);
    });
});

describe('type of a metadata usage (SysML 8.3.27.3)', () => {
    const uri = 'test://type.sysml';
    function invalidTypes(text: string): string[] {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        return new SemanticValidator(dm).validate(uri).filter(d => d.code === 'invalid-metadata-type').map(d => d.message);
    }

    it('accepts a metadata definition, also through an alias and a qualified name', () => {
        expect(invalidTypes(`package Demo {
    package Lib { metadata def MD; }
    alias A for Lib::MD;
    metadata a : Lib::MD; metadata b : A; @Lib::MD; @A;
}`)).toEqual([]);
    });

    it('reports a type that is another kind of element, by its short name as well', () => {
        const text = `package Demo {
    metadata def MD;
    part def PD; part p; attribute att;
    metadata <sh> m : MD;
    metadata x : PD; metadata y : p; @att; @sh;
}`;
        expect(invalidTypes(text)).toHaveLength(4);
    });

    it('reports a package as type, by its name, qualified name, short name, global name and alias', () => {
        const messages = invalidTypes(`package Demo {
    package <sp> Inner { package Deep; metadata def MD; }
    alias A for Inner;
    metadata a : Inner; @Inner::Deep; metadata c typed by sp; @$::Demo; @A;
    metadata ok : Inner::MD;
}`);
        expect(messages).toHaveLength(5);
        expect(messages[0]).toContain("'Inner' is not a metadata definition");
    });

    it('accepts a metadata definition that is nearer than a package of the same name', () => {
        expect(invalidTypes('package Tag { metadata def Tag; part p { @Tag; } }')).toEqual([]);
        expect(invalidTypes('package Tag { metadata def Other; part p { @Tag; } }')).toHaveLength(1);
    });

    it('accepts an imported library metadata definition inside a package of the same name', () => {
        expect(getStandardLibrary()).toBeDefined();
        expect(invalidTypes('package Risk { private import RiskMetadata::*; part def PD; part p { @Risk; metadata x : PD; } }')).toEqual([
            expect.stringContaining("'PD' is not a metadata definition"),
        ]);
    });

    it('leaves an unresolved type to `unresolved-type`', () => {
        expect(invalidTypes('package Demo { part def PD; @Missing; @PD; }')).toEqual([expect.stringContaining("'PD' is not a metadata definition")]);
    });

    it('accepts a library metadata definition', () => {
        expect(invalidTypes('package Demo { metadata def Tag :> SemanticMetadata; part def PD; @Tag; metadata t : Tag; @PD; }')).toEqual([
            expect.stringContaining("'PD' is not a metadata definition"),
        ]);
    });

    it('reports the same types without an open document (`validateSymbols`)', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, 'package Demo { metadata def MD; part def PD; package Inner; @MD; @PD; metadata m : Inner; }'));
        const symbols = dm.getSymbolTable(uri)!.getSymbolsForUri(uri);
        const diagnostics = SemanticValidator.validateSymbols(symbols, new Set(symbols.map(s => s.name)), { uri, symbolTable: dm.getWorkspaceSymbolTable() });
        expect(diagnostics.filter(d => d.code === 'invalid-metadata-type').map(d => (d.data as { typeName: string }).typeName)).toEqual(['PD', 'Inner']);
    });
});

describe('typing of a KerML metadata feature (KerML 8.2.5.12)', () => {
    it('gives a typing relationship to its metaclass, by ID, for a named and an anonymous one', () => {
        const uri = 'test://typing.kerml';
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'kerml', 1, 'package K { metaclass MD; class C { metadata m : MD; @MD; } }'));
        const symbols = dm.getSymbolTable(uri)!.getSymbolsForUri(uri);
        const metaclass = symbols.find(s => s.name === 'MD')!;
        const features = symbols.filter(s => s.kind.keyword === 'metadata');
        const relationships = new SysMLModelProvider(dm).getModel(uri, 1, ['relationships']).relationships ?? [];
        expect(relationships.map(r => [r.type, r.language, r.sourceId, r.targetId]))
            .toEqual(features.map(f => ['typing', 'kerml', f.symbolId, metaclass.symbolId]));
        expect(features).toHaveLength(2);
    });
});

describe('SysML\'s `metadata def` in a KerML document (SysML 8.2.2.27)', () => {
    const uri = 'test://names.kerml';
    function elements(member: string): string[] {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'kerml', 1, `namespace K { ${member} feature z; }`));
        return dm.getSymbolTable(uri)!.getSymbolsForUri(uri).map(s => `${s.kind.keyword} ${displayName(s)}`);
    }

    it.each([
        'metadata def MD;', 'metadata def MD { feature level; }', 'metadata def MD { class C; }', 'metadata def MD about z;',
        "metadata def 'my md';", '#T metadata def MD;', 'private metadata def MD;', 'metadata def',
    ])('creates no metadata feature, and no element from its body: `%s`', member => {
        expect(elements(member)).toEqual(['namespace K', 'feature z']);
    });

    it.each([
        ['metadata def;', 'metadata metadata def'], ['metadata def about z;', 'metadata metadata def about z'],
        ['metadata def { }', 'metadata metadata def'], ['metadata def : M;', 'metadata def'], ['@def;', 'metadata @def'],
        ['metadata def; <s> f;', 'metadata metadata def', 'feature <s> f'],
    ])('keeps a metadata feature typed by, or named, `def`, which is a name in KerML: `%s`', (member, ...expected) => {
        expect(elements(member)).toEqual(['namespace K', ...expected, 'feature z']);
    });
});

describe('editor features of a metadata usage (SysML 7.27.2)', () => {
    const uri = 'test://editor.sysml';
    const text = `package Demo {
    metadata def MD { attribute level : Integer; }
    part a;
    metadata m : MD about a { :>> level = 1; }
    @MD;
}`;
    const lines = text.split('\n');
    const dm = new DocumentManager();
    dm.parse(TextDocument.create(uri, 'sysml', 1, text));
    /** The position one character into the first `word` in line `line`. */
    const at = (line: number, word: string) => ({ textDocument: { uri }, position: { line, character: lines[line].indexOf(word) + 1 } });
    const hover = (line: number, word: string) => (new HoverProvider(dm).provideHover(at(line, word))?.contents as { value: string } | undefined)?.value ?? '';

    it('hovers a metadata usage with its kind, qualified name and type', () => {
        expect(hover(3, 'm :')).toBe('**MetadataUsage** `m`\n\nQualified name: `Demo::m`\n\nType: `MD`');
    });

    it('hovers its metadata definition and its `about` target', () => {
        expect(hover(3, 'MD')).toContain('**MetadataDefinition** `MD`');
        expect(hover(4, 'MD')).toContain('**MetadataDefinition** `MD`');
        expect(hover(3, 'a {')).toContain('**PartUsage** `a`');
    });

    it('goes from the type, the anonymous usage\'s type and an `about` target to their declarations', () => {
        const definition = (line: number, word: string) => new DefinitionProvider(dm).provideDefinition(at(line, word) as never);
        expect(definition(3, 'MD')?.range.start).toEqual({ line: 1, character: 17 });
        expect(definition(4, 'MD')?.range.start).toEqual({ line: 1, character: 17 });
        expect(definition(3, 'a {')?.range.start).toEqual({ line: 2, character: 9 });
    });

    it('lists the usages in the document outline, with their body features', () => {
        const outline = new DocumentSymbolProvider(dm).provideDocumentSymbols({ textDocument: { uri } } as never);
        const members = outline[0].children!;
        expect(members.map(c => [c.name, c.detail])).toEqual([
            ['MD', 'MetadataDefinition'], ['a', 'PartUsage'], ['m', 'MetadataUsage'], ['@MD', 'MetadataUsage'],
        ]);
        expect(members[2].children!.map(c => c.name)).toEqual(['level']);
    });

    it.each([
        ['@MD about a;', '@MD'], ['@MD about a, b { }', '@MD'], ['metadata MD about a;', '@MD'], ['metadata : MD;', '@MD'],
        ['metadata typed by MD about a;', '@MD'], ['#Tag @MD about a;', '@MD'], ['@Lib::MD about a;', '@Lib::MD'], ["@'my md' about a;", "@'my md'"],
        ['metadata m : MD about a;', 'm'], ['metadata <s> : MD about a;', '<s>'],
    ])('shows a metadata usage without its `about` list, an anonymous one by its definition: `%s`', (usage, expected) => {
        const { usages } = analyse(`package Demo { ${usage} }`);
        expect(usages.map(displayName)).toEqual([expected]);
    });
});
