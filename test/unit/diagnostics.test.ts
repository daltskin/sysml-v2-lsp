import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { SemanticValidator } from '../../server/src/providers/semanticValidator.js';
import { rejectedTokenIndexes } from '../../server/src/parser/keywordAsName.js';
import { flagUnknownIdentifiers, validateKeywordsFromTokens } from '../../server/src/parser/parseWorker.js';
import { DiagnosticsProvider } from '../../server/src/providers/diagnosticsProvider.js';
import { validateKeywords } from '../../server/src/providers/keywordValidator.js';

describe('Diagnostics', () => {
    it('should produce diagnostics for syntax errors', async () => {
        const { parseDocument } = await import('../../server/src/parser/parseDocument.js');

        const text = 'package Broken { @@@ }';
        const result = parseDocument(text);

        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.errors[0].line).toBeGreaterThanOrEqual(0);
        expect(result.errors[0].message).toBeTruthy();
    });

    it('should produce zero diagnostics for valid input', async () => {
        const { parseDocument } = await import('../../server/src/parser/parseDocument.js');

        const text = `
package ValidModel {
    part def Sensor {
        attribute reading : Real;
    }
}
`;
        const result = parseDocument(text);
        expect(result.errors.length).toBe(0);
    });

    it('should report reserved keyword used as identifier with a clear message', async () => {
        const { DocumentManager } = await import('../../server/src/documentManager.js');
        const { DiagnosticsProvider } = await import('../../server/src/providers/diagnosticsProvider.js');

        const text = `
package Bikes {
    part def Frame {
        attribute material : String;
    }
    part def Bicycle {
        part frame : Frame[1];
    }
}
`;
        const docManager = new DocumentManager();
        const uri = 'file:///keyword-test.sysml';
        const doc = await makeDoc(text, uri);
        docManager.parse(doc);

        const provider = new DiagnosticsProvider(docManager);
        const diags = provider.getDiagnostics(uri);

        // Should have at least one diagnostic mentioning 'frame' is a reserved keyword
        const keywordDiag = diags.find(d => d.message.includes('reserved SysML keyword'));
        expect(keywordDiag).toBeDefined();
        expect(keywordDiag!.message).toContain("'frame'");
        expect(keywordDiag!.message).toContain('renaming');
    });

    describe('a misplaced keyword is reported as a name only where it is one', () => {
        const syntaxMessages = async (text: string) => {
            const { DocumentManager } = await import('../../server/src/documentManager.js');
            const { DiagnosticsProvider } = await import('../../server/src/providers/diagnosticsProvider.js');
            const docManager = new DocumentManager();
            const uri = 'file:///misplaced-keyword.sysml';
            docManager.parse(await makeDoc(text, uri));
            return new DiagnosticsProvider(docManager).getDiagnostics(uri).map(d => d.message);
        };

        it.each([
            ['a definition named by a keyword', 'part def part;', 'part'],
            ['a usage named by a keyword', 'part def V { part frame : V; }', 'frame'],
            ['a definition named `default`', 'package P { part def default; }', 'default'],
            ['a feature named by a keyword after its direction', 'part def B { in attribute in; }', 'in'],
        ])('reports %s as a reserved keyword used as a name', async (_case, text, word) => {
            expect(await syntaxMessages(text)).toContain(
                `'${word}' is a reserved SysML keyword and cannot be used as a name. Consider renaming it (e.g., 'my${word.charAt(0).toUpperCase()}${word.slice(1)}').`,
            );
        });

        it.each([
            ['a keyword after a missing `;`', 'part def A {\n  attribute x : Real\n  attribute y : Real;\n}', "mismatched input 'attribute'"],
            ['a repeated direction before a basic name', 'part def B { in attribute in y; }', "extraneous input 'in'"],
            ['a repeated direction before an unrestricted name', "part def B { in attribute in 'y'; }", "extraneous input 'in'"],
            ['a repeated direction before an unrestricted name with an escape', "part def B { in attribute in 'it\\'s'; }", "extraneous input 'in'"],
            ['a repeated direction before an unreserved keyword name', 'part def B { in attribute in type; }', "extraneous input 'in'"],
            ['`def` after `succession flow`', 'succession flow def SF;', "mismatched input 'def'"],
        ])("keeps the parser's message for %s", async (_case, text, parserMessage) => {
            const messages = await syntaxMessages(text);
            expect(messages.some(m => m.startsWith(parserMessage))).toBe(true);
            expect(messages.some(m => m.includes('reserved SysML keyword'))).toBe(false);
        });

        it('accepts a reserved keyword as an unrestricted name', async () => {
            expect(await syntaxMessages("part def 'part';")).toEqual([]);
        });
    });

});

/** Create a TextDocument from raw SysML text */
async function makeDoc(text: string, uri = 'test://test.sysml') {
    const mod = await import('../../server/node_modules/vscode-languageserver-textdocument/lib/esm/main.js');
    return mod.TextDocument.create(uri, uri.endsWith('.kerml') ? 'kerml' : 'sysml', 1, text);
}

// Helper to get semantic diagnostics for a given SysML text
async function getSemanticDiagnostics(text: string) {
    const { DocumentManager } = await import('../../server/src/documentManager.js');
    const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');

    const docManager = new DocumentManager();
    const uri = 'file:///test.sysml';
    const doc = await makeDoc(text, uri);
    docManager.parse(doc);

    const validator = new SemanticValidator(docManager);
    return validator.validate(uri);
}

async function getSemanticDiagnosticsForUri(entries: Array<{ uri: string; text: string }>, targetUri: string) {
    const { DocumentManager } = await import('../../server/src/documentManager.js');
    const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');

    const docManager = new DocumentManager();
    for (const entry of entries) {
        const doc = await makeDoc(entry.text, entry.uri);
        docManager.parse(doc);
    }

    const validator = new SemanticValidator(docManager);
    return validator.validate(targetUri);
}

describe('Semantic Validation', () => {
    describe('succession usage typed by a library association', () => {
        it('should not report a library association named with its library package', async () => {
            const text = `
package M {
    action def A {
        action a; action b;
        succession : Occurrences::HappensJustBefore first a then b;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.message?.includes("Type 'HappensJustBefore'"))).toEqual([]);
        });

        it('should report an association name the document does not import, as it does for a part', async () => {
            const text = `
package M {
    action def A {
        action a; action b;
        succession : HappensJustBefore first a then b;
        part q : HappensJustBefore;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.message?.includes("Type 'HappensJustBefore'")).length).toBeGreaterThanOrEqual(2);
        });

        it('should report an undefined type on a named SysML succession', async () => {
            const text = `
package P {
    action def A {
        action a1; action a2;
        succession s : NoSuchType first a1 then a2;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.message?.includes("Type 'NoSuchType'")).length).toBeGreaterThan(0);
        });

        it('should report an undefined type on an anonymous SysML succession', async () => {
            const text = `
package P {
    action def A {
        action a1; action a2;
        succession : NoSuchType first a1 then a2;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.message?.includes("Type 'NoSuchType'")).length).toBeGreaterThan(0);
        });

        it('should still report an undefined type on a KerML succession (its type is not a SysML library association)', async () => {
            const uri = 'file:///succession-type.kerml';
            const text = `
package M {
    behavior B {
        step a; step b;
        succession s : NoSuchAssoc first a then b;
    }
}
`;
            const diags = await getSemanticDiagnosticsForUri([{ uri, text }], uri);
            expect(diags.filter(d => d.message?.includes("Type 'NoSuchAssoc'")).length).toBeGreaterThan(0);
        });

        it('should still report an undefined type on a part usage in the same document', async () => {
            const text = `
package M {
    action def A {
        action a; action b;
        succession : HappensJustBefore first a then b;
        part p : NoSuchType;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.message?.includes("Type 'NoSuchType'")).length).toBeGreaterThan(0);
        });
    });

    describe('import inside package body', () => {
        it('should NOT produce syntax errors for import inside package body', async () => {
            const text = `
package CircularReferenceExample {
    private import CircularReferenceExample::*;

    part def Contained {
        part outer : Container;
    }
    part system : PartA;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const syntaxDiags = diags.filter(d => d.message?.includes('no viable alternative'));
            expect(syntaxDiags.length).toBe(0);
        });
    });

    describe('import inside definition/usage body (§7.5.1: definitions and usages are namespaces too)', () => {
        it('should resolve a reference via an import declared inside a definition body', async () => {
            const text = `
package Lib {
    part def Engine;
}

package User {
    part def Vehicle {
        private import Lib::Engine;
        part engine : Engine;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Engine'"))).toBe(false);
        });

        it('should resolve a reference via an import declared inside a usage body', async () => {
            const text = `
package Lib {
    part def Engine;
}

package User {
    part def Vehicle;
    part vehicle : Vehicle {
        private import Lib::Engine;
        part engine : Engine;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Engine'"))).toBe(false);
        });

        it('should still flag an unresolved reference when no enclosing definition/usage/package imports it', async () => {
            const text = `
package Lib {
    part def Engine;
}

package User {
    part def Vehicle {
        part engine : Engine;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Engine'"))).toBe(true);
        });

        it('should not leak a definition-body import outside that definition', async () => {
            const text = `
package Lib {
    part def Engine;
}

package User {
    part def Vehicle {
        private import Lib::Engine;
        part engine : Engine;
    }
    part def Unrelated {
        part alsoEngine : Engine;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => (d.data as { elementName?: string } | undefined)?.elementName === 'engine')).toBe(false);
            expect(unresolvedDiags.some(d => (d.data as { elementName?: string } | undefined)?.elementName === 'alsoEngine')).toBe(true);
        });

        it('should not attribute a nested package\'s own imports to the enclosing definition, replacing the definition\'s own', async () => {
            const text = `
package Lib {
    part def Engine;
    part def Wheel;
}

package User {
    part def Vehicle {
        private import Lib::Engine;
        package Sub {
            private import Lib::Wheel;
        }
        part engine : Engine;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Engine'"))).toBe(false);
        });
    });

    describe('anonymous usages and definitions', () => {
        const diagnosticsOf = async (body: string) => (await getSemanticDiagnostics(`
package Demo {
    part def P { attribute a; }
    requirement def R;
    ${body}
}
`)).map(d => `${d.code}: ${d.message}`);

        it('should not report two anonymous usages of one type as ambiguous or unresolved', async () => {
            const diags = await diagnosticsOf('part def W { part : P; part : P; }');
            expect(diags.filter(d => /ambiguous|unresolved/.test(d))).toEqual([]);
        });

        it('should still resolve a type after an anonymous usage of it', async () => {
            const diags = await diagnosticsOf('part def W { part : P; attribute y :> P::a; }');
            expect(diags.filter(d => d.startsWith('unresolved-type'))).toEqual([]);
        });

        it('should not report an anonymous requirement as unsatisfied or unverified, or anonymous definitions as duplicates', async () => {
            const diags = await diagnosticsOf('requirement : R;\n    part def :> P;\n    part def :> P;');
            expect(diags.filter(d => /unsatisfied|unverified/.test(d))).toEqual([]);
        });

        it('should name an anonymous definition in a message by its declaration without a name', async () => {
            const diags = await diagnosticsOf('part def :> P;');
            expect(diags).toContain("missing-doc: Definition ':> P' has no documentation");
            expect(diags.join('\n')).not.toContain("''");
        });
    });

    describe('reference usages without `ref`', () => {
        it('should flag an unknown type on a usage without a kind keyword, including an action parameter', async () => {
            const text = `
package Demo {
    part def P {
        x : MissingType1;
    }
    action def Act {
        in p : MissingType2;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolved = diags.filter(d => d.code === 'unresolved-type').map(d => d.message);
            expect(unresolved.some(m => m.includes("'MissingType1'"))).toBe(true);
            expect(unresolved.some(m => m.includes("'MissingType2'"))).toBe(true);
        });

        it('should flag two usages without a kind keyword with the same name as ambiguous', async () => {
            const text = `
package Demo {
    part def A;
    part def P {
        x : A;
        x : A;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'ambiguous-namespace-name' && d.message.includes("'x'"))).toHaveLength(2);
        });
    });

    describe('variants naming a separately declared usage', () => {
        it('should report no error or warning for variants named after the usages they reference', async () => {
            const text = `
package Demo {
    item def ItemDef;
    part part1 : ItemDef;
    item item1 : ItemDef;
    variation item itemChoice : ItemDef {
        variant part1;
        variant item1;
    }
}
`;
            // A hint (`missing-doc`) only.
            expect((await getSemanticDiagnostics(text)).filter(d => d.severity !== 3 && d.severity !== 4)).toEqual([]);
        });

        it('should warn about variants named after one another', async () => {
            const text = `
package Demo {
    item def I;
    variation item v1 : I { variant v2::a; }
    variation item v2 : I { variant v1::a; }
}
`;
            const diags = (await getSemanticDiagnostics(text)).filter(d => d.code === 'circular-naming');
            expect(diags.map(d => [d.severity, d.range.start, d.message])).toEqual([
                [2, { line: 3, character: 36 }, "Circular naming: 'a' is named after itself through 'Demo::v1::a' -> 'Demo::v2::a'."],
                [2, { line: 4, character: 36 }, "Circular naming: 'a' is named after itself through 'Demo::v2::a' -> 'Demo::v1::a'."],
            ]);
        });

        it('should warn about perform usages named after one another through their redefinitions (SysML 8.3.17.14)', async () => {
            const text = `
package Cy {
    part def K12 :> L12 { perform action :>> j12; }
    part def L12 :> K12 { perform action :>> j12; }
}
`;
            const diags = (await getSemanticDiagnostics(text)).filter(d => d.code === 'circular-naming');
            expect(diags.map(d => [d.severity, d.range.start.line, d.message])).toEqual([
                [2, 2, "Circular naming: 'j12' is named after itself through 'Cy::K12::j12' -> 'Cy::L12::j12'."],
                [2, 3, "Circular naming: 'j12' is named after itself through 'Cy::L12::j12' -> 'Cy::K12::j12'."],
            ]);
        });

        it('should report an unresolved or ambiguous redefinition naming a perform, exhibit or include usage as an error (KerML 8.2.3.5.1)', async () => {
            const text = `
package U {
    part def Dia14 { perform action :>> a14; exhibit state :>> s14; include use case :>> u14; }
    part def X { action a; action a; action b; }
    part def Z :> X { perform action :>> a; perform action redefines nope; perform action :>> b; }
    part def W :> X { action :>> nope2; perform X::b :>> gone; }
}
`;
            const diags = (await getSemanticDiagnostics(text)).filter(d => d.code === 'unresolved-redefinition');
            expect(diags.map(d => [d.severity, d.range.start.line, text.split('\n')[d.range.start.line].slice(d.range.start.character, d.range.end.character), d.message])).toEqual([
                [1, 2, 'a14', "Redefined feature 'a14' is not defined (KerML 8.2.3.5.1)"],
                [1, 2, 's14', "Redefined feature 's14' is not defined (KerML 8.2.3.5.1)"],
                [1, 2, 'u14', "Redefined feature 'u14' is not defined (KerML 8.2.3.5.1)"],
                [1, 4, 'a', "Redefined feature 'a' is ambiguous: it names more than one feature (KerML 8.2.3.5.1, 8.2.3.5.3)"],
                [1, 4, 'nope', "Redefined feature 'nope' is not defined (KerML 8.2.3.5.1)"],
            ]);
        });

        it.each([
            ['sysml', 'part def', 'part', ':>', ':>>'],
            ['kerml', 'classifier', 'feature', 'specializes', 'redefines'],
        ])('does not mistake a resolved uppercase-alias redefinition for a missing %s type', (language, definition, feature, specializes, redefines) => {
            const uri = `file:///alias-redefinition.${language}`;
            const dm = new DocumentManager();
            dm.parse(TextDocument.create(uri, language, 1, `package Control {
    ${definition} Base { ${feature} original; alias Alias for original; }
    ${definition} Test ${specializes} Base { ${feature} ${redefines} Alias; ${feature} broken : MissingType; }
}`));
            const table = dm.getWorkspaceSymbolTable();
            const original = table.getAllSymbols().find(s => s.qualifiedName === 'Control::Base::original')!;
            const redefining = table.getAllSymbols().find(s => s.namedByRedefinition)!;
            expect(redefining.name).toBe('original');
            const model = new SysMLModelProvider(dm).getModel(uri, 1, ['elements', 'relationships', 'diagnostics']);
            expect(model.relationships!.find(r => r.type === 'redefinition')!.targetId).toBe(original.symbolId);
            const editor = new SemanticValidator(dm).validate(uri).filter(d => d.code === 'unresolved-type');
            const reported = model.diagnostics!.filter(d => d.code === 'unresolved-type');
            expect(editor).toHaveLength(1);
            expect(reported).toHaveLength(1);
            expect(editor[0].message).toContain('MissingType');
            expect(reported[0].message).toContain('MissingType');
        });

        it('should report only the first redefinition of a perform usage named by it, as written, whatever its form (KerML 8.2.3.5.1)', async () => {
            const text = `
package N {
    part def X { action a5; action b5; }
    part def V :> X { part w : X; perform action :>> w.nope; perform action :>> N::X::nope; perform action :>> N::X::b5; }
    part def T1 :> X { perform action :>> nope, a5; }
    part def T2 :> X { perform action :>> a5, nope; }
}
`;
            const diags = (await getSemanticDiagnostics(text)).filter(d => d.code === 'unresolved-redefinition');
            expect(diags.map(d => [d.range.start.line, text.split('\n')[d.range.start.line].slice(d.range.start.character, d.range.end.character)])).toEqual([
                [3, 'w.nope'],
                [3, 'N::X::nope'],
                [4, 'nope'],
            ]);
        });

        it('should report an unresolved redefinition naming a perform usage also when what its owner inherits from doesn\'t resolve (KerML 8.2.3.5.1)', async () => {
            // A redefined feature is resolved from the owner's generals only, so it doesn't resolve when no general has it,
            // also when a general (`m1`, `k5`), a general's own redefinition (`d`, `nod`, `nod3`), the owner's own
            // redefinition (`f`) or a general's name (`k7`, `k8`, `k9`: two `Dup`) doesn't resolve. `e` resolves, also in a timeslice.
            const text = `
package C {
    part p5 { action d; }
    part def B { part :>> p5; }
    part x1 : B { part :>> p5 { perform action :>> d; perform action :>> nod; } }
    part def M :> Missing { perform action :>> m1; }
    part def Ok { action e; }
    part def Ok2 :> Ok { perform action :>> e; perform action :>> noe; }
    part x2 { part :>> p6 { perform action :>> f; } }
    part def X3 :> B { perform action :>> nod3; }
    part def P5 :> Missing5 { timeslice t5 { perform action :>> k5; } }
    part def P6 :> Ok { timeslice t6 { perform action :>> e; perform action :>> k6; } }
    part def Dup { action k7; }
    part def Dup;
    part def A7 :> Dup { perform action :>> k7; perform action :>> k8; }
    part def A8 :> A7 { perform action :>> k9; }
}
`;
            const diags = (await getSemanticDiagnostics(text)).filter(d => d.code === 'unresolved-redefinition');
            expect(diags.map(d => [d.range.start.line, text.split('\n')[d.range.start.line].slice(d.range.start.character, d.range.end.character)])).toEqual([
                [4, 'd'], [4, 'nod'], [5, 'm1'], [7, 'noe'], [8, 'f'], [9, 'nod3'], [10, 'k5'], [11, 'k6'], [14, 'k7'], [14, 'k8'], [15, 'k9'],
            ]);
        });

        it('should report no error and no circular naming for a perform usage named through an import, an alias, a global name, a member of its own package or a top-level feature (KerML 8.2.3.5.1)', async () => {
            // `z2` is declared in a package, not at the top level, so a type without a general doesn't reach it.
            const text = `
action g1;
package Lib { action k1; action k2; }
package Use {
    private import Lib::*;
    alias Al for Lib::k2;
    action k4;
    package In { action k4; perform action :>> $::Use::k4; }
    perform action :>> k1;
    perform action :>> Al;
    perform action :>> k4;
}
package Q { action z1; action z2; action z3; }
action def D { perform action :>> g1; perform action :>> Q::z1; perform action :>> $::Q::z3; perform action :>> z2; }
`;
            const diags = (await getSemanticDiagnostics(text))
                .filter(d => d.code === 'unresolved-redefinition' || d.code === 'circular-naming' || d.code === 'ambiguous-namespace-name');
            expect(diags.map(d => [d.code, d.range.start.line, text.split('\n')[d.range.start.line].slice(d.range.start.character, d.range.end.character)])).toEqual([
                ['unresolved-redefinition', 13, 'z2'],
            ]);
        });

        it('should warn about variants whose names keep changing', async () => {
            const text = `
package Demo {
    item def I;
    part <a> alpha : I;
    variation item v : I { variant a; variant alpha; }
}
`;
            const diags = (await getSemanticDiagnostics(text)).filter(d => d.code === 'circular-naming');
            expect(diags.map(d => [d.severity, d.range.start.line])).toEqual([[2, 4], [2, 4]]);
            expect(diags.every(d => d.message.endsWith('keep changing without settling.'))).toBe(true);
        });

        it('should report no naming issue for a ten-step chain of variants', async () => {
            const text = `
package Demo {
    item def I;
    part <a> alpha : I;
    variation item v1 : I { variant a; }
${Array.from({ length: 9 }, (_, i) => `    variation item v${i + 2} : I { variant v${i + 1}::a; }`).join('\n')}
}
`;
            const codes = (await getSemanticDiagnostics(text)).map(d => d.code);
            expect(codes.filter(code => code === 'circular-naming' || code === 'naming-resolution-limit')).toEqual([]);
        });
    });

    describe('flow definitions', () => {
        it('should not flag a flow usage typed by a flow definition in the same document', async () => {
            const text = `
package Demo {
    flow def FuelFlow;
    part def Vehicle {
        flow fuelFlow : FuelFlow;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
        });

        it('should not flag a flow or message typed by a flow definition through a qualified or short name', async () => {
            const text = `
package Demo {
    package P { flow def <ff> FuelFlow; }
    part def Vehicle {
        flow f1 : P::FuelFlow;
        flow f2 : P::ff;
        message m : P::FuelFlow;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
        });

        it('should not flag a succession flow typed by a flow definition', async () => {
            const text = `
package Demo {
    item def Image;
    flow def ImageFlow;
    action def TakePicture {
        action focus { out image : Image; }
        action shoot { in image : Image; }
        succession flow sf : ImageFlow from focus.image to shoot.image;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
        });

        it('should flag an unresolved type on a message', async () => {
            const text = `
package Demo {
    message m : Missing;
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type').some(d => d.message.includes("'Missing'"))).toBe(true);
        });

        it('should report two messages with the same name as ambiguous', async () => {
            const text = `
package Demo {
    message m;
    message m;
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.some(d => d.code === 'ambiguous-namespace-name' && d.message.includes("'m'"))).toBe(true);
        });

        it('should report two event occurrence usages with the same name as ambiguous', async () => {
            const text = `
package Demo {
    part def P {
        event occurrence e;
        event occurrence e;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'ambiguous-namespace-name' && d.message.includes("'e'"))).toHaveLength(2);
        });

        it('should flag an unknown type on an event occurrence usage', async () => {
            const text = `
package Demo {
    part def P {
        event occurrence e : Missing;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([expect.stringContaining("'Missing'")]);
        });

        it('should report two flow definitions with the same name as ambiguous', async () => {
            const text = `
package Demo {
    flow def FuelFlow;
    flow def FuelFlow;
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.some(d => d.code === 'ambiguous-namespace-name' && d.message.includes("'FuelFlow'"))).toBe(true);
        });
    });

    describe('unresolved type references', () => {
        it('should flag a type that does not exist in the document', async () => {
            const text = `
package Test {
    part def Vehicle {
        part engine : Engine[1];
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.length).toBeGreaterThanOrEqual(1);
            expect(unresolvedDiags[0].message).toContain("'Engine'");
        });

        it('should not read a quoted name in a feature value as a type (a short name like \'Ω\')', async () => {
            const text = `
library package NIUnits {
    private import SI::'Ω';

    attribute <'MΩ'> megohm : ResistanceUnit {
        doc /* Resistance unit equal to one million ohms. */

        attribute :>> unitConversion : ConversionByPrefix {
            attribute :>> prefix = mega;
            attribute :>> referenceUnit = 'Ω';
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const messages = diags.filter(d => d.code === 'unresolved-type').map(d => d.message);
            expect(messages.filter(m => m.includes("'Ω'"))).toEqual([]);
        });

        it.each([
            ['a colon', "'A : B'"],
            ['a greater-than sign', "'A > B'"],
            ['an escaped quote', "'A\\'B'"],
            ['a subsetting symbol', "'A :> B'"],
            ['a redefinition symbol', "'A :>> B'"],
        ])('should resolve a local quoted name with %s, as a value, subsetting and qualified', async (_case, name) => {
            const text = `
package P {
    attribute def Unit;
    attribute ${name} : Unit;
    attribute def X {
        attribute :>> ${name} = ${name};
    }
    attribute narrower :> ${name};
    attribute qualified :> P::${name};
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([]);
        });

        it('should still flag a quoted name with a colon that does not exist', async () => {
            const text = `
package P {
    attribute def Unit;
    attribute 'A : B' : Unit;
    attribute narrower :> 'A : C';
}
`;
            const diags = await getSemanticDiagnostics(text);
            const messages = diags.filter(d => d.code === 'unresolved-type').map(d => d.message);
            expect(messages).toEqual(["Type 'A : C' is not defined in the current document or standard library"]);
        });

        it('should still flag a quoted type that does not exist, next to a quoted feature value', async () => {
            const text = `
package Test {
    attribute resistance : 'Missing Unit' = 'Ω';
}
`;
            const diags = await getSemanticDiagnostics(text);
            const messages = diags.filter(d => d.code === 'unresolved-type').map(d => d.message);
            expect(messages).toEqual(["Type 'Missing Unit' is not defined in the current document or standard library"]);
        });

        it.each([
            ['unquoted', 'R0'],
            ['quoted', "'R0'"],
        ])('should resolve a local short name, %s, as a subsetting, typing and qualified', async (_case, ref) => {
            const text = `
package P {
    attribute def Unit;
    attribute <R0> unit : Unit;
    attribute def <UD> UnitDef;
    attribute narrower :> ${ref};
    attribute qualified :> P::${ref};
    attribute typed : UD;
    attribute typedQualified : P::'UD';
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([]);
        });

        it('should resolve a short name brought in by a namespace or membership import', async () => {
            const text = `
package Units {
    attribute def Unit;
    attribute <R0> unit : Unit;
    attribute <R1> other : Unit;
}
package UsesNamespace {
    private import Units::*;
    attribute x :> R0;
}
package UsesMembership {
    private import Units::R1;
    attribute y :> R1;
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([]);
        });

        it('should still flag a short name of another namespace that is not imported', async () => {
            const text = `
package Units {
    attribute def Unit;
    attribute <R0> unit : Unit;
}
package Other {
    attribute x :> R0;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const messages = diags.filter(d => d.code === 'unresolved-type').map(d => d.message);
            expect(messages).toEqual(["Type 'R0' is not defined in the current document or standard library"]);
        });

        it('should flag a short name that is not distinguishable from a sibling\'s name (KerML 7.2.5.2)', async () => {
            const text = `
package P {
    part def <A> Alpha;
    part def A;
    part def <B> Beta;
    part def <B> Gamma;
    part def <C> Delta;
    part def C;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const names = diags.filter(d => d.code === 'ambiguous-namespace-name').map(d => d.data.name).sort();
            expect(names).toEqual(['A', 'Alpha', 'Beta', 'C', 'Delta', 'Gamma']);
        });

        it('should leave a name two declarations clash on through a short name unresolved, and their other names resolved', async () => {
            const text = `
package Outer {
    attribute def B;
    package P {
        attribute def <A> Alpha;
        attribute def A;
        attribute def <B> Beta;
        attribute def <B> Gamma;
        attribute inside : B;
    }
    package Q {
        private import P::*;
        attribute a : A;
        attribute b : B;
        attribute qualified : P::B;
        attribute alpha : Alpha;
        attribute gamma : P::Gamma;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const messages = diags.filter(d => d.code === 'unresolved-type').map(d => d.message);
            expect(messages).toEqual([
                "Type 'B' is not defined in the current document or standard library",
                "Type 'A' is not defined in the current document or standard library",
                "Type 'B' is not defined in the current document or standard library",
                "Type 'P::B' is not defined in the current document or standard library",
            ]);
        });

        it('should resolve a clashing short name imported on its own by membership', async () => {
            const text = `
package P {
    attribute def <B> Beta;
    attribute def <B> Gamma;
}
package Q {
    private import P::Beta;
    attribute b : B;
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([]);
        });

        it('should not flag a short name equal to its own element\'s name, or one of an element of another kind', async () => {
            const text = `
package P {
    part def <Same> Same;
    part def <Q> Quux;
    attribute def Q;
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'ambiguous-namespace-name')).toEqual([]);
        });

        it('should not read a colon inside a quoted name as a typing', async () => {
            const text = `
package QuotedColonName {
    package 'Structure: System Context' {
        part def 'Unit: Main';
        part 'unit: main' : 'Unit: Main';
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
        });

        it('should not flag types that are defined in the document', async () => {
            const text = `
package Test {
    private import ScalarValues::*;
    part def Engine {
        attribute power : Real;
    }
    part def Vehicle {
        part engine : Engine[1];
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.length).toBe(0);
        });

        it('should not flag imported standard library types (Real, String, Boolean, Integer)', async () => {
            const text = `
package Test {
    private import ScalarValues::*;
    part def Sensor {
        attribute value : Real[1];
        attribute name : String[1];
        attribute active : Boolean[1];
        attribute count : Integer[1];
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.length).toBe(0);
        });

        it('should not flag ISQ quantity value types (LengthValue, MassValue, TorqueValue, etc.) imported through ISQ', async () => {
            const text = `
package Test {
    private import ISQ::*;
    part def Wheel {
        attribute diameter : LengthValue;
    }
    interface def WheelInterface {
        attribute maxTorque : TorqueValue;
    }
    part def FuelTank {
        attribute mass : MassValue;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            // LengthValue, TorqueValue, MassValue reach the package through ISQ's public imports of ISQBase and ISQMechanics
            expect(unresolvedDiags.length).toBe(0);
        });

        it('flags a standard library type that is neither imported nor qualified (SysML 7.5.5, KerML 8.2.3.5.4)', async () => {
            const text = `
package Test {
    part def Sensor {
        attribute value : Real;
        attribute qualified : ScalarValues::Real;
        attribute mass : MassValue;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.data?.typeName)).toEqual(['Real', 'MassValue']);
        });

        it('resolves a Kernel Semantic Library type imported or qualified, and flags it neither imported nor qualified (SysML 7.5.5, KerML 8.2.3.5.2)', async () => {
            const text = `
package Imported {
    private import Links::*;
    private import Performances::*;
    part def L :> Link;
    action def A :> Performance;
}
package Qualified {
    part def L :> Links::Link;
    action def A :> Performances::Performance;
}
package Bare {
    part def L :> Link;
    action def A :> Performance;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolved = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolved.map(d => [d.range.start.line, d.data?.typeName])).toEqual([[12, 'Link'], [13, 'Performance']]);
        });

        it('flags a qualified name whose last segment is no member of the standard library package (KerML 8.2.3.5.4)', async () => {
            const text = `
package Test {
    attribute a : ScalarValues::NoSuch;
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.data?.typeName)).toEqual(['ScalarValues::NoSuch']);
        });

        // KerML 8.2.4.3, 7.2.5.1, 7.2.5.2: a qualified name resolves through its qualifier, a `$::` name from the global
        // namespace; reported by its full name when it resolves to no element, and only then.
        it('reports the qualified target of a keyword subsetting, redefinition, reference subsetting, alias or global name only when it is missing', async () => {
            const text = `
package Q {
    part def Big { part inner; }
    part big : Big;
}
package P {
    part a subsets Parts::parts;
    part b : Q::Big { part i redefines Q::Big::inner; }
    part c references Q::big;
    alias R for ScalarValues::Real;
    alias B for Q::Big;
    alias G for $::Q::Big;
    part d :> $::Q::big;
    part e : Q::NoSuch;
    part m1 subsets Q::Nope;
    part m2 : Q::Big { part i2 redefines Q::Big::nope; }
    part m3 references Q::Nope;
    alias M4 for Parts::Nope;
    part m5 :> $::Nope;
    part m6 subsets Parts::Nope;
}
`;
            const missing = ['Q::NoSuch', 'Q::Nope', 'Q::Big::nope', 'Q::Nope', 'Parts::Nope', '$::Nope', 'Parts::Nope'];
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.data?.typeName)).toEqual(missing);
            const dm = new DocumentManager();
            dm.parse(TextDocument.create('file:///test.sysml', 'sysml', 1, text));
            const model = new SysMLModelProvider(dm).getModel('file:///test.sysml', 1, ['diagnostics']);
            expect(model.diagnostics!.filter(d => d.code === 'unresolved-type').map(d => d.message))
                .toEqual(missing.map(name => `Type '${name}' could not be resolved in the current scope`));
        });

        it('should recognize alias as a valid type definition', async () => {
            const text = `
package Test {
    public import ISQ::*;
    alias Torque for ISQ::TorqueValue;

    part def Engine {
        attribute maxTorque : Torque;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            // Torque should be resolved via the alias
            const torqueDiag = unresolvedDiags.find(d => d.message.includes("'Torque'"));
            expect(torqueDiag).toBeUndefined();
        });

        it('should resolve the payload type of a transition trigger followed by a guard', async () => {
            const text = `
package Test {
    private import ScalarValues::*;
    item def Command {
        attribute code : Natural;
    }
    state def Controller {
        entry; then idle;
        state idle;
        state busy;
        transition go
            first idle
            accept cmd : Command
            if cmd.code == 0
            then busy;
        transition
            first busy
            accept cmd : Command
            then idle;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
        });

        it('should still flag an undefined payload type of a transition trigger', async () => {
            const text = `
package Test {
    state def Controller {
        state idle;
        state busy;
        transition go first idle accept cmd : Missing then busy;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const messages = diags.filter(d => d.code === 'unresolved-type').map(d => d.message);
            expect(messages).toEqual(["Type 'Missing' is not defined in the current document or standard library"]);
        });
    });

    describe('invalid multiplicity bounds', () => {
        it('should flag when lower bound exceeds upper bound', async () => {
            const text = `
package Test {
    part def Vehicle {
        part wheels : Wheel[5..2];
    }
    part def Wheel;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const multDiags = diags.filter(d => d.code === 'invalid-multiplicity');
            expect(multDiags.length).toBeGreaterThanOrEqual(1);
            expect(multDiags[0].message).toContain('lower bound');
            expect(multDiags[0].message).toContain('exceeds upper bound');
        });
    });

    describe('redefinition multiplicity', () => {
        it('should flag incompatible multiplicity on a redefined feature', async () => {
            const text = `
package Test {
    part def Vehicle {
        part wheel : Wheel[0..1];
    }
    part def SportsCar :> Vehicle {
        part wheel :>> wheel[2];
    }
    part def Wheel;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const redef = diags.filter(d => d.code === 'invalid-redefinition-multiplicity');
            expect(redef.length).toBeGreaterThanOrEqual(1);
        });
    });

    describe('port compatibility', () => {
        it('should flag connect statements that link incompatible port types', async () => {
            const text = `
package Test {
    port def FuelPort {
        out item fuel;
    }
    port def ElectricalPort {
        out item power;
    }

    part def Car {
        port fuel : FuelPort;
        port power : ElectricalPort;
        connection c1 connect fuel to power;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const portDiags = diags.filter(d => d.code === 'incompatible-port-types');
            expect(portDiags.length).toBeGreaterThanOrEqual(1);
        });

        // Device and Source each have a port `signal`, of different types; the
        // ends must resolve through `source` and `device`, not by name alone.
        const sameNamePorts = (connect: string, sourceFirst: boolean) => {
            const device = 'part def Device { port signal : CablePort; }';
            const source = 'part def Source { port signal : LinePort; }';
            return `
package Test {
    private import ScalarValues::*;
    port def LinePort { attribute level : Real; }
    port def CablePort { port core : LinePort; }
    ${sourceFirst ? source : device}
    ${sourceFirst ? device : source}
    part system {
        part source : Source;
        part device : Device;
        ${connect}
    }
}
`;
        };

        it.each([true, false])('should resolve each end through its own part (Source declared first: %s)', async (sourceFirst) => {
            const diags = await getSemanticDiagnostics(sameNamePorts('connect source.signal to device.signal.core;', sourceFirst));
            expect(diags.filter(d => d.code === 'incompatible-port-types')).toEqual([]);
        });

        it.each([true, false])('should still flag ends of different types with the same name (Source declared first: %s)', async (sourceFirst) => {
            const diags = await getSemanticDiagnostics(sameNamePorts('connect source.signal to device.signal;', sourceFirst));
            expect(diags.filter(d => d.code === 'incompatible-port-types').map(d => d.message)).toEqual([
                "Port compatibility issue: 'signal' (LinePort) is connected to 'signal' (CablePort)",
            ]);
        });

        it('should name a conjugated port by its conjugated type in the compatibility warning (SysML 8.3.12.3)', async () => {
            const text = `
package CN4 {
    port def P { in item a; out item b; }
    port def U { in item zz; }
    part def S { port a : ~P; port b : U; connect a to b; }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'incompatible-port-types').map(d => d.message)).toEqual([
                "Port compatibility issue: 'a' (P::~P) is connected to 'b' (U)",
            ]);
        });

        it.each([
            ['qualified', 'Correct::Device', false],
            ['local', 'Device', false],
            ['qualified inherited', 'Correct::SpecializedDevice', true],
            ['local inherited', 'SpecializedDevice', true],
        ] as const)('should resolve connector member types in their own namespace (%s)', async (_, deviceType, inherited) => {
            const text = `
package Other {
    part def Device { attribute signal : Real; }
    part def SpecializedDevice :> Device;
}
package Correct {
    port def LinePort { attribute level : Real; }
    port def CablePort { port core : LinePort; }
    part def Source { port signal : LinePort; }
    part def Device { port signal : CablePort; }
    ${inherited ? 'part def SpecializedDevice :> Device;' : ''}
    part system {
        part source : Source;
        part device : ${deviceType};
        connect source.signal to device.signal;
        connect source.signal to device.signal.core;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'incompatible-port-types').map(d => d.message)).toEqual([
                "Port compatibility issue: 'signal' (LinePort) is connected to 'signal' (CablePort)",
            ]);
        });

        it('should resolve an end to a port declared in the body of a part usage', async () => {
            const text = `
package Test {
    private import ScalarValues::*;
    port def LinePort { attribute level : Real; }
    port def CablePort { port core : LinePort; }
    part def Device { port signal : CablePort; }
    part def Source;
    part system {
        part device : Device;
        part source : Source { port signal : LinePort; }
        connect source.signal to device.signal.core;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'incompatible-port-types')).toEqual([]);
        });
    });

    describe('constraint body reference validation', () => {
        it('should flag unresolved identifiers inside require constraint bodies', async () => {
            const text = `
package Test {
    part def Wheel {
        attribute radius : Real;
    }

    requirement def BrakeReq {
        subject wheel : Wheel;
        require constraint {
            wheel.radus > 0
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const constraintDiags = diags.filter(d => d.code === 'unresolved-constraint-reference');
            expect(constraintDiags.length).toBeGreaterThanOrEqual(1);
        });

        it('should resolve inherited requirement subjects and their typed feature paths', async () => {
            const text = `
package Generic {
    part def MainComponent {
        attribute throughput : Real;
    }

    requirement def ThroughputRequirement {
        subject transferringComponent : MainComponent;
        attribute rate : Real;
    }

    requirement def specificThroughputRequirementUse :> ThroughputRequirement {
        require constraint {
            transferringComponent.throughput >= rate
        }
        require constraint {
            transferringComponent.missing >= rate
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference');

            expect(unresolved.map(d => d.message)).toEqual([
                "Unresolved constraint reference 'transferringComponent.missing' in scope 'specificThroughputRequirementUse'",
            ]);
        });

        it('should not resolve a base requirement subject after the specialized requirement renames it', async () => {
            const text = `
package Generic {
    part def MainComponent {
        attribute throughput : Real;
    }

    requirement def ThroughputRequirement {
        subject subj : MainComponent;
        attribute rate : Real;
    }

    requirement def SpecificThroughputRequirement :> ThroughputRequirement {
        subject transferringComponent : MainComponent;
        require constraint {
            transferringComponent.throughput >= rate
        }
        require constraint {
            subj.throughput >= rate
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference');

            expect(unresolved.map(d => d.message)).toEqual([
                "Unresolved constraint reference 'subj.throughput' in scope 'SpecificThroughputRequirement'",
            ]);
        });

        it('should not report a reserved word of the body as a reference (a parameter direction)', async () => {
            const text = `
package P {
    private import ScalarValues::*;
    private import ControlFunctions::*;
    part def A {
        attribute n : Natural;
        constraint { (1..n)->forAll { in i : Natural; i > 0 } }
        constraint { nosuch > 0 }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference');

            expect(unresolved.map(d => d.message)).toEqual([
                "Unresolved constraint reference 'nosuch' in scope 'A'",
            ]);
        });

        it.each(['Base, Right, Left', 'Left, Right, Base'])(
            'should hide a renamed subject inherited through a redundant direct base (%s)',
            async (parents) => {
                const text = `
package Generic {
    part def Component {
        attribute metric : Real;
    }
    requirement def Base {
        subject oldSubject : Component;
    }
    requirement def Right :> Base {
        subject newSubject : Component;
    }
    requirement def Left {
        subject unrelatedSubject : Component;
    }
    requirement def Combined :> ${parents} {
        require constraint { newSubject.metric >= 0 }
        require constraint { unrelatedSubject.metric >= 0 }
        require constraint { oldSubject.metric >= 0 }
    }
}
`;
                const diags = await getSemanticDiagnostics(text);
                const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference');

                expect(unresolved.map(d => d.message)).toEqual([
                    "Unresolved constraint reference 'oldSubject.metric' in scope 'Combined'",
                ]);
            });

        it('should hide explicitly redefined inherited feature names in typed paths', async () => {
            const text = `
package Generic {
    part def BaseComponent {
        attribute oldMetric : Real;
    }

    part def SpecializedComponent :> BaseComponent {
        attribute newMetric : Real redefines oldMetric;
    }

    requirement def MetricRequirement {
        subject component : SpecializedComponent;
        require constraint {
            component.newMetric >= 0
        }
        require constraint {
            component.oldMetric >= 0
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference');

            expect(unresolved.map(d => d.message)).toEqual([
                "Unresolved constraint reference 'component.oldMetric' in scope 'MetricRequirement'",
            ]);
        });

        it('should only allow public features after the first segment of a typed path', async () => {
            const text = `
package Generic {
    part def BaseComponent {
        protected attribute internalMetric : Real;
        attribute publicMetric : Real;
    }

    part def SpecializedComponent :> BaseComponent;

    requirement def MetricRequirement {
        subject component : SpecializedComponent;
        require constraint {
            component.publicMetric >= 0
        }
        require constraint {
            component.internalMetric >= 0
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference');

            expect(unresolved.map(d => d.message)).toEqual([
                "Unresolved constraint reference 'component.internalMetric' in scope 'MetricRequirement'",
            ]);
        });

        it('should resolve inherited typed feature paths beyond 64 specialization levels', async () => {
            const definitions = [
                'part def Level0 { attribute metric : Real; }',
                ...Array.from({ length: 80 }, (_, index) =>
                    `part def Level${index + 1} :> Level${index};`),
            ].join('\n');
            const text = `
package Generic {
    ${definitions}
    requirement def DeepRequirement {
        subject component : Level80;
        require constraint {
            component.metric >= 0
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference');

            expect(unresolved).toEqual([]);
        });

        it('should terminate inherited feature lookup safely through specialization cycles', async () => {
            const text = `
package Generic {
    part def LevelA :> LevelB;
    part def LevelB :> LevelA {
        attribute metric : Real;
    }

    requirement def CyclicRequirement {
        subject component : LevelA;
        require constraint {
            component.metric >= 0
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference');

            expect(unresolved).toEqual([]);
        });

        it('should hide the exact redefined feature in a multi-parent hierarchy', async () => {
            const text = `
package Generic {
    part def OldType {
        attribute onlyOld : Real;
    }

    part def NewType {
        attribute onlyBranchB : Real;
    }

    part def GrandBase {
        attribute metric : OldType;
    }

    part def BranchA :> GrandBase;

    part def BranchB {
        attribute metric : NewType;
    }

    part def Derived :> BranchA, BranchB {
        attribute replacement : OldType redefines BranchA::metric;
    }

    requirement def MultiParentRequirement {
        subject target : Derived;
        require constraint {
            target.metric.onlyBranchB >= 0
        }
        require constraint {
            target.metric.onlyOld >= 0
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference');

            expect(unresolved.map(d => d.message)).toEqual([
                "Unresolved constraint reference 'target.metric.onlyOld' in scope 'MultiParentRequirement'",
            ]);
        });

        it('should visit each specialization ancestor once in a layered diamond', async () => {
            const { DocumentManager } = await import('../../server/src/documentManager.js');
            const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');
            const { buildSymbolIndexes } = await import('../../server/src/symbols/namespaceResolver.js');
            const definitions = ['part def Base { attribute oldMetric : Real; }'];
            for (let level = 1; level <= 12; level++) {
                const parents = level === 1 ? 'Base' : `Level${level - 1}A, Level${level - 1}B`;
                definitions.push(`part def Level${level}A :> ${parents};`);
                definitions.push(`part def Level${level}B :> ${parents};`);
            }
            const text = `
package Generic {
    ${definitions.join('\n')}
    part def Derived :> Level12A, Level12B {
        attribute newMetric : Real redefines Base::oldMetric;
    }
    requirement def DiamondRequirement {
        subject component : Derived;
        require constraint { component.newMetric >= 0 }
        require constraint { component.oldMetric >= 0 }
    }
}
`;
            const manager = new DocumentManager();
            const uri = 'file:///diamond.sysml';
            const parsed = manager.parse(await makeDoc(text, uri));
            expect(parsed.errors).toEqual([]);
            const symbols = manager.getWorkspaceSymbolTable().getAllSymbols();
            const derived = symbols.find(symbol => symbol.name === 'Derived');
            expect(derived).toBeDefined();
            const validator = new SemanticValidator(manager);
            const hierarchy = validator['getSpecializationHierarchy'](derived!, buildSymbolIndexes(symbols)).flat();

            expect(hierarchy).toHaveLength(26);
            expect(new Set(hierarchy.map(symbol => symbol.symbolId)).size).toBe(hierarchy.length);
            const unresolved = validator.validate(uri)
                .filter(diagnostic => diagnostic.code === 'unresolved-constraint-reference');
            expect(unresolved.map(diagnostic => diagnostic.message)).toEqual([
                "Unresolved constraint reference 'component.oldMetric' in scope 'DiamondRequirement'",
            ]);
        });

        it('should resolve constraint references from an anonymous interface\'s own members', async () => {
            const text = `
package Test {
    part def X { attribute v; }
    part a { port p; }
    part b { port p; }
    interface a.p to b.p {
        part x : X;
        // \`z\` has no members of its own: the check climbs to the anonymous interface.
        part z {
            assert constraint { x.v > 0 }
            assert constraint { x.nope > 0 }
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference');
            expect(unresolved.map(d => d.message)).toEqual([
                "Unresolved constraint reference 'x.nope' in scope 'a.p→b.p'",
            ]);
        });

        it('should emit targeted invalid-constraint-body for documentation text', async () => {
            const text = `
package Test {
    requirement def ViewReq {
        require constraint {
            doc
            /*
             * A system components view shall show the hierarchical
             * part decomposition of a system.
             */
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const invalidBody = diags.filter(d => d.code === 'invalid-constraint-body');
            const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference');

            expect(invalidBody.length).toBeGreaterThanOrEqual(1);
            expect(unresolved.length).toBe(0);
        });
    });

    describe('empty enumerations', () => {
        it('should flag enum definitions with no values', async () => {
            const text = `
package Test {
    enum def Color;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const enumDiags = diags.filter(d => d.code === 'empty-enum');
            expect(enumDiags.length).toBe(1);
            expect(enumDiags[0].message).toContain("'Color'");
        });

        it('should NOT flag enum definitions with explicit enum values', async () => {
            const text = `
package Test {
    enum def Color {
        enum red;
        enum green;
        enum blue;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const enumDiags = diags.filter(d => d.code === 'empty-enum');
            expect(enumDiags.length).toBe(0);
        });

        it('should NOT flag enum definitions with bare (implicit) values', async () => {
            const text = `
package Test {
    enum def Color {
        red;
        green;
        blue;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const enumDiags = diags.filter(d => d.code === 'empty-enum');
            expect(enumDiags.length).toBe(0);
        });

        it('should NOT flag enum definitions with doc and values', async () => {
            const text = `
package Test {
    enum def Severity {
        doc /* Severity levels. */
        low;
        medium;
        high;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const enumDiags = diags.filter(d => d.code === 'empty-enum');
            expect(enumDiags.length).toBe(0);
        });
    });

    describe('unused definitions scope', () => {
        it('should flag uninstantiated part/action definitions only', async () => {
            const text = `
package Test {
    part def UnusedPart;
    action def UnusedAction;
    port def UnusedPort;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unused = diags.filter(d => d.code === 'unused-definition');
            expect(unused.length).toBe(2);
            expect(unused.every(d => d.message.includes('workspace'))).toBe(true);
        });

        it('should emit unused-definition diagnostics for the sample fixture', async () => {
            const text = `
package SemanticUnusedDefinitions {
    part def UnusedPart;
    action def UnusedAction;
    part def UsedPart;
    part system : UsedPart;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unused = diags.filter(d => d.code === 'unused-definition');

            expect(unused.length).toBeGreaterThanOrEqual(2);
            const messages = unused.map(d => d.message).join('\n');
            expect(messages).toContain("'UnusedPart'");
            expect(messages).toContain("'UnusedAction'");
        });

        it('should not leak unused-definition diagnostics from other files', async () => {
            const uriA = 'file:///a.sysml';
            const uriB = 'file:///b.sysml';
            const textA = `
package A {
    part def Camera;
}
`;
            const textB = `
package B {
    part def Sensor;
    part sensor : Sensor;
}
`;

            const diags = await getSemanticDiagnosticsForUri([
                { uri: uriA, text: textA },
                { uri: uriB, text: textB },
            ], uriB);

            const unused = diags.filter(d => d.code === 'unused-definition');
            expect(unused.length).toBe(0);
        });

        it('should count action definitions that type a state\'s entry, do or exit action', async () => {
            const text = `
package Demo {
    action def Arrive;
    action def Work;
    action def WriteSafeState;
    state def Controller {
        entry; then running;
        state running {
            entry action arrive : Arrive;
            do action work : Work;
            exit action leave : WriteSafeState;
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unused-definition')).toEqual([]);
        });

        it('should count part usages used as connect sources and targets', async () => {
            const text = `
package Demo {
    port def Signal;
    part def Source {
        port outP : Signal;
    }
    part def Sink {
        port inP : Signal;
    }
    part assembly {
        part a : Source;
        part b : Sink;
        connect a.outP to b.inP;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unused = diags.filter(d => d.code === 'unused-definition');

            expect(unused).toHaveLength(0);
        });
    });

    describe('circular containment', () => {
        it.each(['ref part', 'in part', 'ref', 'part'])(
            'should accept recursive %s typing in both validation entry points',
            async (keyword) => {
                const { DocumentManager } = await import('../../server/src/documentManager.js');
                const { SemanticValidator } = await import(
                    '../../server/src/providers/semanticValidator.js'
                );
                const text = `
package MVCE {
    part def A { ${keyword} b : B[0..1]; }
    part def B { ${keyword} a : A[0..*]; }
}
`;
                const uri = 'file:///issue101.sysml';
                const manager = new DocumentManager();
                const parsed = manager.parse(await makeDoc(text, uri));
                expect(parsed.errors).toHaveLength(0);
                const symbols = manager.getWorkspaceSymbolTable().getAllSymbols();
                const names = new Set(symbols.map(symbol => symbol.name));
                const diagnostics = [
                    ...new SemanticValidator(manager).validate(uri),
                    ...SemanticValidator.validateSymbols(symbols, names, { text, uri }),
                ];
                expect(diagnostics.filter(diagnostic => diagnostic.severity === 1)).toHaveLength(0);
            },
        );

        it('should accept cross-file reference cycles', async () => {
            const entries = [
                {
                    uri: 'file:///a.sysml',
                    text: 'part def A { ref part b : B[0..1]; }',
                },
                {
                    uri: 'file:///b.sysml',
                    text: 'part def B { part a : A[0..*]; }',
                },
            ];
            for (const entry of entries) {
                const diagnostics = await getSemanticDiagnosticsForUri(entries, entry.uri);
                expect(diagnostics.filter(diagnostic => diagnostic.severity === 1)).toHaveLength(0);
            }
        });

        it('warns of circular specialization, which KerML 8.2.3.5.1 allows, without an error', async () => {
            const diagnostics = await getSemanticDiagnostics(`
package Cycles {
    part def A :> B;
    part def B :> A;
    view def V1 :> V2;
    view def V2 :> V3;
    view def V3 :> V1;
}
`);
            const circular = diagnostics.filter(diagnostic => diagnostic.code === 'circular-specialization');
            // Warning (2) on each of the five definitions, and no Error (1).
            expect(circular.map(diagnostic => diagnostic.severity)).toEqual([2, 2, 2, 2, 2]);
            expect(diagnostics.filter(diagnostic => diagnostic.severity === 1)).toEqual([]);
        });

        it('should NOT treat referential part typing as containment (issue #101)', async () => {
            const text = `
package MVCE {
    part def A {
        ref part b : B[0..1];
    }
    part def B {
        part a : A[0..*];
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'circular-containment')).toHaveLength(0);
        });

        it('should NOT flag valid recursive self-typed features', async () => {
            const text = `
package Test {
    abstract action def Function {
        action subfunctions[*] : Function;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const circular = diags.filter(d => d.code === 'circular-containment');
            expect(circular.length).toBe(0);
        });

        it('should NOT flag recursive part containment (tree pattern)', async () => {
            const text = `
package Test {
    part def TreeNode {
        part children[*] : TreeNode;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const circular = diags.filter(d => d.code === 'circular-containment');
            expect(circular.length).toBe(0);
        });

        it('should NOT flag mutually recursive optional composite features', async () => {
            const text = `
package Test {
    part def A {
        part b : B[0..1];
    }
    part def B {
        part a : A[0..*];
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const circular = diags.filter(d => d.code === 'circular-containment');
            expect(circular).toHaveLength(0);
        });
    });

    describe('unsatisfied requirements', () => {
        it('should warn when a requirement usage has no satisfy statement', async () => {
            const text = `
package Test {
    requirement def MassReq {
        attribute massRequired : Real;
    }
    requirement vehicleSpec {
        subject v : Vehicle;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unsatisfied = diags.filter(d => d.code === 'unsatisfied-requirement');
            expect(unsatisfied.length).toBeGreaterThanOrEqual(1);
            expect(unsatisfied[0].message).toContain('vehicleSpec');
        });

        it('should not warn when a requirement is satisfied', async () => {
            const text = `
package Test {
    part def Vehicle { }
    requirement vehicleSpec {
        subject v : Vehicle;
    }
    part vehicle_b : Vehicle;
    satisfy vehicleSpec by vehicle_b;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unsatisfied = diags.filter(d => d.code === 'unsatisfied-requirement');
            expect(unsatisfied.length).toBe(0);
        });

        it('should not warn when a qualified satisfy references the requirement', async () => {
            const text = `
package Requirements {
    requirement engineSpec {
        subject e : Engine;
    }
}
package Design {
    part def Engine { }
    part engine_a : Engine;
    satisfy Requirements::engineSpec by engine_a;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unsatisfied = diags.filter(d => d.code === 'unsatisfied-requirement');
            expect(unsatisfied.length).toBe(0);
        });

        it('should not warn for requirement definitions (only usages)', async () => {
            const text = `
package Test {
    requirement def MassRequirement {
        attribute massRequired : Real;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unsatisfied = diags.filter(d => d.code === 'unsatisfied-requirement');
            expect(unsatisfied.length).toBe(0);
        });

        it('should warn for a nested sub-requirement that no satisfy names, even when its parent is satisfied (SysML 7.21.1)', async () => {
            const text = `
package Test {
    part def Vehicle { }
    requirement vehicleSpec {
        subject v : Vehicle;
        requirement massReq {
            attribute massRequired : Real;
        }
    }
    part vehicle_b : Vehicle;
    satisfy vehicleSpec by vehicle_b;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unsatisfied = diags.filter(d => d.code === 'unsatisfied-requirement');
            // massReq is nested inside vehicleSpec: the parent is satisfied, but massReq needs its own satisfy (7.21.1).
            expect(unsatisfied.map(d => d.message)).toEqual(["Requirement 'massReq' is not satisfied by any element"]);
        });

        it('should detect satisfy across files in the workspace', async () => {
            const reqText = `
package Requirements {
    requirement engineSpec {
        subject e : Engine;
    }
}
`;
            const designText = `
package Design {
    part def Engine { }
    part engine_a : Engine;
    satisfy Requirements::engineSpec by engine_a;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///requirements.sysml', text: reqText },
                    { uri: 'file:///design.sysml', text: designText },
                ],
                'file:///requirements.sysml',
            );
            const unsatisfied = diags.filter(d => d.code === 'unsatisfied-requirement');
            expect(unsatisfied.length).toBe(0);
        });

        it('should detect satisfy across files for shorthand satisfy syntax', async () => {
            const reqText = `
package Requirements {
    requirement engineSpec {
        subject e : Engine;
    }
}
`;
            const designText = `
package Design {
    part def Engine { }
    satisfy Requirements::engineSpec;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///requirements.sysml', text: reqText },
                    { uri: 'file:///design.sysml', text: designText },
                ],
                'file:///requirements.sysml',
            );
            const unsatisfied = diags.filter(d => d.code === 'unsatisfied-requirement');
            expect(unsatisfied.length).toBe(0);
        });

        it('should warn for sub-requirements and for requirement usages inside a satisfy block (SysML 7.21.1, 7.21.4)', async () => {
            const text = `
package Requirements {
    requirement engineSpec {
        requirement torqueReq {
            subject t : GenerateTorque;
        }
        requirement powerReq {
            port outPort { }
        }
    }
}
package Design {
    part def Engine { }
    action def GenerateTorque { }
    part engine_a : Engine;
    satisfy Requirements::engineSpec by engine_a {
        requirement torqueReq :>> torqueReq {
            subject generateTorque redefines generateTorque = engine_a;
        }
        requirement powerReq :>> powerReq {
            port torqueOutPort redefines outPort = engine_a;
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unsatisfied = diags.filter(d => d.code === 'unsatisfied-requirement');
            // torqueReq and powerReq are sub-requirements of engineSpec (7.21.1), and each needs its own satisfy.
            // The satisfy block of engineSpec redefines them with requirement usages, which are not satisfy
            // requirement usages (7.21.4), so those are checked too.
            expect(unsatisfied.map(d => d.message).sort()).toEqual([
                "Requirement 'powerReq' is not satisfied by any element",
                "Requirement 'powerReq' is not satisfied by any element",
                "Requirement 'torqueReq' is not satisfied by any element",
                "Requirement 'torqueReq' is not satisfied by any element",
            ]);
        });

        it('should warn when a satisfy statement is commented out with //', async () => {
            const text = `
package Test {
    part def Vehicle { }
    requirement vehicleSpec {
        subject v : Vehicle;
    }
    part vehicle_b : Vehicle;
    //satisfy vehicleSpec by vehicle_b;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unsatisfied = diags.filter(d => d.code === 'unsatisfied-requirement');
            expect(unsatisfied.length).toBeGreaterThanOrEqual(1);
            expect(unsatisfied[0].message).toContain('vehicleSpec');
        });

        it('should warn when a satisfy statement is inside a block comment', async () => {
            const text = `
package Test {
    part def Vehicle { }
    requirement vehicleSpec {
        subject v : Vehicle;
    }
    part vehicle_b : Vehicle;
    /* satisfy vehicleSpec by vehicle_b; */
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unsatisfied = diags.filter(d => d.code === 'unsatisfied-requirement');
            expect(unsatisfied.length).toBeGreaterThanOrEqual(1);
            expect(unsatisfied[0].message).toContain('vehicleSpec');
        });
    });

    describe('requirement warnings of a document closed and opened again at the same version', () => {
        /** The unsatisfied and unverified requirement warnings of each text, opened in turn at one uri and version 1, the one before closed. */
        async function reopened(texts: string[]): Promise<Array<{ unsatisfied: string[]; unverified: string[] }>> {
            const { DocumentManager } = await import('../../server/src/documentManager.js');
            const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');
            const uri = 'file:///w/reopen.sysml';
            const docManager = new DocumentManager();
            const validator = new SemanticValidator(docManager);
            const results = [];
            for (const [index, text] of texts.entries()) {
                if (index > 0) docManager.remove(uri);
                docManager.parse(await makeDoc(text, uri));
                const diags = validator.validate(uri);
                const lines = (code: string) => diags.filter(d => d.code === code).map(d => `${d.range.start.line} ${d.message.split("'")[1]}`).sort();
                results.push({ unsatisfied: lines('unsatisfied-requirement'), unverified: lines('unverified-requirement') });
            }
            return results;
        }

        const withBlock = `package P {
    part def V;
    part v : V;
    requirement r;
    satisfy r by v {
        requirement a;
        requirement b;
    }
    verification def T;
    verification t : T {
        objective {
            verify r;
        }
    }
}
`;
        // The same lines, without the satisfy block, and with nothing satisfied or verified.
        const without = `package P {
    part def V;
    part v : V;
    requirement r;
    part def W;
    requirement a;
    requirement b;
}
`;

        it('warns for the requirements of the later text, whatever satisfy block the earlier text had', async () => {
            const [, after] = await reopened([withBlock, without]);
            expect(after.unsatisfied).toEqual(['3 r', '5 a', '6 b']);
            expect(after.unverified).toEqual(['3 r', '5 a', '6 b']);
        });

        it('gives the same text the same warnings when opened again', async () => {
            const [first, second, third] = await reopened([without, withBlock, without]);
            expect(third).toEqual(first);
            // `r` is satisfied and verified; `a` and `b` inside the satisfy block are requirement usages that
            // nothing satisfies or verifies, so they are reported (SysML 7.21.1, 7.21.4, 7.24.2).
            expect(second).toEqual({ unsatisfied: ['5 a', '6 b'], unverified: ['5 a', '6 b'] });
        });
    });

    describe('unverified requirements', () => {
        it('should warn when a satisfied requirement has no verify statement', async () => {
            const text = `
package Test {
    part def Vehicle { }
    requirement vehicleSpec {
        subject v : Vehicle;
    }
    part vehicle_a : Vehicle;
    satisfy vehicleSpec by vehicle_a;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unverified = diags.filter(d => d.code === 'unverified-requirement');
            expect(unverified.length).toBeGreaterThanOrEqual(1);
            expect(unverified[0].message).toContain('vehicleSpec');
            expect(unverified[0].message).toContain('verification case');
        });

        it('should not warn when a requirement is both satisfied and verified', async () => {
            const text = `
package Test {
    part def Vehicle { }
    requirement vehicleSpec {
        subject v : Vehicle;
    }
    part vehicle_a : Vehicle;
    satisfy vehicleSpec by vehicle_a;
    verification def VehicleTest;
    verification vehicleTest : VehicleTest {
        objective {
            verify vehicleSpec;
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unverified = diags.filter(d => d.code === 'unverified-requirement');
            expect(unverified.length).toBe(0);
        });

        it('should warn when a requirement is unsatisfied and unverified', async () => {
            const text = `
package Test {
    requirement vehicleSpec {
        subject v : Vehicle;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unverified = diags.filter(d => d.code === 'unverified-requirement');
            expect(unverified.length).toBeGreaterThanOrEqual(1);
            expect(unverified[0].message).toContain('vehicleSpec');
            expect(unverified[0].message).toContain('no verification case');
        });

        it('should detect verify across files in the workspace', async () => {
            const reqText = `
package Requirements {
    requirement engineSpec {
        subject e : Engine;
    }
}
`;
            const designText = `
package Design {
    part def Engine { }
    part engine_a : Engine;
    satisfy Requirements::engineSpec by engine_a;
}
`;
            const verifyText = `
package Verification {
    verification def EngineTest;
    verification engineTest : EngineTest {
        objective {
            verify Requirements::engineSpec;
        }
    }
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///requirements.sysml', text: reqText },
                    { uri: 'file:///design.sysml', text: designText },
                    { uri: 'file:///verification.sysml', text: verifyText },
                ],
                'file:///requirements.sysml',
            );
            const unverified = diags.filter(d => d.code === 'unverified-requirement');
            expect(unverified.length).toBe(0);
        });

        it('should detect verify across files for shorthand verify syntax', async () => {
            const reqText = `
package Requirements {
    requirement engineSpec {
        subject e : Engine;
    }
}
`;
            const designText = `
package Design {
    part def Engine { }
    satisfy Requirements::engineSpec;
}
`;
            const verifyText = `
package Verification {
    verification def EngineTest;
    verification engineTest : EngineTest {
        objective {
            verify Requirements::engineSpec;
        }
    }
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///requirements.sysml', text: reqText },
                    { uri: 'file:///design.sysml', text: designText },
                    { uri: 'file:///verification.sysml', text: verifyText },
                ],
                'file:///requirements.sysml',
            );
            const unverified = diags.filter(d => d.code === 'unverified-requirement');
            expect(unverified.length).toBe(0);
        });

        it('should warn when verify is in a different file but missing', async () => {
            const reqText = `
package Requirements {
    requirement engineSpec {
        subject e : Engine;
    }
}
`;
            const designText = `
package Design {
    part def Engine { }
    part engine_a : Engine;
    satisfy Requirements::engineSpec by engine_a;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///requirements.sysml', text: reqText },
                    { uri: 'file:///design.sysml', text: designText },
                ],
                'file:///requirements.sysml',
            );
            const unverified = diags.filter(d => d.code === 'unverified-requirement');
            expect(unverified.length).toBeGreaterThanOrEqual(1);
            expect(unverified[0].message).toContain('engineSpec');
        });

        it('should flag a nested sub-requirement that has no verify, even when its parent is verified (SysML 7.21.1, 7.24.2)', async () => {
            const text = `
package Test {
    part def Vehicle { }
    requirement vehicleSpec {
        subject v : Vehicle;
        requirement massReq {
            attribute massRequired : Real;
        }
    }
    part vehicle_a : Vehicle;
    satisfy vehicleSpec by vehicle_a;
    verification def VehicleTest;
    verification vehicleTest : VehicleTest {
        objective {
            verify vehicleSpec;
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unverified = diags.filter(d => d.code === 'unverified-requirement');
            // massReq is nested in vehicleSpec, which is verified. massReq needs its own verify (7.21.1, 7.24.2).
            expect(unverified.length).toBe(1);
            expect(unverified[0].message).toContain('massReq');
        });

        it('should warn when a verify statement is commented out', async () => {
            const text = `
package Test {
    part def Vehicle { }
    requirement vehicleSpec {
        subject v : Vehicle;
    }
    part vehicle_a : Vehicle;
    satisfy vehicleSpec by vehicle_a;
    verification case def VehicleTest { }
    //verify vehicleSpec by VehicleTest;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unverified = diags.filter(d => d.code === 'unverified-requirement');
            expect(unverified.length).toBeGreaterThanOrEqual(1);
            expect(unverified[0].message).toContain('vehicleSpec');
        });
    });

    describe('port compatibility – transitive type hierarchy', () => {
        it('should NOT flag ports whose types share a specialization chain', async () => {
            const text = `
package Test {
    port def BasePort {
        out item data;
    }
    port def DerivedPort :> BasePort { }
    part def System {
        port a : BasePort;
        port b : DerivedPort;
        connection c1 connect a to b;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const portDiags = diags.filter(d => d.code === 'incompatible-port-types');
            expect(portDiags.length).toBe(0);
        });

        it('should NOT flag ports whose types share a common ancestor', async () => {
            const text = `
package Test {
    port def BasePort {
        out item data;
    }
    port def PortA :> BasePort { }
    port def PortB :> BasePort { }
    part def System {
        port a : PortA;
        port b : PortB;
        connection c1 connect a to b;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const portDiags = diags.filter(d => d.code === 'incompatible-port-types');
            expect(portDiags.length).toBe(0);
        });

        it('should NOT flag ports with deep transitive hierarchy (A :> B :> C)', async () => {
            const text = `
package Test {
    port def Root {
        out item signal;
    }
    port def Middle :> Root { }
    port def Leaf :> Middle { }
    part def System {
        port r : Root;
        port l : Leaf;
        connection c1 connect r to l;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const portDiags = diags.filter(d => d.code === 'incompatible-port-types');
            expect(portDiags.length).toBe(0);
        });

        it('should flag ports with unrelated type hierarchies', async () => {
            const text = `
package Test {
    port def SensorPort {
        out item reading;
    }
    port def ActuatorPort {
        in item command;
    }
    part def System {
        port s : SensorPort;
        port a : ActuatorPort;
        connection c1 connect s to a;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const portDiags = diags.filter(d => d.code === 'incompatible-port-types');
            expect(portDiags.length).toBeGreaterThanOrEqual(1);
        });
    });

    describe('viewpoint satisfaction (view-no-scope)', () => {
        it('should warn when a view has no expose or filter', async () => {
            const text = `
package Test {
    part def Vehicle { }
    view emptyView { }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const viewDiags = diags.filter(d => d.code === 'view-no-scope');
            expect(viewDiags.length).toBeGreaterThanOrEqual(1);
            expect(viewDiags[0].message).toContain('emptyView');
        });

        it('should NOT warn when a view has expose targets', async () => {
            const text = `
package Test {
    part def Vehicle { }
    view scopedView {
        expose Vehicle;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const viewDiags = diags.filter(d => d.code === 'view-no-scope');
            expect(viewDiags.length).toBe(0);
        });

        it('should NOT warn when a view has filter directives', async () => {
            const text = `
package Test {
    part def Vehicle { }
    view filteredView {
        filter @SysML::PartUsage;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const viewDiags = diags.filter(d => d.code === 'view-no-scope');
            expect(viewDiags.length).toBe(0);
        });

        it('should NOT warn for view definitions (only view usages)', async () => {
            const text = `
package Test {
    view def MyViewDef { }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const viewDiags = diags.filter(d => d.code === 'view-no-scope');
            expect(viewDiags.length).toBe(0);
        });
    });

    describe('package/namespace visibility', () => {
        const pkgAText = `
package PkgA {
    part def Part3;
}
`;

        it('should flag a type defined only in an unrelated, unimported package', async () => {
            const pkgBText = `
package PkgB {
    part def Part1;
    part usesPart3 : Part3;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///pkg-a.sysml', text: pkgAText }, { uri: 'file:///pkg-b.sysml', text: pkgBText }],
                'file:///pkg-b.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(true);
        });

        it('should resolve via an exact membership import (private import PkgA::Part3;)', async () => {
            const pkgBText = `
package PkgB {
    private import PkgA::Part3;
    part def Part1;
    part usesPart3 : Part3;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///pkg-a.sysml', text: pkgAText }, { uri: 'file:///pkg-b.sysml', text: pkgBText }],
                'file:///pkg-b.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(false);
        });

        it('should resolve via a shallow namespace import (private import PkgA::*;)', async () => {
            const pkgBText = `
package PkgB {
    private import PkgA::*;
    part def Part1;
    part usesPart3 : Part3;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///pkg-a.sysml', text: pkgAText }, { uri: 'file:///pkg-b.sysml', text: pkgBText }],
                'file:///pkg-b.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(false);
        });

        it('should resolve nested members via a deep membership import (private import PkgA::**;)', async () => {
            const nestedPkgAText = `
package PkgA {
    part def Housing {
        part def Part3;
    }
}
`;
            const pkgBText = `
package PkgB {
    private import PkgA::**;
    part def Part1;
    part usesPart3 : Part3;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///pkg-a.sysml', text: nestedPkgAText }, { uri: 'file:///pkg-b.sysml', text: pkgBText }],
                'file:///pkg-b.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(false);
        });

        it('should not resolve via an import of an unrelated package', async () => {
            const pkgCText = `
package PkgC {
    part def Unrelated;
}
`;
            const pkgBText = `
package PkgB {
    private import PkgC::*;
    part def Part1;
    part usesPart3 : Part3;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///pkg-a.sysml', text: pkgAText },
                    { uri: 'file:///pkg-c.sysml', text: pkgCText },
                    { uri: 'file:///pkg-b.sysml', text: pkgBText },
                ],
                'file:///pkg-b.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(true);
        });

        it('should resolve a sibling definition in the same package across files without import', async () => {
            const pkgBFile1 = `
package PkgB {
    part def Part1;
}
`;
            const pkgBFile2 = `
package PkgB {
    part usesPart1 : Part1;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///pkg-b-1.sysml', text: pkgBFile1 }, { uri: 'file:///pkg-b-2.sysml', text: pkgBFile2 }],
                'file:///pkg-b-2.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.length).toBe(0);
        });

        it('should combine imports from every fragment of a package split across files', async () => {
            const pkgBFile1 = `
package PkgB {
    private import PkgA::Part3;
    part def Part1;
}
`;
            const pkgBFile2 = `
package PkgB {
    part usesPart3 : Part3;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///pkg-a.sysml', text: pkgAText },
                    { uri: 'file:///pkg-b-1.sysml', text: pkgBFile1 },
                    { uri: 'file:///pkg-b-2.sysml', text: pkgBFile2 },
                ],
                'file:///pkg-b-2.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(false);
        });

        it('should still flag an unresolved reference when no fragment of the package imports it', async () => {
            const pkgBFile1 = `
package PkgB {
    part def Part1;
}
`;
            const pkgBFile2 = `
package PkgB {
    part usesPart3 : Part3;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///pkg-a.sysml', text: pkgAText },
                    { uri: 'file:///pkg-b-1.sysml', text: pkgBFile1 },
                    { uri: 'file:///pkg-b-2.sysml', text: pkgBFile2 },
                ],
                'file:///pkg-b-2.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(true);
        });

        it('should detect if a fragment\'s import is edited or removed', async () => {
            const { DocumentManager } = await import('../../server/src/documentManager.js');
            const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');

            const uriA = 'file:///pkg-a.sysml';
            const uriB1 = 'file:///pkg-b-1.sysml';
            const uriB2 = 'file:///pkg-b-2.sysml';
            const pkgB1WithImport = `
package PkgB {
    private import PkgA::Part3;
    part def Part1;
}
`;
            const pkgB2 = `
package PkgB {
    part usesPart3 : Part3;
}
`;

            const docManager = new DocumentManager();
            docManager.parse(await makeDoc(pkgAText, uriA));
            docManager.parse(await makeDoc(pkgB1WithImport, uriB1));
            docManager.parse(await makeDoc(pkgB2, uriB2));

            const validator = new SemanticValidator(docManager);
            const beforeDiags = validator.validate(uriB2).filter(d => d.code === 'unresolved-type');
            expect(beforeDiags.some(d => d.message.includes("'Part3'"))).toBe(false);

            // Incremental test: Edit existing fragment 1 (uriB1), same uri, new version, import removed
            // fragment 2 (pkgB2) is untouched, so its own symbol never held the
            // import in the first place; only the merge result should change.
            const mod = await import('../../server/node_modules/vscode-languageserver-textdocument/lib/esm/main.js');
            const pkgB1WithoutImport = `
package PkgB {
    part def Part1;
}
`;
            docManager.parse(mod.TextDocument.create(uriB1, 'sysml', 2, pkgB1WithoutImport));

            const afterDiags = validator.validate(uriB2).filter(d => d.code === 'unresolved-type');
            expect(afterDiags.some(d => d.message.includes("'Part3'"))).toBe(true);
        });

        it('should resolve for non-part definition kinds too (attribute def, port def, interface def)', async () => {
            const libText = `
package Lib {
    attribute def Mass;
    port def PowerPort;
    interface def PowerInterface;
}
`;
            const userText = `
package User {
    private import Lib::*;
    attribute def Vehicle {
        attribute mass : Mass;
        port powerIn : PowerPort;
    }
    interface def VehicleInterface :> PowerInterface;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///lib.sysml', text: libText }, { uri: 'file:///user.sysml', text: userText }],
                'file:///user.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.length).toBe(0);
        });

        it('should resolve an imported usage, not just definitions (§7.5.1: "part a : A;" is an ordinary public member like any definition)', async () => {
            // checkUnresolvedType only validates ':' typing positions, which expect
            // an uppercase-leading name (its own, unrelated heuristic skips lowercase
            // names as feature/subsetting references, not type references -- see the
            // 'attribute x :> distancePerVolume' case elsewhere in this file). A part
            // *usage* named uppercase is atypical style but syntactically valid, and
            // lets this test exercise resolution of a non-definition member without
            // that unrelated heuristic masking the result.
            const libText = `
package Lib {
    part def Engine;
    part SharedEngine : Engine;
}
`;
            const userText = `
package User {
    private import Lib::SharedEngine;
    part def Vehicle {
        part engine : SharedEngine;
    }
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///lib.sysml', text: libText }, { uri: 'file:///user.sysml', text: userText }],
                'file:///user.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'SharedEngine'"))).toBe(false);
        });

        it('should re-import an already-imported name by simple name (standard §7.5.3 P2/Q example)', async () => {
            const p1Text = `
package P1 {
    part def A;
    part def C;
}
`;
            // Mirrors: package P2 { private import P1::A; private import P1::C;
            //   package Q { import C; } } -- "C" is re-imported from P2 into Q.
            const p2Text = `
package P2 {
    private import P1::A;
    private import P1::C;
    package Q {
        import C;
        part usesC : C;
    }
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///p1.sysml', text: p1Text }, { uri: 'file:///p2.sysml', text: p2Text }],
                'file:///p2.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'C'"))).toBe(false);
        });

        it('should let a later import in the same namespace depend on an earlier import in that same namespace', async () => {
            const libText = `
package Lib {
    part def A {
        part def B;
    }
}
`;
            const pText = `
package P {
    private import Lib::A;
    private import A::B;
    part usesB : B;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///lib.sysml', text: libText }, { uri: 'file:///p.sysml', text: pText }],
                'file:///p.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'B'"))).toBe(false);
        });

        it('should resolve a bare re-import relative to its enclosing namespace so it can itself be re-exported further', async () => {
            const p1Text = `
package P1 {
    part def Part1;
}
`;
            const p2Text = `
package P2 {
    private import P1::Part1;
    package P2_2 {
        public import Part1;
    }
}
`;
            const p3Text = `
package P3 {
    private import P2::P2_2::Part1;
    part usesPart1 : Part1;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///p1.sysml', text: p1Text },
                    { uri: 'file:///p2.sysml', text: p2Text },
                    { uri: 'file:///p3.sysml', text: p3Text },
                ],
                'file:///p3.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part1'"))).toBe(false);
        });

        it('should NOT propagate a bare re-import to a further importer when declared private (default visibility)', async () => {
            const p1Text = `
package P1 {
    part def Part1;
}
`;
            const p2Text = `
package P2 {
    private import P1::Part1;
    package P2_2 {
        import Part1;
    }
}
`;
            const p3Text = `
package P3 {
    private import P2::P2_2::Part1;
    part usesPart1 : Part1;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///p1.sysml', text: p1Text },
                    { uri: 'file:///p2.sysml', text: p2Text },
                    { uri: 'file:///p3.sysml', text: p3Text },
                ],
                'file:///p3.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part1'"))).toBe(true);
        });

        it('should NOT propagate a bare re-import to a further importer when declared protected', async () => {
            const p1Text = `
package P1 {
    part def Part1;
}
`;
            const p2Text = `
package P2 {
    private import P1::Part1;
    package P2_2 {
        protected import Part1;
    }
}
`;
            const p3Text = `
package P3 {
    private import P2::P2_2::Part1;
    part usesPart1 : Part1;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///p1.sysml', text: p1Text },
                    { uri: 'file:///p2.sysml', text: p2Text },
                    { uri: 'file:///p3.sysml', text: p3Text },
                ],
                'file:///p3.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part1'"))).toBe(true);
        });

        it('should resolve a bare re-import within its own defining namespace regardless of the re-import\'s own visibility', async () => {
            // A private/protected re-import still makes the name usable *inside*
            // the package that declared it (and its own descendants) -- privacy
            // only blocks a name from being re-exported one hop further out, per
            // the propagation tests above. This isolates that from the "external
            // package" scenario: no P3 here, just a reference inside P2_2 itself.
            const p1Text = `
package P1 {
    part def Part1;
}
`;
            const p2Text = `
package P2 {
    private import P1::Part1;
    package P2_2 {
        private import Part1;
        part usesPart1 : Part1;
    }
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///p1.sysml', text: p1Text }, { uri: 'file:///p2.sysml', text: p2Text }],
                'file:///p2.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part1'"))).toBe(false);
        });

        it('should resolve an import target directly owned by the importing namespace itself, and let an external package consume its public re-export', async () => {
            const outerText = `
package Outer {
    package Inner {
        part def X;
    }
    public import Inner::X;
}
`;
            const externalText = `
package External {
    private import Outer::X;
    part usesX : X;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///outer.sysml', text: outerText },
                    { uri: 'file:///external.sysml', text: externalText },
                ],
                'file:///external.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'X'"))).toBe(false);
        });

        it('should let a local package shadow a same-named root-level package, not the reverse (§7.5.1: search innermost outward, root last)', async () => {
            const text = `
package PkgA {
    part def Part1Base;
}

package PkgB {
    package PkgA {
        part def Part1Local;
    }
    part usesLocal : PkgA::Part1Local;
    part usesBaseFromPkgB : PkgA::Part1Base;
}

package PkgC {
    part usesBaseFromPkgC : PkgA::Part1Base;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            const elementNames = (name: string) =>
                unresolvedDiags.some(d => (d.data as { elementName?: string } | undefined)?.elementName === name);
            // The local PkgA::Part1Local reference must resolve against the nested PkgA.
            expect(elementNames('usesLocal')).toBe(false);
            // PkgA::Part1Base is shadowed from within PkgB -- the local PkgA has no such member.
            expect(elementNames('usesBaseFromPkgB')).toBe(true);
            // An unrelated package PkgC is unaffected -- root PkgA::Part1Base resolves normally there.
            expect(elementNames('usesBaseFromPkgC')).toBe(false);
        });

        it('should follow recursive membership import into nested packages (standard §7.5.3 P4/P5 example)', async () => {
            // package P4 { item A; item B; package Q { item C; } }
            // package P5 { private import P4::**; } -- equivalent to
            //   import P4; private import P4::*; private import P4::Q::*;
            const p4Text = `
package P4 {
    part def A;
    part def B;
    package Q {
        part def C;
    }
}
`;
            const p5Text = `
package P5 {
    private import P4::**;
    part usesA : A;
    part usesC : C;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///p4.sysml', text: p4Text }, { uri: 'file:///p5.sysml', text: p5Text }],
                'file:///p5.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'A'"))).toBe(false);
            expect(unresolvedDiags.some(d => d.message.includes("'C'"))).toBe(false);
        });

        it('should follow recursive namespace import into nested packages (standard §7.5.3 P4/P6 example)', async () => {
            // package P4 { item A; item B; package Q { item C; } }
            // package P6 { private import P4::*::**; } -- equivalent to
            //   private import P4::*; private import P4::Q::*;
            // (Note that P4 itself is NOT imported, unlike P4::** in the P5 case above.)
            const p4Text = `
package P4 {
    part def A;
    part def B;
    package Q {
        part def C;
    }
}
`;
            const p6Text = `
package P6 {
    private import P4::*::**;
    part usesA : A;
    part usesC : C;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///p4.sysml', text: p4Text }, { uri: 'file:///p6.sysml', text: p6Text }],
                'file:///p6.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'A'"))).toBe(false);
            expect(unresolvedDiags.some(d => d.message.includes("'C'"))).toBe(false);
        });

        describe('recursive/mutual import cycles should not stack overflow', () => {
            it('resolves a mutual public ::** import cycle between two packages without hanging', async () => {
                const text = `
package A {
    part def PartA;
    public import B::**;
}
package B {
    part def PartB;
    public import A::**;
}
package User {
    private import A::*;
    private import B::*;
    part usesA : PartA;
    part usesB : PartB;
}
`;
                const diags = await getSemanticDiagnostics(text);
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes("'PartA'"))).toBe(false);
                expect(unresolvedDiags.some(d => d.message.includes("'PartB'"))).toBe(false);
            });

            it('resolves a package that recursively re-imports itself should not hang', async () => {
                const text = `
package Self {
    part def X;
    public import Self::**;
}
package User {
    private import Self::*;
    part usesX : X;
}
`;
                const diags = await getSemanticDiagnostics(text);
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes("'X'"))).toBe(false);
            });

            it('resolves a 3-node mutual ::** import cycle (A -> B -> C -> A) should not hang', async () => {
                const text = `
package A {
    part def PartA;
    public import B::**;
}
package B {
    part def PartB;
    public import C::**;
}
package C {
    part def PartC;
    public import A::**;
}
package User {
    private import A::*;
    part usesC : PartC;
}
`;
                const diags = await getSemanticDiagnostics(text);
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes("'PartC'"))).toBe(false);
            });
        });

        it('should propagate a publicly-imported name to a further importer (transitive re-export)', async () => {
            const pkgAText = `
package PkgA {
    part def Part3;
}
`;
            const pkgBText = `
package PkgB {
    public import PkgA::*;
}
`;
            const pkgDText = `
package PkgD {
    private import PkgB::*;
    part usesPart3 : Part3;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///pkg-a.sysml', text: pkgAText },
                    { uri: 'file:///pkg-b.sysml', text: pkgBText },
                    { uri: 'file:///pkg-d.sysml', text: pkgDText },
                ],
                'file:///pkg-d.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(false);
        });

        it('should NOT propagate a privately-imported name to a further importer', async () => {
            const pkgAText = `
package PkgA {
    part def Part3;
}
`;
            const pkgBText = `
package PkgB {
    private import PkgA::*;
}
`;
            const pkgDText = `
package PkgD {
    private import PkgB::*;
    part usesPart3 : Part3;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///pkg-a.sysml', text: pkgAText },
                    { uri: 'file:///pkg-b.sysml', text: pkgBText },
                    { uri: 'file:///pkg-d.sysml', text: pkgDText },
                ],
                'file:///pkg-d.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(true);
        });

        it('should NOT propagate a protected-imported name to a further importer (§7.5.3: protected == private for a package, not a definition/usage)', async () => {
            const pkgAText = `
package PkgA {
    part def Part3;
}
`;
            const pkgBText = `
package PkgB {
    protected import PkgA::*;
}
`;
            const pkgDText = `
package PkgD {
    private import PkgB::*;
    part usesPart3 : Part3;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///pkg-a.sysml', text: pkgAText },
                    { uri: 'file:///pkg-b.sysml', text: pkgBText },
                    { uri: 'file:///pkg-d.sysml', text: pkgDText },
                ],
                'file:///pkg-d.sysml',
            );
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(true);
        });

        it('should let a specialization of a definition/usage see its protected-imported members (§7.5.3 exception; unrelated definitions still cannot)', async () => {
            const text = `
package Lib {
    part def Engine;
}

package User {
    part def Vehicle {
        protected import Lib::Engine;
    }
    part def SportsCar :> Vehicle {
        part engineViaSpecialization : Vehicle::Engine;
    }
    part def Unrelated {
        part engineViaUnrelated : Vehicle::Engine;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            const elementNames = (name: string) =>
                unresolvedDiags.some(d => (d.data as { elementName?: string } | undefined)?.elementName === name);
            // SportsCar specializes Vehicle, so it inherits visibility into Vehicle's protected import.
            expect(elementNames('engineViaSpecialization')).toBe(false);
            // Unrelated is not a specialization of Vehicle -- protected behaves as private for it.
            expect(elementNames('engineViaUnrelated')).toBe(true);
        });

        it('should NOT let an unrelated same-named definition in another package falsely satisfy the specialization check (§7.6)', async () => {
            // Regression test: `isSpecializationOf` must resolve `SportsCar`'s
            // `:>` target the same namespace-aware way any other reference
            // would, not by matching *any* definition sharing the simple name
            // "Vehicle" anywhere in the workspace. PkgB::SportsCar specializes
            // PkgB::Vehicle -- an unrelated PkgA::Vehicle that merely happens
            // to share that name must not count, even though PkgA::Vehicle
            // does have a protected import of Engine.
            const text = `
package Lib {
    part def Engine;
}
package PkgA {
    part def Vehicle {
        protected import Lib::Engine;
    }
}
package PkgB {
    part def Vehicle;
    part def SportsCar :> Vehicle {
        part engine : PkgA::Vehicle::Engine;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.some(d => d.message.includes('PkgA::Vehicle::Engine'))).toBe(true);
        });

        it('should not let a protected member become visible through a specialization chain that never actually reaches the owning definition', async () => {
            // Test if the protected visibility remains inaccessible, which
            // requires the implementation of a re-entrancy guard, otherwise
            // causing a serious range error / stack size overflow
            const text = `
package Lib {
    part def Engine;
}
part def Vehicle {
    protected import Lib::Engine;
}
part def Container :> Container::Child {
    part def Child :> Vehicle::Engine;
    part engine : Vehicle::Engine;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
            expect(unresolvedDiags.filter(d => d.message.includes('Vehicle::Engine')).length).toBe(2);
        });

        describe('anonymous elements as namespaces', () => {
            const unresolvedElements = async (text: string) =>
                (await getSemanticDiagnostics(text))
                    .filter(d => d.code === 'unresolved-type')
                    .map(d => (d.data as { elementName?: string } | undefined)?.elementName);

            it('should resolve a name imported by an anonymous connection for its own members', async () => {
                const text = `
package Lib {
    part def Engine;
}
package User {
    part a { port p; }
    part b { port p; }
    connect a.p to b.p {
        private import Lib::Engine;
        part engine : Engine;
    }
    part outside : Engine;
}
`;
                const unresolved = await unresolvedElements(text);
                expect(unresolved).toEqual(['outside']);
            });

            it('should let a typed anonymous connection see its type\'s protected-imported members', async () => {
                const text = `
package Lib {
    part def Engine;
}
package User {
    connection def C {
        end e1;
        end e2;
        protected import Lib::Engine;
    }
    part a { port p; }
    part b { port p; }
    connection : C connect a.p to b.p {
        part engine : C::Engine;
    }
    part unrelated : C::Engine;
}
`;
                const unresolved = await unresolvedElements(text);
                expect(unresolved).toEqual(['unrelated']);
            });

            it('should resolve a specialization\'s supertype from inside its anonymous owner', async () => {
                // \`Local\` is only visible inside the anonymous interface, where \`x\` specializes it.
                const text = `
package Lib {
    part def Engine;
}
package User {
    part a { port p; }
    part b { port p; }
    interface a.p to b.p {
        part def Local {
            protected import Lib::Engine;
        }
        part x : Local {
            part engine : Local::Engine;
        }
        part y {
            part engine : Local::Engine;
        }
    }
}
`;
                const unresolved = await unresolvedElements(text);
                expect(unresolved).toEqual(['engine']);
            });
        });

        describe('incremental visibility changes are reassessed on re-parse', () => {
            // Resolution results must not be stale-cached across edits: an
            // import's own visibility keyword is just as much a part of a
            // document's content as anything else, so tightening or loosening
            // it (with no other change) must be picked up on the very next
            // validate() call, the same way adding/removing a symbol is.
            it('re-flags an external reference once a public import is edited down to private, and clears it again if reverted', async () => {
                const { DocumentManager } = await import('../../server/src/documentManager.js');
                const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');

                const uriLib = 'file:///lib.sysml';
                const uriB = 'file:///b.sysml';
                const uriExternal = 'file:///external.sysml';
                const libText = `
package Lib {
    part def Part3;
}
`;
                const bTextPublic = `
package PkgB {
    public import Lib::Part3;
}
`;
                const bTextPrivate = `
package PkgB {
    private import Lib::Part3;
}
`;
                const externalText = `
package External {
    private import PkgB::*;
    part usesPart3 : Part3;
}
`;

                const docManager = new DocumentManager();
                docManager.parse(await makeDoc(libText, uriLib));
                docManager.parse(await makeDoc(bTextPublic, uriB));
                docManager.parse(await makeDoc(externalText, uriExternal));
                const validator = new SemanticValidator(docManager);

                expect(validator.validate(uriExternal).filter(d => d.code === 'unresolved-type')).toHaveLength(0);

                const mod = await import('../../server/node_modules/vscode-languageserver-textdocument/lib/esm/main.js');
                docManager.parse(mod.TextDocument.create(uriB, 'sysml', 2, bTextPrivate));
                const afterDiags = validator.validate(uriExternal).filter(d => d.code === 'unresolved-type');
                expect(afterDiags.some(d => d.message.includes("'Part3'"))).toBe(true);

                docManager.parse(mod.TextDocument.create(uriB, 'sysml', 3, bTextPublic));
                expect(validator.validate(uriExternal).filter(d => d.code === 'unresolved-type')).toHaveLength(0);
            });

            it('re-flags a non-specializing reference once a public import is edited down to protected, and clears it again if reverted', async () => {
                const { DocumentManager } = await import('../../server/src/documentManager.js');
                const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');

                const uriLib = 'file:///lib.sysml';
                const uriVehicle = 'file:///vehicle.sysml';
                const uriUser = 'file:///user.sysml';
                const libText = `
package Lib {
    part def Engine;
}
`;
                const vehicleTextPublic = `
part def Vehicle {
    public import Lib::Engine;
}
`;
                const vehicleTextProtected = `
part def Vehicle {
    protected import Lib::Engine;
}
`;
                const userText = `
package User {
    part usesEngine : Vehicle::Engine;
}
`;

                const docManager = new DocumentManager();
                docManager.parse(await makeDoc(libText, uriLib));
                docManager.parse(await makeDoc(vehicleTextPublic, uriVehicle));
                docManager.parse(await makeDoc(userText, uriUser));
                const validator = new SemanticValidator(docManager);

                expect(validator.validate(uriUser).filter(d => d.code === 'unresolved-type')).toHaveLength(0);

                const mod = await import('../../server/node_modules/vscode-languageserver-textdocument/lib/esm/main.js');
                docManager.parse(mod.TextDocument.create(uriVehicle, 'sysml', 2, vehicleTextProtected));
                const afterDiags = validator.validate(uriUser).filter(d => d.code === 'unresolved-type');
                expect(afterDiags.some(d => d.message.includes('Vehicle::Engine'))).toBe(true);

                docManager.parse(mod.TextDocument.create(uriVehicle, 'sysml', 3, vehicleTextPublic));
                expect(validator.validate(uriUser).filter(d => d.code === 'unresolved-type')).toHaveLength(0);
            });
        });

        describe('mixed-visibility duplicate imports of the same target (order-independence)', () => {
            // §7.5: "an element may have... multiple... memberships with the same
            // namespace" -- two `import` statements for the same target (here, across
            // two files of the same split package) are two distinct memberships, not
            // one that overwrites the other. The element's effective visibility must be
            // the most permissive of the two, regardless of which file/fragment happens
            // to be processed first -- a public import elsewhere in the same package
            // isn't shadowed by a redundant private one just because of file order.
            const p1Text = `
package P1 {
    part def Part1;
}
`;

            it('propagates when the public import is in the fragment registered first', async () => {
                const pkgBFile1 = `
package PkgB {
    public import P1::Part1;
}
`;
                const pkgBFile2 = `
package PkgB {
    private import P1::Part1;
}
`;
                const pkgDText = `
package PkgD {
    private import PkgB::*;
    part usesPart1 : Part1;
}
`;
                const diags = await getSemanticDiagnosticsForUri(
                    [
                        { uri: 'file:///p1.sysml', text: p1Text },
                        { uri: 'file:///pkg-b-1.sysml', text: pkgBFile1 },
                        { uri: 'file:///pkg-b-2.sysml', text: pkgBFile2 },
                        { uri: 'file:///pkg-d.sysml', text: pkgDText },
                    ],
                    'file:///pkg-d.sysml',
                );
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes("'Part1'"))).toBe(false);
            });

            it('propagates just the same when the public import is in the fragment registered second', async () => {
                const pkgBFile1 = `
package PkgB {
    private import P1::Part1;
}
`;
                const pkgBFile2 = `
package PkgB {
    public import P1::Part1;
}
`;
                const pkgDText = `
package PkgD {
    private import PkgB::*;
    part usesPart1 : Part1;
}
`;
                const diags = await getSemanticDiagnosticsForUri(
                    [
                        { uri: 'file:///p1.sysml', text: p1Text },
                        { uri: 'file:///pkg-b-1.sysml', text: pkgBFile1 },
                        { uri: 'file:///pkg-b-2.sysml', text: pkgBFile2 },
                        { uri: 'file:///pkg-d.sysml', text: pkgDText },
                    ],
                    'file:///pkg-d.sysml',
                );
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes("'Part1'"))).toBe(false);
            });
        });

        describe('qualified name resolution (§7.5.1/§7.5.5)', () => {
            const pkgAText = `
package PkgA {
    part def Part3;
}
`;

            it('should resolve a qualified reference to a real member of an unimported top-level package (§7.5.5: top-level elements are always name-resolvable)', async () => {
                const pkgBText = `
package PkgB {
    part def Part1;
    part usesPart3 : PkgA::Part3;
}
`;
                const diags = await getSemanticDiagnosticsForUri(
                    [{ uri: 'file:///pkg-a.sysml', text: pkgAText }, { uri: 'file:///pkg-b.sysml', text: pkgBText }],
                    'file:///pkg-b.sysml',
                );
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes('PkgA::Part3'))).toBe(false);
            });

            it('should NOT resolve a qualified reference to a name that is not actually a member of the qualifying package', async () => {
                // Regression test: the qualified-name check used to fall back to "is the
                // root segment (PkgA) a known name anywhere", without ever checking that
                // the second segment is a real member of it -- so PkgA::NoSuchMember would
                // have silently resolved just because PkgA exists.
                const pkgCText = `
package PkgC {
    part def Part1;
    part usesGhost : PkgA::NoSuchMember;
}
`;
                const diags = await getSemanticDiagnosticsForUri(
                    [{ uri: 'file:///pkg-a.sysml', text: pkgAText }, { uri: 'file:///pkg-c.sysml', text: pkgCText }],
                    'file:///pkg-c.sysml',
                );
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes('PkgA::NoSuchMember'))).toBe(true);
            });

            it('should NOT resolve a qualified reference through a privately-imported intermediate membership from outside the owning package', async () => {
                // Regression test: `PkgB::Part3` resolves the "Part3" segment
                // by indexing into PkgB's own resolved-member table, which
                // includes Part3 as a *privately* imported membership
                // (`private import PkgA::Part3;`). §7.5.2: "If [a membership]
                // is private, then it is not visible" outside the owning
                // namespace -- that must hold for a qualified-path segment
                // just as much as for a wildcard-import propagation (already
                // covered by the "should NOT propagate a privately-imported
                // name" tests above, which only exercise `private import PkgB::*;`,
                // not a direct `PkgB::Part3` qualified reference).
                const pkgBText = `
package PkgB {
    private import PkgA::Part3;
}
`;
                const pkgDText = `
package PkgD {
    part usesPart3 : PkgB::Part3;
}
`;
                const diags = await getSemanticDiagnosticsForUri(
                    [
                        { uri: 'file:///pkg-a.sysml', text: pkgAText },
                        { uri: 'file:///pkg-b.sysml', text: pkgBText },
                        { uri: 'file:///pkg-d.sysml', text: pkgDText },
                    ],
                    'file:///pkg-d.sysml',
                );
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes('PkgB::Part3'))).toBe(true);
            });

            it('should resolve a qualified reference through a privately-imported intermediate membership from inside the owning package (or a descendant of it)', async () => {
                // Privacy blocks visibility from *outside* the owning
                // namespace, not from the namespace itself or anything
                // nested inside it -- a sibling member of PkgB can still see
                // PkgB's own private membership via the same qualified path.
                const pkgBText = `
package PkgB {
    private import PkgA::Part3;
    part usesPart3 : PkgB::Part3;
}
`;
                const diags = await getSemanticDiagnosticsForUri(
                    [{ uri: 'file:///pkg-a.sysml', text: pkgAText }, { uri: 'file:///pkg-b.sysml', text: pkgBText }],
                    'file:///pkg-b.sysml',
                );
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes('PkgB::Part3'))).toBe(false);
            });
        });

        describe('import filtering (§7.5.4)', () => {
            // Filters are evaluated against `metadataAnnotations`, which currently only
            // captures the prefix `#Name` annotation form (not the body `@Name { ... }`
            // metadata *usage* form used in the standard's own §7.5.4 examples) -- see
            // FilterExpr's doc comment. These tests use `#Name` accordingly.
            const libText = `
package Lib {
    metadata def Approval {
        attribute level : Natural;
    }
    #Approval part def Part3;
    part def Part4;
}
`;

            it('should import only metadata-matching members through a package-level filter', async () => {
                const userText = `
package User {
    private import Lib::**;
    filter @Approval;
    part usesPart3 : Part3;
    part usesPart4 : Part4;
}
`;
                const diags = await getSemanticDiagnosticsForUri(
                    [{ uri: 'file:///lib.sysml', text: libText }, { uri: 'file:///user.sysml', text: userText }],
                    'file:///user.sysml',
                );
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(false);
                expect(unresolvedDiags.some(d => d.message.includes("'Part4'"))).toBe(true);
            });

            it('should import only metadata-matching members through an inline filtered import', async () => {
                const userText = `
package User {
    private import Lib::**[@Approval];
    part usesPart3 : Part3;
    part usesPart4 : Part4;
}
`;
                const diags = await getSemanticDiagnosticsForUri(
                    [{ uri: 'file:///lib.sysml', text: libText }, { uri: 'file:///user.sysml', text: userText }],
                    'file:///user.sysml',
                );
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(false);
                expect(unresolvedDiags.some(d => d.message.includes("'Part4'"))).toBe(true);
            });

            it('should support "and"/"not" in filter expressions', async () => {
                const twoMetaLibText = `
package Lib {
    metadata def Approval;
    metadata def Deprecated;
    #Approval part def Part3;
    #Approval #Deprecated part def Part4;
    part def Part5;
}
`;
                const userText = `
package User {
    private import Lib::**[@Approval and not @Deprecated];
    part usesPart3 : Part3;
    part usesPart4 : Part4;
    part usesPart5 : Part5;
}
`;
                const diags = await getSemanticDiagnosticsForUri(
                    [{ uri: 'file:///lib.sysml', text: twoMetaLibText }, { uri: 'file:///user.sysml', text: userText }],
                    'file:///user.sysml',
                );
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(false);
                expect(unresolvedDiags.some(d => d.message.includes("'Part4'"))).toBe(true);
                expect(unresolvedDiags.some(d => d.message.includes("'Part5'"))).toBe(true);
            });

            it('should support "or" in filter expressions', async () => {
                const twoMetaLibText = `
package Lib {
    metadata def Approval;
    metadata def Deprecated;
    #Approval part def Part3;
    #Deprecated part def Part4;
    part def Part5;
}
`;
                const userText = `
package User {
    private import Lib::**[@Approval or @Deprecated];
    part usesPart3 : Part3;
    part usesPart4 : Part4;
    part usesPart5 : Part5;
}
`;
                const diags = await getSemanticDiagnosticsForUri(
                    [{ uri: 'file:///lib.sysml', text: twoMetaLibText }, { uri: 'file:///user.sysml', text: userText }],
                    'file:///user.sysml',
                );
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(false);
                expect(unresolvedDiags.some(d => d.message.includes("'Part4'"))).toBe(false);
                expect(unresolvedDiags.some(d => d.message.includes("'Part5'"))).toBe(true);
            });

            it('should treat an unsupported filter expression (e.g. attribute comparisons) as passing (fail-open)', async () => {
                const userText = `
package User {
    private import Lib::**[level > 1];
    part usesPart3 : Part3;
    part usesPart4 : Part4;
}
`;
                const diags = await getSemanticDiagnosticsForUri(
                    [{ uri: 'file:///lib.sysml', text: libText }, { uri: 'file:///user.sysml', text: userText }],
                    'file:///user.sysml',
                );
                const unresolvedDiags = diags.filter(d => d.code === 'unresolved-type');
                expect(unresolvedDiags.some(d => d.message.includes("'Part3'"))).toBe(false);
                expect(unresolvedDiags.some(d => d.message.includes("'Part4'"))).toBe(false);
            });

            describe('incremental metadata changes are reassessed on re-parse', () => {
                // A filter condition's own metadata annotations are just as
                // much part of a document's content as anything else, so
                // adding/removing one must be picked up on the very next
                // validate() call, the same way an import's own visibility
                // keyword is (see the analogous describe block above).
                it('re-flags a filtered-import reference once #Approval metadata is removed from its target, and clears it again if reverted', async () => {
                    const { DocumentManager } = await import('../../server/src/documentManager.js');
                    const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');

                    const uriLib = 'file:///lib.sysml';
                    const uriUser = 'file:///user.sysml';
                    const libTextApproved = `
package Lib {
    metadata def Approval;
    #Approval part def Part3;
}
`;
                    const libTextNotApproved = `
package Lib {
    metadata def Approval;
    part def Part3;
}
`;
                    const userText = `
package User {
    private import Lib::**[@Approval];
    part usesPart3 : Part3;
}
`;

                    const docManager = new DocumentManager();
                    docManager.parse(await makeDoc(libTextApproved, uriLib));
                    docManager.parse(await makeDoc(userText, uriUser));
                    const validator = new SemanticValidator(docManager);

                    expect(validator.validate(uriUser).filter(d => d.code === 'unresolved-type')).toHaveLength(0);

                    const mod = await import('../../server/node_modules/vscode-languageserver-textdocument/lib/esm/main.js');
                    docManager.parse(mod.TextDocument.create(uriLib, 'sysml', 2, libTextNotApproved));
                    const afterDiags = validator.validate(uriUser).filter(d => d.code === 'unresolved-type');
                    expect(afterDiags.some(d => d.message.includes("'Part3'"))).toBe(true);

                    docManager.parse(mod.TextDocument.create(uriLib, 'sysml', 3, libTextApproved));
                    expect(validator.validate(uriUser).filter(d => d.code === 'unresolved-type')).toHaveLength(0);
                });

                it('re-flags an external reference once a filtered import is separately edited down to private, with the metadata unchanged', async () => {
                    // Combined case: metadata (filter match) and visibility
                    // are independent axes -- editing just one, while the
                    // other stays exactly as it was, must still be reassessed.
                    const { DocumentManager } = await import('../../server/src/documentManager.js');
                    const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');

                    const uriLib = 'file:///lib.sysml';
                    const uriB = 'file:///b.sysml';
                    const uriExternal = 'file:///external.sysml';
                    const libTextApproved = `
package Lib {
    metadata def Approval;
    #Approval part def Part3;
}
`;
                    const bTextPublicFiltered = `
package PkgB {
    public import Lib::**[@Approval];
}
`;
                    const bTextPrivateFiltered = `
package PkgB {
    private import Lib::**[@Approval];
}
`;
                    const externalText = `
package External {
    private import PkgB::*;
    part usesPart3 : Part3;
}
`;

                    const docManager = new DocumentManager();
                    docManager.parse(await makeDoc(libTextApproved, uriLib));
                    docManager.parse(await makeDoc(bTextPublicFiltered, uriB));
                    docManager.parse(await makeDoc(externalText, uriExternal));
                    const validator = new SemanticValidator(docManager);

                    expect(validator.validate(uriExternal).filter(d => d.code === 'unresolved-type')).toHaveLength(0);

                    const mod = await import('../../server/node_modules/vscode-languageserver-textdocument/lib/esm/main.js');
                    docManager.parse(mod.TextDocument.create(uriB, 'sysml', 2, bTextPrivateFiltered));
                    const afterDiags = validator.validate(uriExternal).filter(d => d.code === 'unresolved-type');
                    expect(afterDiags.some(d => d.message.includes("'Part3'"))).toBe(true);

                    docManager.parse(mod.TextDocument.create(uriB, 'sysml', 3, bTextPublicFiltered));
                    expect(validator.validate(uriExternal).filter(d => d.code === 'unresolved-type')).toHaveLength(0);
                });
            });
        });
    });

    describe('ambiguous namespace name conflicts (same-kind symbols sharing a qualifiedName)', () => {
        // Per KerML's own well-formedness rule (`Membership.isDistinguishableFrom`,
        // v1.0 §8.3.2.4.4): two memberships ARE distinguishable -- i.e. NOT a
        // conflict -- when their element kinds don't conform to each other,
        // regardless of a name collision. A `package A` and an unrelated
        // `part def A` sharing a bare name is therefore VALID SysML (see the
        // "different kinds" describe block below); a genuine conflict only
        // exists between elements of the *same* (conforming) kind, e.g. two
        // `part def A`. `buildSymbolIndexes` treats the whole qualifiedName as
        // unresolvable while such a same-kind conflict exists, and
        // `checkAmbiguousNamespaceName` flags each conflicting declaration
        // with an `ambiguous-namespace-name` diagnostic explaining why.
        it('does not silently merge two same-kind declarations sharing a name across files, and flags both', async () => {
            const partDefA1Text = `
part def A {
    part def B;
}
`;
            const partDefA2Text = `
part def A {
    part def B2;
}
`;
            const externalText = `
package External {
    private import A::B;
    private import A::B2;
    part usesB : B;
    part usesB2 : B2;
}
`;
            const entries = [
                { uri: 'file:///partdef-a-1.sysml', text: partDefA1Text },
                { uri: 'file:///partdef-a-2.sysml', text: partDefA2Text },
                { uri: 'file:///external.sysml', text: externalText },
            ];

            const externalDiags = await getSemanticDiagnosticsForUri(entries, 'file:///external.sysml');
            const unresolvedInExternal = externalDiags.filter(d => d.code === 'unresolved-type');
            // Neither B (owned by the first `part def A`) nor B2 (owned by the
            // second) should resolve through the ambiguous "A" -- both must be
            // flagged, not one silently picked and the other correctly rejected.
            expect(unresolvedInExternal.some(d => d.message.includes("'B'"))).toBe(true);
            expect(unresolvedInExternal.some(d => d.message.includes("'B2'"))).toBe(true);

            const partDefA1Diags = await getSemanticDiagnosticsForUri(entries, 'file:///partdef-a-1.sysml');
            const partDefA2Diags = await getSemanticDiagnosticsForUri(entries, 'file:///partdef-a-2.sysml');
            const ambiguousInA1 = partDefA1Diags.filter(d => d.code === 'ambiguous-namespace-name');
            const ambiguousInA2 = partDefA2Diags.filter(d => d.code === 'ambiguous-namespace-name');
            // The conflict spans two different files -- each file's own
            // declaration of "A" must be flagged when that file is validated,
            // not just whichever file happens to be validated together with
            // the other (workspace-wide, unlike the per-file duplicate check).
            expect(ambiguousInA1.some(d => d.message.includes("'A'"))).toBe(true);
            expect(ambiguousInA2.some(d => d.message.includes("'A'"))).toBe(true);
        });

        it('says where the other declaration is -- its kind, document (relative to the diagnosed one) and line', async () => {
            const entries = [
                { uri: 'file:///ws/partdef-a-1.sysml', text: `\npart def A;\n` },
                { uri: 'file:///ws/lib/partdef-a-2.sysml', text: `\n\npart def A;\n` },
            ];

            const [inFirst] = (await getSemanticDiagnosticsForUri(entries, 'file:///ws/partdef-a-1.sysml')).filter(d => d.code === 'ambiguous-namespace-name');
            expect(inFirst.message).toContain("also declared as part def in document lib/partdef-a-2.sysml (line 3)");

            const [inSecond] = (await getSemanticDiagnosticsForUri(entries, 'file:///ws/lib/partdef-a-2.sysml')).filter(d => d.code === 'ambiguous-namespace-name');
            expect(inSecond.message).toContain("also declared as part def in document ../partdef-a-1.sysml (line 2)");
        });

        it('names the first other declaration and counts the rest as other occurrences when declared in three or more documents', async () => {
            const entries = [
                { uri: 'file:///ws/a1.sysml', text: `part def A;\n` },
                { uri: 'file:///ws/a2.sysml', text: `part def A;\n` },
                { uri: 'file:///ws/a3.sysml', text: `part def A;\n` },
                { uri: 'file:///ws/a4.sysml', text: `part def A;\n` },
            ];

            const ambiguous = (await getSemanticDiagnosticsForUri(entries, 'file:///ws/a1.sysml')).filter(d => d.code === 'ambiguous-namespace-name');
            expect(ambiguous).toHaveLength(1);
            expect(ambiguous[0].message).toBe("Ambiguous name 'A': also declared as part def in document a2.sysml (line 1) and 2 other occurrences.");
        });

        it('counts a single further occurrence in the singular, and names a same-document one as "this document"', async () => {
            const three = [
                { uri: 'file:///ws/a1.sysml', text: `part def A;\n` },
                { uri: 'file:///ws/a2.sysml', text: `part def A;\n` },
                { uri: 'file:///ws/a3.sysml', text: `part def A;\n` },
            ];
            const [singular] = (await getSemanticDiagnosticsForUri(three, 'file:///ws/a1.sysml')).filter(d => d.code === 'ambiguous-namespace-name');
            expect(singular.message).toBe("Ambiguous name 'A': also declared as part def in document a2.sysml (line 1) and 1 other occurrence.");

            const mixed = [
                { uri: 'file:///ws/a1.sysml', text: `part def A;\npart def A;\n` },
                { uri: 'file:///ws/b.sysml', text: `part def A;\n` },
            ];
            const messages = (await getSemanticDiagnosticsForUri(mixed, 'file:///ws/a1.sysml'))
                .filter(d => d.code === 'ambiguous-namespace-name')
                .map(d => d.message);
            // a1.sysml sorts before b.sysml, so each a1 declaration names the other a1 one first.
            expect([...messages].sort()).toEqual([
                "Ambiguous name 'A': also declared as part def in this document (line 1) and 1 other occurrence.",
                "Ambiguous name 'A': also declared as part def in this document (line 2) and 1 other occurrence.",
            ]);
        });

        it('flags the conflict when both same-kind conflicting declarations are in the same file', async () => {
            const text = `
part def A {
    part def B;
}
part def A {
    part def B2;
}
`;
            const diags = await getSemanticDiagnostics(text);
            const ambiguous = diags.filter(d => d.code === 'ambiguous-namespace-name');
            expect(ambiguous.length).toBe(2);
            // Same document: named as "this document", with the other declaration's line.
            expect(ambiguous.every(d => /also declared as part def in this document \(line \d+\)\.$/.test(d.message))).toBe(true);
        });

        it('does not flag same-named parameters in separate calculation usage bodies (issue #178)', async () => {
            const text = `
package Repro {
    part def Engine;
    part x : Engine;
    calc def A { in engine : Engine; }
    calc def B { in engine : Engine; }
    part def Car {
        calc a : A { in engine = x; }
        calc b : B { in engine = x; }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'ambiguous-namespace-name')).toEqual([]);
        });

        it('still flags duplicate parameters in one calculation usage body', async () => {
            const text = `
package Repro {
    part def Engine;
    part x : Engine;
    calc def A { in engine : Engine; }
    part def Car {
        calc a : A { in engine = x; in engine = x; }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            const ambiguous = diags.filter(d => d.code === 'ambiguous-namespace-name');
            expect(ambiguous).toHaveLength(2);
            expect(ambiguous.every(d => d.data.name === 'engine')).toBe(true);
        });

        it('does not flag same-named features declared in the bodies of two concern usages', async () => {
            const text = `
package Hazards {
    private import ScalarValues::*;
    concern def Hazard {
        attribute severity : Natural;
    }
    concern overTemperature : Hazard {
        attribute limit : Natural = 85;
    }
    concern underVoltage : Hazard {
        attribute limit : Natural = 9;
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'ambiguous-namespace-name')).toEqual([]);
        });

        it('does not flag same-named features declared in the bodies of two framed concerns', async () => {
            const text = `
package Hazards {
    private import ScalarValues::*;
    concern def Hazard;
    requirement def Safety {
        frame concern thermal : Hazard { attribute limit : Natural; }
        frame concern voltage : Hazard { attribute limit : Natural; }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'ambiguous-namespace-name')).toEqual([]);
        });

        it('does not flag a legitimate package reopened across files as a conflict', async () => {
            const pkgFile1 = `
package Shared {
    part def PartA;
}
`;
            const pkgFile2 = `
package Shared {
    part def PartB;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [{ uri: 'file:///shared-1.sysml', text: pkgFile1 }, { uri: 'file:///shared-2.sysml', text: pkgFile2 }],
                'file:///shared-1.sysml',
            );
            expect(diags.filter(d => d.code === 'ambiguous-namespace-name')).toHaveLength(0);
            expect(diags.filter(d => d.code === 'unresolved-type')).toHaveLength(0);
        });

        it('starts flagging the conflict only once an edit introduces a same-kind collision, and stops once the edit is undone', async () => {
            // Incremental-update test, mirroring the split-package-fragment
            // regression test above: two files that don't conflict at first
            // (part def A, package B -- different, non-conforming kinds, both
            // fine per KerML's own rule), then B is edited to redeclare itself
            // as `part def A` (now the SAME kind as the existing declaration,
            // same name) -- the conflict, and the resulting unresolved
            // reference, must appear only after that edit, and clear again
            // once the edit is reverted.
            const { DocumentManager } = await import('../../server/src/documentManager.js');
            const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');

            const uriA = 'file:///a.sysml';
            const uriB = 'file:///b.sysml';
            const aText = `
part def A {
    part def X;
}
`;
            const bTextNoConflict = `
package B {
    part def Y;
}
`;
            const bTextConflicting = `
part def A {
    part def Y;
}
`;
            const externalUri = 'file:///external.sysml';
            const externalText = `
package External {
    private import A::X;
    part usesX : X;
}
`;

            const docManager = new DocumentManager();
            docManager.parse(await makeDoc(aText, uriA));
            docManager.parse(await makeDoc(bTextNoConflict, uriB));
            docManager.parse(await makeDoc(externalText, externalUri));
            const validator = new SemanticValidator(docManager);

            const beforeDiags = validator.validate(externalUri);
            expect(beforeDiags.filter(d => d.code === 'unresolved-type')).toHaveLength(0);
            const beforeAmbiguous = validator.validate(uriA).filter(d => d.code === 'ambiguous-namespace-name');
            expect(beforeAmbiguous).toHaveLength(0);

            const mod = await import('../../server/node_modules/vscode-languageserver-textdocument/lib/esm/main.js');
            docManager.parse(mod.TextDocument.create(uriB, 'sysml', 2, bTextConflicting));

            const afterEditDiags = validator.validate(externalUri);
            expect(afterEditDiags.some(d => d.code === 'unresolved-type' && d.message.includes("'X'"))).toBe(true);
            const afterEditAmbiguous = validator.validate(uriA).filter(d => d.code === 'ambiguous-namespace-name');
            expect(afterEditAmbiguous.some(d => d.message.includes("'A'"))).toBe(true);

            docManager.parse(mod.TextDocument.create(uriB, 'sysml', 3, bTextNoConflict));

            const afterRevertDiags = validator.validate(externalUri);
            expect(afterRevertDiags.filter(d => d.code === 'unresolved-type')).toHaveLength(0);
            const afterRevertAmbiguous = validator.validate(uriA).filter(d => d.code === 'ambiguous-namespace-name');
            expect(afterRevertAmbiguous).toHaveLength(0);
        });

        it('reflects a sibling document\'s conflicting/renamed declaration on the next validate() call, in both directions', async () => {
            // The `unresolved-type` on `wheels` here isn't "Wheel doesn't
            // exist" -- it's cascading from "Wheel" being excluded from
            // resolution entirely while its qualifiedName is ambiguous
            // (buildSymbolIndexes). Checked in both directions: introducing
            // the conflict must raise both diagnostics, and removing it again
            // must clear both -- no stale state left over from the conflict
            // either way.
            const { DocumentManager } = await import('../../server/src/documentManager.js');
            const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');

            const uriA = 'file:///vehicle.sysml';
            const uriB = 'file:///duplicate-wheel.sysml';
            const aText = `
part def Wheel {}
part def Vehicle {
    part wheels : Wheel;
}
`;
            const bTextNoConflict = `
part def Wheel2;
`;

            const bTextConflicting = `
part def Wheel;
`;

            const docManager = new DocumentManager();
            docManager.parse(await makeDoc(aText, uriA));
            docManager.parse(await makeDoc(bTextNoConflict, uriB));
            const validator = new SemanticValidator(docManager);

            const beforeDiags = validator.validate(uriA);
            expect(beforeDiags.filter(d => d.code === 'ambiguous-namespace-name')).toHaveLength(0);
            expect(beforeDiags.filter(d => d.code === 'unresolved-type')).toHaveLength(0);

            const mod = await import('../../server/node_modules/vscode-languageserver-textdocument/lib/esm/main.js');
            docManager.parse(mod.TextDocument.create(uriB, 'sysml', 2, bTextConflicting));

            const duringDiags = validator.validate(uriA);
            expect(duringDiags.some(d => d.code === 'ambiguous-namespace-name' && d.message.includes("'Wheel'"))).toBe(true);
            expect(duringDiags.some(d => d.code === 'unresolved-type' && d.message.includes("'Wheel'"))).toBe(true);

            docManager.parse(mod.TextDocument.create(uriB, 'sysml', 3, bTextNoConflict));

            const afterDiags = validator.validate(uriA);
            expect(afterDiags.filter(d => d.code === 'ambiguous-namespace-name')).toHaveLength(0);
            expect(afterDiags.filter(d => d.code === 'unresolved-type')).toHaveLength(0);
        });
    });

    describe('non-conflicting different-kind symbols sharing a qualifiedName (valid per KerML)', () => {
        // The counterpart to the describe block above: since `package A` and
        // an unrelated `part def A` don't conform to each other per KerML's
        // Membership.isDistinguishableFrom, they're valid siblings under the
        // same bare name, NOT a conflict -- both must remain independently
        // resolvable, and neither should be flagged.
        it('resolves through both declarations, and flags neither, when a package and an unrelated definition share a name', async () => {
            const pkgAText = `
package A {
    part def B;
}
`;
            const partDefAText = `
part def A {
    part def B2;
}
`;
            const externalText = `
package External {
    private import A::B;
    private import A::B2;
    part usesB : B;
    part usesB2 : B2;
}
`;
            const entries = [
                { uri: 'file:///pkg-a.sysml', text: pkgAText },
                { uri: 'file:///partdef-a.sysml', text: partDefAText },
                { uri: 'file:///external.sysml', text: externalText },
            ];

            const externalDiags = await getSemanticDiagnosticsForUri(entries, 'file:///external.sysml');
            expect(externalDiags.filter(d => d.code === 'unresolved-type')).toHaveLength(0);
            expect(externalDiags.filter(d => d.code === 'ambiguous-namespace-name')).toHaveLength(0);

            const pkgADiags = await getSemanticDiagnosticsForUri(entries, 'file:///pkg-a.sysml');
            const partDefADiags = await getSemanticDiagnosticsForUri(entries, 'file:///partdef-a.sysml');
            expect(pkgADiags.filter(d => d.code === 'ambiguous-namespace-name')).toHaveLength(0);
            expect(partDefADiags.filter(d => d.code === 'ambiguous-namespace-name')).toHaveLength(0);
        });

        it('brings in members from both declarations via a wildcard import (private import A::*;)', async () => {
            // Unlike the exact-membership imports above, a wildcard import
            // doesn't name which declaration's member it wants -- it must
            // still pick up both B (owned by the package) and B2 (owned by
            // the part def), since a wildcard import through `A` imports through each of
            // the two (valid, distinguishable) "A" declarations.
            const pkgAText = `
package A {
    part def B;
}
`;
            const partDefAText = `
part def A {
    part def B2;
}
`;
            const externalText = `
package External {
    private import A::*;
    part usesB : B;
    part usesB2 : B2;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///pkg-a.sysml', text: pkgAText },
                    { uri: 'file:///partdef-a.sysml', text: partDefAText },
                    { uri: 'file:///external.sysml', text: externalText },
                ],
                'file:///external.sysml',
            );
            expect(diags.filter(d => d.code === 'unresolved-type')).toHaveLength(0);
        });

        it('does not flag an unresolved reference when a wildcard import pools a same-named member from both declarations', async () => {
            // Sharper edge case: package A and part def A each separately own
            // a member also named "C" (a part def and an attribute def,
            // respectively). `private import A::*;` pools both under the same name --
            // which one an external reference to "C" actually ends up typed
            // as is not asserted here (that's a real, separate latent
            // ambiguity this test doesn't attempt to pin down), only that
            // resolution doesn't fail outright.
            const pkgAText = `
package A {
    part def C;
}
`;
            const partDefAText = `
part def A {
    attribute def C;
}
`;
            const externalText = `
package External {
    private import A::*;
    part usesC : C;
}
`;
            const diags = await getSemanticDiagnosticsForUri(
                [
                    { uri: 'file:///pkg-a.sysml', text: pkgAText },
                    { uri: 'file:///partdef-a.sysml', text: partDefAText },
                    { uri: 'file:///external.sysml', text: externalText },
                ],
                'file:///external.sysml',
            );
            expect(diags.filter(d => d.code === 'unresolved-type')).toHaveLength(0);
        });
    });
});

describe('Anonymous interface usages', () => {
    it('does not report nested anonymous interfaces as ambiguous names', async () => {
        // Each `interface source.pN to target.pN;` is anonymous (spec 7.14): its first identifier is
        // an endpoint reference, so several of them in one body must not collide on that name.
        const diagnostics = await getSemanticDiagnostics(`
package Demo {
    port def P { port p1; port p2; }
    interface def I {
        end source : P;
        end target : ~P;
    }
    part assembly {
        part a { port pa : P; }
        part b { port pb : ~P; }
        interface link : I
            connect source ::> a.pa to target ::> b.pb {
                interface source.p1 to target.p1;
                interface source.p2 to target.p2;
            }
    }
}
`);
        expect(diagnostics.filter((d) => d.code === 'ambiguous-namespace-name')).toEqual([]);
    });

    it('does not report anonymous interfaces fanning out from the same end as ambiguous', async () => {
        // Anonymous: no name, only their declarations as labels -- never a declared name.
        const diagnostics = await getSemanticDiagnostics(`
package Demo {
    port def P { port p1; port p2; }
    part assembly {
        part a { port pa : P; }
        part b { port pb : ~P; }
        part c { port pc : ~P; }
        interface a.pa to b.pb;
        interface a.pa to c.pc;
    }
}
`);
        expect(diagnostics.filter((d) => d.code === 'ambiguous-namespace-name')).toEqual([]);
    });

    it('reports declared duplicates across documents, but not anonymous elements with the same declaration', async () => {
        // Each file's anonymous interface and connection have the same declaration, at the same
        // position in both files; both files also declare `link`.
        const fileA = `
package Demo {
    port def P { port p1; }
    interface def I {
        end source : P;
        end target : ~P;
    }
    part a { port pa : P; }
    part b { port pb : ~P; }
    part c { port pc : ~P; }
    interface a.pa to b.pb;
    connect a.pa to b.pb;
    interface link : I connect source ::> a.pa to target ::> b.pb;
}
`;
        const fileB = `
package Demo {
    interface a.pa to b.pb;
    connect a.pa to b.pb;
    interface link : I connect source ::> a.pa to target ::> c.pc;
}
`;
        const entries = [
            { uri: 'file:///ws/a.sysml', text: fileA },
            { uri: 'file:///ws/b.sysml', text: fileB },
        ];
        for (const uri of ['file:///ws/a.sysml', 'file:///ws/b.sysml']) {
            const ambiguous = (await getSemanticDiagnosticsForUri(entries, uri)).filter((d) => d.code === 'ambiguous-namespace-name');
            expect(ambiguous.map((d) => d.message.match(/'([^']+)'/)?.[1])).toEqual(['link']);
        }
    });
});

describe('Anonymous connectors and transitions next to declared names', () => {
    const ambiguousNames = async (text: string) =>
        (await getSemanticDiagnostics(text))
            .filter((d) => d.code === 'ambiguous-namespace-name')
            .map((d) => d.message.match(/'([^']+)'/)?.[1]);

    for (const [order, body] of [
        ['declared first', `connection 'connect a.p to b.p';\n    connect a.p to b.p;`],
        ['anonymous first', `connect a.p to b.p;\n    connection 'connect a.p to b.p';`],
    ] as const) {
        it(`does not report a declared connection quoted like an anonymous one's declaration (${order})`, async () => {
            expect(await ambiguousNames(`
package Demo {
    part a { port p; }
    part b { port p; }
    ${body}
}
`)).toEqual([]);
        });
    }

    /** The name in each name-clash diagnostic (ambiguous names). */
    const clashingNames = async (text: string) =>
        (await getSemanticDiagnostics(text))
            .filter((d) => d.code === 'ambiguous-namespace-name')
            .map((d) => d.message.match(/'([^']+)'/)?.[1]);

    // `a.p→b.p` is how the anonymous connection is shown; `a.p-b.p` is the name formerly generated for it.
    for (const name of ['a.p→b.p', 'a.p-b.p']) {
        for (const [order, body] of [
            ['declared first', `connection '${name}';\n    connect a.p to b.p;`],
            ['anonymous first', `connect a.p to b.p;\n    connection '${name}';`],
        ] as const) {
            it(`does not report a declared connection named '${name}' next to an anonymous one (${order})`, async () => {
                expect(await clashingNames(`
package Demo {
    part a { port p; }
    part b { port p; }
    ${body}
}
`)).toEqual([]);
            });
        }
    }

    it('does not report an anonymous connection and connections named like its display text and its former generated name, each with a member of the same name', async () => {
        expect(await clashingNames(`
package Demo {
    part a { port p; }
    part b { port p; }
    connect a.p to b.p { attribute w; }
    connection 'a.p→b.p' { attribute w; }
    connection 'a.p-b.p' { attribute w; }
}
`)).toEqual([]);
    });

    it('does not report anonymous duplicates: connections with identical ends, allocations from the same end, transitions on one line', async () => {
        expect(await ambiguousNames(`
package Demo {
    part a { port p; }
    part b { port p; }
    part c;
    connect a.p to b.p;
    connect a.p to b.p;
    allocate a to b;
    allocate a to c;
    state def S {
        state s1; state s2;
        transition first s1 then s2; transition first s1 then s2;
    }
}
`)).toEqual([]);
    });

    it('still reports a declared name quoted twice', async () => {
        expect(await ambiguousNames(`
package Demo {
    part a { port p; }
    part b { port p; }
    connect a.p to b.p;
    connection 'a.p-b.p';
    connection 'a.p-b.p';
}
`)).toEqual(['a.p-b.p', 'a.p-b.p']);
    });
});

describe('quoted short names of standard-library elements (SI.sysml: attribute <\'Ω\'> ohm)', () => {
    /** The `unresolved-type` messages of `member`, declared in a definition whose package imports SI and ISQ. */
    async function unresolved(member: string): Promise<string[]> {
        const text = `
package P {
    private import SI::*;
    private import ISQ::*;
    attribute def X {
        ${member}
    }
}
`;
        const diags = await getSemanticDiagnostics(text);
        return diags.filter(d => d.code === 'unresolved-type').map(d => d.message);
    }

    it('reports nothing for the model of the issue, with the library loaded', async () => {
        const text = `
library package NIUnits {
    private import SI::'Ω';
    private import ISQ::*;
    private import MeasurementReferences::*;
    private import SIPrefixes::*;

    attribute <'MΩ'> megohm : ResistanceUnit {
        attribute :>> unitConversion : ConversionByPrefix {
            attribute :>> prefix = mega;
            attribute :>> referenceUnit = 'Ω';
        }
    }
}
`;
        const diags = await getSemanticDiagnostics(text);
        expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([]);
    });

    it.each([
        ['a value', "attribute :>> referenceUnit = 'Ω';"],
        ['a qualified value', "attribute :>> referenceUnit = SI::'Ω';"],
        ['a globally qualified value', "attribute :>> referenceUnit = $::SI::'Ω';"],
        ['an initial value', "attribute :>> referenceUnit := 'Ω';"],
        ['an expression starting with it', "attribute :>> referenceUnit = 'Ω' * 1000;"],
        ['an expression ending with it', "attribute :>> referenceUnit = 1E6 * 'Ω';"],
        ['a power of it, as in SI.sysml', "attribute :>> referenceUnit = 'Ω'^-1;"],
        ['the unit of a quantity literal', "attribute r : ResistanceValue = 10 ['Ω'];"],
        ['arguments of a call', "attribute r : ResistanceValue = f('Ω', 'V');"],
        ['a subsetting', "attribute r :> 'Ω';"],
        ['a qualified subsetting', "attribute r :> SI::'Ω';"],
        ['a redefinition', "attribute :>> 'Ω';"],
    ])('resolves it in %s', async (_case, member) => {
        expect(await unresolved(member)).toEqual([]);
    });

    it('still reports a quoted short name the library does not have', async () => {
        expect(await unresolved("attribute r :> 'NoSuchUnit';")).toEqual([
            "Type 'NoSuchUnit' is not defined in the current document or standard library",
        ]);
    });
});

/** The diagnostics of `text`, opened in a document of `language`, by the check that reports them. */
function checksOf(language: 'kerml' | 'sysml', text: string) {
    const dm = new DocumentManager();
    const uri = `file:///c/doc.${language}`;
    const result = dm.parse(TextDocument.create(uri, language, 1, `${text}\n`));
    const grammar = result.language.grammar;
    return {
        syntax: new DiagnosticsProvider(dm).getDiagnostics(uri).map(d => d.message),
        // The main thread's and the parse worker's keyword checks give the same messages.
        keywords: validateKeywords(result).map(d => d.message),
        workerKeywords: validateKeywordsFromTokens(grammar, result.tokenStream, undefined, rejectedTokenIndexes(grammar, result.tree, result.errors.map(e => e.offendingSymbol), result.tokenStream.getTokens()), result.tree).map(d => d.message),
        unknown: flagUnknownIdentifiers(grammar, result.tokenStream).map(d => d.message),
        semantic: (code: string) => new SemanticValidator(dm).validate(uri).filter(d => d.code === code).map(d => d.message),
    };
}

describe('specialization cycles, redefinition multiplicities and duplicates of definitions and classifiers (SysML 8.3.6)', () => {
    it('reports a specialization cycle of classifiers, as of definitions (SysML 8.3.6)', () => {
        const kerml = checksOf('kerml', 'package P { classifier A :> B; classifier B :> C; classifier C :> A; classifier D :> A; classifier S :> S; }');
        // Through the generals the specializations resolve to: only the classifiers on a cycle.
        expect(kerml.semantic('circular-specialization')).toEqual([
            'Circular specialization: A :> B :> C :> A',
            'Circular specialization: B :> C :> A :> B',
            'Circular specialization: C :> A :> B :> C',
            'Circular specialization: S :> S',
        ]);
        // In another declaration order, and through qualified names.
        expect(checksOf('kerml', 'package P { classifier C :> Q::A; package Q { classifier A :> B; classifier B :> P::C; } }').semantic('circular-specialization')).toEqual([
            'Circular specialization: C :> A :> B :> C',
            'Circular specialization: A :> B :> C :> A',
            'Circular specialization: B :> C :> A :> B',
        ]);
        // Same-named classifiers of different packages are different classifiers.
        expect(checksOf('kerml', "package P { package Q { function '+'; } package R { function '+' specializes Q::'+'; function 'c+' specializes '+'; } }").semantic('circular-specialization')).toEqual([]);
        // A diamond is no cycle.
        expect(checksOf('kerml', 'package P { classifier A; classifier B :> A; classifier C :> A; classifier D :> B, C; }').semantic('circular-specialization')).toEqual([]);
        expect(checksOf('sysml', 'package P { part def A :> B; part def B :> C; part def C :> A; }').semantic('circular-specialization')).toHaveLength(3);
    });

    it('reports a specialization cycle of KerML types (KerML 8.2.4.1.1), in every declaration order', () => {
        const declarations = ['type A :> B;', 'type B specializes C;', 'type C :> A;'];
        for (const order of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) {
            const cycle = checksOf('kerml', `package P { ${order.map(i => declarations[i]).join(' ')} }`).semantic('circular-specialization');
            expect(cycle, order.join()).toHaveLength(3);
            expect(cycle, order.join()).toContain('Circular specialization: A :> B :> C :> A');
        }
        // A type specializing a classifier and back.
        expect(checksOf('kerml', 'package P { type T :> K; classifier K :> T; }').semantic('circular-specialization')).toEqual([
            'Circular specialization: T :> K :> T',
            'Circular specialization: K :> T :> K',
        ]);
        expect(checksOf('kerml', 'package P { type A :> B; type B; type D :> A, B; }').semantic('circular-specialization')).toEqual([]);
    });

    it('reports a cycle made of specializations declared on their own (KerML 8.2.4.1.2, 8.2.4.2.2), declared before or after their types', () => {
        const types = 'classifier X1; classifier X2; classifier X3;';
        const relationships = 'subclassifier X1 :> X2; specialization S subtype X2 specializes X3; subclassifier X3 :> X1;';
        for (const text of [`${types} ${relationships}`, `${relationships} ${types}`]) {
            expect(checksOf('kerml', `package P { ${text} }`).semantic('circular-specialization'), text).toEqual([
                'Circular specialization: X1 :> X2 :> X3 :> X1',
                'Circular specialization: X2 :> X3 :> X1 :> X2',
                'Circular specialization: X3 :> X1 :> X2 :> X3',
            ]);
        }
        // Mixed with a specialization in a declaration.
        expect(checksOf('kerml', 'package P { classifier A :> B; classifier B; subclassifier B :> A; }').semantic('circular-specialization')).toHaveLength(2);
        expect(checksOf('kerml', 'package P { classifier A; classifier B; subclassifier B :> A; }').semantic('circular-specialization')).toEqual([]);
    });

    it('writes a KerML cycle\'s names as KerML does: a word only SysML reserves is a name (KerML 8.3.2.1.2 `escapedName`)', () => {
        expect(checksOf('kerml', 'package Q { class part :> action; class action :> part; }').semantic('circular-specialization')).toEqual([
            'Circular specialization: part :> action :> part',
            'Circular specialization: action :> part :> action',
        ]);
        // A KerML keyword is still quoted.
        expect(checksOf('kerml', "package Q { class 'class' :> 'class'; }").semantic('circular-specialization')).toEqual([
            "Circular specialization: 'class' :> 'class'",
        ]);
    });

    it('reports a redefinition whose multiplicity isn\'t within the redefined feature\'s (KerML 8.3.3.3.8)', () => {
        const { semantic } = checksOf('kerml', `package P {
    classifier A { feature x [2..4]; feature y [*]; }
    classifier B :> A { feature redefines x [5]; feature z [1] redefines x; feature :>> y [3]; }
    classifier C :> B { feature redefines x [5]; }
}`);
        expect(semantic('invalid-redefinition-multiplicity')).toEqual([
            "Redefinition multiplicity [5] is incompatible with base 'x' multiplicity [2..4]",
            "Redefinition multiplicity [1] is incompatible with base 'x' multiplicity [2..4]",
        ]);
        // `C`'s `x` redefines `B`'s `x [5]`, the nearest one, not `A`'s `x [2..4]`; a feature that
        // only subsets keeps its multiplicity unchecked, as in SysML.
        expect(checksOf('kerml', 'package P { classifier A { feature x [2]; } classifier B :> A { feature w [5] subsets x; } }').semantic('invalid-redefinition-multiplicity')).toEqual([]);
    });

    it('reports clashing classifiers in one namespace as ambiguous names, but not members of other namespaces', () => {
        const { semantic } = checksOf('kerml', 'package P { classifier A; classifier A; package Q { classifier A; } }');
        expect(semantic('ambiguous-namespace-name')).toEqual([
            "Ambiguous name 'A': also declared as classifier in this document (line 1).",
            "Ambiguous name 'A': also declared as classifier in this document (line 1).",
        ]);
        expect(checksOf('sysml', 'package P { part def A; part def A; }').semantic('ambiguous-namespace-name')).toEqual([
            "Ambiguous name 'A': also declared as part def in this document (line 1).",
            "Ambiguous name 'A': also declared as part def in this document (line 1).",
        ]);
    });
});

describe('diagnostics of KerML features with prefixes and of connectors and flows with ends (KerML 8.2.4.3.1, 8.2.5.5, 8.2.5.9.2)', () => {
    it('reports the same messages, named the same, as without prefixes and ends in `sysml/model`', () => {
        const dm = new DocumentManager();
        const uri = 'file:///c/ends.kerml';
        dm.parse(TextDocument.create(uri, 'kerml', 1, `package D {
    class A { feature e1 : A; feature e2 : A; }
    class S {
        feature a : A; feature b : A; feature c : A;
        connector : U1 [1] from a to b;
        connector a to b; connector a to b;
        binding of a = b; binding of a = b;
        succession first a then b;
        in derived connector k [1] ordered from [1] a to b;
        connector k from a to b;
        flow : U2 [1] from a.e1 to b.e2;
        flow ff : U3 [1..*] of U4 from a.e1 to b.e2;
        succession flow : U6 [1] from a.e1 to b.e2;
        abstract feature x : U7 [1];
        const end feature y : U8 [2..1];
        connector nn : U9 [1] (a, b, c);
    }
    abstract class Q :> Q2;
    abstract class Q2 :> Q;
}
`));
        expect(new DiagnosticsProvider(dm).getDiagnostics(uri)).toEqual([]);
        // An anonymous element is named by its typing, never by its ends; none is reported for an
        // anonymous one without typing. A flow's payload type is checked as any feature's typing.
        expect(new SemanticValidator(dm).validate(uri).map(d => `${d.code} ${d.message}`)).toEqual([
            "unresolved-type Type 'U1' is not defined in the current document or standard library (feature ': U1 [1]' requires multiplicity [1])",
            "unresolved-type Type 'U2' is not defined in the current document or standard library (feature ': U2 [1]' requires multiplicity [1])",
            "unresolved-type Type 'U3' is not defined in the current document or standard library (feature 'ff' requires multiplicity [1..*])",
            "unresolved-type Type 'U4' is not defined in the current document or standard library",
            "unresolved-type Type 'U6' is not defined in the current document or standard library (feature ': U6 [1]' requires multiplicity [1])",
            "unresolved-type Type 'U7' is not defined in the current document or standard library (feature 'x' requires multiplicity [1])",
            "unresolved-type Type 'U8' is not defined in the current document or standard library (feature 'y' requires multiplicity [2..1])",
            'invalid-multiplicity Invalid multiplicity [2..1]: lower bound (2) exceeds upper bound (1)',
            "unresolved-type Type 'U9' is not defined in the current document or standard library (feature 'nn' requires multiplicity [1])",
            "ambiguous-namespace-name Ambiguous name 'k': also declared as connector in this document (line 10).",
            "ambiguous-namespace-name Ambiguous name 'k': also declared as connector in this document (line 9).",
            'circular-specialization Circular specialization: Q :> Q2 :> Q',
            'circular-specialization Circular specialization: Q2 :> Q :> Q2',
        ]);
        const model = new SysMLModelProvider(dm).getModel(uri, 1, ['diagnostics']);
        expect(model.diagnostics!.map(d => `${d.code} ${d.message}`)).toEqual([
            "unresolved-type Type 'U1' could not be resolved in the current scope",
            "ambiguous-namespace-name Ambiguous name 'k': also declared as connector in this document (line 10).",
            "ambiguous-namespace-name Ambiguous name 'k': also declared as connector in this document (line 9).",
            "unresolved-type Type 'U2' could not be resolved in the current scope",
            "unresolved-type Type 'U3' could not be resolved in the current scope",
            "unresolved-type Type 'U4' could not be resolved in the current scope",
            "unresolved-type Type 'U6' could not be resolved in the current scope",
            "unresolved-type Type 'U7' could not be resolved in the current scope",
            "unresolved-type Type 'U8' could not be resolved in the current scope",
            "unresolved-type Type 'U9' could not be resolved in the current scope",
        ]);
    });
});

/** The diagnostics of `uri` with the check's `code`, all of `documents` opened (each by its extension's language). */
function semanticOf(documents: Record<string, string>, uri: string, code: string): string[] {
    const dm = new DocumentManager();
    for (const [path, text] of Object.entries(documents)) {
        dm.parse(TextDocument.create(`file:///c/${path}`, path.endsWith('.kerml') ? 'kerml' : 'sysml', 1, `${text}\n`));
    }
    return new SemanticValidator(dm).validate(`file:///c/${uri}`).filter(d => d.code === code).map(d => d.message);
}

/** The `targetId` of the one redefinition in the KerML document `text`, as `sysml/model` reports it. */
function redefinitionTargetId(text: string): string | undefined {
    const dm = new DocumentManager();
    const uri = 'file:///c/doc.kerml';
    dm.parse(TextDocument.create(uri, 'kerml', 1, `${text}\n`));
    const relationships = new SysMLModelProvider(dm).getModel(uri, 1, ['relationships']).relationships as { type: string; targetId?: string }[];
    const redefinitions = relationships.filter(r => r.type === 'redefinition');
    expect(redefinitions).toHaveLength(1);
    return redefinitions[0].targetId;
}

describe('redefinition multiplicity through resolved redefinitions (KerML 8.3.3.1, 8.3.3.3.8)', () => {
    const multiplicity = (text: string) => checksOf('kerml', text).semantic('invalid-redefinition-multiplicity');
    const conflict = "Redefinition multiplicity [4] is incompatible with base 'b1' multiplicity [1]";

    it('follows redefined features without a multiplicity of their own to the one with it, over chains of 1 to 3', () => {
        expect(multiplicity('package P { class B { feature b1[1]; } class T :> B { feature :>> b1[4]; } }')).toEqual([conflict]);
        expect(multiplicity('package P { class B { feature b1[1]; } class E :> B { feature redefines b1; } class T :> E { feature :>> b1[4]; } }')).toEqual([conflict]);
        expect(multiplicity('package P { class B { feature b1[1]; } class E :> B { feature redefines b1; } class E2 :> E { feature redefines b1; } class T :> E2 { feature :>> b1[4]; } }')).toEqual([conflict]);
        // An intermediate typed, or named on its own and redefined by that name.
        expect(multiplicity('package P { class B { feature b1[1]; } class E :> B { feature redefines b1 : B; } class T :> E { feature :>> b1[4]; } }')).toEqual([conflict]);
        expect(multiplicity('package P { class B { feature b1[1]; } class E :> B { feature b1x redefines b1; } class T :> E { feature :>> b1x[4]; } }')).toEqual([conflict]);
    });

    it('takes the nearest multiplicity on each path, and stops at a subsetting, which keeps its multiplicity unchecked', () => {
        // `T`'s `b1 [6]` is within `B`'s `[0..9]`, but not within `E`'s `[0..4]`, the nearest.
        expect(multiplicity('package P { class B { feature b1[0..9]; } class E :> B { feature redefines b1[0..4]; } class T :> E { feature :>> b1[6]; } }'))
            .toEqual(["Redefinition multiplicity [6] is incompatible with base 'b1' multiplicity [0..4]"]);
        expect(multiplicity('package P { class B { feature b1[1]; } class E :> B { feature b2 :> b1; } class T :> E { feature :>> b2[4]; } }')).toEqual([]);
    });

    it('checks a redefinition declared on its own, by the feature its specific resolves to (KerML 8.2.4.3)', () => {
        expect(multiplicity('package P { class B { feature b1[1]; } class E :> B { feature b1x[4]; } redefinition E::b1x :>> B::b1; }'))
            .toEqual(["Redefinition multiplicity [4] is incompatible with base 'b1' multiplicity [1]"]);
        // At the intermediate level of a chain.
        expect(multiplicity('package P { class B { feature b1[1]; } class E :> B { feature b1x; } redefinition E::b1x :>> B::b1; class T :> E { feature :>> b1x[4]; } }'))
            .toEqual(["Redefinition multiplicity [4] is incompatible with base 'b1' multiplicity [1]"]);
        // The feature the relationship names, not a same-named one that `E` inherits: `O::b1 [0..9]` allows `[4]`.
        expect(multiplicity('package P { class B { feature b1[1]; } class O { feature b1[0..9]; } class E :> B { feature b1x[4]; } redefinition E::b1x :>> O::b1; }')).toEqual([]);
    });

    it('ends on a cycle of redefinitions without any multiplicity', () => {
        expect(multiplicity('package P { class A { feature a; } class B :> A { feature b redefines a; } redefinition A::a :>> B::b; class T :> B { feature :>> b[4]; } }')).toEqual([]);
    });

    it('ends on a cycle of three, in every declaration order, and still reaches a redefined feature outside it', () => {
        const cycle = ['redefinition B::y :>> A::x;', 'redefinition C::z :>> B::y;', 'redefinition A::x :>> C::z;'];
        const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
        for (const order of orders) {
            const relationships = order.map(i => cycle[i]).join(' ');
            // `A::x` also redefines `G::g [1]`, outside the cycle; `D::w [0..5]` reaches it through `x`.
            expect(multiplicity(`package P { class G { feature g[1]; } class A :> G { feature x :>> g; } class B { feature y; } class C { feature z; } ${relationships} class D :> A { feature w[0..5] :>> x; } }`))
                .toEqual(["Redefinition multiplicity [0..5] is incompatible with base 'g' multiplicity [1]"]);
            // Each member with a multiplicity of its own is checked against the one it redefines.
            expect(multiplicity(`package P { class A { feature x[1]; } class B { feature y[2]; } class C { feature z[3]; } ${relationships} }`).sort()).toEqual([
                "Redefinition multiplicity [1] is incompatible with base 'z' multiplicity [3]",
                "Redefinition multiplicity [2] is incompatible with base 'x' multiplicity [1]",
                "Redefinition multiplicity [3] is incompatible with base 'y' multiplicity [2]",
            ]);
        }
    });

    it('reports a base reached over both sides of a diamond once', () => {
        expect(multiplicity('package P { class B { feature b[1]; } class L :> B { feature l :>> b; } class R :> B { feature r :>> b; } class T :> L, R { feature t[4] :>> l, r; } }'))
            .toEqual(["Redefinition multiplicity [4] is incompatible with base 'b' multiplicity [1]"]);
    });

    it('checks a feature redefining several features against each, once per base it leaves', () => {
        expect(multiplicity('package P { class B1 { feature p[1]; } class B2 { feature q[0..9]; } class B3 { feature s[2]; } class T :> B1, B2, B3 { feature t[4] :>> p, q, s; } }')).toEqual([
            "Redefinition multiplicity [4] is incompatible with base 'p' multiplicity [1]",
            "Redefinition multiplicity [4] is incompatible with base 's' multiplicity [2]",
        ]);
    });

    it('resolves an owned redefinition among the generals of its owner only, a standalone one from its namespace (KerML 8.2.3.5.1)', () => {
        const declarations = 'class A { feature x[1]; }';
        // `D` has no general to resolve `A::x` from: the redefinition is unresolved, and nothing is checked.
        expect(multiplicity(`package P { ${declarations} class D { feature d[0..9] :>> A::x; } }`)).toEqual([]);
        expect(redefinitionTargetId(`package P { ${declarations} class D { feature d[0..9] :>> A::x; } }`)).toBeUndefined();
        const error = "Redefinition multiplicity [0..9] is incompatible with base 'x' multiplicity [1]";
        expect(multiplicity(`package P { ${declarations} class D :> A { feature d[0..9] :>> A::x; } }`)).toEqual([error]);
        expect(redefinitionTargetId(`package P { ${declarations} class D :> A { feature d[0..9] :>> A::x; } }`)).toBeDefined();
        expect(multiplicity(`package P { ${declarations} class D { feature d[0..9]; } redefinition D::d :>> A::x; }`)).toEqual([error]);
    });

    it('checks an owned redefinition only through its owner\'s own specializations (KerML 8.2.3.5.1)', () => {
        const error = "Redefinition multiplicity [3] is incompatible with base 'f' multiplicity [1]";
        for (const text of ['class A { feature f[1]; } class E { feature redefines f[3]; } subclassifier E :> A;', 'subclassifier E :> A; class E { feature redefines f[3]; } class A { feature f[1]; }']) {
            expect(multiplicity(`package P { ${text} }`), text).toEqual([]);
        }
        expect(multiplicity('package P { class A { feature f[1]; } class E :> A { feature redefines f[3]; } }')).toEqual([error]);
    });

    it('checks no redefinition of a feature that a redefinition declared on its own removed, and still walks through that one (KerML 8.3.3.1.10)', () => {
        const declarations = 'class A { feature f[1]; } class B :> A { feature g; } redefinition B::g redefines A::f;';
        // `B` has no `f` left for `D` to redefine (its target is unresolved, see the inherited membership tests).
        expect(multiplicity(`package P { ${declarations} class D :> B { feature redefines f[3]; } }`)).toEqual([]);
        // `g` has no multiplicity: `D`'s redefinition of `g` is checked against `A::f`, which `g` redefines.
        expect(multiplicity(`package P { ${declarations} class D :> B { feature redefines g[3]; } }`)).toEqual(["Redefinition multiplicity [3] is incompatible with base 'f' multiplicity [1]"]);
    });

    it('follows a chain across documents and languages', () => {
        const sysml = 'package M1 { part def B { attribute b1[1]; } part def E :> B { attribute :>> b1; } }';
        expect(semanticOf({ 'm.sysml': sysml, 't.kerml': 'package K { private import M1::*; class T4 :> E { feature :>> b1[5]; } }' }, 't.kerml', 'invalid-redefinition-multiplicity'))
            .toEqual(["Redefinition multiplicity [5] is incompatible with base 'b1' multiplicity [1]"]);
        // A SysML usage redefined by a relationship declared on its own in a KerML document.
        expect(semanticOf({ 'm.sysml': 'package M2 { part def B { attribute b1[1]; } part def E :> B { attribute b2[4]; } }', 'r.kerml': 'package R { redefinition M2::E::b2 :>> M2::B::b1; }' }, 'm.sysml', 'invalid-redefinition-multiplicity'))
            .toEqual(["Redefinition multiplicity [4] is incompatible with base 'b1' multiplicity [1]"]);
    });
});

describe('unused definitions and relationships declared on their own (KerML 8.2.4)', () => {
    const unused = (kerml: string) => semanticOf({ 'd.sysml': 'package S { part def A; part def B; }', 'r.kerml': kerml }, 'd.sysml', 'unused-definition');

    it('counts the general and the specific of a relationship declared on its own as used, as resolved', () => {
        expect(unused('package R { subclassifier S::B :> S::A; }')).toEqual([]);
        expect(unused('package R { specialization Sp subtype S::B specializes S::A; }')).toEqual([]);
        expect(unused('package R { private import S::*; subclassifier B :> A; }')).toEqual([]);
        expect(unused('package R { feature f; typing f : S::A; }')).toEqual(["Definition 'B' is not referenced by any usage in the workspace"]);
    });

    it('counts the element the relationship resolves to, not a same-named one elsewhere', () => {
        expect(unused('package R { class A; class B; subclassifier B :> A; }')).toEqual([
            "Definition 'A' is not referenced by any usage in the workspace",
            "Definition 'B' is not referenced by any usage in the workspace",
        ]);
    });
});

describe('specifics of relationships declared on their own that depend on each other (KerML 8.3.3.1)', () => {
    /** `O::T::f`'s redefinition target and the `subclassifier`'s specific, with `extra` unrelated relationships added. */
    const outcome = (extra: number, generals = 'A::N, A') => {
        const unrelated = Array.from({ length: extra }, (_, i) => `class Z${i}; class W${i}; subclassifier Z${i} :> W${i};`).join(' ');
        const text = `package O { class B { class N; feature f[1]; } class A { class N; } class X :> ${generals}; subclassifier X::N :> B; class T :> A::N { feature redefines f[3]; } ${unrelated} }`;
        const dm = new DocumentManager();
        const uri = 'file:///o/o.kerml';
        dm.parse(TextDocument.create(uri, 'kerml', 1, `${text}\n`));
        const model = new SysMLModelProvider(dm).getModel(uri, 1, ['elements', 'relationships']);
        type Element = { symbolId: string; name: string; type: string; children: Element[] };
        const flat = (elements: Element[], path = ''): [string, Element][] => elements.flatMap(e => [[`${path}${e.name}`, e] as [string, Element], ...flat(e.children, `${path}${e.name}::`)]);
        const byId = new Map(flat(model.elements as Element[]).map(([path, e]) => [e.symbolId, path]));
        const subclassifier = (model.relationships as { type: string; sourceId?: string; target: string }[]).find(r => r.target === 'B' && r.type !== 'typing');
        return {
            specific: subclassifier?.sourceId === undefined ? undefined : byId.get(subclassifier.sourceId),
            errors: new SemanticValidator(dm).validate(uri).filter(d => d.code === 'invalid-redefinition-multiplicity').length,
        };
    };

    it('resolves a specific through own specializations only, so the general it relates changes no specific, whatever the number of unrelated relationships', () => {
        // `X::N` is `A::N`: `subclassifier X::N :> B` doesn't make `A::N` inherit `B::N` (KerML 7.3.2.3), so `X::N` stays
        // unambiguous, and `T`, specializing `A::N`, inherits no `f` to redefine.
        for (const extra of [0, 1, 2, 3]) expect(outcome(extra)).toEqual({ specific: 'O::A::N', errors: 0 });
    });

    it('gives the same result for the other order of generals', () => {
        for (const extra of [0, 1, 2, 3]) expect(outcome(extra, 'A, A::N')).toEqual({ specific: 'O::A::N', errors: 0 });
    });

    it('resolves a specific reaching two types through different generals of its qualifier as ambiguous, as a general, in both orders', () => {
        // `X::N` is `A::N` (from `A`) and `B::N` (inherited from `A::N`): no specific, as `feature f : X::N` gets no type.
        for (const generals of ['A, A::N', 'A::N, A']) {
            const dm = new DocumentManager();
            const uri = 'file:///o/s.kerml';
            dm.parse(TextDocument.create(uri, 'kerml', 1, `package O { class B { class N; } class A { class N :> B; } class X :> ${generals}; class Z; subclassifier X::N :> Z; }\n`));
            const relationships = new SysMLModelProvider(dm).getModel(uri, 1, ['relationships']).relationships as { target: string; sourceId?: string }[];
            const subclassifier = relationships.filter(r => r.target === 'Z');
            expect(subclassifier).toHaveLength(1);
            expect(subclassifier[0].sourceId).toBeUndefined();
        }
    });
});

describe('naming convention', () => {
    it('applies the naming convention to SysML definitions and usages only, not to KerML types', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///n/k.kerml', 'kerml', 1, 'package P { class Entry; feature Size : Entry; class lower; }\n'));
        dm.parse(TextDocument.create('file:///n/s.sysml', 'sysml', 1, 'package Q { part def lower; part Upper; }\n'));
        const naming = (uri: string) => new SemanticValidator(dm).validate(uri).filter(d => d.code === 'naming-convention').map(d => d.message);
        expect(naming('file:///n/k.kerml')).toEqual([]);
        expect(naming('file:///n/s.sysml')).toEqual(["Definition 'lower' should use PascalCase", "Usage 'Upper' should use camelCase"]);
    });
});

describe('requirements, their subrequirements and constraint bodies (SysML 7.21.1, 7.21.2, 7.21.4)', () => {
    it('does not scan the documentation of a constraint, an assumed or a required constraint for references (SysML 7.20.2, 7.21.1)', async () => {
        const diags = await getSemanticDiagnostics(`package P {
    requirement def RD {
        assume constraint { doc /* The environment conditions are poor. */ }
        require constraint { doc /* The vehicle shall brake. */ }
    }
    part def Plain {
        constraint { doc /* An ordinary constraint. */ }
        constraint { noSuchName > 0 }
    }
}`);
        const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference').map(d => d.message);
        // Control: a name that does not exist is reported, so the check runs on these bodies.
        expect(unresolved.filter(message => /noSuchName/.test(message))).toHaveLength(1);
        expect(unresolved.filter(message => /environment|conditions|vehicle|shall|brake|ordinary/.test(message))).toEqual([]);
    });

    it('resolves an assumed constraint\'s reference through the requirement subject, also when the subject is redefined by its usage (SysML 7.21.2)', async () => {
        const diags = await getSemanticDiagnostics(`package P {
    attribute def Mass;
    part def Vehicle { attribute mass : Mass; }
    requirement def RD {
        subject vehicle : Vehicle;
        assume constraint { vehicle.mass < 900 }
        assume constraint { vehicle.noSuchMass < 900 }
    }
    part vehicle_compact : Vehicle;
    part smallRange {
        requirement smallRequirement : RD {
            subject :>> vehicle = vehicle_compact;
        }
    }
}`);
        const unresolved = diags.filter(d => d.code === 'unresolved-constraint-reference').map(d => d.message);
        // Control: a name the subject does not have is reported, so the check runs on this body.
        expect(unresolved.filter(message => /noSuchMass/.test(message))).toHaveLength(1);
        expect(unresolved.filter(message => /vehicle\.mass/.test(message))).toEqual([]);
    });

    it('does not report a subrequirement satisfied by a qualified satisfy, and still reports a sibling subrequirement that nothing satisfies (SysML 7.21.1)', async () => {
        const diags = await getSemanticDiagnostics(`package P {
    part def Vehicle;
    requirement def RD2;
    requirement def Group {
        subject vehicle : Vehicle;
        requirement braking : RD2;
        requirement other : RD2;
    }
    part vehicle4 : Vehicle {
        satisfy Group::braking;
    }
}`);
        const notSatisfied = diags.filter(d => /is not satisfied by any element/.test(d.message)).map(d => d.message);
        expect(notSatisfied).toEqual(["Requirement 'other' is not satisfied by any element"]);
    });

    it('reports a constraint definition from a sibling package as not defined in an assert constraint, since it is not visible without an import', async () => {
        const diags = await getSemanticDiagnostics(`package P {
    package S1 {
        constraint def Cst;
    }
    package S2 {
        assert constraint ast1 : Cst;
    }
}`);
        expect(diags.filter(d => /Type 'Cst' is not defined/.test(d.message))).toHaveLength(1);
    });
});

describe('negated satisfy (SysML 7.21.4, 7.20.3)', () => {
    it('reports a requirement that only a negated satisfy names as not satisfied, and not one a positive satisfy names', async () => {
        const diags = await getSemanticDiagnostics(`package P {
    requirement r;
    requirement s;
    part p {
        not satisfy r by p;
        satisfy s by p;
    }
}`);
        const notSatisfied = diags.filter(d => /is not satisfied by any element/.test(d.message)).map(d => d.message);
        expect(notSatisfied).toEqual(["Requirement 'r' is not satisfied by any element"]);
    });

    it('reports a requirement that an assert not satisfy names as not satisfied (SysML 7.20.3)', async () => {
        const diags = await getSemanticDiagnostics(`package P {
    requirement r;
    part p {
        assert not satisfy r by p;
    }
}`);
        const notSatisfied = diags.filter(d => /is not satisfied by any element/.test(d.message)).map(d => d.message);
        expect(notSatisfied).toEqual(["Requirement 'r' is not satisfied by any element"]);
    });
});

/** A PortionUsage declared with `timeslice` or `snapshot` alone (SysML 7.9.3, 8.2.2.9) is checked like any usage. */
describe('portion usages without a kind keyword', () => {
    it('reports no unresolved type and no ambiguous name for members of two portions declaring the same name', async () => {
        const diagnostics = await getSemanticDiagnostics(`
package Demo {
    part def Crew;
    occurrence def Flight {
        timeslice preflight { ref part crew : Crew; }
        snapshot takeoff { ref part crew : Crew; }
    }
}
`);
        expect(diagnostics.filter(d => d.code === 'unresolved-type' || d.code === 'ambiguous-namespace-name')).toEqual([]);
    });
});

/** An IndividualUsage declared with `individual` alone (SysML 7.9.4, 8.2.2.9.2) is checked like any usage. */
describe('individual usages without a kind keyword', () => {
    it('reports an unknown type, and none for a reference to another individual', async () => {
        const unresolved = (await getSemanticDiagnostics(`
package Demo {
    occurrence def OccurrenceDef1;
    individual def 'OccurrenceDef1-1' :> OccurrenceDef1;
    individual occurrence1 : OccurrenceDef1;
    individual 'occurrence1-1' : 'OccurrenceDef1-1' :> occurrence1;
    individual u : Unknown;
}
`)).filter(d => d.code === 'unresolved-type');
        expect(unresolved.map(d => [d.range.start.line, d.message])).toEqual([
            [6, "Type 'Unknown' is not defined in the current document or standard library"],
        ]);
    });
});

describe('conjugated port typings (SysML 7.12.3, 8.3.12.2)', () => {
    it('does not report P::\'~P\' or ~P as unresolved, as the port definition declares its conjugate', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    port def P;
    part a { port p : ~P; }
    part b { port p : P::'~P'; }
}
`);
        expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
    });

    it('does not report a quoted port definition\'s conjugate by its name, as P-1 declares it', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    port def 'P-1';
    part c { port p1 : ~'P-1'; }
    part d { port p1 : 'P-1'::'~P-1'; }
}
`);
        expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
    });

    it('still reports a conjugate of a port definition that is not declared', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    port def P;
    part b { port p : Q::'~Q'; }
}
`);
        expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([
            "Type 'Q::~Q' is not defined in the current document or standard library",
        ]);
    });

    it('does not report a connection between a port and the conjugate of its type', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    port def P { in x : ScalarValues::Real; }
    part a { port p : P; }
    part b { port q : ~P; }
    part c {
        port p1 : P;
        port q1 : ~P;
        connect p1 to q1;
    }
}
`);
        expect(diags.filter(d => d.code === 'incompatible-port-types')).toEqual([]);
    });

    it('does not report a connection between a port and the long-form conjugate of its type', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    port def P { in x : ScalarValues::Real; }
    part c {
        port p1 : P;
        port q1 : P::'~P';
        connect p1 to q1;
    }
}
`);
        expect(diags.filter(d => d.code === 'incompatible-port-types')).toEqual([]);
    });

    it('still reports a connection between ports of two different port definitions, one conjugated', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    port def P { in x : ScalarValues::Real; }
    port def Q { in y : ScalarValues::Real; }
    part c {
        port p1 : P;
        port q1 : ~Q;
        connect p1 to q1;
    }
}
`);
        expect(diags.filter(d => d.code === 'incompatible-port-types')).toHaveLength(1);
    });

    it('does not report a connection with an end typed by a conjugate of a part definition, which is reported as unresolved', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    port def P { in x : ScalarValues::Real; }
    part def Pt;
    part c {
        port p1 : P;
        port r1 : ~Pt;
        connect p1 to r1;
    }
}
`);
        expect(diags.filter(d => d.code === 'incompatible-port-types')).toEqual([]);
        expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([
            "Type 'Pt::~Pt' is not defined in the current document or standard library: 'Pt' is not a port definition",
        ]);
    });

    it('checks each typing of a usage, whichever order a valid conjugated typing and a non-port definition are written in (SysML 8.3.12.3)', async () => {
        for (const typings of [
            "P::'~P', Bad::'~Bad'", "Bad::'~Bad', P::'~P'",
            '~P, ~Bad', '~Bad, ~P',
            "P::'~P', ~Bad", "~Bad, P::'~P'",
            "~P, Bad::'~Bad'", "Bad::'~Bad', ~P",
        ]) {
            const diags = await getSemanticDiagnostics(`
package Demo {
    port def P;
    part def Bad;
    port p : ${typings};
}
`);
            expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message), typings).toEqual([
                "Type 'Bad::~Bad' is not defined in the current document or standard library: 'Bad' is not a port definition",
            ]);
        }
    });

    it('checks each typing of a usage by its own global qualifier, not by its normalised name (KerML 7.2.5.1, SysML 8.3.12.3)', async () => {
        // `~$::P` is the conjugate of the global port definition, `~P` that of the part definition `Local::P`: both read `P::~P`.
        for (const typings of [
            '~$::P, ~P', '~P, ~$::P', "$::P::'~P', P::'~P'", "P::'~P', $::P::'~P'",
            "~$::P, P::'~P'", "P::'~P', ~$::P",
        ]) {
            const diags = await getSemanticDiagnostics(`
port def P;
package Local {
    part def P;
    port p : ${typings};
}
`);
            expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message), typings).toEqual([
                "Type 'P::~P' is not defined in the current document or standard library: 'P' is not a port definition",
            ]);
        }
    });

    it('resolves a conjugated typing through qualified and global names of nested packages, for the port definition itself only (KerML 7.2.5.1, 8.2.3.5.1, SysML 8.3.12.3)', async () => {
        // `Demo::P` is a port definition and `Demo::Local::P`, `Demo::Local::Inner::P` are part definitions, then the other way round.
        const unresolved = (name: string) => `Type '${name}::~P' is not defined in the current document or standard library: '${name}' is not a port definition`;
        const cases: Array<[string, string, string[]]> = [
            ['port def P;', '~Demo::P', []],
            ['port def P;', "$::Demo::P::'~P'", []],
            ['port def P;', '~$::Demo::P', []],
            ['port def P;', '~Local::P', [unresolved('Local::P')]],
            ['port def P;', '~Inner::P', [unresolved('Inner::P')]],
            ['port def P;', '~$::Demo::Local::P', [unresolved('Demo::Local::P')]],
            ['port def P;', '~$::Demo::P, ~P', [unresolved('P')]],
            ['port def P;', '~P, ~$::Demo::P', [unresolved('P')]],
            ['part def P;', '~Local::P', []],
            ['part def P;', '~$::Demo::Local::P', []],
            ['part def P;', '~Demo::P', [unresolved('Demo::P')]],
            ['part def P;', '~$::Demo::P', [unresolved('Demo::P')]],
            ['part def P;', '~P', [unresolved('P')]],
            ['part def P;', '~Local::P, ~Demo::P', [unresolved('Demo::P')]],
            ['part def P;', '~Demo::P, ~Local::P', [unresolved('Demo::P')]],
        ];
        for (const [demoP, typings, expected] of cases) {
            // The port definition is `Demo::P` in the first half of the cases, `Demo::Local::P` in the second.
            const portInLocal = demoP === 'part def P;';
            const text = `
package Demo {
    ${demoP}
    package Local {
        ${portInLocal ? 'port def P;' : 'part def P;'}
        package Inner {
            part def P;
            port p : ${typings};
        }
    }
}
`;
            const diags = await getSemanticDiagnostics(text);
            expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message), `${demoP} ${typings}`).toEqual(expected);
        }
    });

    it('reports an unresolved typing of a usage of every kind, written first or last, and for a typing written as a definition', async () => {
        const kinds: Array<[string, string]> = [
            ['part', 'part def'], ['item', 'item def'], ['attribute', 'attribute def'], ['port', 'port def'],
            ['action', 'action def'], ['state', 'state def'], ['constraint', 'constraint def'],
            ['requirement', 'requirement def'], ['calc', 'calc def'], ['connection', 'connection def'],
            ['interface', 'interface def'], ['occurrence', 'occurrence def'], ['allocation', 'allocation def'],
            ['view', 'view def'], ['case', 'case def'], ['analysis', 'analysis case def'], ['use case', 'use case def'],
            ['ref part', 'part def'], ['abstract part', 'part def'],
        ];
        for (const [usage, definition] of kinds) {
            for (const typings of ['Ok, Missing', 'Missing, Ok', 'Ok, Missing, Ok']) {
                const diags = await getSemanticDiagnostics(`
package Demo {
    ${definition} Ok;
    ${usage} a : ${typings};
    ${usage} b defined by ${typings};
}
`);
                expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message), `${usage} : ${typings}`).toEqual([
                    "Type 'Missing' is not defined in the current document or standard library",
                    "Type 'Missing' is not defined in the current document or standard library",
                ]);
            }
        }
    });

    it('reports an unresolved typing of a KerML feature of every kind, written first or last, and an unresolved specialization of a classifier', () => {
        const kinds: Array<[string, string]> = [
            ['feature', 'class'], ['step', 'behavior'], ['expr', 'function'], ['connector', 'assoc'],
            ['abstract feature', 'class'], ['readonly feature', 'class'], ['in feature', 'class'],
        ];
        for (const [feature, classifier] of kinds) {
            for (const typings of ['Ok, Missing', 'Missing, Ok', 'Ok, Missing, Ok']) {
                expect(semanticOf({ 'k.kerml': `package K { ${classifier} Ok; ${feature} a : ${typings}; ${feature} b typed by ${typings}; }` }, 'k.kerml', 'unresolved-type'), `${feature} : ${typings}`).toEqual([
                    "Type 'Missing' is not defined in the current document or standard library",
                    "Type 'Missing' is not defined in the current document or standard library",
                ]);
            }
        }
        for (const specializations of ['Ok, Missing', 'Missing, Ok']) {
            expect(semanticOf({ 'k.kerml': `package K { class Ok; class C specializes ${specializations}; }` }, 'k.kerml', 'unresolved-type'), specializations).toEqual([
                "Type 'Missing' is not defined in the current document or standard library",
            ]);
        }
    });

    it('reports every unresolved typing of a usage, a plain one next to a conjugated one included', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    port def P;
    part def Ok;
    part a : Ok, Missing;
    port b : Missing, ~P;
    port c : ~P, Nope::Gone;
    port d : ~P, ~Ok, Missing;
}
`);
        expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([
            "Type 'Missing' is not defined in the current document or standard library",
            "Type 'Missing' is not defined in the current document or standard library",
            "Type 'Nope::Gone' is not defined in the current document or standard library",
            "Type 'Ok::~Ok' is not defined in the current document or standard library: 'Ok' is not a port definition",
            "Type 'Missing' is not defined in the current document or standard library",
        ]);
    });

    it('does not name a package as not a port definition for a conjugate of a name it does not end with', async () => {
        const diags = await getSemanticDiagnostics(`
package Pkg {
    part def Foo;
}
package Demo {
    part c { port p : Pkg::'~Foo'; }
}
`);
        expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([
            "Type 'Pkg::~Foo' is not defined in the current document or standard library",
        ]);
    });

    it('reports no unresolved type for a conjugated typing through an alias for a port definition (SysML 8.2.2.12 Note 2)', async () => {
        const diags = await getSemanticDiagnostics(`
package T {
    port def P;
    alias A for P;
    port direct : ~P;
    port aliasPort : ~A;
    port qualified : A::'~A';
}
`);
        expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
    });

    it('still reports a conjugated typing through an alias for a part definition as not a port definition', async () => {
        const diags = await getSemanticDiagnostics(`
package T {
    part def Pt;
    alias AP for Pt;
    part u : ~AP;
}
`);
        expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([
            "Type 'AP::~AP' is not defined in the current document or standard library: 'AP' is not a port definition",
        ]);
    });

    it('reports a conjugated typing of an ambiguous port definition, or of an alias for one, as ambiguous, in either import order (SysML 7.5.3)', async () => {
        for (const [first, second] of [['A1', 'A2'], ['A2', 'A1']]) {
            const diags = await getSemanticDiagnostics(`
package A1 { port def P; }
package A2 { port def P; }
package Amb {
    public import ${first}::*;
    public import ${second}::*;
    alias A for P;
    port direct : ~P;
    port aliasPort : ~A;
}
`);
            expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([
                "Type 'P::~P' is ambiguous: 'P' names more than one element in scope",
                "Type 'A::~A' is ambiguous: 'A' names more than one element in scope",
            ]);
        }
    });

    it('names the qualified port definition of a conjugate that is not one', async () => {
        const diags = await getSemanticDiagnostics(`
package Pkg {
    part def Foo;
}
package Demo {
    part c { port p : Pkg::Foo::'~Foo'; }
}
`);
        expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([
            "Type 'Pkg::Foo::~Foo' is not defined in the current document or standard library: 'Pkg::Foo' is not a port definition",
        ]);
    });

    it('reports no error for a typing named \'~P\' that is a port definition of that name: a plain typing (SysML 7.2.2)', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    port def '~P' { in x : ScalarValues::Real; }
    part c { port p : '~P'; }
}
`);
        expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
    });

    it('reports a conjugate of an action or item definition in scope', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    action def A { }
    item def I { }
    part a { port p : ~A; port q : ~I; }
}
`);
        expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([
            "Type 'A::~A' is not defined in the current document or standard library: 'A' is not a port definition",
            "Type 'I::~I' is not defined in the current document or standard library: 'I' is not a port definition",
        ]);
    });

    it('still resolves the conjugate of a standard library port definition', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    private import Ports::*;
    part a { port p : ~Port; }
}
`);
        expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
    });

    it('does not report a connection between ports of two port definitions without features', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    port def DiffPort;
    port def AxlePort;
    part c {
        port p1 : DiffPort;
        port q1 : AxlePort;
        connect p1 to q1;
    }
}
`);
        expect(diags.filter(d => d.code === 'incompatible-port-types')).toEqual([]);
    });

    it('does not report a part typed by a name written with a tilde, as only a port usage\'s typing is a conjugate', async () => {
        const diags = await getSemanticDiagnostics(`
package Demo {
    part def '~Q';
    part a : '~Q';
}
`);
        expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
    });
});

describe('names imported inside an element body', () => {
    const bodies = ['interface def', 'action def', 'state def', 'calc def', 'constraint def', 'requirement def', 'use case def', 'verification def', 'view def', 'concern def', 'viewpoint def', 'analysis def',
        'interface', 'action', 'state', 'calc', 'constraint', 'requirement', 'concern', 'viewpoint', 'use case', 'analysis', 'verification', 'view'];

    it.each(bodies)('resolves a member typed by an imported name in a %s', async keyword => {
        const diags = await getSemanticDiagnostics(`package Lib { part def Engine; }\npackage U { ${keyword} T { private import Lib::Engine; attribute engine : Engine; } }`);
        expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
    });

    it('resolves a name imported in a KerML function and predicate body', async () => {
        for (const keyword of ['function', 'predicate']) {
            const uri = 'file:///imports.kerml';
            const diags = await getSemanticDiagnosticsForUri([{ uri, text: `package Lib { classifier Engine; }\npackage U { ${keyword} T { private import Lib::Engine; feature engine : Engine; } }` }], uri);
            expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
        }
    });

    it('resolves a name imported by an outer element inside its nested elements and packages', async () => {
        const diags = await getSemanticDiagnostics(`package Lib { part def Engine; }
package U {
    action def A {
        private import Lib::Engine;
        action inner { attribute e1 : Engine; }
        part p { attribute e2 : Engine; }
        package Q { part def R { attribute e3 : Engine; } }
    }
}`);
        expect(diags.filter(d => d.code === 'unresolved-type')).toEqual([]);
    });

    it.each(['action def', 'state def', 'calc def', 'requirement def', 'view def'])('makes a name publicly imported in a %s visible through that element, a private import not', async keyword => {
        const run = async (visibility: string) => (await getSemanticDiagnostics(`package Lib { part def Engine; }
package U {
    ${keyword} A { ${visibility} import Lib::Engine; }
    package Via { private import U::A::*; attribute viaWildcard : Engine; }
    attribute viaPath : U::A::Engine;
}`)).filter(d => d.code === 'unresolved-type').map(d => d.data?.typeName).sort();
        expect(await run('public')).toEqual([]);
        expect(await run('private')).toEqual(['Engine', 'U::A::Engine']);
    });

    it.each([
        ['public', []],
        ['protected', ['outside']],
        ['private', ['inherited', 'outside']],
    ])('makes a %s import of an action definition visible to its own members, its specialization and the outside as the visibility says', async (visibility, unresolved) => {
        const diags = await getSemanticDiagnostics(`package Lib { part def Engine; }
package U {
    action def A { ${visibility} import Lib::Engine; attribute own : Engine; }
    action def B :> A { attribute inherited : Engine; }
    attribute outside : U::A::Engine;
}`);
        expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.data?.elementName).sort()).toEqual(unresolved);
    });

    it('does not leak an import of a nested element or package up into the elements around it', async () => {
        const diags = await getSemanticDiagnostics(`package Lib { part def Engine; }
package U {
    action def A {
        action inner { private import Lib::Engine; attribute ok1 : Engine; }
        package Q { private import Lib::Engine; part def R { attribute ok2 : Engine; } }
        attribute outerA : Engine;
        part outerP { attribute outerB : Engine; }
    }
    attribute outside : Engine;
}`);
        expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.data?.elementName).sort()).toEqual(['outerA', 'outerB', 'outside']);
    });

    it('does not leak an import outside the element that owns it', async () => {
        const diags = await getSemanticDiagnostics('package Lib { part def Engine; }\npackage U { action def A { private import Lib::Engine; }\n action def B { attribute engine : Engine; } }');
        expect(diags.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([expect.stringContaining("'Engine'")]);
    });
});

describe('name clashes between conforming kinds (KerML 8.3.2.4.3, 8.3.2.4.5)', () => {
    // Two members of one namespace with a common name are indistinguishable when one's kind conforms
    // to the other's (SysML 8.3.11.3 `PartUsage` specializes `ItemUsage`; 8.3.11.2 `PartDefinition`
    // specializes `ItemDefinition`). Each such declaration gets one `ambiguous-namespace-name` error per
    // name it clashes on.
    const clashesOf = async (text: string) => {
        const diags = await getSemanticDiagnostics(text);
        return {
            ambiguous: diags.filter(d => d.code === 'ambiguous-namespace-name'),
        };
    };

    const indistinguishable: string[] = [
        'package Q { part g; item g; }',
        'package Q { action w; state w; }',
        'package Q { calc c; action c; }',
        'package Q { occurrence o; part o; }',
        'package Q { part def D; item def D; }',
        'package Q { part def F; part def F; }',
        'package Q { part k; part k; }',
        'package Q { part <h> x; item <h> y; }',
    ];
    for (const text of indistinguishable) {
        it(`reports each declaration of an indistinguishable pair as an ambiguous name: ${text}`, async () => {
            const { ambiguous } = await clashesOf(text);
            expect(ambiguous).toHaveLength(2);
        });
    }

    const distinguishable: string[] = [
        'package Q { part def E; attribute def E; }',
        'package Q { part def M; part m; }',
        'package Q { package A; part def A; }',
        'package Q { port def S; part def S; }',
    ];
    for (const text of distinguishable) {
        it(`reports no clash for a distinguishable pair: ${text}`, async () => {
            const { ambiguous } = await clashesOf(text);
            expect(ambiguous).toEqual([]);
        });
    }

    // A connection definition is a part definition (SysML 8.3.13.3); an interface and an allocation
    // definition are connection definitions (SysML 8.3.14.2, 8.3.15.2), so each conforms to a part definition.
    // Every kind in the table that reaches `PartDefinition` or `PartUsage`, one test each.
    const inheritedPartDeclarations: string[] = [
        'package P { connection def X; part def X; }',
        'package P { interface def X; part def X; }',
        'package P { allocation def X; part def X; }',
        'package P { view def X; part def X; }',
        'package P { rendering def X; part def X; }',
        'package P { part X; connection X; }',
        'package P { part X; interface X; }',
        'package P { part X; allocation X; }',
        'package P { part X; view X; }',
        'package P { part X; rendering X; }',
        'package P { requirement def Requirement1 { part X; actor X; } }',
        'package P { requirement def Requirement2 { part X; stakeholder X; } }',
    ];
    it.each(inheritedPartDeclarations)('reports each declaration of a pair whose kind inherits from a part kind: %s', async (text) => {
        // The text is one line: each declaration's name is at the column of its `X`.
        const { ambiguous } = await clashesOf(text);
        const columns = [...text.matchAll(/\bX\b/g)].map(m => [0, m.index]);
        expect(ambiguous.map(d => [d.range.start.line, d.range.start.character])).toEqual(columns);
    });

    it('types a part by the one part definition among a name\'s types, a connection definition included', async () => {
        // The connection definition is the only part definition named X (SysML 8.3.11.3 typing by a part usage).
        const dm = new DocumentManager();
        const uri = 'file:///c/typing.sysml';
        dm.parse(TextDocument.create(uri, 'sysml', 1, 'package P { connection def X; attribute def X; part y : X; }\n'));
        const relationships = new SysMLModelProvider(dm).getModel(uri, 1, ['relationships']).relationships as { type: string; targetId?: string }[];
        const typings = relationships.filter(r => r.type === 'typing');
        expect(typings).toHaveLength(1);
        expect(typings[0].targetId).toBeDefined();
    });

    it('reports no clash for a connection definition and an attribute definition of one name, and types a part by the connection definition', async () => {
        // The attribute definition is not a part definition, so the typing filter (SysML 8.3.11.3) drops it.
        const text = 'package P { connection def X; attribute def X; part y : X; }';
        const { ambiguous } = await clashesOf(text);
        expect(ambiguous).toEqual([]);

        const dm = new DocumentManager();
        const uri = 'file:///c/maintainer.sysml';
        dm.parse(TextDocument.create(uri, 'sysml', 1, `${text}\n`));
        const model = new SysMLModelProvider(dm).getModel(uri, 1, ['elements', 'relationships']);
        type Node = { name: string; type: string; symbolId: string; children: Node[] };
        const flatten = (nodes: Node[]): Node[] => nodes.flatMap(n => [n, ...flatten(n.children)]);
        const elements = flatten(model.elements as unknown as Node[]);
        const connectionId = elements.find(e => e.name === 'X' && e.type === 'connection def')?.symbolId;
        const yId = elements.find(e => e.name === 'y')?.symbolId;
        const typings = (model.relationships as { type: string; sourceId?: string; targetId?: string }[])
            .filter(r => r.type === 'typing' && r.sourceId === yId);
        expect(typings.map(r => r.targetId)).toEqual([connectionId]);
    });

    // Distinguishable declarations sharing a name are not an error, but the user is warned of the shared name (KerML 8.3.2.4.3).
    const duplicatesOf = async (text: string) => {
        const diags = await getSemanticDiagnostics(text);
        return diags.filter(d => d.code === 'duplicate-definition');
    };

    it('warns each of two distinguishable declarations of one name, as a duplicate definition', async () => {
        const duplicates = await duplicatesOf('package P { part def X; attribute def X; }');
        expect(duplicates).toHaveLength(2);
        expect(duplicates.every(d => d.severity === 2)).toBe(true);
    });

    it('warns each distinguishable declaration of a name a connection definition and an attribute definition share', async () => {
        const duplicates = await duplicatesOf('package P { connection def X; attribute def X; part y : X; }');
        expect(duplicates).toHaveLength(2);
    });

    it('does not warn of a duplicate for the two definitions that are ambiguous, but warns the attribute definition sharing their name', async () => {
        const text = 'package P { part def X; part def X; attribute def X; }';
        const { ambiguous } = await clashesOf(text);
        expect(ambiguous).toHaveLength(2);
        // The text is one line: the attribute definition's `X` is its last one.
        const duplicates = await duplicatesOf(text);
        expect(duplicates.map(d => [d.range.start.line, d.range.start.character])).toEqual([[0, text.lastIndexOf('X')]]);
    });

    it('names in each ambiguity only the declarations it clashes with, the parts apart from the attributes', async () => {
        // The two part definitions clash with each other, the two attribute definitions with each other; a part and an attribute do not clash.
        const text = 'package P { part def X; part def X; attribute def X; attribute def X; }';
        const { ambiguous } = await clashesOf(text);
        expect(ambiguous.map(d => d.message).sort()).toEqual([
            "Ambiguous name 'X': also declared as attribute def in this document (line 1).",
            "Ambiguous name 'X': also declared as attribute def in this document (line 1).",
            "Ambiguous name 'X': also declared as part def in this document (line 1).",
            "Ambiguous name 'X': also declared as part def in this document (line 1).",
        ]);
        expect(await duplicatesOf(text)).toEqual([]);
    });

    it('warns each of a package and a definition sharing a name, as a duplicate definition', async () => {
        expect(await duplicatesOf('package X; part def X;')).toHaveLength(2);
    });

    it('lists the names a declaration clashes on in its data, a short name included', async () => {
        const { ambiguous } = await clashesOf('package P { part def <A> X1; part def <A> Y1; }');
        expect(ambiguous.map(d => d.data.clashNames)).toEqual([['A'], ['A']]);
    });

    it('reports a classifier of a KerML document and a part definition of a SysML document, one name in one package, in both', async () => {
        // A part definition is a classifier: it specializes `ItemDefinition`, a `Structure`, a `Class` (SysML 8.3.11.2, 8.3.10.2; KerML 8.3.4.3).
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///ws/a.kerml', 'kerml', 1, 'package P {\n    classifier A;\n}\n'));
        dm.parse(TextDocument.create('file:///ws/b.sysml', 'sysml', 1, 'package P {\n    part def A;\n}\n'));
        const ambiguous = (uri: string) => new SemanticValidator(dm).validate(uri).filter(d => d.code === 'ambiguous-namespace-name');
        expect(ambiguous('file:///ws/a.kerml').map(d => d.message)).toEqual([
            "Ambiguous name 'A': also declared as part def in document b.sysml (line 2).",
        ]);
        expect(ambiguous('file:///ws/b.sysml').map(d => d.message)).toEqual([
            "Ambiguous name 'A': also declared as classifier in document a.kerml (line 2).",
        ]);
    });

    it('reports a feature of a KerML document and a part of a SysML document, one name in one package, in both (a usage is a feature, SysML 8.3.6.4)', () => {
        // A usage's general class is `Feature` through `OccurrenceUsage`, `ItemUsage` and `PartUsage` (SysML 8.3.9.4, 8.3.10.3, 8.3.11.3).
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///ws/a.kerml', 'kerml', 1, 'package MK {\n    feature g;\n}\n'));
        dm.parse(TextDocument.create('file:///ws/b.sysml', 'sysml', 1, 'package MK {\n    part g;\n}\n'));
        const ambiguous = (uri: string) => new SemanticValidator(dm).validate(uri).filter(d => d.code === 'ambiguous-namespace-name');
        expect(ambiguous('file:///ws/a.kerml').map(d => d.message)).toEqual([
            "Ambiguous name 'g': also declared as part in document b.sysml (line 2).",
        ]);
        expect(ambiguous('file:///ws/b.sysml').map(d => d.message)).toEqual([
            "Ambiguous name 'g': also declared as feature in document a.kerml (line 2).",
        ]);
    });

    // KerML pairs in one KerML document: one kind conforms to the other, so each declaration is an ambiguous name (KerML 8.3.2.4.3).
    const kermlPairs: [string, string][] = [
        ['class X;', 'struct X;'],       // a Structure is a Class (KerML 8.3.4.3.2)
        ['classifier X;', 'class X;'],   // a Class is a Classifier (KerML 8.3.4.2.2)
        ['feature X;', 'step X;'],       // a Step is a Feature (KerML 8.3.4.6.3)
    ];
    it.each(kermlPairs)('reports each declaration of a KerML pair whose kinds conform: %s / %s', (first, second) => {
        const dm = new DocumentManager();
        const uri = 'file:///ws/pairs.kerml';
        dm.parse(TextDocument.create(uri, 'kerml', 1, `package P {\n    ${first}\n    ${second}\n}\n`));
        const ambiguous = new SemanticValidator(dm).validate(uri).filter(d => d.code === 'ambiguous-namespace-name');
        expect(ambiguous).toHaveLength(2);
    });

    it('reports a class of a KerML document and a part definition of a SysML document, one name in one package, in both (a part definition is a class, KerML 8.3.4.3.2)', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///ws/a.kerml', 'kerml', 1, 'package P {\n    class A;\n}\n'));
        dm.parse(TextDocument.create('file:///ws/b.sysml', 'sysml', 1, 'package P {\n    part def A;\n}\n'));
        const ambiguous = (uri: string) => new SemanticValidator(dm).validate(uri).filter(d => d.code === 'ambiguous-namespace-name');
        expect(ambiguous('file:///ws/a.kerml').map(d => d.message)).toEqual([
            "Ambiguous name 'A': also declared as part def in document b.sysml (line 2).",
        ]);
        expect(ambiguous('file:///ws/b.sysml').map(d => d.message)).toEqual([
            "Ambiguous name 'A': also declared as class in document a.kerml (line 2).",
        ]);
    });

    it('reports a classifier of a KerML document and an attribute definition of a SysML document, one name in one package, in both (an attribute definition is a classifier, KerML 8.3.4.1.2)', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///ws/a.kerml', 'kerml', 1, 'package P {\n    classifier A;\n}\n'));
        dm.parse(TextDocument.create('file:///ws/b.sysml', 'sysml', 1, 'package P {\n    attribute def A;\n}\n'));
        const ambiguous = (uri: string) => new SemanticValidator(dm).validate(uri).filter(d => d.code === 'ambiguous-namespace-name');
        expect(ambiguous('file:///ws/a.kerml').map(d => d.message)).toEqual([
            "Ambiguous name 'A': also declared as attribute def in document b.sysml (line 2).",
        ]);
        expect(ambiguous('file:///ws/b.sysml').map(d => d.message)).toEqual([
            "Ambiguous name 'A': also declared as classifier in document a.kerml (line 2).",
        ]);
    });

    // Each usage kind's general classes reach `Feature` (SysML 8.3.6.4 `Usage`, 8.3.9.4, 8.3.6.3), and a connection usage is a connector (8.3.13.5, 8.3.13.4).
    const usageAndFeature: [string, string, string, string][] = [
        ['attribute g;', 'attribute', 'feature g;', 'feature'],
        ['occurrence g;', 'occurrence', 'feature g;', 'feature'],
        ['ref g;', 'ref', 'feature g;', 'feature'],
        ['connection g;', 'connection', 'connector g;', 'connector'],
    ];
    for (const [sysmlDecl, sysmlKeyword, kermlDecl, kermlKeyword] of usageAndFeature) {
        it(`reports a ${sysmlKeyword} of a SysML document and a ${kermlKeyword} of a KerML document, one name in one package, in both: ${sysmlDecl} / ${kermlDecl}`, () => {
            const dm = new DocumentManager();
            dm.parse(TextDocument.create('file:///ws/a.kerml', 'kerml', 1, `package MK {\n    ${kermlDecl}\n}\n`));
            dm.parse(TextDocument.create('file:///ws/b.sysml', 'sysml', 1, `package MK {\n    ${sysmlDecl}\n}\n`));
            const ambiguous = (uri: string) => new SemanticValidator(dm).validate(uri).filter(d => d.code === 'ambiguous-namespace-name');
            expect(ambiguous('file:///ws/a.kerml').map(d => d.message)).toEqual([
                `Ambiguous name 'g': also declared as ${sysmlKeyword} in document b.sysml (line 2).`,
            ]);
            expect(ambiguous('file:///ws/b.sysml').map(d => d.message)).toEqual([
                `Ambiguous name 'g': also declared as ${kermlKeyword} in document a.kerml (line 2).`,
            ]);
        });
    }

    // A control node is an action usage (SysML 8.3.17.6), so it clashes with an action of its name in one action body.
    for (const node of ['fork g;', 'join g;', 'merge g;', 'decide g;']) {
        it(`reports a control node and an action of one name in one action body: ${node}`, async () => {
            const { ambiguous } = await clashesOf(`package Q { action def A { action g; ${node} } }`);
            expect(ambiguous).toHaveLength(2);
        });
    }

    // A part usage's type is narrowed to the part definitions among the types of its name (SysML 8.3.11.3: a part usage's
    // item definitions include a part definition), so the typing resolves and no type is unresolved.
    it('resolves a part typed by a name of a part definition and an attribute definition, with no unresolved type', async () => {
        const { semantic } = checksOf('sysml', 'package Q { part def E; attribute def E; part y : E; }');
        expect(semantic('unresolved-type')).toEqual([]);
    });

    it('reports a clash, and no ambiguous type, when the two types are indistinguishable', async () => {
        const diags = await getSemanticDiagnostics('package Q { part def E; part def E; part y : E; }');
        expect(diags.filter(d => d.code === 'ambiguous-namespace-name')).toHaveLength(2);
    });

    it('reports a clash in a document when a document declaring the same name is added, and stops when it is removed', () => {
        // The validator is kept across the steps, so a clash found in one step can't linger into the next.
        const dm = new DocumentManager();
        const validator = new SemanticValidator(dm);
        const uriA = 'file:///ws/a.sysml';
        const uriB = 'file:///ws/b.sysml';
        const ambiguousInA = () => validator.validate(uriA).filter(d => d.code === 'ambiguous-namespace-name').map(d => d.message);
        dm.parse(TextDocument.create(uriA, 'sysml', 1, 'package P {\n    part def A;\n}\n'));
        expect(ambiguousInA()).toEqual([]);

        dm.parse(TextDocument.create(uriB, 'sysml', 1, 'package P {\n    part def A;\n}\n'));
        expect(ambiguousInA()).toEqual(["Ambiguous name 'A': also declared as part def in document b.sysml (line 2)."]);

        dm.remove(uriB);
        expect(ambiguousInA()).toEqual([]);

        dm.parse(TextDocument.create(uriB, 'sysml', 1, 'package P {\n    part def A;\n}\n'));
        expect(ambiguousInA()).toEqual(["Ambiguous name 'A': also declared as part def in document b.sysml (line 2)."]);
    });
});
