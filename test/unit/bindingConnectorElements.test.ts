import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { SysMLElementKind, SysMLSymbol } from '../../server/src/symbols/sysmlElements.js';

const uri = 'test://binding.sysml';

function load(text: string) {
    const dm = new DocumentManager();
    dm.parse(TextDocument.create(uri, 'sysml', 1, text));
    const symbols = dm.getSymbolTable(uri)!.getSymbolsForUri(uri);
    const byId = new Map(symbols.map(s => [s.symbolId, s] as const));
    const bindings = symbols.filter(s => s.kind === SysMLElementKind.BindingConnectorAsUsage);
    const ownerOf = (s: SysMLSymbol) => (s.parentId ? byId.get(s.parentId) : undefined);
    const all = new SysMLModelProvider(dm).getModel(uri, 1).relationships ?? [];
    return { symbols, bindings, ownerOf, all, relationships: all.filter(r => r.type === 'binding') };
}

const EXAMPLE = `package Demo {
    attribute def Fuel;
    part def Vehicle {
        part fuelTank { out fuelFlowOut : Fuel; }
        part engine { in fuelFlowIn : Fuel; }
        binding fuelFlowBinding bind fuelTank.fuelFlowOut = engine.fuelFlowIn;
        bind fuelTank.fuelFlowOut = engine.fuelFlowIn;
        binding bind fuelTank.fuelFlowOut = engine.fuelFlowIn { doc /* body */ }
        binding b1 [1] :> fuelFlowBinding bind fuelTank.fuelFlowOut = engine.fuelFlowIn;
        abstract binding prefixed bind fuelTank = engine;
    }
    part vehicle {
        part a { attribute x : Fuel; }
        part b { attribute y : Fuel; }
        bind a.x = b.y;
        binding usageBinding bind a = b;
    }
    part c { attribute bindings : Fuel; attribute binder : Fuel; bind bindings = binder; connection k connect a to b; }
}`;

describe('binding connectors as usages (SysML 7.13.3, 8.2.2.13.2)', () => {
    const { symbols, bindings, ownerOf, all, relationships } = load(EXAMPLE);
    const byName = (n: string) => bindings.find(s => s.name === n)!;

    it('gives a named binding in a definition an element under it, with its ends and a binding relationship', () => {
        const b = byName('fuelFlowBinding');
        expect(ownerOf(b)?.name).toBe('Vehicle');
        expect(b.ends).toEqual(['fuelTank.fuelFlowOut', 'engine.fuelFlowIn']);
        const rel = relationships.find(r => r.symbolId === b.symbolId)!;
        expect(rel.source).toBe('fuelTank.fuelFlowOut');
        expect(rel.target).toBe('engine.fuelFlowIn');
    });

    it('gives a binding without a declaration an anonymous element, with or without the keyword, and keeps its body out of the ends', () => {
        const anonymous = bindings.filter(s => !s.name && ownerOf(s)?.name === 'Vehicle');
        expect(anonymous).toHaveLength(2);
        for (const s of anonymous) expect(s.ends).toEqual(['fuelTank.fuelFlowOut', 'engine.fuelFlowIn']);
        // The body's documentation is the binding's own, and adds no end.
        expect(anonymous.filter(s => s.documentation?.includes('body'))).toHaveLength(1);
    });

    it('keeps a multiplicity, a prefix and a subsetting of another binding', () => {
        const b1 = byName('b1');
        expect(b1.multiplicity).toBe('1');
        expect(b1.ownedSpecializations?.map(s => [s.kind, s.target])).toEqual([['subsetting', 'fuelFlowBinding']]);
        expect(all.some(r => r.type === 'subsetting' && r.target === 'fuelFlowBinding')).toBe(true);
        expect(b1.ends).toEqual(['fuelTank.fuelFlowOut', 'engine.fuelFlowIn']);
        expect(byName('prefixed').prefixKeywords).toContain('abstract');
        expect(byName('prefixed').ends).toEqual(['fuelTank', 'engine']);
    });

    it('owns a binding in a usage\'s body by that usage', () => {
        expect(ownerOf(byName('usageBinding'))?.name).toBe('vehicle');
        expect(byName('usageBinding').ends).toEqual(['a', 'b']);
        expect(bindings.filter(s => ownerOf(s)?.name === 'vehicle')).toHaveLength(2);
    });

    it('keeps plain names and feature chains as written, and keyword-like names as ends', () => {
        expect(bindings.some(s => s.ends?.join() === 'a.x,b.y')).toBe(true);
        expect(bindings.some(s => s.ends?.join() === 'bindings,binder')).toBe(true);
    });

    it('keeps a connection\'s element', () => {
        expect(symbols.find(s => s.name === 'k')?.kind).toBe(SysMLElementKind.ConnectionUsage);
        expect(relationships).toHaveLength(bindings.length);
    });

    it('reports no type from its declaration text or its ends: a subsetting or an end is not a typing', () => {
        const { symbols } = load(`package T {
    part x; part y;
    binding b3 :> b bind x = y;
    binding b8 :>> b bind P::a.b = y;
    bind a.b = c::d.e;
    ref binding rb bind x.z = P::a.b;
    binding t1 : Fuel bind x = y;
}`);
        const attr = (n?: string) => symbols.filter(s => s.kind === SysMLElementKind.BindingConnectorAsUsage && (n === undefined ? !s.name : s.name === n)).map(s => s.typeNames);
        expect(attr('b3')).toEqual([[]]);
        expect(attr('b8')).toEqual([[]]);
        expect(attr('rb')).toEqual([[]]);
        expect(attr(undefined)).toEqual([[]]);
        expect(symbols.filter(s => s.kind === SysMLElementKind.BindingConnectorAsUsage && !s.name)).toHaveLength(1);
        expect(attr('t1')).toEqual([['Fuel']]);
    });
});

describe('binding specializations (SysML 7.13.3, 8.2.2.13.2)', () => {
    const { bindings, all } = load(`package Spec {
    part x; part y; part p; part q; part c;
    binding b0 bind x = y;
    binding b9 :>> b0 bind x = y;
    binding b10 => c bind x = y;
    binding b11 :> p, q bind x = y;
    binding b12 [0..*] ordered nonunique bind x = y;
}`);
    const byName = (n: string) => bindings.find(s => s.name === n)!;

    it('gives a redefinition of a binding a redefinition relationship to it', () => {
        const b9 = byName('b9');
        expect(b9.ownedSpecializations?.map(s => [s.kind, s.target])).toEqual([['redefinition', 'b0']]);
        const rel = all.filter(r => r.type === 'redefinition' && r.sourceId === b9.symbolId);
        expect(rel.map(r => r.target)).toEqual(['b0']);
    });

    it('gives a cross subsetting a crossSubsetting relationship to its target', () => {
        const b10 = byName('b10');
        expect(b10.ownedSpecializations?.map(s => [s.kind, s.target])).toEqual([['crossSubsetting', 'c']]);
        const rel = all.filter(r => r.type === 'crossSubsetting' && r.sourceId === b10.symbolId);
        expect(rel.map(r => r.target)).toEqual(['c']);
    });

    it('gives each subsetting in a comma-separated list its own subsetting relationship, in written order', () => {
        const b11 = byName('b11');
        expect(b11.ownedSpecializations?.map(s => [s.kind, s.target])).toEqual([['subsetting', 'p'], ['subsetting', 'q']]);
        const rel = all.filter(r => r.type === 'subsetting' && r.sourceId === b11.symbolId);
        expect(rel.map(r => r.target)).toEqual(['p', 'q']);
    });

    it('keeps the multiplicity range, ordered and nonunique of a binding', () => {
        const b12 = byName('b12');
        expect(b12.multiplicityRange).toEqual({ lower: 0, upper: '*' });
        expect(b12.prefixKeywords).toEqual(expect.arrayContaining(['ordered', 'nonunique']));
        expect(b12.ownedSpecializations ?? []).toEqual([]);
    });
});

describe('binding specialization spellings and lists (SysML 7.13.3, 8.2.2.13.2)', () => {
    const { bindings, all } = load(`package Spec {
    attribute def Fuel;
    attribute def Heat;
    part x; part y; part p; part q; part c;
    binding b0 bind x = y;
    binding b1 bind x = y;
    binding r1 ::> x bind x = y;
    binding r2 references x bind x = y;
    binding s1 subsets p bind x = y;
    binding d1 redefines b0 bind x = y;
    binding c1 crosses c bind x = y;
    binding t1 defined by Fuel bind x = y;
    binding t2 : Fuel, Heat bind x = y;
    binding d2 :>> b0, b1 bind x = y;
    binding o1 ordered bind x = y;
    binding o2 nonunique ordered bind x = y;
}`);
    const byName = (n: string) => bindings.find(s => s.name === n)!;
    const specs = (n: string) => byName(n).ownedSpecializations?.map(s => [s.kind, s.target]);
    const relTargets = (type: string, n: string) => all.filter(r => r.type === type && r.sourceId === byName(n).symbolId).map(r => r.target);

    it('gives a reference subsetting (`::>`) a referenceSubsetting relationship to its target', () => {
        expect(specs('r1')).toEqual([['referenceSubsetting', 'x']]);
        expect(relTargets('referenceSubsetting', 'r1')).toEqual(['x']);
    });

    it('reads the `references` keyword as a reference subsetting', () => {
        expect(specs('r2')).toEqual([['referenceSubsetting', 'x']]);
        expect(relTargets('referenceSubsetting', 'r2')).toEqual(['x']);
    });

    it('reads the `subsets` keyword as a subsetting', () => {
        expect(specs('s1')).toEqual([['subsetting', 'p']]);
        expect(relTargets('subsetting', 's1')).toEqual(['p']);
    });

    it('reads the `redefines` keyword as a redefinition', () => {
        expect(specs('d1')).toEqual([['redefinition', 'b0']]);
        expect(relTargets('redefinition', 'd1')).toEqual(['b0']);
    });

    it('reads the `crosses` keyword as a cross subsetting', () => {
        expect(specs('c1')).toEqual([['crossSubsetting', 'c']]);
        expect(relTargets('crossSubsetting', 'c1')).toEqual(['c']);
    });

    it('reads `defined by` as a typing, which reports its type', () => {
        expect(specs('t1')).toEqual([['typing', 'Fuel']]);
        expect(byName('t1').typeNames).toEqual(['Fuel']);
        expect(relTargets('typing', 't1')).toEqual(['Fuel']);
    });

    it('gives each typing in a comma-separated list its own typing relationship, in written order', () => {
        expect(specs('t2')).toEqual([['typing', 'Fuel'], ['typing', 'Heat']]);
        expect(byName('t2').typeNames).toEqual(['Fuel', 'Heat']);
        expect(relTargets('typing', 't2')).toEqual(['Fuel', 'Heat']);
    });

    it('gives each redefinition in a comma-separated list its own redefinition relationship, in written order', () => {
        expect(specs('d2')).toEqual([['redefinition', 'b0'], ['redefinition', 'b1']]);
        expect(relTargets('redefinition', 'd2')).toEqual(['b0', 'b1']);
    });

    it('keeps `ordered` alone, and `nonunique ordered` in either order, without a multiplicity', () => {
        expect(byName('o1').multiplicity).toBeUndefined();
        expect(byName('o1').prefixKeywords).toContain('ordered');
        expect(byName('o2').prefixKeywords).toEqual(expect.arrayContaining(['nonunique', 'ordered']));
    });
});
