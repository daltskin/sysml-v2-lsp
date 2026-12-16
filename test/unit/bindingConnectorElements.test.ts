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
