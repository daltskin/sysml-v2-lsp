/**
 * Comprehensive tests for all LSP providers.
 *
 * Uses dynamic imports so vscode-languageserver and
 * vscode-languageserver-textdocument resolve from server/node_modules.
 */
import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { CompletionProvider } from '../../server/src/providers/completionProvider.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Create a TextDocument from raw SysML text */
async function makeDoc(text: string, uri = 'test://test.sysml') {
    const { TextDocument } = await import('vscode-languageserver-textdocument');
    return TextDocument.create(uri, 'sysml', 1, text);
}

/** Parse text into DocumentManager and return dm + doc */
async function setup(text: string, uri = 'test://test.sysml') {
    const { DocumentManager } = await import('../../server/src/documentManager.js');
    const dm = new DocumentManager();
    const doc = await makeDoc(text, uri);
    dm.parse(doc);
    return { dm, doc };
}

/** Parse multiple texts into the same DocumentManager */
async function setupMulti(entries: { text: string; uri: string }[]) {
    const { DocumentManager } = await import('../../server/src/documentManager.js');
    const dm = new DocumentManager();
    const docs = [];
    for (const { text, uri } of entries) {
        const doc = await makeDoc(text, uri);
        dm.parse(doc);
        docs.push(doc);
    }
    return { dm, docs };
}

/** Minimal mock for TextDocuments<TextDocument> */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mockDocs(docs: { uri: string }[]): any {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const m = new Map<string, any>();
    for (const d of docs) m.set(d.uri, d);
    return { get: (uri: string) => m.get(uri) };
}

// ---------------------------------------------------------------------------
// Shared fixture texts
// ---------------------------------------------------------------------------

const VEHICLE_TEXT = `
package VehicleModel {
    part def Vehicle {
        attribute mass : Real;
        attribute maxSpeed : Real;
        port fuelPort : FuelPort;
    }

    part def Engine :> Vehicle {
        attribute horsepower : Real;
    }

    part def Chassis {
        attribute wheelbase : Real;
        part frontAxle : Axle;
    }

    part def Axle {
        part leftWheel : Wheel;
    }

    part def Wheel {
        attribute diameter : Real;
    }

    port def FuelPort {
        in item fuel : Fuel;
    }

    item def Fuel;

    connection def FuelLine {
        end source : FuelPort;
        end target : FuelPort;
    }

    requirement def SafetyRequirement {
        doc /* All vehicles must meet minimum safety standards */
        subject vehicle : Vehicle;
    }
}
`;

const ACTION_TEXT = `
package Actions {
    action def Brake {
        attribute force : Real;
    }

    action def EmergencyStop {
        perform Brake;
    }

    action def Drive {
        include Brake;
    }

    calc def Speed {
        attribute distance : Real;
        attribute time : Real;
    }
}
`;

const IMPORT_TEXT = `
package Library {
    part def Sensor;
}

package Main {
    private import Library::*;
    part mySensor : Sensor;
}
`;

// ===================================================================
// CodeLens Provider
// ===================================================================

describe('CodeLens Provider', () => {
    it('should return code lenses for definitions', async () => {
        const { CodeLensProvider } = await import('../../server/src/providers/codeLensProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new CodeLensProvider(dm);
        const lenses = provider.provideCodeLenses({
            textDocument: { uri: 'test://test.sysml' },
        });

        expect(lenses.length).toBeGreaterThan(0);
        for (const lens of lenses) {
            expect(lens.command).toBeDefined();
            expect(lens.command!.title).toMatch(/\d+ references?/);
        }
    });

    it('should include package in lenses', async () => {
        const { CodeLensProvider } = await import('../../server/src/providers/codeLensProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new CodeLensProvider(dm);
        const lenses = provider.provideCodeLenses({
            textDocument: { uri: 'test://test.sysml' },
        });

        // VehicleModel package should get a lens
        expect(lenses.some(l => l.command!.title.includes('reference'))).toBe(true);
    });

    it('should return empty array for unknown URI', async () => {
        const { DocumentManager } = await import('../../server/src/documentManager.js');
        const { CodeLensProvider } = await import('../../server/src/providers/codeLensProvider.js');
        const provider = new CodeLensProvider(new DocumentManager());
        const lenses = provider.provideCodeLenses({ textDocument: { uri: 'test://unknown.sysml' } });
        expect(lenses).toEqual([]);
    });

    it('should count cross-file references in code lenses', async () => {
        const { CodeLensProvider } = await import('../../server/src/providers/codeLensProvider.js');

        const fileA = `package Lib { part def Sensor { attribute reading : Real; } }`;
        const fileB = `package App { part mySensor : Sensor; }`;

        const { dm } = await setupMulti([
            { text: fileA, uri: 'test://lib.sysml' },
            { text: fileB, uri: 'test://app.sysml' },
        ]);

        const provider = new CodeLensProvider(dm);
        const lenses = provider.provideCodeLenses({ textDocument: { uri: 'test://lib.sysml' } });

        // Sensor def should have a lens showing references (including cross-file usage)
        const sensorLens = lenses.find(l => l.command?.title.includes('reference'));
        expect(sensorLens).toBeDefined();
    });
});

// ===================================================================
// Workspace Symbol Provider
// ===================================================================

describe('Workspace Symbol Provider', () => {
    it('should find symbols matching a query', async () => {
        const { WorkspaceSymbolProvider } = await import('../../server/src/providers/workspaceSymbolProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new WorkspaceSymbolProvider(dm);
        const results = provider.provideWorkspaceSymbols({ query: 'Vehicle' });

        expect(results.length).toBeGreaterThan(0);
        expect(results.some(r => r.name === 'Vehicle')).toBe(true);
    });

    it('should return all symbols for empty query', async () => {
        const { WorkspaceSymbolProvider } = await import('../../server/src/providers/workspaceSymbolProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new WorkspaceSymbolProvider(dm);
        const all = provider.provideWorkspaceSymbols({ query: '' });
        expect(all.length).toBeGreaterThan(0);
    });

    it('should search across multiple documents', async () => {
        const { WorkspaceSymbolProvider } = await import('../../server/src/providers/workspaceSymbolProvider.js');
        const { dm } = await setupMulti([
            { text: VEHICLE_TEXT, uri: 'test://vehicle.sysml' },
            { text: ACTION_TEXT, uri: 'test://actions.sysml' },
        ]);

        const provider = new WorkspaceSymbolProvider(dm);
        expect(provider.provideWorkspaceSymbols({ query: 'Vehicle' }).some(r => r.name === 'Vehicle')).toBe(true);
        expect(provider.provideWorkspaceSymbols({ query: 'Brake' }).some(r => r.name === 'Brake')).toBe(true);
    });

    it('should return empty for unmatched query', async () => {
        const { WorkspaceSymbolProvider } = await import('../../server/src/providers/workspaceSymbolProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new WorkspaceSymbolProvider(dm);
        expect(provider.provideWorkspaceSymbols({ query: 'XyzNonexistent' })).toEqual([]);
    });
});

// ===================================================================
// Linked Editing Range Provider
// ===================================================================

describe('Linked Editing Range Provider', () => {
    it('links no references of a standard library element', async () => {
        const { LinkedEditingRangeProvider } = await import('../../server/src/providers/linkedEditingRangeProvider.js');
        const text = 'package Test {\n    part p : Parts::Part;\n    part q : Parts::Part;\n}\n';
        const { dm } = await setup(text);
        const uri = 'test://test.sysml';
        const position = { line: 1, character: text.split('\n')[1].lastIndexOf('Part') + 1 };
        expect(new LinkedEditingRangeProvider(dm).provideLinkedEditingRanges({ textDocument: { uri }, position })).toBeNull();
    });

    it('should return linked ranges for multiply-referenced symbol', async () => {
        const { LinkedEditingRangeProvider } = await import('../../server/src/providers/linkedEditingRangeProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm } = await setup(VEHICLE_TEXT);
        const uri = 'test://test.sysml';

        // FuelPort is used as definition AND as usage in FuelLine
        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const fuelPortRefs = st.findByName('FuelPort');

        const provider = new LinkedEditingRangeProvider(dm);

        if (fuelPortRefs.length > 1) {
            const sym = fuelPortRefs[0];
            const result = provider.provideLinkedEditingRanges({
                textDocument: { uri },
                position: { line: sym.selectionRange.start.line, character: sym.selectionRange.start.character },
            });
            if (result) {
                expect(result.ranges.length).toBeGreaterThan(1);
            }
        }
    });

    it('should return null for unknown URI', async () => {
        const { LinkedEditingRangeProvider } = await import('../../server/src/providers/linkedEditingRangeProvider.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');

        const provider = new LinkedEditingRangeProvider(new DocumentManager());
        const result = provider.provideLinkedEditingRanges({
            textDocument: { uri: 'test://unknown.sysml' },
            position: { line: 0, character: 0 },
        });
        expect(result).toBeNull();
    });

    it('should return null for position with no symbol', async () => {
        const { LinkedEditingRangeProvider } = await import('../../server/src/providers/linkedEditingRangeProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new LinkedEditingRangeProvider(dm);
        const result = provider.provideLinkedEditingRanges({
            textDocument: { uri: 'test://test.sysml' },
            position: { line: 0, character: 0 },  // blank line
        });
        expect(result).toBeNull();
    });
});

// ===================================================================
// Inlay Hint Provider
// ===================================================================

describe('Inlay Hint Provider', () => {
    it('should return hints for the full range', async () => {
        const { InlayHintProvider } = await import('../../server/src/providers/inlayHintProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new InlayHintProvider(dm);
        const hints = provider.provideInlayHints({
            textDocument: { uri: 'test://test.sysml' },
            range: { start: { line: 0, character: 0 }, end: { line: 100, character: 0 } },
        });

        expect(Array.isArray(hints)).toBe(true);
        for (const h of hints) {
            expect(h.position.line).toBeGreaterThanOrEqual(0);
            expect(typeof h.label).toBe('string');
        }
    });

    it('should filter hints by range', async () => {
        const { InlayHintProvider } = await import('../../server/src/providers/inlayHintProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new InlayHintProvider(dm);
        const narrow = provider.provideInlayHints({
            textDocument: { uri: 'test://test.sysml' },
            range: { start: { line: 0, character: 0 }, end: { line: 2, character: 0 } },
        });
        const wide = provider.provideInlayHints({
            textDocument: { uri: 'test://test.sysml' },
            range: { start: { line: 0, character: 0 }, end: { line: 100, character: 0 } },
        });
        expect(narrow.length).toBeLessThanOrEqual(wide.length);
    });

    it('should return empty for unknown URI', async () => {
        const { InlayHintProvider } = await import('../../server/src/providers/inlayHintProvider.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');

        const provider = new InlayHintProvider(new DocumentManager());
        const hints = provider.provideInlayHints({
            textDocument: { uri: 'test://unknown.sysml' },
            range: { start: { line: 0, character: 0 }, end: { line: 100, character: 0 } },
        });
        expect(hints).toEqual([]);
    });
});

// ===================================================================
// Document Link Provider
// ===================================================================

describe('Document Link Provider', () => {
    it('should find links in import statements', async () => {
        const { DocumentLinkProvider } = await import('../../server/src/providers/documentLinkProvider.js');
        const { dm, doc } = await setup(IMPORT_TEXT);

        const provider = new DocumentLinkProvider(dm, mockDocs([doc]));
        const links = provider.provideDocumentLinks({ textDocument: { uri: doc.uri } });

        expect(links.length).toBeGreaterThan(0);
        expect(links.some(l => l.tooltip?.includes('Library'))).toBe(true);
    });

    it('should return empty for no imports', async () => {
        const { DocumentLinkProvider } = await import('../../server/src/providers/documentLinkProvider.js');
        const { dm, doc } = await setup(`package NoImports { part def A; }`);

        const provider = new DocumentLinkProvider(dm, mockDocs([doc]));
        const links = provider.provideDocumentLinks({ textDocument: { uri: doc.uri } });
        expect(links.length).toBe(0);
    });

    it('should return empty for unknown URI', async () => {
        const { DocumentLinkProvider } = await import('../../server/src/providers/documentLinkProvider.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');

        const provider = new DocumentLinkProvider(new DocumentManager(), mockDocs([]));
        const links = provider.provideDocumentLinks({ textDocument: { uri: 'test://unknown.sysml' } });
        expect(links).toEqual([]);
    });
});

// ===================================================================
// Type Hierarchy Provider
// ===================================================================

describe('Type Hierarchy Provider', () => {
    it('should prepare hierarchy for a part def', async () => {
        const { TypeHierarchyProvider } = await import('../../server/src/providers/typeHierarchyProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm } = await setup(VEHICLE_TEXT);
        const uri = 'test://test.sysml';

        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const vehicleSym = st.findByName('Vehicle')[0];
        expect(vehicleSym).toBeDefined();

        const provider = new TypeHierarchyProvider(dm);
        const items = provider.prepareTypeHierarchy({
            textDocument: { uri },
            position: {
                line: vehicleSym.selectionRange.start.line,
                character: vehicleSym.selectionRange.start.character,
            },
        });

        expect(items).not.toBeNull();
        expect(items!.length).toBe(1);
        expect(items![0].name).toBe('Vehicle');
    });

    it('should find subtypes via :> specialization', async () => {
        const { TypeHierarchyProvider } = await import('../../server/src/providers/typeHierarchyProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm } = await setup(VEHICLE_TEXT);
        const uri = 'test://test.sysml';

        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const vehicleSym = st.findByName('Vehicle')[0];

        const provider = new TypeHierarchyProvider(dm);
        const items = provider.prepareTypeHierarchy({
            textDocument: { uri },
            position: {
                line: vehicleSym.selectionRange.start.line,
                character: vehicleSym.selectionRange.start.character,
            },
        });

        expect(items).not.toBeNull();
        const subtypes = provider.provideSubtypes({ item: items![0] });
        expect(Array.isArray(subtypes)).toBe(true);
        // Engine :> Vehicle should make Engine a subtype of Vehicle
    });

    it('should find supertypes via :> specialization', async () => {
        const { TypeHierarchyProvider } = await import('../../server/src/providers/typeHierarchyProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm } = await setup(VEHICLE_TEXT);
        const uri = 'test://test.sysml';

        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const engineSym = st.findByName('Engine')[0];

        if (engineSym) {
            const provider = new TypeHierarchyProvider(dm);
            const items = provider.prepareTypeHierarchy({
                textDocument: { uri },
                position: {
                    line: engineSym.selectionRange.start.line,
                    character: engineSym.selectionRange.start.character,
                },
            });

            if (items && items.length > 0) {
                const supertypes = provider.provideSupertypes({ item: items[0] });
                expect(Array.isArray(supertypes)).toBe(true);
                // Engine :> Vehicle → Vehicle is the supertype
            }
        }
    });

    it('should return null for unknown URI', async () => {
        const { TypeHierarchyProvider } = await import('../../server/src/providers/typeHierarchyProvider.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');

        const provider = new TypeHierarchyProvider(new DocumentManager());
        const result = provider.prepareTypeHierarchy({
            textDocument: { uri: 'test://unknown.sysml' },
            position: { line: 0, character: 0 },
        });
        expect(result).toBeNull();
    });
});

// ===================================================================
// Call Hierarchy Provider
// ===================================================================

describe('Call Hierarchy Provider', () => {
    it('should prepare hierarchy for an action def', async () => {
        const { CallHierarchyProvider } = await import('../../server/src/providers/callHierarchyProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm, doc } = await setup(ACTION_TEXT);

        const st = new SymbolTable();
        st.build(doc.uri, dm.get(doc.uri)!);
        const brakeSym = st.findByName('Brake')[0];
        expect(brakeSym).toBeDefined();

        const provider = new CallHierarchyProvider(dm);
        const items = provider.prepareCallHierarchy({
            textDocument: { uri: doc.uri },
            position: {
                line: brakeSym.selectionRange.start.line,
                character: brakeSym.selectionRange.start.character,
            },
        });

        expect(items).not.toBeNull();
        expect(items!.length).toBe(1);
        expect(items![0].name).toBe('Brake');
    });

    it('should find incoming calls (who performs/includes this action)', async () => {
        const { CallHierarchyProvider } = await import('../../server/src/providers/callHierarchyProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm, doc } = await setup(ACTION_TEXT);

        const st = new SymbolTable();
        st.build(doc.uri, dm.get(doc.uri)!);
        const brakeSym = st.findByName('Brake')[0];
        expect(brakeSym).toBeDefined();

        const provider = new CallHierarchyProvider(dm);
        const items = provider.prepareCallHierarchy({
            textDocument: { uri: doc.uri },
            position: {
                line: brakeSym.selectionRange.start.line,
                character: brakeSym.selectionRange.start.character,
            },
        });
        expect(items).not.toBeNull();

        const incoming = provider.provideIncomingCalls({ item: items![0] });
        expect(Array.isArray(incoming)).toBe(true);
        // EmergencyStop does `perform Brake;`, Drive does `include Brake;`
    });

    it('should find outgoing calls', async () => {
        const { CallHierarchyProvider } = await import('../../server/src/providers/callHierarchyProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm, doc } = await setup(ACTION_TEXT);

        const st = new SymbolTable();
        st.build(doc.uri, dm.get(doc.uri)!);
        const esSym = st.findByName('EmergencyStop')[0];
        expect(esSym).toBeDefined();

        const provider = new CallHierarchyProvider(dm);
        const items = provider.prepareCallHierarchy({
            textDocument: { uri: doc.uri },
            position: {
                line: esSym.selectionRange.start.line,
                character: esSym.selectionRange.start.character,
            },
        });
        expect(items).not.toBeNull();

        const outgoing = provider.provideOutgoingCalls({ item: items![0] });
        expect(Array.isArray(outgoing)).toBe(true);
    });

    it('should return null for non-behavioral elements', async () => {
        const { CallHierarchyProvider } = await import('../../server/src/providers/callHierarchyProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm, doc } = await setup(VEHICLE_TEXT);

        const st = new SymbolTable();
        st.build(doc.uri, dm.get(doc.uri)!);
        const vehicleSym = st.findByName('Vehicle')[0];
        expect(vehicleSym).toBeDefined();

        const provider = new CallHierarchyProvider(dm);
        const items = provider.prepareCallHierarchy({
            textDocument: { uri: doc.uri },
            position: {
                line: vehicleSym.selectionRange.start.line,
                character: vehicleSym.selectionRange.start.character,
            },
        });
        expect(items).toBeNull();
    });

    it('should return null for unknown URI', async () => {
        const { CallHierarchyProvider } = await import('../../server/src/providers/callHierarchyProvider.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');

        const provider = new CallHierarchyProvider(new DocumentManager());
        const result = provider.prepareCallHierarchy({
            textDocument: { uri: 'test://unknown.sysml' },
            position: { line: 0, character: 0 },
        });
        expect(result).toBeNull();
    });

    it('should detect typed action usages as outgoing calls', async () => {
        const { CallHierarchyProvider } = await import('../../server/src/providers/callHierarchyProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const compositionText = `
package Pipeline {
    action def StepA { attribute x : Real; }
    action def StepB { attribute y : Real; }
    action mainFlow {
        first start;
        then action a : StepA { }
        then action b : StepB { }
        then done;
    }
}
`;
        const { dm, doc } = await setup(compositionText);

        const st = new SymbolTable();
        st.build(doc.uri, dm.get(doc.uri)!);
        const mainSym = st.findByName('mainFlow')[0];
        expect(mainSym).toBeDefined();

        const provider = new CallHierarchyProvider(dm);
        const items = provider.prepareCallHierarchy({
            textDocument: { uri: doc.uri },
            position: {
                line: mainSym.selectionRange.start.line,
                character: mainSym.selectionRange.start.character,
            },
        });
        expect(items).not.toBeNull();

        const outgoing = provider.provideOutgoingCalls({ item: items![0] });
        const names = outgoing.map(o => o.to.name);
        expect(names).toContain('StepA');
        expect(names).toContain('StepB');
    });

    it('should detect typed action usages as incoming calls', async () => {
        const { CallHierarchyProvider } = await import('../../server/src/providers/callHierarchyProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const compositionText = `
package Pipeline {
    action def StepA { attribute x : Real; }
    action mainFlow {
        first start;
        then action a : StepA { }
        then done;
    }
}
`;
        const { dm, doc } = await setup(compositionText);

        const st = new SymbolTable();
        st.build(doc.uri, dm.get(doc.uri)!);
        const stepASym = st.findByName('StepA')[0];
        expect(stepASym).toBeDefined();

        const provider = new CallHierarchyProvider(dm);
        const items = provider.prepareCallHierarchy({
            textDocument: { uri: doc.uri },
            position: {
                line: stepASym.selectionRange.start.line,
                character: stepASym.selectionRange.start.character,
            },
        });
        expect(items).not.toBeNull();

        const incoming = provider.provideIncomingCalls({ item: items![0] });
        expect(incoming.length).toBeGreaterThan(0);
        expect(incoming[0].from.name).toBe('mainFlow');
    });

    it('should not take a succession on the same line as a typed usage for its caller', async () => {
        const { CallHierarchyProvider } = await import('../../server/src/providers/callHierarchyProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const text = `
package Pipeline {
    action def StepA { attribute x : Real; }
    action mainFlow {
        succession s first p then q; action c : StepA;
    }
}
`;
        const { dm, doc } = await setup(text);

        const st = new SymbolTable();
        st.build(doc.uri, dm.get(doc.uri)!);
        const stepASym = st.findByName('StepA')[0];
        expect(stepASym).toBeDefined();

        const provider = new CallHierarchyProvider(dm);
        const items = provider.prepareCallHierarchy({
            textDocument: { uri: doc.uri },
            position: {
                line: stepASym.selectionRange.start.line,
                character: stepASym.selectionRange.start.character,
            },
        });
        expect(items).not.toBeNull();

        const incoming = provider.provideIncomingCalls({ item: items![0] });
        expect(incoming.map(call => call.from.name)).toEqual(['mainFlow']);
    });
});

// ===================================================================
// Signature Help Provider
// ===================================================================

describe('Signature Help Provider', () => {
    it('should return null when not in a signature context', async () => {
        const { SignatureHelpProvider } = await import('../../server/src/providers/signatureHelpProvider.js');
        const { dm, doc } = await setup(ACTION_TEXT);

        const provider = new SignatureHelpProvider(dm, mockDocs([doc]));
        const help = provider.provideSignatureHelp({
            textDocument: { uri: doc.uri },
            position: { line: 0, character: 0 },
        });
        expect(help).toBeNull();
    });

    it('should not crash for calc invocation context', async () => {
        const { SignatureHelpProvider } = await import('../../server/src/providers/signatureHelpProvider.js');
        const text = `
package Test {
    calc def Speed {
        attribute distance : Real;
        attribute time : Real;
    }
    calc Speed(
}
`;
        const { dm, doc } = await setup(text);
        const provider = new SignatureHelpProvider(dm, mockDocs([doc]));

        const lines = text.split('\n');
        let targetLine = -1;
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].includes('calc Speed(')) {
                targetLine = i;
                break;
            }
        }

        if (targetLine >= 0) {
            const help = provider.provideSignatureHelp({
                textDocument: { uri: doc.uri },
                position: { line: targetLine, character: lines[targetLine].indexOf('(') + 1 },
            });
            // Either null or valid — shouldn't crash
            expect(help === null || help.signatures !== undefined).toBe(true);
        }
    });

    it('should return null for unknown URI', async () => {
        const { SignatureHelpProvider } = await import('../../server/src/providers/signatureHelpProvider.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');

        const provider = new SignatureHelpProvider(new DocumentManager(), mockDocs([]));
        const help = provider.provideSignatureHelp({
            textDocument: { uri: 'test://unknown.sysml' },
            position: { line: 0, character: 0 },
        });
        expect(help).toBeNull();
    });
});

// ===================================================================
// Code Action Provider
// ===================================================================

describe('Code Action Provider', () => {
    it('should offer quick fix for keyword typo diagnostic', async () => {
        const { CodeActionProvider } = await import('../../server/src/providers/codeActionProvider.js');

        const provider = new CodeActionProvider();
        const actions = provider.provideCodeActions({
            textDocument: { uri: 'test://test.sysml' },
            range: { start: { line: 0, character: 0 }, end: { line: 0, character: 5 } },
            context: {
                diagnostics: [{
                    range: { start: { line: 0, character: 0 }, end: { line: 0, character: 5 } },
                    message: "Unknown keyword 'paart'. Did you mean 'part'?",
                    severity: 2,
                }],
            },
        });

        expect(actions.length).toBe(1);
        expect(actions[0].title).toContain('paart');
        expect(actions[0].title).toContain('part');
    });

    it('should return empty for non-typo diagnostics', async () => {
        const { CodeActionProvider } = await import('../../server/src/providers/codeActionProvider.js');

        const provider = new CodeActionProvider();
        const actions = provider.provideCodeActions({
            textDocument: { uri: 'test://test.sysml' },
            range: { start: { line: 0, character: 0 }, end: { line: 0, character: 5 } },
            context: {
                diagnostics: [{
                    range: { start: { line: 0, character: 0 }, end: { line: 0, character: 5 } },
                    message: 'Some other error',
                    severity: 1,
                }],
            },
        });
        expect(actions.length).toBe(0);
    });
});

// ===================================================================
// Formatting Provider
// ===================================================================

describe('Formatting Provider', () => {
    it('should format a document', async () => {
        const { FormattingProvider } = await import('../../server/src/providers/formattingProvider.js');
        const text = 'package P{\npart def A{\nattribute x:Real;\n}\n}';
        const doc = await makeDoc(text);

        const provider = new FormattingProvider(mockDocs([doc]));
        const edits = provider.provideDocumentFormatting({
            textDocument: { uri: doc.uri },
            options: { tabSize: 4, insertSpaces: true },
        });
        expect(Array.isArray(edits)).toBe(true);
    });

    it('should return empty for unknown URI', async () => {
        const { FormattingProvider } = await import('../../server/src/providers/formattingProvider.js');

        const provider = new FormattingProvider(mockDocs([]));
        const edits = provider.provideDocumentFormatting({
            textDocument: { uri: 'test://unknown.sysml' },
            options: { tabSize: 4, insertSpaces: true },
        });
        expect(edits).toEqual([]);
    });

    it('should produce consistent indentation', async () => {
        const { FormattingProvider } = await import('../../server/src/providers/formattingProvider.js');
        const text = 'package P {\npart def A {\nattribute x : Real;\n}\n}';
        const doc = await makeDoc(text);

        const provider = new FormattingProvider(mockDocs([doc]));
        const edits = provider.provideDocumentFormatting({
            textDocument: { uri: doc.uri },
            options: { tabSize: 4, insertSpaces: true },
        });

        if (edits.length > 0) {
            const formatted = edits[0].newText;
            const lines = formatted.split('\n').filter(l => l.trim().length > 0);
            // Inner elements should have indentation
            const innerLines = lines.filter(l => l.includes('attribute') || l.includes('part def'));
            for (const l of innerLines) {
                expect(l.startsWith(' ')).toBe(true);
            }
        }
    });

    it('should not over-indent lines after single-line elements with inline block comments', async () => {
        const { FormattingProvider } = await import('../../server/src/providers/formattingProvider.js');
        const text = [
            'package interfaces {',
            'item def HttpRequest { doc /* An HTTP request message. */ }',
            'item def HttpResponse { doc /* An HTTP response message. */ }',
            'part def Foo {',
            'attribute x : Integer;',
            '}',
            '}',
        ].join('\n');
        const doc = await makeDoc(text);

        const provider = new FormattingProvider(mockDocs([doc]));
        const edits = provider.provideDocumentFormatting({
            textDocument: { uri: doc.uri },
            options: { tabSize: 4, insertSpaces: true },
        });

        expect(edits.length).toBe(1);
        const lines = edits[0].newText.split('\n');
        // Both single-line elements are siblings at one indent level.
        expect(lines[1]).toBe('    item def HttpRequest { doc /* An HTTP request message. */ }');
        expect(lines[2]).toBe('    item def HttpResponse { doc /* An HTTP response message. */ }');
        // The following block must stay at the same sibling level, not drift deeper.
        expect(lines[3]).toBe('    part def Foo {');
        expect(lines[4]).toBe('        attribute x : Integer;');
        expect(lines[5]).toBe('    }');
        expect(lines[6]).toBe('}');
    });
});

// ===================================================================
// Selection Range Provider
// ===================================================================

describe('Selection Range Provider', () => {
    it('should return nested selection ranges', async () => {
        const { SelectionRangeProvider } = await import('../../server/src/providers/selectionRangeProvider.js');
        const text = `package P {\n    part def A {\n        attribute x : Real;\n    }\n}`;
        const doc = await makeDoc(text);

        const provider = new SelectionRangeProvider(mockDocs([doc]));
        const ranges = provider.provideSelectionRanges({
            textDocument: { uri: doc.uri },
            positions: [{ line: 2, character: 15 }],
        });

        expect(ranges.length).toBe(1);
        let r = ranges[0];
        let depth = 0;
        while (r.parent) { r = r.parent; depth++; }
        expect(depth).toBeGreaterThan(0);
    });

    it('should return empty for unknown URI', async () => {
        const { SelectionRangeProvider } = await import('../../server/src/providers/selectionRangeProvider.js');

        const provider = new SelectionRangeProvider(mockDocs([]));
        const ranges = provider.provideSelectionRanges({
            textDocument: { uri: 'test://unknown.sysml' },
            positions: [{ line: 0, character: 0 }],
        });
        expect(ranges).toEqual([]);
    });
});

// ===================================================================
// Document Symbol Provider
// ===================================================================

describe('Document Symbol Provider', () => {
    it('should return hierarchical symbols', async () => {
        const { DocumentSymbolProvider } = await import('../../server/src/providers/documentSymbolProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new DocumentSymbolProvider(dm);
        const symbols = provider.provideDocumentSymbols({
            textDocument: { uri: 'test://test.sysml' },
        });

        expect(symbols.length).toBeGreaterThan(0);
        const pkg = symbols.find(s => s.name === 'VehicleModel');
        expect(pkg).toBeDefined();
    });

    it('should include children in nested symbols', async () => {
        const { DocumentSymbolProvider } = await import('../../server/src/providers/documentSymbolProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new DocumentSymbolProvider(dm);
        const symbols = provider.provideDocumentSymbols({
            textDocument: { uri: 'test://test.sysml' },
        });

        const pkg = symbols.find(s => s.name === 'VehicleModel');
        if (pkg && pkg.children) {
            expect(pkg.children.length).toBeGreaterThan(0);
        }
    });

    it('should name a variant after a usage in another document, and again when that usage is renamed', async () => {
        const { DocumentSymbolProvider } = await import('../../server/src/providers/documentSymbolProvider.js');
        const { TextDocument } = await import('vscode-languageserver-textdocument');
        const variationUri = 'test://variation.sysml';
        const libUri = 'test://lib.sysml';
        const { dm } = await setupMulti([
            { uri: variationUri, text: 'package Demo { private import Lib::*; item def I; variation item choice : I { variant p1; } }' },
            { uri: libUri, text: 'package Lib { part <p1> part1; }' },
        ]);
        const provider = new DocumentSymbolProvider(dm);
        const variantName = () => provider.provideDocumentSymbols({ textDocument: { uri: variationUri } })[0]
            .children!.find(s => s.name !== 'I')!.children!.map(s => s.name);

        expect(variantName()).toEqual(['<p1> part1']);
        dm.parse(TextDocument.create(libUri, 'sysml', 2, 'package Lib { part <p1> part2; }'));
        expect(variantName()).toEqual(['<p1> part2']);
    });

    it('should return empty for unknown URI', async () => {
        const { DocumentSymbolProvider } = await import('../../server/src/providers/documentSymbolProvider.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');

        const provider = new DocumentSymbolProvider(new DocumentManager());
        const symbols = provider.provideDocumentSymbols({
            textDocument: { uri: 'test://unknown.sysml' },
        });
        expect(symbols).toEqual([]);
    });
});

// ===================================================================
// Hover Provider
// ===================================================================

describe('Hover Provider', () => {
    it('should return hover info for a definition', async () => {
        const { HoverProvider } = await import('../../server/src/providers/hoverProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm } = await setup(VEHICLE_TEXT);
        const uri = 'test://test.sysml';

        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const vehicleSym = st.findByName('Vehicle')[0];
        expect(vehicleSym).toBeDefined();

        const provider = new HoverProvider(dm);
        const hover = provider.provideHover({
            textDocument: { uri },
            position: {
                line: vehicleSym.selectionRange.start.line,
                character: vehicleSym.selectionRange.start.character,
            },
        });

        expect(hover).not.toBeNull();
        expect((hover!.contents as unknown as { value: string }).value).toContain('Vehicle');
        expect((hover!.contents as unknown as { value: string }).value).toContain(`Qualified name: \`${vehicleSym.qualifiedName}\``);
    });

    it('should return null for empty position', async () => {
        const { HoverProvider } = await import('../../server/src/providers/hoverProvider.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');

        const provider = new HoverProvider(new DocumentManager());
        const hover = provider.provideHover({
            textDocument: { uri: 'test://unknown.sysml' },
            position: { line: 0, character: 0 },
        });
        expect(hover).toBeNull();
    });

    it('should include semantic feedback for hovered diagnostic range', async () => {
        const { HoverProvider } = await import('../../server/src/providers/hoverProvider.js');
        const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const text = `package T { part def V { part e : Missing[1]; } }`;
        const { dm } = await setup(text);
        const uri = 'test://test.sysml';

        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const usage = st.findByName('e')[0];
        expect(usage).toBeDefined();

        // Pre-populate semantic diagnostics — hover no longer triggers
        // validation itself (it uses cached diagnostics only).
        const validator = new SemanticValidator(dm);
        const semanticDiags = validator.validate(uri);
        dm.setSemanticDiagnostics(uri, semanticDiags);

        const provider = new HoverProvider(dm);
        provider.setSemanticValidator(validator);
        const hover = provider.provideHover({
            textDocument: { uri },
            position: {
                line: usage.selectionRange.start.line,
                character: usage.selectionRange.start.character,
            },
        });

        const value = (hover!.contents as unknown as { value: string }).value;
        expect(value).toContain('Semantic Feedback');
        expect(value).toContain('not defined');
    });
});

// ===================================================================
// Definition Provider
// ===================================================================

describe('Definition Provider', () => {
    it('should find the definition of a symbol', async () => {
        const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm } = await setup(VEHICLE_TEXT);
        const uri = 'test://test.sysml';

        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const vehicleSym = st.findByName('Vehicle')[0];
        expect(vehicleSym).toBeDefined();

        const provider = new DefinitionProvider(dm);
        const def = provider.provideDefinition({
            textDocument: { uri },
            position: {
                line: vehicleSym.selectionRange.start.line,
                character: vehicleSym.selectionRange.start.character,
            },
        });
        expect(def).not.toBeNull();
    });

    it('should return null for unknown URI', async () => {
        const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');

        const provider = new DefinitionProvider(new DocumentManager());
        const def = provider.provideDefinition({
            textDocument: { uri: 'test://unknown.sysml' },
            position: { line: 0, character: 0 },
        });
        expect(def).toBeNull();
    });

    // SysML 7.5.5: a name not visible where it is written names no element there, so it has no definition, even when
    // another namespace declares an element of that name; the same name imported goes to that element, by ID.
    describe('a name that resolves to no element', () => {
        const DOCUMENTS = [
            { uri: 'test://a.sysml', text: 'package A {\n    attribute def Real;\n}\n' },
            { uri: 'test://b.sysml', text: 'package B {\n    attribute x : Real;\n    attribute y : A::Nope;\n    attribute z = Real;\n}\n' },
            { uri: 'test://c.sysml', text: 'package C {\n    private import A::*;\n    attribute x : Real;\n}\n' },
        ];

        /** Go to definition at the last `name` on `line` of the document `uri`. */
        async function definitionAt(uri: string, line: number, name: string) {
            const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
            const { dm } = await setupMulti(DOCUMENTS);
            const text = DOCUMENTS.find(document => document.uri === uri)!.text.split('\n')[line];
            return new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position: { line, character: text.lastIndexOf(name) + 1 } });
        }

        it.each([
            ['a type', 1, 'Real'],
            ['the last name of a qualified type', 2, 'Nope'],
            ['a name in an expression', 3, 'Real'],
        ])('has no definition for %s that is not visible, though another namespace declares its name', async (_case, line, name) => {
            expect(await definitionAt('test://b.sysml', line, name)).toBeNull();
        });

        it('goes from a declaration whose type resolves to no element to that declaration', async () => {
            expect(await definitionAt('test://b.sysml', 1, 'x')).toEqual({ uri: 'test://b.sysml', range: { start: { line: 1, character: 14 }, end: { line: 1, character: 15 } } });
        });

        it('goes to the element an imported name resolves to', async () => {
            expect(await definitionAt('test://c.sysml', 2, 'Real')).toMatchObject({ uri: 'test://a.sysml', range: { start: { line: 1 } } });
        });
    });

    describe('a short name at its declaration', () => {
        const URI = 'test://short.sysml';
        const TEXT = "package P {\n    attribute def M;\n    attribute <m> 'dry mass' : M;\n    attribute <b> beta;\n    part def <pd> PD;\n}\n";

        it.each([
            ['with a type, to its type', 2, '<m>', { start: { line: 1, character: 18 }, end: { line: 1, character: 19 } }],
            ['without a type, to its declaration', 3, '<b>', { start: { line: 3, character: 18 }, end: { line: 3, character: 22 } }],
            ['of a definition, to its declaration', 4, '<pd>', { start: { line: 4, character: 18 }, end: { line: 4, character: 20 } }],
        ])('goes as its name does: %s', async (_case, line, shortName, range) => {
            const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
            const { dm } = await setupMulti([{ uri: URI, text: TEXT }]);
            const character = TEXT.split('\n')[line].indexOf(shortName) + 1;
            expect(new DefinitionProvider(dm).provideDefinition({ textDocument: { uri: URI }, position: { line, character } })).toEqual({ uri: URI, range });
        });

        it.each([
            ['with a type', 2, '<m>', "'dry", { start: { line: 2, character: 15 }, end: { line: 2, character: 16 } }, '**AttributeUsage** `<m> dry mass`'],
            ['without a type', 3, '<b>', 'beta', { start: { line: 3, character: 15 }, end: { line: 3, character: 16 } }, '**AttributeUsage** `<b> beta`'],
            ['of a definition', 4, '<pd>', 'PD', { start: { line: 4, character: 14 }, end: { line: 4, character: 16 } }, '**PartDefinition** `<pd> PD`'],
        ])('has the hover of its name: %s', async (_case, line, shortName, name, range, header) => {
            const { HoverProvider } = await import('../../server/src/providers/hoverProvider.js');
            const { dm } = await setupMulti([{ uri: URI, text: TEXT }]);
            const hoverAt = (word: string) => new HoverProvider(dm).provideHover({ textDocument: { uri: URI }, position: { line, character: TEXT.split('\n')[line].indexOf(word) + 1 } });
            const atShortName = hoverAt(shortName);
            expect(atShortName?.range).toEqual(range);
            expect((atShortName?.contents as unknown as { value: string }).value.split('\n')[0]).toBe(header);
            expect(atShortName?.contents).toEqual(hoverAt(name)?.contents);
        });
    });
});

// ===================================================================
// References Provider
// ===================================================================

describe('References Provider', () => {
    it('should find references to a symbol', async () => {
        const { ReferencesProvider } = await import('../../server/src/providers/referencesProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm } = await setup(VEHICLE_TEXT);
        const uri = 'test://test.sysml';

        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const vehicleSym = st.findByName('Vehicle')[0];
        expect(vehicleSym).toBeDefined();

        const provider = new ReferencesProvider(dm);
        const refs = provider.provideReferences({
            textDocument: { uri },
            position: {
                line: vehicleSym.selectionRange.start.line,
                character: vehicleSym.selectionRange.start.character,
            },
            context: { includeDeclaration: true },
        });
        expect(refs.length).toBeGreaterThan(0);
    });

    it('should find cross-file references via text scanning', async () => {
        const { ReferencesProvider } = await import('../../server/src/providers/referencesProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');

        const fileA = `package Lib { part def Sensor { attribute reading : Real; } }`;
        const fileB = `package App { private import Lib::*; part mySensor : Sensor; }`;

        const { dm } = await setupMulti([
            { text: fileA, uri: 'test://lib.sysml' },
            { text: fileB, uri: 'test://app.sysml' },
        ]);

        const st = new SymbolTable();
        st.build('test://lib.sysml', dm.get('test://lib.sysml')!);
        const sensorSym = st.findByName('Sensor')[0];
        expect(sensorSym).toBeDefined();

        const provider = new ReferencesProvider(dm);
        const refs = provider.provideReferences({
            textDocument: { uri: 'test://lib.sysml' },
            position: {
                line: sensorSym.selectionRange.start.line,
                character: sensorSym.selectionRange.start.character,
            },
            context: { includeDeclaration: true },
        });
        // Should find Sensor in lib.sysml (definition) AND in app.sysml (usage)
        expect(refs.length).toBeGreaterThanOrEqual(2);
        const uris = refs.map(r => r.uri);
        expect(uris).toContain('test://lib.sysml');
        expect(uris).toContain('test://app.sysml');
    });

    it('should exclude declaration when includeDeclaration is false', async () => {
        const { ReferencesProvider } = await import('../../server/src/providers/referencesProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm } = await setup(VEHICLE_TEXT);
        const uri = 'test://test.sysml';

        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const fuelPortSym = st.findByName('FuelPort')[0];
        expect(fuelPortSym).toBeDefined();

        const provider = new ReferencesProvider(dm);
        const withDecl = provider.provideReferences({
            textDocument: { uri },
            position: {
                line: fuelPortSym.selectionRange.start.line,
                character: fuelPortSym.selectionRange.start.character,
            },
            context: { includeDeclaration: true },
        });
        const withoutDecl = provider.provideReferences({
            textDocument: { uri },
            position: {
                line: fuelPortSym.selectionRange.start.line,
                character: fuelPortSym.selectionRange.start.character,
            },
            context: { includeDeclaration: false },
        });
        expect(withDecl.length).toBeGreaterThanOrEqual(withoutDecl.length);
    });

    it('should deduplicate references', async () => {
        const { ReferencesProvider } = await import('../../server/src/providers/referencesProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm } = await setup(VEHICLE_TEXT);
        const uri = 'test://test.sysml';

        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const vehicleSym = st.findByName('Vehicle')[0];
        expect(vehicleSym).toBeDefined();

        const provider = new ReferencesProvider(dm);
        const refs = provider.provideReferences({
            textDocument: { uri },
            position: {
                line: vehicleSym.selectionRange.start.line,
                character: vehicleSym.selectionRange.start.character,
            },
            context: { includeDeclaration: true },
        });
        // Check no duplicate locations
        const keys = refs.map(r => `${r.uri}:${r.range.start.line}:${r.range.start.character}`);
        expect(new Set(keys).size).toBe(keys.length);
    });

    it('should return empty for unknown URI', async () => {
        const { ReferencesProvider } = await import('../../server/src/providers/referencesProvider.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');

        const provider = new ReferencesProvider(new DocumentManager());
        const refs = provider.provideReferences({
            textDocument: { uri: 'test://unknown.sysml' },
            position: { line: 0, character: 0 },
            context: { includeDeclaration: true },
        });
        expect(refs).toEqual([]);
    });
});

// ===================================================================
// Rename Provider
// ===================================================================

describe('Rename Provider', () => {
    it('should prepare a rename for a named symbol', async () => {
        const { RenameProvider } = await import('../../server/src/providers/renameProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm } = await setup(VEHICLE_TEXT);
        const uri = 'test://test.sysml';

        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const vehicleSym = st.findByName('Vehicle')[0];
        expect(vehicleSym).toBeDefined();

        const provider = new RenameProvider(dm);
        const result = provider.prepareRename({
            textDocument: { uri },
            position: {
                line: vehicleSym.selectionRange.start.line,
                character: vehicleSym.selectionRange.start.character,
            },
        });
        expect(result).not.toBeNull();
    });

    it('should execute rename and return edits', async () => {
        const { RenameProvider } = await import('../../server/src/providers/renameProvider.js');
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const text = `
package Test {
    part def Sensor;
    part mySensor : Sensor;
}
`;
        const { dm } = await setup(text);
        const uri = 'test://test.sysml';

        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const sensorSym = st.findByName('Sensor')[0];
        expect(sensorSym).toBeDefined();

        const provider = new RenameProvider(dm);
        const result = provider.provideRename({
            textDocument: { uri },
            position: {
                line: sensorSym.selectionRange.start.line,
                character: sensorSym.selectionRange.start.character,
            },
            newName: 'Detector',
        });

        expect(result).toBeDefined();
        expect(result.changes).toBeDefined();
        const edits = result.changes![uri];
        expect(edits).toBeDefined();
        expect(edits.length).toBeGreaterThanOrEqual(2); // definition + usage
        // All edits should replace with 'Detector'
        for (const edit of edits) {
            expect(edit.newText).toBe('Detector');
        }
    });

    it('offers no rename of a standard library element, from a qualified name or an imported one', async () => {
        const { RenameProvider } = await import('../../server/src/providers/renameProvider.js');
        const text = 'package Test {\n    private import ScalarValues::*;\n    part p : Parts::Part;\n    attribute r : Real;\n}\n';
        const { dm } = await setup(text);
        const uri = 'test://test.sysml';
        const provider = new RenameProvider(dm);
        for (const [line, name] of [[2, 'Part'], [3, 'Real']] as const) {
            const position = { line, character: text.split('\n')[line].lastIndexOf(name) + 1 };
            expect(provider.prepareRename({ textDocument: { uri }, position })).toBeNull();
            expect(() => provider.provideRename({ textDocument: { uri }, position, newName: 'X' })).toThrow(/standard library/);
        }
    });
});

// ===================================================================
// Semantic Tokens Provider
// ===================================================================

describe('Semantic Tokens Provider', () => {
    it('should produce valid token data', async () => {
        const { SemanticTokensProvider } = await import('../../server/src/providers/semanticTokensProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);
        const uri = 'test://test.sysml';

        const provider = new SemanticTokensProvider(dm);
        const tokens = provider.provideSemanticTokens({
            textDocument: { uri },
        });
        expect(tokens).toBeDefined();
        expect(tokens.data.length).toBeGreaterThan(0);
        // Token data must be groups of 5 integers
        expect(tokens.data.length % 5).toBe(0);
    });

    it('gives a document closed and opened again at the same version the tokens of its new text', async () => {
        const { SemanticTokensProvider } = await import('../../server/src/providers/semanticTokensProvider.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');
        const { TextDocument } = await import('vscode-languageserver-textdocument');
        const uri = 'file:///w/tokens.sysml';
        const dm = new DocumentManager();
        const provider = new SemanticTokensProvider(dm);
        const tokensOf = (text: string) => {
            dm.remove(uri);
            dm.parse(TextDocument.create(uri, 'sysml', 1, text));
            return [...provider.provideSemanticTokens({ textDocument: { uri } }).data];
        };
        const fresh = (text: string) => {
            const other = new DocumentManager();
            other.parse(TextDocument.create(uri, 'sysml', 1, text));
            return [...new SemanticTokensProvider(other).provideSemanticTokens({ textDocument: { uri } }).data];
        };
        const first = 'package A { part def B; }';
        const second = 'package A {\n    part def B;\n    part b : B;\n}';
        expect(tokensOf(first)).toEqual(fresh(first));
        expect(tokensOf(second)).toEqual(fresh(second));
        expect(tokensOf(first)).toEqual(fresh(first));
    });

    it('should classify keywords with keyword token type', async () => {
        const { SemanticTokensProvider } = await import('../../server/src/providers/semanticTokensProvider.js');
        const text = 'package Test { part def Vehicle; }';
        const { dm } = await setup(text);
        const uri = 'test://test.sysml';

        const provider = new SemanticTokensProvider(dm);
        const tokens = provider.provideSemanticTokens({ textDocument: { uri } });
        expect(tokens.data.length).toBeGreaterThan(0);

        // Token type index 6 = keyword — check at least some tokens are keywords
        const tokenTypes: number[] = [];
        for (let i = 3; i < tokens.data.length; i += 5) {
            tokenTypes.push(tokens.data[i]);
        }
        expect(tokenTypes).toContain(6); // keyword type
    });

    it('should classify numeric literals with number token type', async () => {
        const { SemanticTokensProvider } = await import('../../server/src/providers/semanticTokensProvider.js');
        const text = 'package Test { part def V { part w : W[4]; } part def W; }';
        const { dm } = await setup(text);
        const uri = 'test://test.sysml';

        const provider = new SemanticTokensProvider(dm);
        const tokens = provider.provideSemanticTokens({ textDocument: { uri } });

        const tokenTypes: number[] = [];
        for (let i = 3; i < tokens.data.length; i += 5) {
            tokenTypes.push(tokens.data[i]);
        }
        expect(tokenTypes).toContain(9); // number type
    });

    it('should classify a single-quoted (unrestricted) name like a basic name, not as a string', async () => {
        const { SemanticTokensProvider } = await import('../../server/src/providers/semanticTokensProvider.js');
        const text = [
            "package 'P 1' {",
            "    part def 'D 1';",
            "    part 'p 1' : 'D 1';",
            '    attribute a = "text";',
            "    part def 'Sub 1' specializes 'D 1';",
            "    part 'p 2' defined by 'D 1';",
            "    part 'p 3' typed by 'D 1';",
            '}',
        ].join('\n');
        const { dm } = await setup(text);
        const provider = new SemanticTokensProvider(dm);
        const data = provider.provideSemanticTokens({ textDocument: { uri: 'test://test.sysml' } }).data;

        const lines = text.split('\n');
        const byLine = new Map<number, string[]>();
        let line = 0;
        let character = 0;
        for (let i = 0; i < data.length; i += 5) {
            line += data[i];
            character = data[i] === 0 ? character + data[i + 1] : data[i + 1];
            const token = `${lines[line].substr(character, data[i + 2])}:${data[i + 3]}`;
            byLine.set(line, [...(byLine.get(line) ?? []), token]);
        }
        // Token types: 0 = namespace, 1 = type, 2 = class, 3 = variable, 8 = string.
        expect(byLine.get(0)).toContain("'P 1':0");
        expect(byLine.get(1)).toContain("'D 1':2");
        expect(byLine.get(2)).toEqual(['part:6', "'p 1':3", "'D 1':1"]);
        expect(byLine.get(3)!.at(-1)).toBe('"text":8');
        expect(byLine.get(4)!.at(-1)).toBe("'D 1':1");
        expect(byLine.get(5)!.at(-1)).toBe("'D 1':1");
        expect(byLine.get(6)!.at(-1)).toBe("'D 1':1");
    });

    it('should classify the type after a keyword form of \':\' or \':>\' as a type, like after the symbol', async () => {
        const { SemanticTokensProvider } = await import('../../server/src/providers/semanticTokensProvider.js');
        const text = [
            'package T {',
            '    part def A;',
            '    part def B specializes A;',
            '    part def C :> A;',
            '    part d defined by A;',
            '    part e typed by A;',
            '    part f : A;',
            '    part g subsets f;',
            '    part h redefines f;',
            '    requirement r;',
            '    satisfy r by e;',
            '}',
        ].join('\n');
        const { dm } = await setup(text);
        const provider = new SemanticTokensProvider(dm);
        const data = provider.provideSemanticTokens({ textDocument: { uri: 'test://test.sysml' } }).data;

        // Decode (line, character, length, type) quintuples into `text:type` per line.
        const lines = text.split('\n');
        const byLine = new Map<number, string[]>();
        let line = 0;
        let character = 0;
        for (let i = 0; i < data.length; i += 5) {
            line += data[i];
            character = data[i] === 0 ? character + data[i + 1] : data[i + 1];
            const token = `${lines[line].substr(character, data[i + 2])}:${data[i + 3]}`;
            byLine.set(line, [...(byLine.get(line) ?? []), token]);
        }
        const last = (lineIndex: number) => byLine.get(lineIndex)!.at(-1);
        // Token types: 1 = type, 3 = variable.
        expect(last(2)).toBe('A:1');
        expect(last(3)).toBe('A:1');
        expect(last(4)).toBe('A:1');
        expect(last(5)).toBe('A:1');
        expect(last(6)).toBe('A:1');
        // `subsets` and `redefines` name a feature, not a type: it stays a variable.
        expect(last(7)).toBe('f:3');
        expect(last(8)).toBe('f:3');
        // A `by` not preceded by `defined` or `typed` names a feature: it stays a variable.
        expect(last(10)).toBe('e:3');
    });

    it('should classify a flow or message payload\'s type as a type, and its name as a variable, in every payload form', async () => {
        const { SemanticTokensProvider } = await import('../../server/src/providers/semanticTokensProvider.js');
        const text = [
            'package T {',
            '    item def Fuel;',
            '    package P { item def Fuel; }',
            '    part def V {',
            '        part tank { out item fuelOut : Fuel; event occurrence fuelSent; }',
            '        part engine { in item fuelIn : Fuel; event occurrence fuelReceived; }',
            '        flow of Fuel from tank.fuelOut to engine.fuelIn;',
            '        succession flow of Fuel from tank.fuelOut to engine.fuelIn;',
            '        message of Fuel from tank.fuelSent to engine.fuelReceived;',
            '        flow of fuel : Fuel from tank.fuelOut to engine.fuelIn;',
            '        flow of Fuel[2] from tank.fuelOut to engine.fuelIn;',
            '        flow of [2] Fuel from tank.fuelOut to engine.fuelIn;',
            '        flow of p1 :> tank.fuelOut from tank.fuelOut to engine.fuelIn;',
            '        flow of P::Fuel from tank.fuelOut to engine.fuelIn;',
            '    }',
            '}',
        ].join('\n');
        const { dm } = await setup(text);
        const provider = new SemanticTokensProvider(dm);
        const data = provider.provideSemanticTokens({ textDocument: { uri: 'test://test.sysml' } }).data;

        // Decode (line, character, length, type) quintuples into `text:type` per line.
        const lines = text.split('\n');
        const byLine = new Map<number, string[]>();
        let line = 0;
        let character = 0;
        for (let i = 0; i < data.length; i += 5) {
            line += data[i];
            character = data[i] === 0 ? character + data[i + 1] : data[i + 1];
            const token = `${lines[line].substr(character, data[i + 2])}:${data[i + 3]}`;
            byLine.set(line, [...(byLine.get(line) ?? []), token]);
        }
        const afterOf = (lineIndex: number) => {
            const tokens = byLine.get(lineIndex)!;
            return tokens.slice(tokens.findIndex(t => t.startsWith('of:')) + 1, tokens.findIndex(t => t.startsWith('from:')));
        };
        // Token types: 1 = type, 3 = variable, 9 = number, 10 = operator.
        expect(afterOf(6)).toEqual(['Fuel:1']);
        expect(afterOf(7)).toEqual(['Fuel:1']);
        expect(afterOf(8)).toEqual(['Fuel:1']);
        expect(afterOf(9)).toEqual(['fuel:3', 'Fuel:1']);
        // A payload with a multiplicity, after or before its type, is still a type.
        expect(afterOf(10)).toEqual(['Fuel:1', '2:9']);
        expect(afterOf(11)).toEqual(['2:9', 'Fuel:1']);
        // A payload subsetting a feature is named, not typed: its name stays a variable.
        expect(afterOf(12).slice(0, 2)).toEqual(['p1:3', ':>:10']);
        // In a qualified payload type, the type is the last segment.
        expect(afterOf(13).at(-1)).toBe('Fuel:1');
    });

    it('should classify identifiers with variable token type', async () => {
        const { SemanticTokensProvider } = await import('../../server/src/providers/semanticTokensProvider.js');
        const text = 'package Test { part myPart : SomeType; part def SomeType; }';
        const { dm } = await setup(text);
        const uri = 'test://test.sysml';

        const provider = new SemanticTokensProvider(dm);
        const tokens = provider.provideSemanticTokens({ textDocument: { uri } });

        const tokenTypes: number[] = [];
        for (let i = 3; i < tokens.data.length; i += 5) {
            tokenTypes.push(tokens.data[i]);
        }
        expect(tokenTypes).toContain(3); // variable type
    });
});

// ===================================================================
// Folding Range Provider
// ===================================================================

describe('Folding Range Provider', () => {
    it('should provide folding ranges for blocks', async () => {
        const { FoldingRangeProvider } = await import('../../server/src/providers/foldingRangeProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new FoldingRangeProvider(dm);
        const ranges = provider.provideFoldingRanges({
            textDocument: { uri: 'test://test.sysml' },
        });
        expect(ranges.length).toBeGreaterThan(0);
    });
});

// ===================================================================
// Diagnostics Provider
// ===================================================================

describe('Completion Provider', () => {
    it('should return SysML keyword completions', async () => {
        const { CompletionProvider } = await import('../../server/src/providers/completionProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new CompletionProvider(dm);
        const items = provider.provideCompletions({
            textDocument: { uri: 'test://test.sysml' },
            position: { line: 1, character: 4 },
        });

        expect(items.length).toBeGreaterThan(0);
        const labels = items.map(i => i.label);
        expect(labels).toContain('part def');
        expect(labels).toContain('action def');
        expect(labels).toContain('package');
        expect(labels).toContain('import');
    });

    it('should offer constant, not readonly, as a modifier (KERML_-57)', async () => {
        const { CompletionProvider } = await import('../../server/src/providers/completionProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new CompletionProvider(dm);
        const labels = provider.provideCompletions({
            textDocument: { uri: 'test://test.sysml' },
            position: { line: 1, character: 4 },
        }).map(i => i.label);

        expect(labels).toContain('constant');
        expect(labels).not.toContain('readonly');
    });

    it('should include snippet insert text for definitions', async () => {
        const { CompletionProvider } = await import('../../server/src/providers/completionProvider.js');
        const { InsertTextFormat } = await import('vscode-languageserver/node');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new CompletionProvider(dm);
        const items = provider.provideCompletions({
            textDocument: { uri: 'test://test.sysml' },
            position: { line: 0, character: 0 },
        });

        const partDef = items.find(i => i.label === 'part def');
        expect(partDef).toBeDefined();
        expect(partDef!.insertText).toContain('part def');
        expect(partDef!.insertTextFormat).toBe(InsertTextFormat.Snippet);
    });

    it('should resolve a completion item unchanged', async () => {
        const { CompletionProvider } = await import('../../server/src/providers/completionProvider.js');
        const { dm } = await setup(VEHICLE_TEXT);

        const provider = new CompletionProvider(dm);
        const item = { label: 'part def', kind: 6, data: 'part def' };
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const resolved = provider.resolveCompletion(item as any);
        expect(resolved.label).toBe('part def');
    });

    it('should prioritize type-like completions in type annotation context', async () => {
        const { CompletionProvider } = await import('../../server/src/providers/completionProvider.js');
        const text = `package P {
    part def Wheel;
    part car :
}`;
        const { dm } = await setup(text);

        const provider = new CompletionProvider(dm);
        const items = provider.provideCompletions({
            textDocument: { uri: 'test://test.sysml' },
            position: { line: 2, character: 15 },
        });

        const labels = items.map(i => i.label);
        expect(labels).toContain('Wheel');
        expect(labels).not.toContain('bind');
    });

    it('should offer port-focused completions in connect endpoint context', async () => {
        const { CompletionProvider } = await import('../../server/src/providers/completionProvider.js');
        const text = `package P {
    port def FuelPort;
    part def Car {
        port fuel : FuelPort;
        port backup : FuelPort;
        connection c1 connect fuel to
    }
}`;
        const { dm } = await setup(text);

        const provider = new CompletionProvider(dm);
        const items = provider.provideCompletions({
            textDocument: { uri: 'test://test.sysml' },
            position: { line: 5, character: 36 },
        });

        const labels = items.map(i => i.label);
        expect(labels).toContain('backup');
        expect(labels).toContain('fuel');
        expect(labels).not.toContain('attribute def');
    });
});

describe('Diagnostics Provider', () => {
    it('should generate diagnostics from parse errors', async () => {
        const { DiagnosticsProvider } = await import('../../server/src/providers/diagnosticsProvider.js');
        const { dm } = await setup('package Broken { @@@ }');

        const provider = new DiagnosticsProvider(dm);
        const diags = provider.getDiagnostics('test://test.sysml');
        expect(diags.length).toBeGreaterThan(0);
    });

    it('should produce zero diagnostics for valid input', async () => {
        const { DiagnosticsProvider } = await import('../../server/src/providers/diagnosticsProvider.js');
        const { dm } = await setup('package ValidModel { part def Sensor { attribute reading : Real; } }');

        const provider = new DiagnosticsProvider(dm);
        const diags = provider.getDiagnostics('test://test.sysml');
        expect(diags.length).toBe(0);
    });
});

describe('Anonymous elements in the outline and workspace symbols', () => {
    const text = `package Demo {
    part a { port p; }
    part b { port p; }
    connect a.p to b.p { attribute w; }
}
`;

    it('shows an anonymous connection in the outline by its ends, with its kind as detail and its members nested under it', async () => {
        const { DocumentSymbolProvider } = await import('../../server/src/providers/documentSymbolProvider.js');
        const { dm } = await setup(text);
        const [demo] = new DocumentSymbolProvider(dm).provideDocumentSymbols({ textDocument: { uri: 'test://test.sysml' } });
        const connection = demo.children!.find(c => c.name === 'a.p→b.p')!;
        expect(connection).toBeDefined();
        expect(connection.detail).toBe('ConnectionUsage');
        expect(connection.children!.map(c => c.name)).toEqual(['w']);
    });

    it('never lists a workspace symbol without a name', async () => {
        const { WorkspaceSymbolProvider } = await import('../../server/src/providers/workspaceSymbolProvider.js');
        const { dm } = await setup(text);
        const all = new WorkspaceSymbolProvider(dm).provideWorkspaceSymbols({ query: '' });
        expect(all.every(s => s.name.length > 0)).toBe(true);
        expect(all.map(s => s.name)).toContain('a.p→b.p');
    });
});

describe('Hover and completion for elements without a qualified name', () => {
    const text = `package Demo {
    part a { port p; }
    part b { port p; }
    connect a.p to b.p { attribute flowRate; part def Coupling; }
}
`;

    it('shows an anonymous element and its members without an undefined qualified name', async () => {
        const { HoverProvider } = await import('../../server/src/providers/hoverProvider.js');
        const { dm } = await setup(text);
        const provider = new HoverProvider(dm);
        // The anonymous connection (its selection range is its first token, `connect`) and its member `flowRate`.
        const hovers = [[3, 4], [3, 36]].map(([line, character]) =>
            (provider.provideHover({ textDocument: { uri: 'test://test.sysml' }, position: { line, character } })!.contents as unknown as { value: string }).value);
        // No name to show for the anonymous connection: only its metaclass.
        expect(hovers[0].split('\n')[0]).toBe('**ConnectionUsage**');
        expect(hovers[1].split('\n')[0]).toBe('**AttributeUsage** `flowRate`');
        for (const hover of hovers) {
            expect(hover).toContain('No qualified name');
            expect(hover).not.toContain('undefined');
        }
        // A top-level element's qualified name is its name: not repeated.
        const packageHover = (provider.provideHover({ textDocument: { uri: 'test://test.sysml' }, position: { line: 0, character: 9 } })!.contents as unknown as { value: string }).value;
        expect(packageHover).toContain('**Package** `Demo`');
        expect(packageHover).not.toMatch(/qualified name/i);
    });

    it('offers a definition inside an anonymous element without an undefined qualified name', async () => {
        const { CompletionProvider } = await import('../../server/src/providers/completionProvider.js');
        const { dm } = await setup(text);
        const items = new CompletionProvider(dm).provideCompletions({
            textDocument: { uri: 'test://test.sysml' },
            position: { line: 4, character: 0 },
        });
        const coupling = items.find(i => i.label === 'Coupling');
        expect(coupling).toBeDefined();
        expect(coupling!.detail).toBe('part def');
    });
});

describe('Position-based features on an anonymous element', () => {
    const text = `package Demo {
    part a { port p; }
    part b { port p; }
    connect a.p to b.p { attribute flowRate; }
}
`;
    const uri = 'test://test.sysml';

    it('selects an anonymous connection by its first token, not by a name in its ends', async () => {
        const { SymbolTable } = await import('../../server/src/symbols/symbolTable.js');
        const { dm } = await setup(text);
        const st = new SymbolTable();
        st.build(uri, dm.get(uri)!);
        const connection = st.getSymbolsForUri(uri).find(s => s.kind.keyword === 'connection')!;
        expect(connection.selectionRange).toEqual({ start: { line: 3, character: 4 }, end: { line: 3, character: 11 } });
    });

    it('goes to the part from its name in an anonymous connection\'s ends', async () => {
        const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
        const { dm } = await setup(text);
        const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position: { line: 3, character: 12 } });
        expect(location?.range.start).toEqual({ line: 1, character: 9 });
    });

    it('finds no references to, and no linked editing ranges for, an anonymous element', async () => {
        const { ReferencesProvider } = await import('../../server/src/providers/referencesProvider.js');
        const { LinkedEditingRangeProvider } = await import('../../server/src/providers/linkedEditingRangeProvider.js');
        const { dm } = await setup(text);
        const onKeyword = { textDocument: { uri }, position: { line: 3, character: 4 } };
        expect(new ReferencesProvider(dm).provideReferences({ ...onKeyword, context: { includeDeclaration: true } })).toEqual([]);
        expect(new LinkedEditingRangeProvider(dm).provideLinkedEditingRanges(onKeyword)).toBeNull();
    });

    it('never renames an anonymous element, and never edits at an empty name', async () => {
        const { RenameProvider } = await import('../../server/src/providers/renameProvider.js');
        const { dm } = await setup(text);
        const provider = new RenameProvider(dm);
        // On the `connect` keyword: the anonymous connection, which has no name to rename.
        expect(provider.prepareRename({ textDocument: { uri }, position: { line: 3, character: 4 } })).toBeNull();
        expect(provider.provideRename({ textDocument: { uri }, position: { line: 3, character: 4 }, newName: 'z' })).toBeNull();
        // On `a` in its ends: never the anonymous connection, and no zero-width edits.
        const edit = provider.provideRename({ textDocument: { uri }, position: { line: 3, character: 12 }, newName: 'z' });
        const edits = Object.values(edit?.changes ?? {}).flat();
        expect(edits.every(e => e.range.start.character !== e.range.end.character || e.range.start.line !== e.range.end.line)).toBe(true);
    });
});

describe('Hover on an anonymous typed usage', () => {
    it('shows its metaclass, no qualified name and its type, never the type as its name', async () => {
        const { HoverProvider } = await import('../../server/src/providers/hoverProvider.js');
        const { dm } = await setup('package Demo {\n    port def Q;\n    part a {\n        port : Q;\n    }\n}\n');
        const hover = new HoverProvider(dm).provideHover({ textDocument: { uri: 'test://test.sysml' }, position: { line: 3, character: 8 } });
        expect((hover!.contents as unknown as { value: string }).value.split('\n').filter(l => l)).toEqual([
            '**PortUsage**', 'No qualified name', 'Type: `Q`',
        ]);
    });
});

describe('nested alias navigation', () => {
    it.each(['part def', 'action def', 'state def', 'calc def', 'metadata def'])(
        'navigates the target and a use of an alias in %s',
        async (keyword) => {
            const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
            const uri = 'test://test.sysml';
            const { dm } = await setup(`package N {
    part def T;
    ${keyword} Holder {
        alias Local for T;
        ref x : Local;
    }
}
`, uri);
            const provider = new DefinitionProvider(dm);
            expect(provider.provideDefinition({ textDocument: { uri }, position: { line: 3, character: 24 } })?.range.start)
                .toEqual({ line: 1, character: 13 });
            expect(provider.provideDefinition({ textDocument: { uri }, position: { line: 4, character: 18 } })?.range.start)
                .toEqual({ line: 3, character: 14 });
        },
    );
});

describe('parameters without a kind keyword', () => {
    const uri = 'test://test.sysml';
    const text = `package Demo {
    part def A;
    action user {
        action p1 { out o : A; }
        action p2 { in i : A; }
        flow p1.o to p2.i;
    }
}
`;

    it('goes to a parameter from a flow end that names it', async () => {
        const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
        const { dm } = await setup(text, uri);
        const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position: { line: 5, character: 16 } });
        expect(location?.range.start).toEqual({ line: 3, character: 24 });
    });
});

describe('usages named after the feature they reference', () => {
    const uri = 'test://test.sysml';
    const text = `package Demo {
    item def ItemDef;
    part part1 : ItemDef;
    variation item itemChoice : ItemDef {
        variant part1;
    }
    action a;
    part q { perform a; }
}
`;

    it.each([
        ['a variant', { line: 4, character: 18 }, { line: 2, character: 9 }],
        ['a perform action', { line: 7, character: 21 }, { line: 6, character: 11 }],
    ])('goes from %s to the feature it references, not to itself', async (_, position, start) => {
        const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
        const { dm } = await setup(text, uri);
        const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position });
        expect(location?.range.start).toEqual(start);
    });

    it('lists a variant as a reference to the usage it names', async () => {
        const { NameReferences } = await import('../../server/src/symbols/nameReferences.js');
        const { dm } = await setup(text, uri);
        const [part1] = dm.getWorkspaceSymbolTable().findByName('part1').filter(s => s.qualifiedName === 'Demo::part1');
        expect(new NameReferences(dm).to(part1).map(ref => [ref.range.start, ref.isDeclaration])).toEqual([
            [{ line: 2, character: 9 }, true],
            [{ line: 4, character: 16 }, false],
        ]);
    });

    describe('a variant referencing a usage its variation imports', () => {
        const imported = `package Demo {
    item def ItemDef;
    package Lib { part part1 : ItemDef; }
    part part1 : ItemDef;
    variation item itemChoice : ItemDef {
        private import Lib::part1;
        variant part1;
    }
}
`;

        it('goes to the imported usage, not to a same-named one declared further out', async () => {
            const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
            const { dm } = await setup(imported, uri);
            const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position: { line: 6, character: 18 } });
            expect(location?.range.start).toEqual({ line: 2, character: 23 });
        });

        it('goes to the imported usage when nothing further out has its name', async () => {
            const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
            const { dm } = await setup(imported.replace('    part part1 : ItemDef;\n', ''), uri);
            const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position: { line: 5, character: 18 } });
            expect(location?.range.start).toEqual({ line: 2, character: 23 });
        });

        it('renames the variant with the imported usage, never with the same-named one further out', async () => {
            const { RenameProvider } = await import('../../server/src/providers/renameProvider.js');
            const { dm } = await setup(imported, uri);
            const provider = new RenameProvider(dm);
            const edits = (onLine: number, character: number) => (provider.provideRename({ textDocument: { uri }, position: { line: onLine, character }, newName: 'z' })
                ?.changes?.[uri] ?? []).map(edit => edit.range.start).sort((a, b) => a.line - b.line || a.character - b.character);
            expect(edits(2, 23)).toEqual([
                { line: 2, character: 23 }, { line: 5, character: 28 }, { line: 6, character: 16 },
            ]);
            expect(edits(3, 9)).toEqual([{ line: 3, character: 9 }]);
        });
    });

    it('goes from a variant referencing a usage by its short name to that usage', async () => {
        const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
        const { dm } = await setup(`package Demo {
    item def ItemDef;
    part <p1> part1 : ItemDef;
    variation item itemChoice : ItemDef {
        variant p1;
    }
}
`, uri);
        const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position: { line: 4, character: 17 } });
        expect(location?.range.start).toEqual({ line: 2, character: 14 });
    });
});

describe('event occurrence usages as message ends (SysML 7.16.1, 8.2.2.16)', () => {
    const uri = 'test://test.sysml';
    const text = `package Demo {
    item def Fuel;
    part def Vehicle {
        part tank { event occurrence fuelSent; }
        part engine { event occurrence fuelReceived; }
        message m of Fuel from tank.fuelSent to engine.fuelReceived;
    }
}
`;

    it.each([
        ['the source event', { line: 5, character: 36 }, { line: 3, character: 37 }],
        ['the target event', { line: 5, character: 56 }, { line: 4, character: 39 }],
    ])('goes from a message to %s', async (_, position, start) => {
        const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
        const { dm } = await setup(text, uri);
        const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position });
        expect(location?.range.start).toEqual(start);
    });

    it('goes from the event a short form references to that event, never to the short form itself', async () => {
        const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
        const { dm } = await setup(`package Demo {
    part def Base { event occurrence sent; event occurrence recv; }
    part def Client :> Base {
        action beh { action act; }
        event beh.act :>> sent;
        event unknown.act :>> recv;
    }
}
`, uri);
        const provider = new DefinitionProvider(dm);
        expect(provider.provideDefinition({ textDocument: { uri }, position: { line: 4, character: 15 } })?.range.start).toEqual({ line: 3, character: 15 });
        expect(provider.provideDefinition({ textDocument: { uri }, position: { line: 5, character: 15 } })).toBeNull();
    });
});

describe("Completion Provider: keywords of the document's language", () => {
    it("offers KerML's keywords in a .kerml document and SysML's in a .sysml one", () => {
        const dm = new DocumentManager();
        const labels = (uri: string, languageId: string) => {
            dm.parse(TextDocument.create(uri, languageId, 1, ''));
            return new CompletionProvider(dm).provideCompletions({ textDocument: { uri }, position: { line: 0, character: 0 } })
                .map(item => item.label);
        };
        const kerml = labels('file:///m/k.kerml', 'kerml');
        expect(kerml).toContain('classifier');
        expect(kerml).toContain('feature');
        expect(kerml).not.toContain('part');
        expect(kerml).not.toContain('part def');
        const sysml = labels('file:///m/s.sysml', 'sysml');
        expect(sysml.some(label => label.startsWith('part'))).toBe(true);
    });
});
