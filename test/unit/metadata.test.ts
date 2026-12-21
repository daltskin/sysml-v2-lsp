import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SemanticValidator } from '../../server/src/providers/semanticValidator.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { SysMLElementKind, type SysMLSymbol } from '../../server/src/symbols/sysmlElements.js';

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
        const lib = 'package Lib { part def Engine; }\nmetadata def MD { attribute level : Integer; }\n';
        expect(unresolvedTypes(`package Demo {\n${lib}@MD { :>> level : Engine; }\n}`)).toHaveLength(1);
        expect(unresolvedTypes(`package Demo {\n${lib}@MD { private import Lib::Engine; :>> level : Engine; }\n}`)).toEqual([]);
        expect(unresolvedTypes(`package Demo {\n${lib}metadata m : MD { private import Lib::Engine; ref :>> level : Engine; }\n}`)).toEqual([]);
    });

    it('keeps the imports of a metadata body from its owner and from sibling usages', () => {
        const lib = 'package Lib { part def Engine; }\nmetadata def MD { attribute level : Integer; }\n';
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

    it('annotates no element for a malformed `about` list, and not the owner', () => {
        for (const about of ['about ;', 'about 1x;', 'about , ;']) {
            const { annotations, usages } = analyse(`package Demo {\n    metadata def MD;\n    part p { @MD ${about} }\n}`);
            expect(usages, about).toHaveLength(1);
            expect(annotations, about).toEqual([]);
        }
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
        ['without `:` or a name', 'metadata MD about d { level = 1; }', 1],
        ['with `typed by`', 'metadata m typed by MD about d;', 1],
        ['after a user-defined keyword', '#Tag @MD about d;', 1],
        ['with a user-defined keyword and a name', '#Tag metadata m : MD about d { level = 1; }', 1],
    ])('declares a metadata usage %s', (_, usage, count) => {
        const { annotations, named, usages } = analyse(`package Demo {
    metadata def Tag;
    metadata def MD { attribute level : Integer; }
    part d;
    ${usage}
}`);
        expect(usages).toHaveLength(count);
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
    ])('declares a metadata usage in the body of a %s, annotating it', owner => {
        const { annotations, named, ownerOf, usages } = analyse(`package Demo {
    metadata def MD;
    ${owner} X { @MD; }
}`);
        const [usage] = usages;
        expect(usages).toHaveLength(1);
        expect(ownerOf(usage)).toBe(named('X'));
        expect(annotations.map(a => a.targetId)).toEqual([named('X').symbolId]);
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

    it('gives a metadata usage a symbol in a KerML-free SysML document with a short name', () => {
        const { named } = analyse(`package Demo {
    metadata def MD;
    metadata <s1> m3 : MD;
}`);
        expect(named('m3').shortName).toBe('s1');
    });
});
