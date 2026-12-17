import { describe, expect, it } from 'vitest';
import { SysMLElementKind, type SysMLSymbol } from '../../server/src/symbols/sysmlElements.js';

/** Helper: parse text and build a symbol table for one document. */
async function buildST(text: string, uri = 'test://conjugate.sysml') {
    const { parseDocument } = await import('../../server/src/parser/parseDocument.js');
    const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
    const result = parseDocument(text);
    const st = new SymbolTable();
    st.build(uri, result);
    return { st, result, uri };
}

/** The conjugate symbols of a port definition, owned by it (SysML 7.12.3, 8.3.12.2). */
function conjugatesOf(symbols: SysMLSymbol[], port: SysMLSymbol): SysMLSymbol[] {
    return symbols.filter(s => s.kind === SysMLElementKind.ConjugatedPortDef && s.parentId === port.symbolId);
}

describe('conjugated port definitions (SysML 7.12.3, 8.3.12.2)', () => {
    it('gives each port definition one conjugate, named ~ plus its name, with the original\'s range', async () => {
        const { st, uri } = await buildST(`
package Demo {
    port def P;
    port def 'P-1';
}
`);
        const symbols = st.getSymbolsForUri(uri);
        const p = symbols.find(s => s.kind === SysMLElementKind.PortDef && s.name === 'P')!;
        const p1 = symbols.find(s => s.kind === SysMLElementKind.PortDef && s.name === 'P-1')!;

        const conjugateOfP = conjugatesOf(symbols, p);
        expect(conjugateOfP.map(s => s.name)).toEqual(['~P']);
        expect(conjugateOfP[0].kind.keyword).toBe('conjugated');
        expect(conjugateOfP[0].conjugated).toBe(true);
        expect(conjugateOfP[0].range).toEqual(p.range);
        expect(conjugateOfP[0].selectionRange).toEqual(p.selectionRange);

        expect(conjugatesOf(symbols, p1).map(s => s.name)).toEqual(['~P-1']);
    });

    it('conjugates the directions of the original\'s features and keeps inout', async () => {
        const { st, uri } = await buildST(`
package Demo {
    port def P {
        in x : ScalarValues::Real;
        out y : ScalarValues::Real;
        inout z : ScalarValues::Real;
    }
}
`);
        const symbols = st.getSymbolsForUri(uri);
        const p = symbols.find(s => s.kind === SysMLElementKind.PortDef && s.name === 'P')!;
        const conjugate = conjugatesOf(symbols, p)[0];
        const features = symbols.filter(s => s.parentId === conjugate.symbolId);
        const directions = Object.fromEntries(features.map(f => [f.name, f.prefixKeywords]));

        expect(directions).toEqual({ x: ['out'], y: ['in'], z: ['inout'] });
    });

    it('keeps each feature\'s short name in its conjugated copy, and gives the conjugate none of the port\'s', async () => {
        const { st, uri } = await buildST(`
package Demo {
    item def Fuel;
    port def <fp> FP { out item <fi> f : Fuel; }
}
`);
        const symbols = st.getSymbolsForUri(uri);
        const port = symbols.find(s => s.kind === SysMLElementKind.PortDef && s.name === 'FP')!;
        const conjugate = conjugatesOf(symbols, port)[0];
        const copy = symbols.find(s => s.parentId === conjugate.symbolId && s.name === 'f')!;

        expect(port.shortName).toBe('fp');
        expect(conjugate.shortName).toBeUndefined();
        expect(copy.shortName).toBe('fi');
        expect(copy.prefixKeywords).toEqual(['in']);
    });

    it('gives no conjugate to a conjugate', async () => {
        const { st, uri } = await buildST(`
package Demo {
    port def P;
}
`);
        const symbols = st.getSymbolsForUri(uri);
        const conjugate = symbols.find(s => s.kind === SysMLElementKind.ConjugatedPortDef)!;

        expect(conjugatesOf(symbols, conjugate)).toHaveLength(0);
    });

    it('types a usage by ~P and by P::\'~P\' the same way: by the conjugate, named P::~P', async () => {
        const { st, uri } = await buildST(`
package Demo {
    port def P;
    part a { port p : ~P; }
    part b { port p : P::'~P'; }
}
`);
        const symbols = st.getSymbolsForUri(uri);
        const usages = symbols.filter(s => s.kind === SysMLElementKind.PortUsage);

        expect(usages).toHaveLength(2);
        for (const usage of usages) {
            expect(usage.typeNames).toEqual(['P::~P']);
        }
    });

    it('types a usage by ~\'P-1\' and by \'P-1\'::\'~P-1\' the same way, for a port definition with an unrestricted name', async () => {
        const { st, uri } = await buildST(`
package Demo {
    port def 'P-1' { in x : ScalarValues::Real; }
    part a { port p : ~'P-1'; }
    part b { port p : 'P-1'::'~P-1'; }
}
`);
        const symbols = st.getSymbolsForUri(uri);
        const port = symbols.find(s => s.kind === SysMLElementKind.PortDef && s.name === 'P-1')!;
        const conjugate = conjugatesOf(symbols, port)[0];
        const usages = symbols.filter(s => s.kind === SysMLElementKind.PortUsage);

        expect(conjugate.name).toBe('~P-1');
        expect(usages).toHaveLength(2);
        for (const usage of usages) {
            expect(usage.typeNames).toEqual(['P-1::~P-1']);
        }
    });

    it('finds a port feature\'s own declaration at its name, not its conjugated copy, which shares the range', async () => {
        const { st, uri } = await buildST(`package Demo {
    part def Fuel;
    port def P {
        in item fuelReturn : Fuel;
    }
}
`);
        const symbol = st.findSymbolAtPosition(uri, 3, 16);
        expect(symbol?.name).toBe('fuelReturn');
        expect(symbol?.conjugated).toBeFalsy();
        expect(symbol?.typeNames).toEqual(['Fuel']);
    });

    it('navigates from a usage typed by ~P to the port definition P, not to the usage itself', async () => {
        const { TextDocument } = await import('vscode-languageserver-textdocument');
        const { DocumentManager } = await import('../../server/src/documentManager.js');
        const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
        const text = `package Demo {
    port def P { in x : ScalarValues::Real; }
    part c {
        port powerInPort : ~P;
    }
}
`;
        const uri = 'test://definition-conjugate.sysml';
        const doc = TextDocument.create(uri, 'sysml', 1, text);
        const dm = new DocumentManager();
        dm.parse(doc);
        const offset = text.indexOf('powerInPort') + 2;
        const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position: doc.positionAt(offset) });
        expect(location?.range.start.line).toBe(1);
    });
});
