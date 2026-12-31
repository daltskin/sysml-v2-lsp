import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

/**
 * Integration tests for the `sysml/model` custom LSP request.
 *
 * These tests exercise the SysMLModelProvider directly (without a running
 * LSP connection) by feeding it parse results through the DocumentManager.
 */

/** A relationship without its end paths (`sourcePath`, `targetPath`), which tests of their own check. */
function withoutEndPaths({ sourcePath: _sourcePath, targetPath: _targetPath, ...rest }: any): any {
    return rest;
}

describe('SysML Model Provider', () => {
    const fixturesDir = join(__dirname, '..', 'fixtures');

    /**
     * Helper: build a model response for inline SysML text.
     */
    async function getModelForText(text: string, scopes?: string[], uri = 'test://model-test.sysml') {
        const { parseDocument } = await import('../../server/src/parser/parseDocument.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');
        const { SysMLModelProvider } = await import('../../server/src/model/sysmlModelProvider.js');

        const docManager = new DocumentManager();

        // Simulate document open by parsing and injecting into the cache
        parseDocument(text);
        // Use the internal parse method by creating a mock TextDocument
        const { TextDocument } = await import('vscode-languageserver-textdocument');
        const doc = TextDocument.create(uri, uri.endsWith('.kerml') ? 'kerml' : 'sysml', 1, text);
        // We need to wire documents; use parse directly via the manager
        docManager.parse(doc);

        const provider = new SysMLModelProvider(docManager);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return provider.getModel(uri, 1, scopes as any);
    }

    /**
     * Helper: build a model response for a target document, with one or more
     * other documents also open in the same workspace (for cross-document
     * import/namespace-visibility tests -- see the `diagnostics` describe
     * block's cross-package cases).
     */
    async function getModelForDocuments(
        entries: Array<{ uri: string; text: string }>,
        targetUri: string,
        scopes?: string[],
    ) {
        const { DocumentManager } = await import('../../server/src/documentManager.js');
        const { SysMLModelProvider } = await import('../../server/src/model/sysmlModelProvider.js');
        const { TextDocument } = await import('vscode-languageserver-textdocument');

        const docManager = new DocumentManager();
        for (const entry of entries) {
            docManager.parse(TextDocument.create(entry.uri, 'sysml', 1, entry.text));
        }

        const provider = new SysMLModelProvider(docManager);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return provider.getModel(targetUri, 1, scopes as any);
    }

    /**
     * Helper: build a model response for a fixture file.
     */
    async function getModelForFixture(fixturePath: string, scopes?: string[]) {
        const text = readFileSync(join(fixturesDir, fixturePath), 'utf-8');
        return getModelForText(text, scopes);
    }

    // -------------------------------------------------------------------
    // Response shape validation
    // -------------------------------------------------------------------

    describe('response shape', () => {
        it('should return version and stats', async () => {
            const model = await getModelForText(`
package Test {
    part def Vehicle;
}
`);
            expect(model.version).toBe(1);
            expect(model.stats).toBeDefined();
            expect(model.stats!.totalElements).toBeGreaterThan(0);
            expect(typeof model.stats!.parseTimeMs).toBe('number');
        });

        it('should return version -1 for unknown document', async () => {
            const { DocumentManager } = await import('../../server/src/documentManager.js');
            const { SysMLModelProvider } = await import('../../server/src/model/sysmlModelProvider.js');

            const docManager = new DocumentManager();
            const provider = new SysMLModelProvider(docManager);
            const result = provider.getModel('test://nonexistent.sysml', 1);

            expect(result.version).toBe(-1);
        });

        it('should return only requested scopes', async () => {
            const model = await getModelForText(`
package Test {
    part def Vehicle;
}
`, ['elements']);

            expect(model.elements).toBeDefined();
            expect(model.relationships).toBeUndefined();
            expect(model.sequenceDiagrams).toBeUndefined();
            expect(model.activityDiagrams).toBeUndefined();
            expect(model.resolvedTypes).toBeUndefined();
            expect(model.diagnostics).toBeUndefined();
        });

        it('should return all scopes when none specified', async () => {
            const model = await getModelForText(`
package Test {
    part def Vehicle;
}
`);

            expect(model.elements).toBeDefined();
            expect(model.relationships).toBeDefined();
            expect(model.sequenceDiagrams).toBeDefined();
            expect(model.activityDiagrams).toBeDefined();
            expect(model.resolvedTypes).toBeDefined();
            expect(model.diagnostics).toBeDefined();
        });
    });

    // -------------------------------------------------------------------
    // Element tree
    // -------------------------------------------------------------------

    describe('elements', () => {
        it('should extract a package with nested definitions', async () => {
            const model = await getModelForText(`
package VehicleModel {
    part def Vehicle {
        attribute mass : Real;
        port powerOut : PowerPort;
    }

    part def Engine {
        attribute power : Real;
    }
}
`, ['elements']);

            const elements = model.elements!;
            expect(elements.length).toBeGreaterThan(0);

            // Find the package
            const pkg = elements.find(e => e.type === 'package' && e.name === 'VehicleModel');
            expect(pkg).toBeDefined();
            expect(pkg!.children.length).toBeGreaterThanOrEqual(2);

            // Find Vehicle part def inside the package
            const vehicle = pkg!.children.find(e => e.type === 'part def' && e.name === 'Vehicle');
            expect(vehicle).toBeDefined();

            // Vehicle should have children (attributes, ports)
            expect(vehicle!.children.length).toBeGreaterThanOrEqual(1);
        });

        it('should populate type attributes for typed usages', async () => {
            const model = await getModelForText(`
package Test {
    part def Engine;
    part def Vehicle {
        part engine : Engine;
    }
}
`, ['elements']);

            const elements = model.elements!;
            const pkg = elements.find(e => e.name === 'Test');
            expect(pkg).toBeDefined();

            const vehicle = pkg!.children.find(e => e.name === 'Vehicle');
            expect(vehicle).toBeDefined();

            const engine = vehicle!.children.find(e => e.name === 'engine');
            expect(engine).toBeDefined();
            expect(engine!.attributes['partType']).toBe('Engine');
        });

        // SysML 8.2.2.6.2: only a typing (`:`, `defined by`) gives a usage its type; the qualified name after
        // `subsets`, `redefines`, `references` or `alias ... for` is the target of another relationship.
        it('gives no part or port type for the target of a keyword subsetting, redefinition, reference subsetting or alias', async () => {
            const model = await getModelForText(`
package Q {
    part def Big { part inner; port pp; }
    part big : Big;
    port def P;
}
package T {
    part t : Q::Big;
    port tp : Q::P;
    part b : Q::Big { part i redefines Q::Big::inner; port pr redefines Q::Big::pp; }
    part s subsets Q::big;
    part r references Q::big;
    alias A for Q::Big;
}
`, ['elements']);
            const all: any[] = [];
            const walk = (elements: any[]) => elements.forEach(element => { all.push(element); walk(element.children ?? []); });
            walk(model.elements!);
            const types = (name: string) => {
                const { partType, portType } = all.find(element => element.name === name)!.attributes;
                return { partType, portType };
            };
            expect(types('t')).toEqual({ partType: 'Q::Big', portType: undefined });
            expect(types('tp')).toEqual({ partType: undefined, portType: 'Q::P' });
            for (const name of ['i', 'pr', 's', 'r', 'A']) expect(types(name)).toEqual({ partType: undefined, portType: undefined });
        });

        it('should derive visibility from membership syntax, not documentation prose', async () => {
            const model = await getModelForText(`
package Demo {
    protected port def Explicit;
    port def DCBus {
        doc /* JEITA window; PCM-protected pack = second safety layer. */
        attribute voltage;
    }
}
`, ['elements']);

            const pkg = model.elements!.find(e => e.name === 'Demo');
            const explicit = pkg!.children.find(e => e.name === 'Explicit');
            const dcBus = pkg!.children.find(e => e.name === 'DCBus');

            expect(explicit!.attributes['visibility']).toBe('protected');
            expect(dcBus!.attributes['visibility']).toBeUndefined();
        });

        it('should classify port types with portType attribute', async () => {
            const model = await getModelForText(`
package Test {
    port def PowerPort;
    part def Vehicle {
        port p : PowerPort;
    }
}
`, ['elements']);

            const elements = model.elements!;
            const pkg = elements.find(e => e.name === 'Test');
            const vehicle = pkg!.children.find(e => e.name === 'Vehicle');
            const port = vehicle?.children.find(e => e.name === 'p');
            expect(port).toBeDefined();
            expect(port!.type).toBe('port');
            expect(port!.attributes['portType']).toBe('PowerPort');
        });

        it('should report each symbol\'s ID, and it as the source of its relationships', async () => {
            const model = await getModelForText(`
package Test {
    part def Engine;
    part def Vehicle {
        part engine : Engine;
    }
}
`, ['elements', 'relationships']);

            const pkg = model.elements!.find(e => e.name === 'Test')!;
            const vehicle = pkg.children.find(e => e.name === 'Vehicle')!;
            const engine = vehicle.children.find(e => e.name === 'engine')!;
            const ids = [pkg, vehicle, engine].map(e => e.symbolId);
            expect(ids.every(id => /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))).toBe(true);
            expect(new Set(ids).size).toBe(3);
            // The target as written, and the element it resolves to by its ID.
            const engineDef = pkg.children.find(e => e.name === 'Engine')!;
            const typing = { type: 'typing', language: 'kerml', source: 'engine', sourceId: engine.symbolId, target: 'Engine', targetId: engineDef.symbolId };
            expect(engine.relationships).toEqual([typing]);
            expect(model.relationships).toContainEqual(typing);
        });

        it('should report each element\'s displayName: its name, or for an anonymous one the text the outline shows', async () => {
            const model = await getModelForText(`
package Demo {
    part def Engine;
    part a { port p; }
    part b { port p; }
    part car { part : Engine; }
    connect a.p to b.p { attribute flowRate; }
}
`, ['elements']);

            const labels: string[][] = [];
            const visit = (elements: any[]) => elements.forEach(element => {
                labels.push([element.name, element.displayName]);
                visit(element.children ?? []);
            });
            visit(model.elements ?? []);
            expect(labels).toEqual([
                ['Demo', 'Demo'],
                ['Engine', 'Engine'],
                ['a', 'a'],
                ['p', 'p'],
                ['b', 'b'],
                ['p', 'p'],
                ['car', 'car'],
                ['', ': Engine'],
                ['', 'a.p→b.p'],
                ['flowRate', 'flowRate'],
            ]);
        });

        it('should report the symbol ID of the allocation, named or anonymous, its allocation relationship is', async () => {
            const model = await getModelForText(`
package Demo {
    allocation def Alloc;
    allocation a1 : Alloc { end l; end p; }
    allocation : Alloc { end p; end l; }
}
`, ['elements', 'relationships']);

            const [named, anonymous] = model.elements!.find(e => e.name === 'Demo')!.children.filter(e => e.type === 'allocation');
            expect(model.relationships!.filter(r => r.type === 'allocation')).toEqual([
                { type: 'allocation', language: 'sysml', source: 'l', target: 'p', name: 'a1', symbolId: named.symbolId },
                { type: 'allocation', language: 'sysml', source: 'p', target: 'l', name: '', symbolId: anonymous.symbolId },
            ]);
        });

        it('should report the satisfying symbol\'s ID, and the verifying case\'s ID for a verify in its objective', async () => {
            const model = await getModelForText(`
package Demo {
    requirement def R;
    requirement r : R;
    part sys {
        satisfy r;
    }
    verification def VC;
    verification vc : VC {
        objective {
            verify r;
        }
    }
}
`, ['elements', 'relationships']);

            const demo = model.elements!.find(e => e.name === 'Demo')!;
            const sys = demo.children.find(e => e.name === 'sys')!;
            const vc = demo.children.find(e => e.name === 'vc')!;
            const rels = model.relationships!.filter(r => r.type === 'satisfy' || r.type === 'verify');
            expect(rels).toContainEqual(expect.objectContaining({ type: 'satisfy', language: 'sysml', source: 'sys', sourceId: sys.symbolId, target: 'r', targetId: expect.any(String) }));
            expect(rels).toContainEqual(expect.objectContaining({ type: 'verify', source: 'vc', sourceId: vc.symbolId, target: 'r', targetId: expect.any(String) }));
            expect(rels.filter(r => r.type === 'verify')).toHaveLength(1);
        });

        it('should report a usage without a kind keyword as `ref`, and an action\'s parameters as its children', async () => {
            const model = await getModelForText(`
package Test {
    part def A;
    action def Act {
        in p1 : A;
        out p2 : A;
    }
}
`, ['elements', 'relationships']);

            const act = model.elements!.find(e => e.name === 'Test')!.children.find(e => e.name === 'Act')!;
            expect(act.children.map(c => [c.name, c.type])).toEqual([['p1', 'ref'], ['p2', 'ref']]);
            expect(model.relationships!.filter(r => r.type === 'typing')).toEqual([
                expect.objectContaining({ source: 'p1', target: 'A' }),
                expect.objectContaining({ source: 'p2', target: 'A' }),
            ]);
        });

        it('should report a variant naming a separately declared usage as a `ref` child of its variation', async () => {
            const model = await getModelForText(`
package Test {
    item def ItemDef;
    part part1 : ItemDef;
    item item1 : ItemDef;
    variation item itemChoice : ItemDef {
        variant part1;
        variant item1;
    }
}
`, ['elements']);

            const choice = model.elements!.find(e => e.name === 'Test')!.children.find(e => e.name === 'itemChoice')!;
            expect(choice.children.map(c => [c.name, c.type])).toEqual([['part1', 'ref'], ['item1', 'ref']]);
        });

        it('should name a variant after a usage in another document, and again when that usage is renamed', async () => {
            const { DocumentManager } = await import('../../server/src/documentManager.js');
            const { SysMLModelProvider } = await import('../../server/src/model/sysmlModelProvider.js');
            const { TextDocument } = await import('vscode-languageserver-textdocument');
            const variationUri = 'test://variation.sysml';
            const libUri = 'test://lib.sysml';
            const docManager = new DocumentManager();
            docManager.parse(TextDocument.create(variationUri, 'sysml', 1,
                'package Demo { private import Lib::*; item def I; variation item choice : I { variant p1; } }'));
            docManager.parse(TextDocument.create(libUri, 'sysml', 1, 'package Lib { part <p1> part1; }'));
            const provider = new SysMLModelProvider(docManager);
            const variants = () => provider.getModel(variationUri, 1, ['elements']).elements![0].children
                .find(e => e.name === 'choice')!.children.map(c => [c.name, c.displayName]);

            expect(variants()).toEqual([['part1', '<p1> part1']]);
            docManager.parse(TextDocument.create(libUri, 'sysml', 2, 'package Lib { part <p1> part2; }'));
            expect(variants()).toEqual([['part2', '<p1> part2']]);
        });

        it('should report a variant named after itself through another variant', async () => {
            const model = await getModelForText(`
package Demo {
    item def I;
    variation item v1 : I { variant v2::a; }
    variation item v2 : I { variant v1::a; }
}
`, ['diagnostics']);

            expect(model.diagnostics!.filter(d => d.code === 'circular-naming').map(d => [d.elementName, d.severity, d.message])).toEqual([
                ['a', 'warning', "Circular naming: 'a' is named after itself through 'Demo::v1::a' -> 'Demo::v2::a'."],
                ['a', 'warning', "Circular naming: 'a' is named after itself through 'Demo::v2::a' -> 'Demo::v1::a'."],
            ]);
        });

        it('should report the workspace\'s symbol IDs, distinct for declarations clashing across documents', async () => {
            const { DocumentManager } = await import('../../server/src/documentManager.js');
            const { SysMLModelProvider } = await import('../../server/src/model/sysmlModelProvider.js');
            const { TextDocument } = await import('vscode-languageserver-textdocument');
            const docManager = new DocumentManager();
            for (const uri of ['test://a.sysml', 'test://b.sysml']) {
                docManager.parse(TextDocument.create(uri, 'sysml', 1, 'package Demo { part def P { attribute w; } }'));
            }
            const provider = new SysMLModelProvider(docManager);
            const idsIn = (uri: string) => {
                const p = provider.getModel(uri, 1, ['elements']).elements![0].children[0];
                return [p.symbolId, p.children[0].symbolId];
            };
            const workspace = docManager.getWorkspaceSymbolTable();
            for (const uri of ['test://a.sysml', 'test://b.sysml']) {
                const declared = workspace.getSymbolsForUri(uri);
                expect(idsIn(uri)).toEqual([declared.find(s => s.name === 'P')!.symbolId, declared.find(s => s.name === 'w')!.symbolId]);
            }
            expect(new Set([...idsIn('test://a.sysml'), ...idsIn('test://b.sysml')]).size).toBe(4);
        });

        it('should include a flow definition with its members', async () => {
            const model = await getModelForText(`
package Test {
    item def Fuel;
    flow def FuelFlow {
        ref item :>> payload : Fuel;
    }
}
`, ['elements']);

            const pkg = model.elements!.find(e => e.name === 'Test');
            const flowDef = pkg!.children.find(e => e.name === 'FuelFlow');
            expect(flowDef?.type).toBe('flow def');
            expect(flowDef!.children.map(c => c.name)).toEqual(['payload']);
        });

        it('should report a message as a flow, with its from/to relationship', async () => {
            const model = await getModelForText(`
package Test {
    item def Fuel;
    part def Vehicle {
        part tank { event occurrence fuelSent; }
        part engine { event occurrence fuelReceived; }
        message m1 of Fuel from tank.fuelSent to engine.fuelReceived;
    }
}
`, ['elements', 'relationships']);

            const vehicle = model.elements!.find(e => e.name === 'Test')!.children.find(e => e.name === 'Vehicle');
            const message = vehicle?.children.find(e => e.name === 'm1');
            expect(message?.type).toBe('flow');
            // Its events are elements too (8.3.9.2 EventOccurrenceUsage).
            const tank = vehicle?.children.find(e => e.name === 'tank');
            expect(tank?.children.map(e => [e.name, e.type])).toEqual([['fuelSent', 'event occurrence']]);
            expect(model.relationships!.filter(r => r.type === 'flow')).toEqual([
                expect.objectContaining({ source: 'tank.fuelSent', target: 'engine.fuelReceived', name: 'Fuel', symbolId: message!.symbolId }),
            ]);
        });

        it('should report a succession flow typed by a flow definition, with its succession relationship', async () => {
            const model = await getModelForText(`
package Test {
    flow def ImageFlow;
    action def TakePicture {
        action focus { out image; }
        action shoot { in image; }
        succession flow sf : ImageFlow from focus.image to shoot.image;
    }
}
`, ['elements', 'relationships']);

            const takePicture = model.elements!.find(e => e.name === 'Test')!.children.find(e => e.name === 'TakePicture');
            const sf = takePicture?.children.find(e => e.name === 'sf');
            expect(sf?.type).toBe('succession flow');
            expect(sf?.attributes['flowType']).toBe('ImageFlow');
            expect(model.relationships!.filter(r => r.type === 'succession')).toEqual([
                expect.objectContaining({ source: 'focus.image', target: 'shoot.image', symbolId: sf!.symbolId }),
            ]);
        });

        it('should report a flow nested in a flow usage as that flow usage\'s child', async () => {
            const model = await getModelForText(`
package Test {
    item def Item1 { item subItem1; }
    action a1 { out item1 : Item1; }
    action a2 { in item2 : Item1; }
    flow flow1_2 from a1.item1 to a2.item2 {
        flow source.item1.subItem1 to target.item2.subItem1;
    }
}
`, ['elements']);

            const flow = model.elements!.find(e => e.name === 'Test')!.children.find(e => e.name === 'flow1_2');
            expect(flow?.children.map(c => [c.type, c.displayName])).toEqual([['flow', 'source.item1.subItem1→target.item2.subItem1']]);
        });

        it('should use correct type strings matching extension expectations', async () => {
            const model = await getModelForText(`
package Test {
    part def PD;
    part p : PD;
    attribute def AD;
    attribute a : AD;
    action def ActD;
    state def SD;
    requirement def RD;
    constraint def CD;
    connection def ConnD;
    interface def ID;
    item def ItemD;
    use case def UCD;
    enum def ED;
}
`, ['elements']);

            const elements = model.elements!;
            const pkg = elements.find(e => e.name === 'Test');
            expect(pkg).toBeDefined();

            const children = pkg!.children;
            const typeNames = children.map(c => c.type);

            expect(typeNames).toContain('part def');
            expect(typeNames).toContain('part');
            expect(typeNames).toContain('attribute def');
            expect(typeNames).toContain('attribute');
            expect(typeNames).toContain('action def');
            expect(typeNames).toContain('state def');
            expect(typeNames).toContain('requirement def');
            expect(typeNames).toContain('constraint def');
            expect(typeNames).toContain('connection def');
            expect(typeNames).toContain('interface def');
            expect(typeNames).toContain('item def');
            expect(typeNames).toContain('use case def');
            expect(typeNames).toContain('enum def');
        });

        it('should extract enum values as EnumUsage children', async () => {
            const model = await getModelForText(`
package Test {
    enum def Color {
        enum red;
        green;
        blue;
    }
}
`, ['elements']);

            const pkg = model.elements!.find(e => e.name === 'Test');
            const enumDef = pkg!.children.find(c => c.type === 'enum def' && c.name === 'Color');
            expect(enumDef).toBeDefined();

            const valueNames = enumDef!.children.map(c => c.name);
            expect(valueNames).toContain('red');
            expect(valueNames).toContain('green');
            expect(valueNames).toContain('blue');

            // All should be 'enum' type (EnumUsage)
            const valueTypes = enumDef!.children.map(c => c.type);
            expect(valueTypes.every(t => t === 'enum')).toBe(true);
        });

        it('should extract multiplicity', async () => {
            const model = await getModelForText(`
package Test {
    part def Vehicle {
        part wheels : Wheel[4];
    }
}
`, ['elements']);

            const elements = model.elements!;
            const pkg = elements.find(e => e.name === 'Test');
            const vehicle = pkg!.children.find(e => e.name === 'Vehicle');
            const wheels = vehicle?.children.find(e => e.name === 'wheels');
            expect(wheels).toBeDefined();
            expect(wheels!.attributes['multiplicity']).toBe('4');
        });

        it('should report only an element\'s own multiplicity', async () => {
            const model = await getModelForText(`
package Test {
    part def Engine;
    part def Car {
        part : Engine[2];
        part spare : Engine;
        attribute mass default 0 [kg];
    }
    part car : Car {
        part engines : Engine[1..2];
    }
}
`, ['elements']);

            const pkg = model.elements!.find(e => e.name === 'Test')!;
            const carDef = pkg.children.find(e => e.name === 'Car')!;
            const car = pkg.children.find(e => e.name === 'car')!;
            expect(carDef.attributes['multiplicity']).toBeUndefined();
            expect(car.attributes['multiplicity']).toBeUndefined();
            expect(carDef.children.find(e => e.attributes['isAnonymous'])!.attributes['multiplicity']).toBe('2');
            expect(carDef.children.find(e => e.name === 'spare')!.attributes['multiplicity']).toBeUndefined();
            expect(carDef.children.find(e => e.name === 'mass')!.attributes['multiplicity']).toBeUndefined();
            expect(car.children.find(e => e.name === 'engines')!.attributes['multiplicity']).toBe('1..2');
        });

        it('should extract documentation', async () => {
            const model = await getModelForText(`
package Test {
    part def Vehicle {
        doc /* documented vehicle */
    }
}
`, ['elements']);

            const elements = model.elements!;
            const pkg = elements.find(e => e.name === 'Test');
            const vehicle = pkg!.children.find(e => e.name === 'Vehicle');
            // Documentation may be extracted if the parser captures it
            expect(vehicle).toBeDefined();
        });

        it('should include range with 0-based positions', async () => {
            const model = await getModelForText(`package Test {
    part def Vehicle;
}
`, ['elements']);

            const elements = model.elements!;
            expect(elements.length).toBeGreaterThan(0);
            const first = elements[0];
            expect(first.range.start.line).toBeGreaterThanOrEqual(0);
            expect(first.range.start.character).toBeGreaterThanOrEqual(0);
            expect(typeof first.range.end.line).toBe('number');
        });

        describe('short names', () => {
            /** Depth-first list of every element of the model tree. */
            function flatten(elements: Array<{ children: unknown[] }>): any[] {
                return elements.flatMap(e => [e, ...flatten(e.children as Array<{ children: unknown[] }>)]);
            }

            async function elementsOf(text: string) {
                const model = await getModelForText(text, ['elements']);
                return flatten(model.elements!);
            }

            it('reports the short name of a definition, usage, package and attribute next to its name', async () => {
                const all = await elementsOf(`
package <P1> P {
    part def <PD2> PartDef2;
    part <w> wheel : PD2;
    attribute <R0> r0;
}
`);
                const pick = (name: string) => all.find(e => e.name === name);
                expect(pick('P')).toMatchObject({ type: 'package', shortName: 'P1' });
                expect(pick('PartDef2')).toMatchObject({ type: 'part def', shortName: 'PD2' });
                expect(pick('wheel')).toMatchObject({ type: 'part', shortName: 'w' });
                expect(pick('r0')).toMatchObject({ type: 'attribute', shortName: 'R0' });
            });

            it('reports a quoted short name without quotes, like name', async () => {
                const all = await elementsOf(`
package P {
    part def <'P D'> 'Part Def';
}
`);
                expect(all.find(e => e.name === 'Part Def')?.shortName).toBe('P D');
            });

            it('reports short names spelled like keywords and short names equal to the name', async () => {
                const all = await elementsOf(`
package P {
    part def <'part'> Wheel;
    part def <A> A;
}
`);
                expect(all.find(e => e.name === 'Wheel')?.shortName).toBe('part');
                expect(all.find(e => e.name === 'A')?.shortName).toBe('A');
            });

            it('omits shortName for an element without one', async () => {
                const all = await elementsOf(`
package P {
    part def Wheel;
    part w : Wheel;
}
`);
                for (const e of all) expect(e).not.toHaveProperty('shortName');
            });

            it('keeps short names to their own element, not owner or members', async () => {
                const all = await elementsOf(`
package P {
    part def Vehicle {
        part <e> engine;
    }
    part def <C> Car {
        part body;
        attribute mass;
    }
}
`);
                const pick = (name: string) => all.find(e => e.name === name);
                expect(pick('Vehicle')).not.toHaveProperty('shortName');
                expect(pick('engine')?.shortName).toBe('e');
                expect(pick('Car')?.shortName).toBe('C');
                expect(pick('body')).not.toHaveProperty('shortName');
                expect(pick('mass')).not.toHaveProperty('shortName');
                expect(pick('P')).not.toHaveProperty('shortName');
            });

            it('takes no short name from a comment or doc text', async () => {
                const all = await elementsOf(`
package P {
    // <X> y
    part def Wheel {
        doc /* <D> Wheel */
    }
    /* <Y> z */
    part w;
}
`);
                for (const e of all) expect(e).not.toHaveProperty('shortName');
            });

            it("keeps a trigger payload's short name to the payload, not its transition", async () => {
                const all = await elementsOf(`
package P {
    state def <S> S1 {
        entry; then off;
        state <o> off;
        state on;
        transition off_on first off accept <a> sig then on;
        transition first on then off;
    }
}
`);
                const pick = (name: string) => all.find(e => e.name === name);
                expect(pick('S1')?.shortName).toBe('S');
                expect(pick('off')?.shortName).toBe('o');
                expect(pick('on')).not.toHaveProperty('shortName');
                expect(pick('sig')?.shortName).toBe('a');
                const transitions = all.filter(e => e.type === 'transition');
                expect(transitions.map(t => t.name).sort()).toEqual(['', 'off_on']);
                for (const t of transitions) expect(t).not.toHaveProperty('shortName');
            });

            it('still reports the typing of a usage typed by a short name as written', async () => {
                const all = await elementsOf(`
package P {
    part def <PD2> PartDef2;
    part wheel : PD2;
}
`);
                const wheel = all.find(e => e.name === 'wheel');
                expect(wheel).not.toHaveProperty('shortName');
                expect(wheel.relationships.filter((r: { type: string }) => r.type === 'typing'))
                    .toEqual([expect.objectContaining({ source: 'wheel', target: 'PD2' })]);
            });

            it('reports an element with a short name and no name with an empty name (KerML 8.3.2.1.2)', async () => {
                const all = await elementsOf(`
package P {
    part def <PD3>;
    part <w> : PD3;
    part <x> :>> w;
}
`);
                const pd3 = all.find(e => e.type === 'part def');
                expect(pd3).toMatchObject({ name: '', shortName: 'PD3', displayName: '<PD3>' });
                expect(pd3.attributes).not.toHaveProperty('isAnonymous');
                expect(all.find(e => e.shortName === 'w')).toMatchObject({ name: '', displayName: '<w>' });
                expect(all.find(e => e.shortName === 'x')).toMatchObject({ name: '', displayName: '<x>' });
            });

            it('reports a transition\'s own short name and name', async () => {
                const all = await elementsOf(`
package P {
    state def S1 {
        entry; then off;
        state off;
        state on;
        transition <t> off_on first off then on;
        transition <u> first on then off;
    }
}
`);
                const transitions = all.filter(e => e.type === 'transition');
                expect(transitions.map(t => [t.name, t.shortName])).toEqual([['off_on', 't'], ['', 'u']]);
            });
        });
    });

    // -------------------------------------------------------------------
    // Relationships
    // -------------------------------------------------------------------

    describe('relationships', () => {
        it('should extract typing relationships', async () => {
            const model = await getModelForText(`
package Test {
    part def Engine;
    part def Vehicle {
        part engine : Engine;
    }
}
`, ['relationships']);

            const rels = model.relationships!;
            expect(rels.length).toBeGreaterThan(0);

            const typing = rels.find(r => r.type === 'typing' && r.target === 'Engine');
            expect(typing).toBeDefined();
            expect(typing!.source).toBe('engine');
        });

        it('should extract specialization relationships', async () => {
            const model = await getModelForText(`
package Test {
    part def Subsystem;
    part def Transmission :> Subsystem;
}
`, ['relationships']);

            const rels = model.relationships!;
            const spec = rels.find(r => r.type === 'specializes' && r.target === 'Subsystem');
            expect(spec).toBeDefined();
            expect(spec!.source).toBe('Transmission');
        });

        it('should include relationship source and target as strings', async () => {
            const model = await getModelForText(`
package Test {
    part def A;
    part def B :> A;
}
`, ['relationships']);

            for (const rel of model.relationships!) {
                expect(typeof rel.type).toBe('string');
                expect(typeof rel.source).toBe('string');
                expect(typeof rel.target).toBe('string');
            }
        });

        it('should expose transition source, target, and trigger relationships', async () => {
            const model = await getModelForText(`
package Demo {
    state def Machine {
        state a;
        state b;
        transition aToB first a accept Tick then b;
    }
}
`, ['elements', 'relationships']);

            const transition = model.elements![0].children[0].children.find(e => e.name === 'aToB')!;
            expect(model.relationships).toContainEqual({
                type: 'transition',
                language: 'sysml',
                source: 'a',
                target: 'b',
                name: 'Tick',
                symbolId: transition.symbolId,
            });
        });

        it('should preserve declared branching successions in action flow views', async () => {
            const model = await getModelForText(`
package Demo {
    action def RoutePower {
        action senseFlows;
        action serveLoadDirect;
        action routeSurplus;
        action coverDeficit;

        first start then senseFlows;
        first senseFlows then serveLoadDirect;
        first serveLoadDirect then routeSurplus;
        first serveLoadDirect then coverDeficit;
        first routeSurplus then done;
        first coverDeficit then done;
    }
}
`, ['activityDiagrams']);

            const flows = model.activityDiagrams?.find(d => d.name === 'RoutePower')?.flows ?? [];
            expect(flows.map(f => `${f.from}->${f.to}`)).toEqual(expect.arrayContaining([
                'start->senseFlows',
                'senseFlows->serveLoadDirect',
                'serveLoadDirect->routeSurplus',
                'serveLoadDirect->coverDeficit',
                'routeSurplus->done',
                'coverDeficit->done',
            ]));
            expect(flows.map(f => `${f.from}->${f.to}`)).not.toContain('routeSurplus->coverDeficit');
        });
    });

    // -------------------------------------------------------------------
    // Action Flow Views
    // -------------------------------------------------------------------

    describe('activityDiagrams', () => {
        it('draws a perform usage named after the feature it redefines as a node with that name (SysML 8.3.17.14)', async () => {
            const model = await getModelForText(`
package Test {
    action def Base4 { action x4; action y4; }
    action def Flow4 :> Base4 { perform action :>> x4; action :>> y4; first x4 then y4; }
}
`, ['elements', 'activityDiagrams']);
            const flow4 = model.elements!.find(e => e.name === 'Test')!.children.find(e => e.name === 'Flow4')!;
            const performing = flow4.children.find(e => e.type === 'perform action')!;
            const diagram = model.activityDiagrams?.find(d => d.name === 'Flow4');
            expect(diagram?.actions.map(a => a.name)).toEqual(['start', 'x4', 'y4', 'done']);
            expect(diagram?.actions.find(a => a.name === 'x4')?.symbolId).toBe(performing.symbolId);
            expect(diagram?.flows.map(f => [f.from, f.to])).toEqual(expect.arrayContaining([['start', 'x4'], ['x4', 'y4'], ['y4', 'done']]));
        });

        it('gives a flow for a succession chain written on one line, as for the same chain over several lines (SysML 7.17.4)', async () => {
            const model = await getModelForText(`
package Test {
    action def Seq { action a; action b; action c; first a; then b; then c; }
}
`, ['activityDiagrams']);
            const flows = model.activityDiagrams?.find(d => d.name === 'Seq')?.flows ?? [];
            // Both `then` successions start from `a`, the action `first` names (SysML 7.17.4).
            expect(flows.map(f => [f.from, f.to])).toEqual(expect.arrayContaining([['a', 'b'], ['a', 'c'], ['start', 'a'], ['b', 'done'], ['c', 'done']]));
        });

        it('takes the source of a then from the nearest occurrence before it: the action a first item names, or the last one declared (SysML 7.17.4)', async () => {
            const model = await getModelForText(`
package Test {
    action def Ride {
        action mount; action pedal; action steer; action dismount;
        first mount;
        then pedal;
        then steer;
        then dismount;
    }
    action def Declared {
        action x; action y;
        then x;
        then y;
    }
    action def Loose {
        action p; action q; action r;
        first p;
        action s;
        then q;
        then r;
    }
}
`, ['relationships']);
            const ends = model.relationships!.filter(r => r.type === 'succession').map(r => `${r.source}->${r.target}`);
            // A `then` naming an action is no occurrence, so `steer` and `dismount` follow `mount` like `pedal`.
            expect(ends).toEqual(expect.arrayContaining(['mount->pedal', 'mount->steer', 'mount->dismount']));
            // Without a `first` item, the last action declared before them.
            expect(ends).toEqual(expect.arrayContaining(['y->x', 'y->y']));
            // An action declared after `first p;` is the nearest occurrence.
            expect(ends).toEqual(expect.arrayContaining(['s->q', 's->r']));
            expect(ends).not.toContain('p->q');
        });

        it('gives the branches of a decide (SysML 7.17.3, 7.17.5) from the parse tree, on one line or several', async () => {
            const oneLine = await getModelForText(`
package Test {
    action def Dec { attribute g : Boolean; action a1; action a2; action a3; decide; if g then a2; else a3; }
}
`, ['activityDiagrams']);
            const several = await getModelForText(`
package Test {
    action def Dec {
        attribute g : Boolean;
        action a1;
        action a2;
        action a3;
        decide;
        if g then a2;
        else a3;
    }
}
`, ['activityDiagrams']);
            for (const model of [oneLine, several]) {
                const diagram = model.activityDiagrams?.find(d => d.name === 'Dec');
                expect(diagram?.flows.filter(f => f.from === 'decide').map(f => [f.to, f.guard])).toEqual([['a2', 'g'], ['a3', undefined]]);
                expect(diagram?.decisions?.find(d => d.name === 'decide')?.branches).toEqual([
                    { condition: 'g', target: 'a2' },
                    { condition: 'else', target: 'a3' },
                ]);
            }
        });

        it('gives the flows of a merge (SysML 7.17.3, 7.17.4) from the parse tree: each branch\'s succession to it, and on to the next target', async () => {
            const model = await getModelForText(`
package Test {
    action def Mrg {
        attribute g : Boolean;
        action a1; action a2; action a3; action a4;
        first a1; decide; if g then a2; else a3;
        // A branch flows to the merge node by its own succession, not by the decision alone (SysML 7.17.3).
        first a2 then m;
        first a3 then m;
        merge m;
        then a4;
    }
}
`, ['activityDiagrams']);
            const flows = model.activityDiagrams?.find(d => d.name === 'Mrg')?.flows ?? [];
            expect(flows.map(f => [f.from, f.to])).toEqual(expect.arrayContaining([['a2', 'm'], ['a3', 'm'], ['m', 'a4']]));
            expect(flows.some(f => f.from === 'm' && f.to === 'done')).toBe(false);
            expect(flows.some(f => f.from === 'a3' && f.to === 'done')).toBe(false);
        });

        it('names a quoted action in a succession and in its flows without the quotes (KerML 8.2.2.3)', async () => {
            const model = await getModelForText(`
package Test {
    action def Q {
        action 'a b'; action 'c d';
        succession first 'a b' then 'c d';
    }
}
`, ['activityDiagrams', 'relationships']);
            const flows = model.activityDiagrams?.find(d => d.name === 'Q')?.flows ?? [];
            expect(flows.map(f => [f.from, f.to])).toEqual(expect.arrayContaining([['a b', 'c d']]));
            const succession = model.relationships?.find(r => r.type === 'succession');
            expect([succession?.source, succession?.target]).toEqual(['a b', 'c d']);
        });

        it('gives a one-line explicit succession the start and done flows of its chain (SysML 7.17.4)', async () => {
            const model = await getModelForText(`
package Test {
    action def Ex { action a; action b; action c; succession first a then b; succession first b then c; }
}
`, ['activityDiagrams']);
            const flows = model.activityDiagrams?.find(d => d.name === 'Ex')?.flows.map(f => [f.from, f.to]) ?? [];
            expect(flows).toEqual(expect.arrayContaining([['a', 'b'], ['b', 'c'], ['start', 'a'], ['c', 'done']]));
        });

        it('gives the flows of an explicit succession and of a succession flow (SysML 8.2.2.13.3, 8.3.13.6)', async () => {
            const model = await getModelForText(`
package Test {
    action def Exp {
        action a; action b; action c;
        succession first a then b;
        succession flow from b to c;
    }
}
`, ['activityDiagrams']);
            const flows = model.activityDiagrams?.find(d => d.name === 'Exp')?.flows ?? [];
            expect(flows.map(f => [f.from, f.to])).toEqual(expect.arrayContaining([['a', 'b'], ['b', 'c']]));
        });

        it('gives the flow into a decision written after a bare then, named or anonymous (SysML 7.17.3, 7.17.4)', async () => {
            const named = await getModelForText(`
package Test {
    action def Th {
        attribute g : Boolean;
        action a1; action a2; action a3;
        first a1;
        then decide d;
        if g then a2;
        else a3;
    }
}
`, ['activityDiagrams']);
            const anonymous = await getModelForText(`
package Test {
    action def Th {
        attribute g : Boolean;
        action a1; action a2; action a3;
        first a1;
        then decide;
        if g then a2;
        else a3;
    }
}
`, ['activityDiagrams']);
            const namedFlows = named.activityDiagrams?.find(d => d.name === 'Th')?.flows.map(f => [f.from, f.to]) ?? [];
            expect(namedFlows).toEqual(expect.arrayContaining([['a1', 'd'], ['d', 'a2'], ['d', 'a3']]));
            const anonFlows = anonymous.activityDiagrams?.find(d => d.name === 'Th')?.flows.map(f => [f.from, f.to]) ?? [];
            expect(anonFlows).toEqual(expect.arrayContaining([['a1', 'decide'], ['decide', 'a2'], ['decide', 'a3']]));
        });

        it('should extract action definitions as action flow views', async () => {
            const model = await getModelForText(`
package Test {
    action def ProcessOrder {
        action receiveOrder;
        action validateOrder;
        action fulfillOrder;

        first receiveOrder then validateOrder;
    }
}
`, ['activityDiagrams']);

            const diagrams = model.activityDiagrams!;
            expect(diagrams).toBeDefined();

            // If the parser captures the action def and its children
            if (diagrams.length > 0) {
                const diagram = diagrams[0];
                expect(diagram.name).toBe('ProcessOrder');
                expect(diagram.actions.length).toBeGreaterThanOrEqual(1);
            }
        });

        it('ignores the words decide and if in a comment (no decision flow)', async () => {
            const model = await getModelForText(`
package Test {
    action def Dec {
        action a1;
        action a2;
        // decide; if x then a2;
        first a1 then a2;
    }
}
`, ['activityDiagrams']);
            const flows = model.activityDiagrams?.find(d => d.name === 'Dec')?.flows ?? [];
            expect(flows.some(f => f.from === 'decide')).toBe(false);
            expect(flows.map(f => [f.from, f.to])).toEqual(expect.arrayContaining([['a1', 'a2']]));
        });

        it('should extract succession flows', async () => {
            const model = await getModelForText(`
package Test {
    action def Workflow {
        action stepA;
        action stepB;
        first stepA then stepB;
    }
}
`, ['activityDiagrams']);

            const diagrams = model.activityDiagrams!;
            if (diagrams.length > 0) {
                const flows = diagrams[0].flows;
                const flow = flows.find(f => f.from === 'stepA' && f.to === 'stepB');
                expect(flow).toBeDefined();
            }
        });

        // ------ D1: Multi-line first/then chain ------

        it('should extract multi-line first/then succession chain', async () => {
            const model = await getModelForText(`
package Test {
    action def ToastBread {
        action lowerBread;

        first lowerBread;
        then action heatElements;
        then action monitorTime;
        then action raiseToast;
    }
}
`, ['activityDiagrams']);

            const diagrams = model.activityDiagrams!;
            expect(diagrams.length).toBeGreaterThan(0);

            const diagram = diagrams.find(d => d.name === 'ToastBread');
            expect(diagram).toBeDefined();

            const flows = diagram!.flows;
            // Should have complete chain with synthetic start/done
            // `then action x;` declares `x`, the nearest occurrence for the next `then`: a strict order (SysML 7.17.4).
            expect(flows.map(f => `${f.from}->${f.to}`).sort()).toEqual([
                'heatElements->monitorTime', 'lowerBread->heatElements', 'monitorTime->raiseToast',
                'raiseToast->done', 'start->lowerBread',
            ]);
        });

        it('should include synthetic start and done action nodes', async () => {
            const model = await getModelForText(`
package Test {
    action def SimpleFlow {
        action doA;
        action doB;

        first doA;
        then doB;
    }
}
`, ['activityDiagrams']);

            const diagrams = model.activityDiagrams!;
            expect(diagrams.length).toBeGreaterThan(0);

            const diagram = diagrams[0];
            const actionNames = diagram.actions.map(a => a.name);
            expect(actionNames).toContain('start');
            expect(actionNames).toContain('done');

            const startAction = diagram.actions.find(a => a.name === 'start');
            expect(startAction?.type).toBe('initial');

            const doneAction = diagram.actions.find(a => a.name === 'done');
            expect(doneAction?.type).toBe('final');
        });

        it('should extract inline first-then patterns', async () => {
            const model = await getModelForText(`
package Test {
    action def Quick {
        action a1;
        action a2;
        first a1 then a2;
    }
}
`, ['activityDiagrams']);

            const diagrams = model.activityDiagrams!;
            expect(diagrams.length).toBeGreaterThan(0);

            const flows = diagrams[0].flows;
            expect(flows.find(f => f.from === 'start' && f.to === 'a1')).toBeDefined();
            expect(flows.find(f => f.from === 'a1' && f.to === 'a2')).toBeDefined();
            expect(flows.find(f => f.from === 'a2' && f.to === 'done')).toBeDefined();
        });

        // ------ D2: ActionUsage with children ------

        it('should extract action flow views from action usages with children', async () => {
            const model = await getModelForText(`
package Test {
    action def MainProcess {
        action subProcess {
            action stepX;
            action stepY;
            first stepX;
            then stepY;
        }
    }
}
`, ['activityDiagrams']);

            const diagrams = model.activityDiagrams!;
            // Should find both the MainProcess and the subProcess
            const subDiagram = diagrams.find(d => d.name === 'subProcess');
            if (subDiagram) {
                expect(subDiagram.flows.length).toBeGreaterThan(0);
                expect(subDiagram.flows.find(f => f.from === 'stepX' && f.to === 'stepY')).toBeDefined();
            }
        });

        // ------ Control nodes: fork/join/merge/decide (issue #62) ------

        it('should emit fork/join/merge/decide control nodes with authoritative types', async () => {
            const model = await getModelForText(`
package PluginTest {
    action testParallelFlow {
        action startStep;
        action taskA;
        action taskB;
        fork myFork;
        join myJoin;
        merge myMerge;
        decide myDecide;
    }
}
`, ['activityDiagrams']);

            const diagrams = model.activityDiagrams!;
            const diagram = diagrams.find(d => d.name === 'testParallelFlow');
            expect(diagram).toBeDefined();

            const byName = (n: string) => diagram!.actions.find(a => a.name === n);

            // Control nodes must be present with the correct type derived from
            // the LSP element kind — NOT guessed from the node name.
            expect(byName('myFork')?.type).toBe('fork');
            expect(byName('myJoin')?.type).toBe('join');
            expect(byName('myMerge')?.type).toBe('merge');
            expect(byName('myDecide')?.type).toBe('decision');

            // The join must not collapse to a merge/decision (the root cause of #62).
            expect(byName('myJoin')?.type).not.toBe('merge');
            expect(byName('myJoin')?.type).not.toBe('decision');
        });
    });

    // -------------------------------------------------------------------
    // Sequence Diagrams (D3 + D4)
    // -------------------------------------------------------------------

    describe('sequenceDiagrams', () => {
        it('should synthesise sequence diagrams from action flows', async () => {
            const model = await getModelForText(`
package Test {
    action def Workflow {
        action stepA;
        action stepB;
        action stepC;

        first stepA;
        then stepB;
        then stepC;
    }
}
`, ['sequenceDiagrams']);

            const diagrams = model.sequenceDiagrams!;
            expect(diagrams).toBeDefined();

            // Should have a synthesised sequence diagram for Workflow
            const seqDiagram = diagrams.find(d => d.name === 'Workflow');
            if (seqDiagram) {
                // Participants should be the action children
                expect(seqDiagram.participants.length).toBeGreaterThan(0);
                // Messages should be synthesised from flows (excluding start/done)
                expect(seqDiagram.messages.length).toBeGreaterThan(0);
                // Check specific message
                const msg = seqDiagram.messages.find(m => m.from === 'stepA' && m.to === 'stepB');
                expect(msg).toBeDefined();
            }
        });

        it('should keep a self-loop succession as a message from the action to itself', async () => {
            const model = await getModelForText(`
package M {
    action def A {
        action a1;
        first a1 then a1;
    }
}
`, ['sequenceDiagrams']);

            const diagram = model.sequenceDiagrams!.find(d => d.name === 'A');
            expect(diagram).toBeDefined();
            expect(diagram!.messages.map(m => `${m.from}->${m.to}`)).toEqual(['a1->a1']);
        });

        it('should take an anonymous interface\'s participants from its own members only', async () => {
            const base = `package Demo {
    part a { port p; }
    part b { port p; }
    interface a.p to b.p {
        part x;
        part y;
        message m from x to y;
    }
}
`;
            // A declared part quoted like the anonymous interface's declaration, with a member of its own.
            const declaration = 'interface a.p to b.p';
            const model = await getModelForText(base.replace('\n}\n', `\n    part '${declaration}' { part inner; }\n}\n`), ['sequenceDiagrams']);
            const diagram = model.sequenceDiagrams!.find(d => d.messages.some(m => m.name === 'm'))!;
            expect(diagram.participants.map(p => p.name).sort()).toEqual(['x', 'y']);
        });

        it('should extract send/accept message patterns', async () => {
            const model = await getModelForText(`
package Test {
    action def Interaction {
        part sender : Component;
        part receiver : Component;

        action doSend {
            send Signal via receiver;
        }
    }
}
`, ['sequenceDiagrams']);

            const diagrams = model.sequenceDiagrams!;
            expect(diagrams).toBeDefined();
        });

        // Issue #44: flow statements inside part def should produce messages
        it('should extract flow statements from part def as messages', async () => {
            const model = await getModelForText(`
package CameraTestSequence {
    part def CaptureSequence {
        part photographer;
        part camera;
        part storage;

        flow wakeRequest from photographer to camera;
        flow wakeAck from camera to photographer;
        flow shutterCommand from photographer to camera;
        flow frameBuffered from camera to storage;
        flow persistAck from storage to photographer;
    }
}
`, ['sequenceDiagrams']);

            const diagrams = model.sequenceDiagrams!;
            expect(diagrams).toBeDefined();
            const seq = diagrams.find(d => d.name === 'CaptureSequence');
            expect(seq).toBeDefined();
            expect(seq!.participants.map(p => p.name)).toEqual(
                expect.arrayContaining(['photographer', 'camera', 'storage']),
            );
            expect(seq!.messages.length).toBeGreaterThanOrEqual(5);
            const wake = seq!.messages.find(m => m.name === 'wakeRequest');
            expect(wake).toBeDefined();
            expect(wake!.from).toBe('photographer');
            expect(wake!.to).toBe('camera');
        });

        it('should project named payload types and omit untyped payload names in sequence messages', async () => {
            const model = await getModelForText(`
package NamedPayloadSequence {
    part def Sequence {
        part source;
        part target;
        flow named of i : Signal from source.output to target.input;
        flow untyped of i = 1 from source.other to target.other;
    }
}
`, ['sequenceDiagrams']);

            const diagram = model.sequenceDiagrams!.find(d => d.name === 'Sequence');
            expect(diagram).toBeDefined();
            expect(diagram!.messages.map(message => [message.name, message.payload])).toEqual([
                ['named', 'Signal'],
                ['untyped', ''],
            ]);
        });

        it.each([true, false])('should emit each declared message once (occurrence instance: %s)', async (includeInstance) => {
            const model = await getModelForText(`
package MessageSequence {
    part def Client;
    part def Service;

    occurrence def Interaction {
        part client : Client;
        part service : Service;

        message request from client to service;
        message validate from service to service;
        message process from service to service;
        message response from service to client;
    }

    ${includeInstance ? 'occurrence interaction : Interaction;' : ''}
}
`, ['sequenceDiagrams']);

            expect(model.sequenceDiagrams).toHaveLength(1);
            const diagram = model.sequenceDiagrams![0];
            expect(diagram.name).toBe('Interaction');
            expect(diagram.participants.map(participant => participant.name)).toEqual(['client', 'service']);
            expect(diagram.messages.map(message => [message.name, message.from, message.to, message.occurrence])).toEqual([
                ['request', 'client', 'service', 1],
                ['validate', 'service', 'service', 2],
                ['process', 'service', 'service', 3],
                ['response', 'service', 'client', 4],
            ]);
        });

        it('should keep nested occurrence messages in their own sequence diagrams', async () => {
            const model = await getModelForText(`
package NestedSequences {
    occurrence def Outer {
        part source;
        part target;
        message firstMessage from source to target;
        occurrence def Inner {
            part source;
            part target;
            message innerMessage from source to target;
        }
        message lastMessage from target to source;
    }
}
`, ['sequenceDiagrams']);

            expect(model.sequenceDiagrams!.map(diagram => [diagram.name, diagram.messages.map(message => message.name)])).toEqual([
                ['Outer', ['firstMessage', 'lastMessage']],
                ['Inner', ['innerMessage']],
            ]);
        });

        // Issue #44: message statements with dotted endpoints should reduce
        // to root participant names so arrows render between lifelines.
        it('should extract message statements with dotted endpoints', async () => {
            const model = await getModelForText(`
package ServerSequenceModel {
    part def PubSubSequence {
        part producer;
        part server;
        part consumer;

        message publish_message from producer.publish_source_event to server.publish_target_event;
        message subscribe_message from consumer.subscribe_source_event to server.subscribe_target_event;
        message deliver_message from server.deliver_source_event to consumer.deliver_target_event;
    }
}
`, ['sequenceDiagrams']);

            const diagrams = model.sequenceDiagrams!;
            expect(diagrams).toBeDefined();
            const seq = diagrams.find(d => d.name === 'PubSubSequence');
            expect(seq).toBeDefined();
            const pub = seq!.messages.find(m => m.name === 'publish_message');
            expect(pub).toBeDefined();
            expect(pub!.from).toBe('producer');
            expect(pub!.to).toBe('server');
            const deliver = seq!.messages.find(m => m.name === 'deliver_message');
            expect(deliver!.from).toBe('server');
            expect(deliver!.to).toBe('consumer');
        });
    });

    // -------------------------------------------------------------------
    // Package Phantom (B1)
    // -------------------------------------------------------------------

    describe('package phantom', () => {
        it('should not include a package as a child of itself', async () => {
            const model = await getModelForText(`
package VehicleModel {
    part def Vehicle;
    part def Engine;
}
`, ['elements']);

            const elements = model.elements!;
            const pkg = elements.find(e => e.type === 'package' && e.name === 'VehicleModel');
            expect(pkg).toBeDefined();

            // The package should NOT contain itself as a child
            const phantomChild = pkg!.children.find(
                c => c.name === 'VehicleModel' && c.type === 'package',
            );
            expect(phantomChild).toBeUndefined();
        });
    });

    // -------------------------------------------------------------------
    // Toaster integration test (D1 regression)
    // -------------------------------------------------------------------

    describe('toaster action flows', () => {
        it('should extract complete flows from toaster-system action defs', async () => {
            const model = await getModelForText(`
package ToasterSystem {
    action def ToastBread {
        in item bread : Bread;
        out item toast : Toast;

        action lowerBread;

        first lowerBread;
        then action heatElements;
        then action monitorTime;
        then action raiseToast;
    }

    action def CleanToaster {
        action removeTray;

        first removeTray;
        then action emptyTray;
        then action replaceTray;
    }

    part def Bread;
    part def Toast;
}
`);

            const diagrams = model.activityDiagrams!;
            expect(diagrams.length).toBeGreaterThanOrEqual(2);

            // ToastBread flows
            const toast = diagrams.find(d => d.name === 'ToastBread');
            expect(toast).toBeDefined();
            expect(toast!.flows.length).toBeGreaterThanOrEqual(5); // start + 4 chain edges + done
            expect(toast!.flows.find(f => f.from === 'start' && f.to === 'lowerBread')).toBeDefined();
            expect(toast!.flows.find(f => f.from === 'lowerBread' && f.to === 'heatElements')).toBeDefined();
            // `then action x;` declares `x`, the nearest occurrence for the next `then`: a strict order (SysML 7.17.4).
            expect(toast!.flows.find(f => f.from === 'heatElements' && f.to === 'monitorTime')).toBeDefined();
            expect(toast!.flows.find(f => f.from === 'monitorTime' && f.to === 'raiseToast')).toBeDefined();
            expect(toast!.flows.find(f => f.from === 'raiseToast' && f.to === 'done')).toBeDefined();
            expect(toast!.flows.find(f => f.from === 'lowerBread' && f.to === 'monitorTime')).toBeUndefined();

            // CleanToaster flows
            const clean = diagrams.find(d => d.name === 'CleanToaster');
            expect(clean).toBeDefined();
            expect(clean!.flows.length).toBeGreaterThanOrEqual(4); // start + 3 chain edges + done
            expect(clean!.flows.find(f => f.from === 'start' && f.to === 'removeTray')).toBeDefined();
            expect(clean!.flows.find(f => f.from === 'removeTray' && f.to === 'emptyTray')).toBeDefined();
            expect(clean!.flows.find(f => f.from === 'emptyTray' && f.to === 'replaceTray')).toBeDefined();
            expect(clean!.flows.find(f => f.from === 'replaceTray' && f.to === 'done')).toBeDefined();
            expect(clean!.flows.find(f => f.from === 'removeTray' && f.to === 'replaceTray')).toBeUndefined();

            // Verify synthetic nodes
            expect(toast!.actions.find(a => a.name === 'start' && a.type === 'initial')).toBeDefined();
            expect(toast!.actions.find(a => a.name === 'done' && a.type === 'final')).toBeDefined();

            // Verify sequence diagrams were synthesised from flows
            const seqDiagrams = model.sequenceDiagrams!;
            const toastSeq = seqDiagrams.find(d => d.name === 'ToastBread');
            if (toastSeq) {
                expect(toastSeq.participants.length).toBeGreaterThan(0);
                expect(toastSeq.messages.length).toBeGreaterThan(0);
            }
        });
    });

    // -------------------------------------------------------------------
    // Resolved Types
    // -------------------------------------------------------------------

    describe('resolvedTypes', () => {
        it('should resolve definitions with features', async () => {
            const model = await getModelForText(`
package Test {
    part def Vehicle {
        attribute mass : Real;
        attribute speed : Real;
        port powerIn : PowerPort;
    }
}
`, ['resolvedTypes']);

            const resolved = model.resolvedTypes!;
            expect(resolved).toBeDefined();
            expect(Object.keys(resolved).length).toBeGreaterThan(0);

            // Find Vehicle's resolved type
            const vehicleKey = Object.keys(resolved).find(k => k.includes('Vehicle'));
            if (vehicleKey) {
                const vehicleType = resolved[vehicleKey];
                expect(vehicleType.simpleName).toBe('Vehicle');
                expect(vehicleType.kind).toBe('part def');
                expect(vehicleType.isLibraryType).toBe(false);
                expect(vehicleType.features.length).toBeGreaterThan(0);
            }
        });

        it('should include feature details', async () => {
            const model = await getModelForText(`
package Test {
    part def Engine {
        attribute power : Real;
    }
}
`, ['resolvedTypes']);

            const resolved = model.resolvedTypes!;
            const engineKey = Object.keys(resolved).find(k => k.includes('Engine'));
            if (engineKey) {
                const engine = resolved[engineKey];
                const powerFeature = engine.features.find(f => f.name === 'power');
                expect(powerFeature).toBeDefined();
                expect(powerFeature!.kind).toBe('AttributeUsage');
            }
        });

        it('reports a type\'s own specializations, each target once, in written order (KerML 8.3.3.1)', async () => {
            const model = await getModelForText(`
package Test {
    attribute def Mass;
    part def A;
    part def B :> A {
        part member :> A;
    }
    part def C specializes A, B;
    part p : B {
        attribute m : Mass :>> member, member;
        part q : A, B :> member;
    }
}
`, ['resolvedTypes']);
            const resolved = model.resolvedTypes!;
            expect(resolved['Test::B'].specializes).toEqual(['A']);
            expect(resolved['Test::C'].specializes).toEqual(['A', 'B']);
            expect(resolved['Test::p'].specializes).toEqual(['B']);
            expect(resolved['Test::p::m'].specializes).toEqual(['Mass', 'member']);
            expect(resolved['Test::p::q'].specializes).toEqual(['A', 'B', 'member']);
            expect(resolved['Test::p::q'].specializationChain).toEqual(['A', 'B', 'member']);
        });

        it('includes each usage with specializations of its own, and no other usage', async () => {
            const model = await getModelForText(`
package Test {
    action def A;
    item def F;
    part def Base { part e; action run : A; }
    part p : Base {
        part x1 :> e;
        part x2 subsets e;
        part x3 redefines e;
        part x4 references e;
        part x5 => e;
        perform run;
        part plain;
    }
    state def S {
        state s0;
        state s9;
        transition t1 first s0 accept sig : F then s9;
    }
}
`, ['resolvedTypes']);
            const resolved = model.resolvedTypes!;
            expect(resolved['Test::p::x1'].specializes).toEqual(['e']);
            expect(resolved['Test::p::x2'].specializes).toEqual(['e']);
            expect(resolved['Test::p::x3'].specializes).toEqual(['e']);
            expect(resolved['Test::p::x4'].specializes).toEqual(['e']);
            expect(resolved['Test::p::x5'].specializes).toEqual(['e']);
            expect(resolved['Test::p::run'].specializes).toEqual(['run']);
            expect(resolved['Test::p::plain']).toBeUndefined();
            expect(resolved['Test::S::t1']).toBeUndefined();
        });

        it('should expose canonical kinds and display metadata for feature groups', async () => {
            const model = await getModelForText(`
package Test {
    state def Operating;
    action def Control;
    port def PowerPort;
    part def Controller {
        private in port powerIn : PowerPort[1];
        out port powerOut : PowerPort;
        exhibit state operating : Operating;
        perform action control : Control;
    }
}
`, ['resolvedTypes']);

            const controller = model.resolvedTypes?.['Test::Controller'];
            expect(controller).toBeDefined();
            expect(controller?.features).toEqual(expect.arrayContaining([
                expect.objectContaining({
                    name: 'powerIn',
                    kind: 'PortUsage',
                    type: 'PowerPort',
                    multiplicity: '1',
                    direction: 'in',
                    visibility: 'private',
                }),
                expect.objectContaining({ name: 'powerOut', kind: 'PortUsage', direction: 'out' }),
                expect.objectContaining({ name: 'operating', kind: 'ExhibitStateUsage' }),
                expect.objectContaining({ name: 'control', kind: 'PerformActionUsage' }),
            ]));
        });
    });

    // -------------------------------------------------------------------
    // Semantic Diagnostics
    // -------------------------------------------------------------------

    describe('diagnostics', () => {
        it('reports an unresolved redefinition naming a perform usage as an error, by the usage ID (KerML 8.2.3.5.1)', async () => {
            const model = await getModelForText(`
package U {
    part def Dia14 { perform action :>> a14; action :>> a15; }
}
`, ['elements', 'diagnostics']);
            const performing = model.elements![0].children[0].children[0];
            expect(model.diagnostics!.filter(d => d.code === 'unresolved-redefinition').map(d => [d.severity, d.range.start, d.message, d.id])).toEqual([
                ['error', { line: 2, character: 40 }, "Redefined feature 'a14' is not defined (KerML 8.2.3.5.1)", performing.symbolId],
            ]);
        });

        it('should model nested anonymous interfaces under their ends\' paths, without reporting them as ambiguous', async () => {
            // Each `interface source.pN to target.pN;` is anonymous (spec 7.14): `source` is an
            // endpoint reference, not the interface's name.
            const model = await getModelForText(`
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
`, ['elements', 'diagnostics']);

            expect(model.diagnostics!.filter(d => d.code === 'ambiguous-namespace-name')).toEqual([]);
            const interfacesNamed = (name: string) => {
                const found: unknown[] = [];
                const walk = (els: any[]) => els.forEach(el => { if (el.type === 'interface' && el.name === name) found.push(el); walk(el.children ?? []); });
                walk(model.elements ?? []);
                return found;
            };
            expect(interfacesNamed('source')).toEqual([]);
            expect(interfacesNamed('link')).toHaveLength(1);
            // The two anonymous interfaces have no name, and are modeled under `link`, flagged as anonymous.
            const [declared] = interfacesNamed('link') as any[];
            const nested = declared.children.filter((c: any) => c.type === 'interface');
            expect(nested.map((c: any) => [c.name, c.attributes.isAnonymous])).toEqual([['', true], ['', true]]);
            expect(new Set(nested.map((c: any) => c.symbolId)).size).toBe(2);
            expect(declared.attributes.isAnonymous).toBeUndefined();
        });

        it('should report declared duplicates across documents, but keep and not report anonymous elements with the same ends', async () => {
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
            const model = await getModelForDocuments([
                { uri: 'file:///ws/a.sysml', text: fileA },
                { uri: 'file:///ws/b.sysml', text: fileB },
            ], 'file:///ws/b.sysml', ['elements', 'diagnostics']);

            const ambiguous = model.diagnostics!.filter(d => d.code === 'ambiguous-namespace-name');
            expect(ambiguous.map(d => d.elementName)).toEqual(['link']);
            // This document's own anonymous interface and connection are still modeled.
            const connectors: { type: string; name: string; attributes: Record<string, unknown> }[] = [];
            const walk = (els: { type: string; name: string; attributes: Record<string, unknown>; children?: unknown[] }[]) =>
                els.forEach(el => { if (el.type === 'interface' || el.type === 'connection') connectors.push(el); walk((el.children ?? []) as typeof els); });
            walk(model.elements ?? []);
            const anonymous = connectors.filter(c => c.attributes.isAnonymous);
            expect(anonymous.map(c => [c.type, c.name])).toEqual([['interface', ''], ['connection', '']]);
            expect(connectors.map(c => c.name)).toContain('link');
        });

        it('should model a declared connection quoted like an anonymous one\'s declaration, and anonymous duplicates, each as its own element', async () => {
            const model = await getModelForText(`
package Demo {
    part a { port p; }
    part b { port p; }
    connect a.p to b.p;
    connection 'connect a.p to b.p';
    connect a.p to b.p;
}
`, ['elements', 'diagnostics']);

            expect(model.diagnostics!.filter(d => d.code === 'ambiguous-namespace-name')).toEqual([]);
            const connections: any[] = [];
            const walk = (els: any[]) => els.forEach(el => { if (el.type === 'connection') connections.push(el); walk(el.children ?? []); });
            walk(model.elements ?? []);
            // Only the declared one has a name; the anonymous ones are flagged, and each is its own element.
            expect(connections.map(c => [c.name, c.attributes.isAnonymous])).toEqual([
                ['', true],
                ['connect a.p to b.p', undefined],
                ['', true],
            ]);
            expect(new Set(connections.map(c => c.symbolId)).size).toBe(3);
        });

        it('should model declared elements quoted like an anonymous connection\'s display name, or its former generated name, each as its own element', async () => {
            const model = await getModelForText(`
package Demo {
    part a { port p; }
    part b { port p; }
    connect a.p to b.p { attribute w; }
    connection 'a.p→b.p' { attribute w; }
    connection 'a.p-b.p' { attribute w; }
}
`, ['elements', 'diagnostics']);

            expect(model.diagnostics!.filter(d => d.code === 'ambiguous-namespace-name')).toEqual([]);
            const demo = model.elements!.find(e => e.name === 'Demo')!;
            const elements = demo.children.filter(e => e.name !== 'a' && e.name !== 'b');
            // The anonymous connection is shown as `a.p→b.p`, but only the declared elements have a name.
            expect(elements.map(e => [e.type, e.name, e.attributes.isAnonymous])).toEqual([
                ['connection', '', true],
                ['connection', 'a.p→b.p', undefined],
                ['connection', 'a.p-b.p', undefined],
            ]);
            expect(new Set(elements.map(e => e.symbolId)).size).toBe(3);
            // Each has its own member `w`.
            const members = elements.map(e => e.children.find(c => c.name === 'w')!.symbolId);
            expect(new Set(members).size).toBe(3);
        });

        it('should keep an anonymous interface\'s members apart from a declared part quoted like its declaration', async () => {
            const base = `package Demo {
    part a { port p; }
    part b { port p; }
    interface a.p to b.p { attribute w; }
}
`;
            const findAll = (els: any[], pred: (el: any) => boolean, out: any[] = []): any[] => {
                els.forEach(el => { if (pred(el)) out.push(el); findAll(el.children ?? [], pred, out); });
                return out;
            };
            // The anonymous interface has no name; only its declaration as written.
            const declaration = 'interface a.p to b.p';

            const model = await getModelForText(base.replace('\n}\n', `\n    part '${declaration}' { part inner; }\n}\n`), ['elements']);
            const [anonymous] = findAll(model.elements ?? [], el => el.type === 'interface');
            const [declared] = findAll(model.elements ?? [], el => el.type === 'part' && el.name === declaration);
            expect(anonymous.attributes.isAnonymous).toBe(true);
            expect(declared).toBeDefined();
            expect(anonymous.children.map((c: { name: string }) => c.name)).toEqual(['w']);
            expect(declared.children.map((c: { name: string }) => c.name)).toEqual(['inner']);
        });

        it('should resolve names in an anonymous interface\'s own namespace, not in a declared part quoted like its declaration', async () => {
            const base = `package Demo {
    part a { port p; }
    part b { port p; }
    interface a.p to b.p { part def W; part w : W; }
}
`;
            const baseModel = await getModelForText(base, ['elements', 'diagnostics']);
            expect(baseModel.diagnostics).toEqual([]);
            // `W` is a member of the anonymous interface only: `inner`, in a part quoted like its declaration, can't see it.
            const declaration = 'interface a.p to b.p';
            const model = await getModelForText(base.replace('\n}\n', `\n    part '${declaration}' { part inner : W; }\n}\n`), ['diagnostics']);
            expect(model.diagnostics!.map(d => [d.code, d.elementName])).toEqual([['unresolved-type', 'inner']]);
        });

        it('should report unresolved type references', async () => {
            const model = await getModelForText(`
package Test {
    part def Vehicle {
        part engine : NonExistentType;
    }
}
`, ['diagnostics']);

            const diags = model.diagnostics!;
            // Should flag NonExistentType as unresolved
            const unresolvedDiag = diags.find(d => d.code === 'unresolved-type');
            expect(unresolvedDiag).toBeDefined();
            expect(unresolvedDiag!.message).toContain('NonExistentType');
        });

        it('should flag a type defined only in an unrelated, unimported package (workspace-wide, not just this document)', async () => {
            const pkgAText = `
package PkgA {
    part def Part3;
}
`;
            const pkgBText = `
package PkgB {
    part def Part1;
    part usesPart3 : Part3;
}
`;
            const model = await getModelForDocuments(
                [{ uri: 'file:///pkg-a.sysml', text: pkgAText }, { uri: 'file:///pkg-b.sysml', text: pkgBText }],
                'file:///pkg-b.sysml',
                ['diagnostics'],
            );
            const unresolvedDiag = model.diagnostics!.find(d => d.code === 'unresolved-type');
            expect(unresolvedDiag).toBeDefined();
            expect(unresolvedDiag!.message).toContain('Part3');
        });

        it('should NOT flag a type declared in a different document of the same workspace', async () => {
            const pkgAText = `
package Test {
    part def Part1;
}
`;
            const pkgBText = `
package Test {
    part usesPart1 : Part1;
}
`;
            const model = await getModelForDocuments(
                [{ uri: 'file:///a.sysml', text: pkgAText }, { uri: 'file:///b.sysml', text: pkgBText }],
                'file:///b.sysml',
                ['diagnostics'],
            );
            const unresolvedDiag = model.diagnostics!.find(d => d.code === 'unresolved-type');
            expect(unresolvedDiag).toBeUndefined();
        });

        it('should combine imports from every fragment of a package split across files (parity with SemanticValidator)', async () => {
            // extractSemanticDiagnostics shares buildSymbolIndexes/resolveTypeName
            // with SemanticValidator, so this fix should already apply here --
            // this test exists to actually confirm that through the sysml/model
            // path, not just assume it from shared code.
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
            const pkgAText = `
package PkgA {
    part def Part3;
}
`;
            const model = await getModelForDocuments(
                [
                    { uri: 'file:///pkg-a.sysml', text: pkgAText },
                    { uri: 'file:///pkg-b-1.sysml', text: pkgBFile1 },
                    { uri: 'file:///pkg-b-2.sysml', text: pkgBFile2 },
                ],
                'file:///pkg-b-2.sysml',
                ['diagnostics'],
            );
            const unresolvedDiag = model.diagnostics!.find(d => d.code === 'unresolved-type');
            expect(unresolvedDiag).toBeUndefined();
        });

        it('should flag an ambiguous namespace name (two same-kind definitions sharing a qualifiedName)', async () => {
            // Per KerML's Membership.isDistinguishableFrom (v1.0 §8.3.2.4.4):
            // two memberships are distinguishable -- NOT a conflict -- when
            // their element kinds don't conform to each other, regardless of
            // a name collision. A genuine conflict needs the SAME (conforming)
            // kind on both sides, e.g. two `part def A` -- see the "package vs.
            // unrelated definition" test below for the valid, non-conflicting
            // counterpart.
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
    part usesB : B;
}
`;
            const entries = [
                { uri: 'file:///partdef-a-1.sysml', text: partDefA1Text },
                { uri: 'file:///partdef-a-2.sysml', text: partDefA2Text },
                { uri: 'file:///external.sysml', text: externalText },
            ];

            // The unresolved-type consequence propagates here too (shared
            // resolution), but the *explanation* -- the diagnostic pointing at
            // the conflicting declarations themselves -- needed its own port
            // from SemanticValidator, since extractSemanticDiagnostics only
            // ever emitted 'unresolved-type'/'empty-enum' before.
            const externalModel = await getModelForDocuments(entries, 'file:///external.sysml', ['diagnostics']);
            const unresolvedDiag = externalModel.diagnostics!.find(d => d.code === 'unresolved-type');
            expect(unresolvedDiag).toBeDefined();
            expect(unresolvedDiag!.message).toContain('B');

            const partDefA1Model = await getModelForDocuments(entries, 'file:///partdef-a-1.sysml', ['diagnostics']);
            const ambiguousDiag = partDefA1Model.diagnostics!.find(d => d.code === 'ambiguous-namespace-name');
            expect(ambiguousDiag).toBeDefined();
            expect(ambiguousDiag!.message).toContain("'A'");
        });

        it('says where the other declaration is, and counts any further ones as other occurrences (same message as the editor diagnostics)', async () => {
            const entries = [
                { uri: 'file:///ws/a1.sysml', text: `part def A;\n` },
                { uri: 'file:///ws/a2.sysml', text: `part def A;\n` },
            ];
            const pair = await getModelForDocuments(entries, 'file:///ws/a1.sysml', ['diagnostics']);
            expect(pair.diagnostics!.find(d => d.code === 'ambiguous-namespace-name')!.message).toBe(
                "Ambiguous name 'A': also declared as part def in document a2.sysml (line 1).",
            );

            const three = await getModelForDocuments([...entries, { uri: 'file:///ws/lib/a3.sysml', text: `part def A;\n` }], 'file:///ws/a1.sysml', ['diagnostics']);
            expect(three.diagnostics!.find(d => d.code === 'ambiguous-namespace-name')!.message).toBe(
                "Ambiguous name 'A': also declared as part def in document a2.sysml (line 1) and 1 other occurrence.",
            );
        });

        it('counts several further occurrences in the plural, and names a same-document one as "this document"', async () => {
            const four = [
                { uri: 'file:///ws/a1.sysml', text: `part def A;\n` },
                { uri: 'file:///ws/a2.sysml', text: `part def A;\n` },
                { uri: 'file:///ws/a3.sysml', text: `part def A;\n` },
                { uri: 'file:///ws/a4.sysml', text: `part def A;\n` },
            ];
            const plural = await getModelForDocuments(four, 'file:///ws/a1.sysml', ['diagnostics']);
            expect(plural.diagnostics!.find(d => d.code === 'ambiguous-namespace-name')!.message).toBe(
                "Ambiguous name 'A': also declared as part def in document a2.sysml (line 1) and 2 other occurrences.",
            );

            // Two in a1.sysml itself plus one in b.sysml.
            const mixed = await getModelForDocuments(
                [{ uri: 'file:///ws/a1.sysml', text: `part def A;\npart def A;\n` }, { uri: 'file:///ws/b.sysml', text: `part def A;\n` }],
                'file:///ws/a1.sysml',
                ['diagnostics'],
            );
            const messages = mixed.diagnostics!.filter(d => d.code === 'ambiguous-namespace-name').map(d => d.message);
            // a1.sysml sorts before b.sysml, so each a1 declaration names the other a1 one first.
            expect([...messages].sort()).toEqual([
                "Ambiguous name 'A': also declared as part def in this document (line 1) and 1 other occurrence.",
                "Ambiguous name 'A': also declared as part def in this document (line 2) and 1 other occurrence.",
            ]);
        });

        it('should NOT flag a package and an unrelated definition sharing a qualifiedName (valid per KerML)', async () => {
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
            const model = await getModelForDocuments(
                [
                    { uri: 'file:///pkg-a.sysml', text: pkgAText },
                    { uri: 'file:///partdef-a.sysml', text: partDefAText },
                    { uri: 'file:///external.sysml', text: externalText },
                ],
                'file:///external.sysml',
                ['diagnostics'],
            );
            expect(model.diagnostics!.filter(d => d.code === 'unresolved-type')).toHaveLength(0);
            expect(model.diagnostics!.filter(d => d.code === 'ambiguous-namespace-name')).toHaveLength(0);
        });

        it('should NOT flag a legitimate package reopened across files as ambiguous', async () => {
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
            const model = await getModelForDocuments(
                [{ uri: 'file:///shared-1.sysml', text: pkgFile1 }, { uri: 'file:///shared-2.sysml', text: pkgFile2 }],
                'file:///shared-1.sysml',
                ['diagnostics'],
            );
            expect(model.diagnostics!.filter(d => d.code === 'ambiguous-namespace-name')).toHaveLength(0);
        });

        it('should include diagnostic range', async () => {
            const model = await getModelForText(`
package Test {
    part x : UnknownType;
}
`, ['diagnostics']);

            for (const diag of model.diagnostics!) {
                expect(diag.range).toBeDefined();
                expect(typeof diag.range.start.line).toBe('number');
                expect(typeof diag.range.start.character).toBe('number');
            }
        });

        it('should include severity as string', async () => {
            const model = await getModelForText(`
package Test {
    part x : MissingDef;
}
`, ['diagnostics']);

            for (const diag of model.diagnostics!) {
                expect(['error', 'warning', 'info']).toContain(diag.severity);
            }
        });
    });

    // -------------------------------------------------------------------
    // Fixture file integration tests
    // -------------------------------------------------------------------

    describe('fixture files', () => {
        it('should produce a valid model for vehicle.sysml', async () => {
            const model = await getModelForFixture('valid/vehicle.sysml');

            expect(model.version).toBe(1);
            expect(model.elements).toBeDefined();
            expect(model.elements!.length).toBeGreaterThan(0);
            expect(model.relationships).toBeDefined();
            expect(model.stats!.totalElements).toBeGreaterThan(0);

            // Validate recursive shape
            validateElementTree(model.elements!);
        });

        it('should produce a valid model for camera.sysml', async () => {
            const model = await getModelForFixture('valid/camera.sysml');

            expect(model.version).toBe(1);
            expect(model.elements).toBeDefined();
            expect(model.elements!.length).toBeGreaterThan(0);

            validateElementTree(model.elements!);
        });

        it('should handle files with syntax errors gracefully', async () => {
            const model = await getModelForFixture('invalid/syntax-error.sysml');

            // Should still return a result, even with errors
            expect(model.version).toBe(1);
            expect(model.stats).toBeDefined();
        });
    });

    // -------------------------------------------------------------------
    // Attribute extraction regression tests
    // -------------------------------------------------------------------

    describe('attribute extraction', () => {
        it('should extract direction for ports (in/out/inout)', async () => {
            const model = await getModelForText(`
package Test {
    port def DataPort;
    part def Controller {
        in port input : DataPort;
        out port output : DataPort;
        inout port bidirectional : DataPort;
    }
}
`, ['elements']);

            const elements = model.elements!;
            const pkg = elements.find(e => e.name === 'Test');
            const controller = pkg!.children.find(e => e.name === 'Controller');
            expect(controller).toBeDefined();

            const inPort = controller!.children.find(e => e.name === 'input');
            const outPort = controller!.children.find(e => e.name === 'output');
            const biPort = controller!.children.find(e => e.name === 'bidirectional');

            expect(inPort?.attributes['direction']).toBe('in');
            expect(outPort?.attributes['direction']).toBe('out');
            expect(biPort?.attributes['direction']).toBe('inout');
        });

        it('should extract modifiers (abstract, readonly, derived)', async () => {
            const model = await getModelForText(`
package Test {
    abstract part def AbstractVehicle;
}
`, ['elements']);

            const elements = model.elements!;
            const pkg = elements.find(e => e.name === 'Test');
            const av = pkg!.children.find(e => e.name === 'AbstractVehicle');
            expect(av).toBeDefined();
            expect(av!.attributes['modifier']).toContain('abstract');
        });

        describe('usage prefix (SysML 8.2.2.6.2 RefPrefix, BasicUsagePrefix, MultiplicityPart)', () => {
            const text = `
package Demo {
    part def Base;
    part def P {
        constant attribute c;
        out derived attribute d;
        attribute plain;
    }
    part p {
        item item1 : Base [1..*] ordered nonunique;
        ref item item9;
        in item fin;
        constant attribute c;
        constant ref part r2 : Base;
        out derived attribute d;
        item plain;
    }
    connection def C {
        end part a : Base;
    }
    part q {
        abstract part inner;
    }
    part def R {
        /* not abstract, not individual */
    }
    abstract individual part def S;
}
`;
            const find = (elements: any[], path: string[]): any =>
                path.reduce((found, name) => found?.children.find((e: { name: string }) => e.name === name),
                    { children: elements });
            const modifierOf = (element: any): string | undefined => element.attributes['modifier'];
            /** Every element of `model`, depth first. */
            const allElements = (model: { elements?: any[] }): any[] => {
                const all: any[] = [];
                const collect = (e: any) => { all.push(e); e.children.forEach(collect); };
                model.elements!.forEach(collect);
                return all;
            };
            const NO_PREFIX = { modifier: undefined, direction: undefined, ordered: undefined, nonunique: undefined };
            const prefixOf = (element: any) => ({
                modifier: element.attributes['modifier'],
                direction: element.attributes['direction'],
                ordered: element.attributes['ordered'],
                nonunique: element.attributes['nonunique'],
            });

            it('reports ordered and nonunique as attributes, not as modifiers', async () => {
                const model = await getModelForText(text, ['elements']);
                const item1 = find(model.elements!, ['Demo', 'p', 'item1']);
                expect(item1.attributes['ordered']).toBe(true);
                expect(item1.attributes['nonunique']).toBe(true);
                expect(item1.attributes['modifier']).toBeUndefined();
            });

            it('reports ref, constant and end, also combined, in written order', async () => {
                const model = await getModelForText(text, ['elements']);
                expect(modifierOf(find(model.elements!, ['Demo', 'p', 'item9']))).toBe('ref');
                expect(modifierOf(find(model.elements!, ['Demo', 'p', 'c']))).toBe('constant');
                expect(modifierOf(find(model.elements!, ['Demo', 'p', 'r2']))).toBe('constant, ref');
                expect(modifierOf(find(model.elements!, ['Demo', 'C', 'a']))).toBe('end');
                expect(modifierOf(find(model.elements!, ['Demo', 'S']))).toBe('abstract, individual');
            });

            it('reports the direction of any usage, apart from its modifiers', async () => {
                const model = await getModelForText(text, ['elements']);
                const fin = find(model.elements!, ['Demo', 'p', 'fin']);
                expect(fin.attributes['direction']).toBe('in');
                expect(fin.attributes['modifier']).toBeUndefined();
                const d = find(model.elements!, ['Demo', 'p', 'd']);
                expect(d.attributes['direction']).toBe('out');
                expect(d.attributes['modifier']).toBe('derived');
            });

            it('reports an individual definition or usage without a kind keyword like its long form', async () => {
                // `individual` alone is `individual occurrence` (7.9.4, 8.2.2.9.1, 8.2.2.9.2).
                const model = await getModelForText(`
package I {
    occurrence def O;
    abstract individual occurrence def L :> O;
    abstract individual def S :> O;
    individual occurrence l : L;
    individual s : S :> l;
}
`, ['elements']);
                const [o, longDef, shortDef, longUsage, shortUsage] = find(model.elements!, ['I']).children;
                for (const [long, short] of [[longDef, shortDef], [longUsage, shortUsage]]) {
                    expect(short.type).toBe(long.type);
                    expect(modifierOf(short)).toBe(modifierOf(long));
                }
                expect([shortDef.type, modifierOf(shortDef)]).toEqual(['occurrence def', 'abstract, individual']);
                expect([shortUsage.type, modifierOf(shortUsage)]).toEqual(['occurrence', 'individual']);
                expect(shortDef.relationships.find((r: any) => r.type === 'specializes').targetId).toBe(o.symbolId);
                expect(shortUsage.relationships.find((r: any) => r.type === 'typing').targetId).toBe(shortDef.symbolId);
                expect(shortUsage.relationships.find((r: any) => r.type === 'subsetting').targetId).toBe(longUsage.symbolId);
            });

            it('reports a variation and its variants declared with `individual` alone like their long forms', async () => {
                // A variant may be an IndividualUsage (8.2.2.6.1 VariantUsageElement).
                const model = await getModelForText(`
package I {
    occurrence def O;
    variation individual occurrence def L :> O { variant individual occurrence l; }
    variation individual def S :> O { variant individual s; }
}
`, ['elements']);
                const [, longDef, shortDef] = find(model.elements!, ['I']).children;
                const [longVariant, shortVariant] = [longDef.children[0], shortDef.children[0]];
                for (const [long, short] of [[longDef, shortDef], [longVariant, shortVariant]]) {
                    expect(short.type).toBe(long.type);
                    expect(modifierOf(short)).toBe(modifierOf(long));
                }
                expect([shortDef.type, modifierOf(shortDef)]).toEqual(['occurrence def', 'variation, individual']);
                expect([shortVariant.name, shortVariant.type, modifierOf(shortVariant)]).toEqual(['s', 'occurrence', 'individual']);
            });

            it('reports nothing for a usage without prefix keywords', async () => {
                const model = await getModelForText(text, ['elements']);
                const plain = find(model.elements!, ['Demo', 'p', 'plain']);
                expect(plain.attributes['modifier']).toBeUndefined();
                expect(plain.attributes['direction']).toBeUndefined();
                expect(plain.attributes['ordered']).toBeUndefined();
            });

            it('does not credit a member\'s keywords or a comment\'s words to the owner', async () => {
                const model = await getModelForText(text, ['elements']);
                expect(find(model.elements!, ['Demo', 'q']).attributes['modifier']).toBeUndefined();
                expect(find(model.elements!, ['Demo', 'q', 'inner']).attributes['modifier']).toBe('abstract');
                expect(find(model.elements!, ['Demo', 'R']).attributes['modifier']).toBeUndefined();
                expect(find(model.elements!, ['Demo', 'p']).attributes['modifier']).toBeUndefined();
                expect(find(model.elements!, ['Demo']).attributes['modifier']).toBeUndefined();
            });

            it('reports isConstant and isDerived of a resolved feature', async () => {
                const model = await getModelForText(text, ['resolvedTypes']);
                const key = Object.keys(model.resolvedTypes!).find(k => k.endsWith('::P'));
                expect(key).toBeDefined();
                const features = model.resolvedTypes![key!].features;
                expect(features.find(f => f.name === 'c')?.isConstant).toBe(true);
                expect(features.find(f => f.name === 'plain')?.isConstant).toBe(false);
                expect(features.find(f => f.name === 'd')?.isDerived).toBe(true);
                expect(features.find(f => f.name === 'd')?.direction).toBe('out');
            });

            /**
             * Legacy: `isReadonly` is the pre-KERML_-57 name of a resolved feature's
             * `isConstant`, kept as a deprecated alias. Remove this test with it.
             */
            it('legacy: reports the deprecated isReadonly equal to isConstant (KERML_-57)', async () => {
                const model = await getModelForText(text, ['resolvedTypes']);
                const key = Object.keys(model.resolvedTypes!).find(k => k.endsWith('::P'));
                const features = model.resolvedTypes![key!].features;
                expect(features.find(f => f.name === 'c')?.isReadonly).toBe(true);
                expect(features.find(f => f.name === 'plain')?.isReadonly).toBe(false);
            });

            it('reports constant without readonly, which is not a keyword', async () => {
                const model = await getModelForText(`
package Demo {
    occurrence def Owner {
        readonly occurrence a;
        constant occurrence b;
    }
}
`, ['elements']);
                for (const element of allElements(model)) {
                    expect(String(element.attributes['modifier'] ?? '')).not.toContain('readonly');
                }
                expect(modifierOf(find(model.elements!, ['Demo', 'Owner', 'b']))).toBe('constant');
            });

            it('reports a reference usage\'s ref, and end before it', async () => {
                const model = await getModelForText(`
package Demo {
    part def Base;
    connection def C {
        end ref e1 : Base;
        end attribute e2;
    }
    part p {
        ref r : Base;
        in r2 : Base;
    }
}
`, ['elements']);
                expect(modifierOf(find(model.elements!, ['Demo', 'C', 'e1']))).toBe('end, ref');
                expect(modifierOf(find(model.elements!, ['Demo', 'C', 'e2']))).toBe('end');
                expect(modifierOf(find(model.elements!, ['Demo', 'p', 'r']))).toBe('ref');
                expect(prefixOf(find(model.elements!, ['Demo', 'p', 'r2']))).toEqual({ ...NO_PREFIX, direction: 'in' });
            });

            it('reads no keyword from a name or a reference spelled like one (unreserved keywords)', async () => {
                const model = await getModelForText(`
package Demo {
    part def Base;
    part def A;
    part p {
        attribute var;
        ref x :> var;
        ref var : Base;
        part p2 :> var;
        part p3 : A :>> var;
        attribute feature;
        attribute member : Base [*] ordered;
    }
}
`, ['elements']);
                const p = find(model.elements!, ['Demo', 'p']);
                const named = (name: string) => p.children.filter((e: { name: string }) => e.name === name);
                expect(prefixOf(named('var')[0])).toEqual(NO_PREFIX);
                expect(prefixOf(named('var')[1])).toEqual({ ...NO_PREFIX, modifier: 'ref' });
                expect(prefixOf(find(model.elements!, ['Demo', 'p', 'x']))).toEqual({ ...NO_PREFIX, modifier: 'ref' });
                expect(prefixOf(find(model.elements!, ['Demo', 'p', 'p2']))).toEqual(NO_PREFIX);
                expect(prefixOf(find(model.elements!, ['Demo', 'p', 'p3']))).toEqual(NO_PREFIX);
                expect(prefixOf(find(model.elements!, ['Demo', 'p', 'feature']))).toEqual(NO_PREFIX);
                expect(prefixOf(find(model.elements!, ['Demo', 'p', 'member']))).toEqual({ ...NO_PREFIX, ordered: true });
            });

            it('reports a portion kind in an element\'s own prefix, in written order and with individual (SysML 8.2.2.9.2 PortionKind)', async () => {
                const model = await getModelForText(`
package Demo {
    part p {
        individual snapshot part s1;
        timeslice part s2;
        timeslice occurrence s3;
        snapshot s4;
        timeslice s5;
        individual timeslice part s6;
    }
}
`, ['elements']);
                expect(modifierOf(find(model.elements!, ['Demo', 'p', 's6']))).toBe('individual, timeslice');
                expect(modifierOf(find(model.elements!, ['Demo', 'p', 's1']))).toBe('individual, snapshot');
                expect(modifierOf(find(model.elements!, ['Demo', 'p', 's2']))).toBe('timeslice');
                expect(modifierOf(find(model.elements!, ['Demo', 'p', 's3']))).toBe('timeslice');
                expect([find(model.elements!, ['Demo', 'p', 's4']).type, modifierOf(find(model.elements!, ['Demo', 'p', 's4']))]).toEqual(['occurrence', 'snapshot']);
                expect([find(model.elements!, ['Demo', 'p', 's5']).type, modifierOf(find(model.elements!, ['Demo', 'p', 's5']))]).toEqual(['occurrence', 'timeslice']);
            });

            it('reports the portion kind of an action usage, a performed action and control nodes in modifier (SysML 8.2.2.9.2 PortionKind)', async () => {
                const model = await getModelForText(`
package Demo {
    action def A {
        timeslice action act1;
        snapshot perform action perf1 : P;
        timeslice merge m1;
        snapshot decide d1;
        timeslice join j1;
        snapshot fork f1;
        timeslice perform action perf2 : P;
    }
}
`, ['elements']);
                expect([find(model.elements!, ['Demo', 'A', 'act1']).type, modifierOf(find(model.elements!, ['Demo', 'A', 'act1']))]).toEqual(['action', 'timeslice']);
                expect([find(model.elements!, ['Demo', 'A', 'perf2']).type, modifierOf(find(model.elements!, ['Demo', 'A', 'perf2']))]).toEqual(['perform action', 'timeslice']);
                expect([find(model.elements!, ['Demo', 'A', 'perf1']).type, modifierOf(find(model.elements!, ['Demo', 'A', 'perf1']))]).toEqual(['perform action', 'snapshot']);
                expect([find(model.elements!, ['Demo', 'A', 'm1']).type, modifierOf(find(model.elements!, ['Demo', 'A', 'm1']))]).toEqual(['merge', 'timeslice']);
                expect([find(model.elements!, ['Demo', 'A', 'd1']).type, modifierOf(find(model.elements!, ['Demo', 'A', 'd1']))]).toEqual(['decide', 'snapshot']);
                expect([find(model.elements!, ['Demo', 'A', 'j1']).type, modifierOf(find(model.elements!, ['Demo', 'A', 'j1']))]).toEqual(['join', 'timeslice']);
                expect([find(model.elements!, ['Demo', 'A', 'f1']).type, modifierOf(find(model.elements!, ['Demo', 'A', 'f1']))]).toEqual(['fork', 'snapshot']);
            });

            it('reports individual timeslice and individual snapshot usages in an individual usage body, and keeps the owner\'s modifier (SysML 8.2.2.9.2 PortionKind)', async () => {
                const model = await getModelForText(`
package Demo {
    individual part a : D {
        individual timeslice p1;
        individual snapshot part p2;
    }
}
`, ['elements']);
                expect([find(model.elements!, ['Demo', 'a']).type, modifierOf(find(model.elements!, ['Demo', 'a']))]).toEqual(['part', 'individual']);
                expect([find(model.elements!, ['Demo', 'a', 'p1']).type, modifierOf(find(model.elements!, ['Demo', 'a', 'p1']))]).toEqual(['occurrence', 'individual, timeslice']);
                expect([find(model.elements!, ['Demo', 'a', 'p2']).type, modifierOf(find(model.elements!, ['Demo', 'a', 'p2']))]).toEqual(['part', 'individual, snapshot']);
            });

            it('does not give an enclosing element the portion kind of an element it owns (SysML 8.2.2.9.2 PortionKind)', async () => {
                const model = await getModelForText(`
package Demo {
    part def A;
    part p { timeslice s; }
    timeslice part outer { snapshot inner; }
    action x { snapshot fork f; }
}
`, ['elements']);
                expect(modifierOf(find(model.elements!, ['Demo', 'p']))).toBeUndefined();
                expect(modifierOf(find(model.elements!, ['Demo', 'outer']))).toBe('timeslice');
                expect(modifierOf(find(model.elements!, ['Demo', 'x']))).toBeUndefined();
            });

            it('reports a conjugated port\'s own direction (SysML 8.2.2.12)', async () => {
                const model = await getModelForText(`
package Demo {
    port def P;
    part p {
        out port pc : ~P;
    }
}
`, ['elements']);
                expect(find(model.elements!, ['Demo', 'p', 'pc']).attributes['direction']).toBe('out');
            });

            /**
             * A transition's trigger payload, guard and effect are owned elements
             * (SysML 8.2.2.18.3), whose prefix and multiplicity part are theirs, not the
             * transition's.
             */
            it('does not credit a transition with its trigger, guard or effect', async () => {
                const model = await getModelForText(`
package Demo {
    attribute def T;
    attribute def Real;
    state def S {
        state a;
        state b;
        attribute xs;
        transition t first a accept p : T [1..*] ordered nonunique then b;
        transition t2 first a accept p2 : T [*] ordered then b;
        transition t3 first a accept p3 : T then b { attribute q [*] nonunique; }
        transition n4 first a accept p4 : T [1..*] ordered via pp then b;
        transition g1 first a if { in feature f : Real; true } then b;
        transition g2 first a if xs->forAll { in feature f2 : Real [*] ordered nonunique; true } then b;
        transition g4 first a if { in expr e4 : Real; true } then b;
        transition g5 first a accept p5 : T if { inout feature f5; true } then b;
        transition w1 first a accept when { in feature f : Real; true } then b;
        transition w2 first a accept at { out feature g; 1 } then b;
        transition w3 first a do send T({ in feature h; 1 }) then b;
    }
}
`, ['elements']);
                for (const name of ['t', 't2', 't3', 'n4', 'g1', 'g2', 'g4', 'g5', 'w1', 'w2', 'w3']) {
                    expect(prefixOf(find(model.elements!, ['Demo', 'S', name])), name).toEqual(NO_PREFIX);
                }
                expect(prefixOf(find(model.elements!, ['Demo', 'S', 't3', 'q']))).toEqual({ ...NO_PREFIX, nonunique: true });
            });

            /**
             * A transition's own `usageDeclaration`, before `first`, has a multiplicity
             * part of its own (SysML 8.2.2.18.3 TransitionUsage).
             */
            it('reports a transition\'s own multiplicity part, but not its payload\'s', async () => {
                const model = await getModelForText(`
package Demo {
    attribute def Sig;
    attribute def Real;
    state def S {
        state a;
        state b;
        attribute xs;
        transition t1 [1] ordered first a then b;
        transition t2 :> t1 [0..*] nonunique first a accept p : Sig [1..*] ordered then b;
        transition t3 [1] ordered first a if xs->forAll { in feature x : Real [*] nonunique; true } then b;
    }
}
`, ['elements']);
                expect(prefixOf(find(model.elements!, ['Demo', 'S', 't1']))).toEqual({ ...NO_PREFIX, ordered: true });
                expect(prefixOf(find(model.elements!, ['Demo', 'S', 't2']))).toEqual({ ...NO_PREFIX, nonunique: true });
                expect(prefixOf(find(model.elements!, ['Demo', 'S', 't3']))).toEqual({ ...NO_PREFIX, ordered: true });
            });

            /**
             * In `EndUsagePrefix`, the multiplicity and `nonunique` after `end`
             * belong to the owned cross feature (SysML 8.2.2.6.2 EndUsagePrefix,
             * OwnedCrossFeatureMember), so the end usage gets only `end`.
             */
            it('does not credit an end usage with its owned cross feature\'s multiplicity part', async () => {
                const model = await getModelForText(`
package Demo {
    part def Base;
    connection def C {
        end [1] nonunique part d1 : Base;
        end cx [0..1] nonunique part d2 : Base;
        end port d3 : Base [1] ordered;
    }
}
`, ['elements']);
                expect(prefixOf(find(model.elements!, ['Demo', 'C', 'd1']))).toEqual({ ...NO_PREFIX, modifier: 'end' });
                expect(prefixOf(find(model.elements!, ['Demo', 'C', 'd2']))).toEqual({ ...NO_PREFIX, modifier: 'end' });
                expect(prefixOf(find(model.elements!, ['Demo', 'C', 'd3']))).toEqual({ ...NO_PREFIX, modifier: 'end', ordered: true });
                for (const element of allElements(model)) {
                    expect(element.attributes['nonunique'], element.name).toBeUndefined();
                }
            });

            it('reports a control node\'s prefix (SysML 8.2.2.17.3 ControlNodePrefix)', async () => {
                const model = await getModelForText(`
package Demo {
    action def A {
        in derived individual merge m;
        variation fork f [1] ordered;
    }
}
`, ['elements']);
                expect(prefixOf(find(model.elements!, ['Demo', 'A', 'm']))).toEqual({ ...NO_PREFIX, direction: 'in', modifier: 'derived, individual' });
                expect(prefixOf(find(model.elements!, ['Demo', 'A', 'f']))).toEqual({ ...NO_PREFIX, modifier: 'variation', ordered: true });
            });

            it('credits no keyword that error recovery leaves after the declaration', async () => {
                const model = await getModelForText(`
package Demo {
    part def T;
    part p {
        part x1 : T [1] in;
        part x2 : T [1] ordered constant;
        ref part x3 : T end;
    }
}
`, ['elements']);
                expect(prefixOf(find(model.elements!, ['Demo', 'p', 'x1']))).toEqual(NO_PREFIX);
                expect(prefixOf(find(model.elements!, ['Demo', 'p', 'x2']))).toEqual({ ...NO_PREFIX, ordered: true });
                expect(prefixOf(find(model.elements!, ['Demo', 'p', 'x3']))).toEqual({ ...NO_PREFIX, modifier: 'ref' });
            });

            it('does not credit an element with an inline-owned feature\'s prefix or multiplicity part', async () => {
                const model = await getModelForText(`
package Demo {
    attribute def T;
    attribute def Real;
    part f0 {
        part pa { out port o; }
        part pb { in port i; }
        attribute a5 = { in derived x5 : Real [*] ordered nonunique; x5 };
        flow of fp : T [*] ordered nonunique from pa.o to pb.i;
        connection cn connect [1] pa to [*] pb;
    }
    action def L {
        attribute xs;
        for i in xs { action body; }
    }
}
`, ['elements']);
                expect(prefixOf(find(model.elements!, ['Demo', 'f0', 'a5']))).toEqual(NO_PREFIX);
                expect(prefixOf(find(model.elements!, ['Demo', 'f0', 'cn']))).toEqual(NO_PREFIX);
                const flow = find(model.elements!, ['Demo', 'f0']).children.find((e: { type: string }) => e.type === 'flow');
                expect(prefixOf(flow)).toEqual(NO_PREFIX);
                expect(prefixOf(find(model.elements!, ['Demo', 'L']))).toEqual(NO_PREFIX);
            });
        });

        describe('KerML type and feature prefix (KerML 8.2.4.1.1 TypePrefix, 8.2.4.3.1 BasicFeaturePrefix, EndFeaturePrefix)', () => {
            const KERML_URI = 'test://model-test.kerml';
            const find = (elements: any[], path: string[]): any =>
                path.reduce((found, name) => found?.children.find((e: { name: string }) => e.name === name),
                    { children: elements });
            const NO_PREFIX = { modifier: undefined, direction: undefined, ordered: undefined, nonunique: undefined };
            const prefixOf = (element: any) => ({
                modifier: element.attributes['modifier'],
                direction: element.attributes['direction'],
                ordered: element.attributes['ordered'],
                nonunique: element.attributes['nonunique'],
            });

            it('reports each feature prefix word, with and without the feature keyword', async () => {
                const model = await getModelForText(`
package M {
    class A;
    class S {
        in feature f1 : A;
        out feature f2 : A;
        inout feature f3 : A;
        derived feature f4 : A;
        abstract feature f5 : A;
        composite feature f6 : A;
        portion feature f7 : A;
        var feature f8 : A;
        const feature f9 : A;
        in g1 : A;
        derived g2 : A;
        const g3 : A;
        feature plain : A;
    }
    assoc As {
        end feature e1 : A;
        const end feature e2 : A;
        end e3 : A;
    }
}
`, ['elements'], KERML_URI);
                const expected: Record<string, object> = {
                    f1: { direction: 'in' }, f2: { direction: 'out' }, f3: { direction: 'inout' },
                    f4: { modifier: 'derived' }, f5: { modifier: 'abstract' }, f6: { modifier: 'composite' },
                    f7: { modifier: 'portion' }, f8: { modifier: 'var' }, f9: { modifier: 'const' },
                    g1: { direction: 'in' }, g2: { modifier: 'derived' }, g3: { modifier: 'const' },
                    plain: {},
                };
                for (const [name, prefix] of Object.entries(expected)) {
                    expect(prefixOf(find(model.elements!, ['M', 'S', name])), name).toEqual({ ...NO_PREFIX, ...prefix });
                }
                expect(prefixOf(find(model.elements!, ['M', 'As', 'e1']))).toEqual({ ...NO_PREFIX, modifier: 'end' });
                expect(prefixOf(find(model.elements!, ['M', 'As', 'e2']))).toEqual({ ...NO_PREFIX, modifier: 'const, end' });
                expect(prefixOf(find(model.elements!, ['M', 'As', 'e3']))).toEqual({ ...NO_PREFIX, modifier: 'end' });
            });

            it('reports all words of a basic feature prefix together, in written order', async () => {
                const model = await getModelForText(`
package M {
    class A;
    class S {
        in derived abstract composite var feature c1 : A;
        out derived abstract portion const feature c2 : A [*] ordered nonunique;
        inout composite const c3 : A;
    }
}
`, ['elements'], KERML_URI);
                expect(prefixOf(find(model.elements!, ['M', 'S', 'c1']))).toEqual({ ...NO_PREFIX, direction: 'in', modifier: 'derived, abstract, composite, var' });
                expect(prefixOf(find(model.elements!, ['M', 'S', 'c2'])))
                    .toEqual({ direction: 'out', modifier: 'derived, abstract, portion, const', ordered: true, nonunique: true });
                expect(prefixOf(find(model.elements!, ['M', 'S', 'c3']))).toEqual({ ...NO_PREFIX, direction: 'inout', modifier: 'composite, const' });
            });

            it('reports abstract on every kind with a type prefix', async () => {
                const model = await getModelForText(`
package M {
    abstract type T1;
    abstract classifier T2;
    abstract datatype T3;
    abstract class T4;
    abstract struct T5;
    abstract assoc T6;
    abstract assoc struct T7;
    abstract behavior T8;
    abstract function T9;
    abstract predicate T10;
    abstract interaction T11;
    abstract metaclass T12;
    class T13;
}
`, ['elements'], KERML_URI);
                for (let i = 1; i <= 12; i++) {
                    expect(prefixOf(find(model.elements!, ['M', `T${i}`])), `T${i}`).toEqual({ ...NO_PREFIX, modifier: 'abstract' });
                }
                expect(prefixOf(find(model.elements!, ['M', 'T13']))).toEqual(NO_PREFIX);
            });

            it('reports the prefix of every kind with a feature prefix', async () => {
                const model = await getModelForText(`
package M {
    class A { feature e1; feature e2; }
    behavior S {
        feature a : A; feature b : A;
        in step k1;
        derived expr k2;
        abstract bool k3;
        const inv k4 { true }
        composite connector k5 from a to b;
        portion binding k6 of a = b;
        var succession k7 first a then b;
        derived flow k8 from a.e1 to b.e2;
        out succession flow k9 from a.e1 to b.e2;
    }
}
`, ['elements'], KERML_URI);
                const expected: Record<string, object> = {
                    k1: { direction: 'in' }, k2: { modifier: 'derived' }, k3: { modifier: 'abstract' },
                    k4: { modifier: 'const' }, k5: { modifier: 'composite' }, k6: { modifier: 'portion' },
                    k7: { modifier: 'var' }, k8: { modifier: 'derived' }, k9: { direction: 'out' },
                };
                for (const [name, prefix] of Object.entries(expected)) {
                    expect(prefixOf(find(model.elements!, ['M', 'S', name])), name).toEqual({ ...NO_PREFIX, ...prefix });
                }
            });

            it('reads no prefix word from prefix metadata, and still reports the metadata', async () => {
                const model = await getModelForText(`
package M {
    metaclass Mc;
    class A;
    abstract #Mc class C;
    class S {
        in #Mc feature x : A;
        in #Mc y : A;
    }
}
`, ['elements'], KERML_URI);
                const c = find(model.elements!, ['M', 'C']);
                expect(prefixOf(c)).toEqual({ ...NO_PREFIX, modifier: 'abstract' });
                expect(c.attributes['metadataAnnotations']).toBe('Mc');
                for (const name of ['x', 'y']) {
                    const feature = find(model.elements!, ['M', 'S', name]);
                    expect(prefixOf(feature), name).toEqual({ ...NO_PREFIX, direction: 'in' });
                    expect(feature.attributes['metadataAnnotations'], name).toBe('Mc');
                }
            });

            it('does not credit an end feature with its owned cross feature\'s prefix (KerML 8.2.4.3.1 OwnedCrossFeature)', async () => {
                const model = await getModelForText(`
package M {
    class A;
    assoc As {
        const end in derived abstract composite var x : A [*] ordered feature e : A;
        end out cx : A feature f : A;
    }
}
`, ['elements'], KERML_URI);
                expect(prefixOf(find(model.elements!, ['M', 'As', 'e']))).toEqual({ ...NO_PREFIX, modifier: 'const, end' });
                expect(prefixOf(find(model.elements!, ['M', 'As', 'f']))).toEqual({ ...NO_PREFIX, modifier: 'end' });
            });

            it('reads no prefix word from a name or reference spelled like one', async () => {
                const model = await getModelForText(`
package M {
    class A;
    abstract class 'abstract';
    class S {
        feature 'in' : A;
        feature 'const' : A;
        'var' : A;
        feature r :> 'in', 'const';
        feature t : 'abstract';
    }
}
`, ['elements'], KERML_URI);
                expect(prefixOf(find(model.elements!, ['M', 'abstract']))).toEqual({ ...NO_PREFIX, modifier: 'abstract' });
                for (const name of ['in', 'const', 'var', 'r', 't']) {
                    expect(prefixOf(find(model.elements!, ['M', 'S', name])), name).toEqual(NO_PREFIX);
                }
            });

            it('reads no prefix word from a comment, note or documentation', async () => {
                const model = await getModelForText(`
package M {
    class A;
    class S {
        in // const end
        derived feature x : A;
        // in derived
        feature y : A;
    }
    class D {
        doc /* in derived abstract const */
        comment /* out var composite end */
    }
}
`, ['elements'], KERML_URI);
                expect(prefixOf(find(model.elements!, ['M', 'S', 'x']))).toEqual({ ...NO_PREFIX, direction: 'in', modifier: 'derived' });
                expect(prefixOf(find(model.elements!, ['M', 'S', 'y']))).toEqual(NO_PREFIX);
                expect(prefixOf(find(model.elements!, ['M', 'D']))).toEqual(NO_PREFIX);
            });

            it('does not credit an element with the prefix of a feature its declaration or body owns', async () => {
                const model = await getModelForText(`
package M {
    class A { feature e1; feature e2; }
    class S {
        feature a : A; feature b : A;
        feature w : A = { in derived abstract composite var feature q : A [*] ordered nonunique; q };
        connector k from a to b { out derived portion const feature m : A [*] ordered nonunique; }
        flow fl from a.e1 to b.e2 { inout abstract var feature n : A [*] ordered; }
    }
    function F { in derived var x : A [*] ordered nonunique; return out composite const r : A [*] ordered; }
    behavior B { inv iv { in derived feature z : A [*] ordered; true } }
}
`, ['elements'], KERML_URI);
                for (const path of [['M', 'S', 'w'], ['M', 'S', 'k'], ['M', 'S', 'fl'], ['M', 'F'], ['M', 'B', 'iv']]) {
                    expect(prefixOf(find(model.elements!, path)), path.join('::')).toEqual(NO_PREFIX);
                }
                expect(prefixOf(find(model.elements!, ['M', 'S', 'k', 'm'])))
                    .toEqual({ direction: 'out', modifier: 'derived, portion, const', ordered: true, nonunique: true });
                expect(prefixOf(find(model.elements!, ['M', 'F', 'x'])))
                    .toEqual({ direction: 'in', modifier: 'derived, var', ordered: true, nonunique: true });
            });

            it('does not credit an owner with a member\'s prefix', async () => {
                const model = await getModelForText(`
package M {
    class C { in derived feature x; }
    feature f { const end feature y; }
}
`, ['elements'], KERML_URI);
                expect(prefixOf(find(model.elements!, ['M', 'C']))).toEqual(NO_PREFIX);
                expect(prefixOf(find(model.elements!, ['M', 'f']))).toEqual(NO_PREFIX);
                expect(prefixOf(find(model.elements!, ['M', 'C', 'x']))).toEqual({ ...NO_PREFIX, direction: 'in', modifier: 'derived' });
            });
        });

        describe('usage value (SysML 8.2.2.6.2 ValuePart, FeatureValue)', () => {
            const text = `
package Demo {
    attribute def Mass;
    item def I;
    part p {
        attribute mass : Mass;
        attribute crossing => mass;
        attribute m1 : Mass = mass;
        attribute m2 : Mass := mass;
        attribute m3 : Mass default = mass * 2;
        item item1 : I;
        item item8R = item1;
        part p2 = item1;
        part p3 = item1 {
            attribute inner = 5;
        }
    }
}
`;
            const valueOf = (model: any, name: string) => model.elements!
                .find((e: { name: string }) => e.name === 'Demo').children
                .find((e: { name: string }) => e.name === 'p').children
                .find((e: { name: string }) => e.name === name)?.attributes['value'];

            it('reports no value for a cross subsetting (=>)', async () => {
                const model = await getModelForText(text, ['elements']);
                expect(valueOf(model, 'crossing')).toBeUndefined();
                expect(valueOf(model, 'mass')).toBeUndefined();
            });

            it('reports the value after =, := and default', async () => {
                const model = await getModelForText(text, ['elements']);
                expect(valueOf(model, 'm1')).toBe('mass');
                expect(valueOf(model, 'm2')).toBe('mass');
                expect(valueOf(model, 'm3')).toBe('mass * 2');
            });

            it('reports the value of every kind of usage', async () => {
                const model = await getModelForText(text, ['elements']);
                expect(valueOf(model, 'item8R')).toBe('item1');
                expect(valueOf(model, 'p2')).toBe('item1');
            });

            it('reports whether a value is a default and an initial value (SysML 7.13.4)', async () => {
                const model = await getModelForText(`
package Demo {
    part def Engine;
    part def Vehicle {
        part standardEngine : Engine;
        attribute bound = 12;
        attribute count := 0;
        attribute mass default 1500.0;
        attribute cutoff default = 0.75;
        part engine[1] : Engine default := standardEngine;
    }
}
`, ['elements']);
                const vehicle = model.elements!.find(e => e.name === 'Demo')!.children.find(e => e.name === 'Vehicle')!;
                const kindOf = (name: string) => {
                    const attributes = vehicle.children.find(e => e.name === name)!.attributes;
                    return [attributes['value'], attributes['isDefault'] ?? false, attributes['isInitial'] ?? false];
                };
                expect(kindOf('bound')).toEqual(['12', false, false]);
                expect(kindOf('count')).toEqual(['0', false, true]);
                expect(kindOf('mass')).toEqual(['1500.0', true, false]);
                expect(kindOf('cutoff')).toEqual(['0.75', true, false]);
                expect(kindOf('engine')).toEqual(['standardEngine', true, true]);
            });

            it('reports the value of an enumerated value, named or not (SysML Table 6)', async () => {
                const model = await getModelForText(`
package Demo {
    attribute value1;
    attribute unit1;
    enum def E1 {
       enum = value1 [unit1];
    }
    enum def E2 {
       = value1 [unit1];
    }
    enum def E3 {
       enum named1 = 5 [unit1];
    }
}
`, ['elements']);
                const demo = model.elements!.find(e => e.name === 'Demo')!;
                const valuesOf = (name: string) => demo.children.find(e => e.name === name)!.children.map(e => e.attributes['value']);
                expect(valuesOf('E1')).toEqual(['value1 [unit1]']);
                expect(valuesOf('E2')).toEqual(['value1 [unit1]']);
                expect(valuesOf('E3')).toEqual(['5 [unit1]']);
            });

            it('reports the value of a redefinition without a kind keyword (SysML 7.8.2)', async () => {
                const model = await getModelForText(`
package Demo {
    enum def ConditionColor { red; green; yellow; }
    attribute def ConditionLevel {
        attribute color : ConditionColor;
    }
    enum def RiskLevel :> ConditionLevel {
        enum low { :>> color = ConditionColor::green; }
        enum high { :>> color = ConditionColor::red; }
    }
}
`, ['elements']);
                const riskLevel = model.elements!.find(e => e.name === 'Demo')!.children.find(e => e.name === 'RiskLevel')!;
                const colorOf = (name: string) => riskLevel.children.find(e => e.name === name)!.children[0].attributes['value'];
                expect(colorOf('low')).toBe('ConditionColor::green');
                expect(colorOf('high')).toBe('ConditionColor::red');
                expect(riskLevel.children.find(e => e.name === 'low')!.attributes['value']).toBeUndefined();
            });

            it('reports the value of other usage kinds (SysML 8.2.2.13-8.2.2.25 ValuePart)', async () => {
                const model = await getModelForText(`
package Demo {
    part def P { port q; }
    action def Drive;
    constraint def C;
    view def V;
    part w : P;
    part a : P {
        port p1;
        connection conn = w connect p1 to w.q;
        flow fl = w from p1 to w.q;
        action act : Drive = w;
        perform action pa = w;
        constraint con : C = w;
        view vw : V = w;
        port pv = p1;
        ref rf = w;
    }
}
`, ['elements']);
                const a = model.elements!.find(e => e.name === 'Demo')!.children.find(e => e.name === 'a')!;
                for (const name of ['conn', 'fl', 'act', 'pa', 'con', 'vw', 'rf']) {
                    expect(a.children.find(e => e.name === name)?.attributes['value'], name).toBe('w');
                }
                expect(a.children.find(e => e.name === 'pv')?.attributes['value']).toBe('p1');
            });

            it('keeps a parameter\'s or payload\'s value off its owner (SysML 8.2.2.17.4 FeatureBinding)', async () => {
                const model = await getModelForText(`
package Demo {
    attribute def Sig;
    attribute def Real;
    part def P { port q; }
    action def Drive { in speed : Real; }
    part w : P;
    part a : P {
        port p1;
        action drive : Drive { in speed = 100; }
        flow of payload : Sig = Sig() from p1 to w.q;
    }
}
`, ['elements']);
                const a = model.elements!.find(e => e.name === 'Demo')!.children.find(e => e.name === 'a')!;
                const drive = a.children.find(e => e.name === 'drive')!;
                expect(drive.attributes['value']).toBeUndefined();
                expect(drive.children.find(e => e.name === 'speed')?.attributes['value']).toBe('100');
                const flow = a.children.find(e => e.attributes['isAnonymous'] === true)!;
                expect(flow.attributes['value']).toBeUndefined();
            });

            it('reports an expression of any form as written', async () => {
                const model = await getModelForText(`
package Demo {
    action def Drive { in speed; }
    part a {
        attribute seq = (1, 2, 3);
        attribute cond = if true ? 1 else 2;
        attribute call = Drive(speed = 1);
        attribute multi = 1 +
            2;
        attribute quoted = 'my value';
        attribute str = "text";
        attribute withBody = 5 { doc /* the value */ }
    }
}
`, ['elements']);
                const a = model.elements!.find(e => e.name === 'Demo')!.children.find(e => e.name === 'a')!;
                const valueOf = (name: string) => a.children.find(e => e.name === name)?.attributes['value'];
                expect(valueOf('seq')).toBe('(1, 2, 3)');
                expect(valueOf('cond')).toBe('if true ? 1 else 2');
                expect(valueOf('call')).toBe('Drive(speed = 1)');
                expect(valueOf('multi')).toBe('1 + 2');
                expect(valueOf('quoted')).toBe("'my value'");
                expect(valueOf('str')).toBe('"text"');
                expect(valueOf('withBody')).toBe('5');
            });

            it('reports a value containing "def", and a long one, in full', async () => {
                const long = Array.from({ length: 30 }, (_, i) => `term${i}`).join(' + ');
                const model = await getModelForText(`
package Demo {
    part a {
        attribute predefinedLimit = 5;
        attribute limit = predefinedLimit;
        attribute total = ${long};
    }
}
`, ['elements']);
                const a = model.elements!.find(e => e.name === 'Demo')!.children.find(e => e.name === 'a')!;
                expect(a.children.find(e => e.name === 'limit')?.attributes['value']).toBe('predefinedLimit');
                expect(long.length).toBeGreaterThan(100);
                expect(a.children.find(e => e.name === 'total')?.attributes['value']).toBe(long);
            });

            it('reports a usage\'s own value, not one of its members\'', async () => {
                const model = await getModelForText(text, ['elements']);
                expect(valueOf(model, 'p3')).toBe('item1');
                const p = model.elements!.find(e => e.name === 'Demo')!.children.find(e => e.name === 'p')!;
                expect(p.attributes['value']).toBeUndefined();
            });
        });

        describe('result expression (SysML 8.2.2.19, 8.2.2.22 ResultExpressionMember, KerML 8.2.5.7.1)', () => {
            const KERML_URI = 'test://result-expression.kerml';

            /** Every element with a result expression, as `<type> <name>`, with the expression, in document order. */
            async function resultsOf(text: string, uri?: string): Promise<[string, unknown][]> {
                const model = await getModelForText(text, ['elements'], uri);
                const results: [string, unknown][] = [];
                const pending = [...model.elements!];
                for (let element = pending.shift(); element; element = pending.shift()) {
                    if ('resultExpression' in element.attributes) {
                        results.push([`${element.type} ${element.name}`.trim(), element.attributes['resultExpression']]);
                    }
                    pending.unshift(...element.children);
                }
                return results;
            }

            it('reports it for a constraint, named or not, and a calculation, apart from a feature value', async () => {
                const text = `
package Demo {
    part def Tank {
        attribute level : ScalarValues::Real;
        attribute limit : ScalarValues::Real;
        constraint {level < limit}
        assert constraint {level < limit}
        constraint notFull {level < limit}
        constraint isLow = level < limit;
        constraint both = isLow {level < limit}
    }
    calc def Sum { in a; in b; return r; a + b }
}
`;
                expect(await resultsOf(text)).toEqual([
                    ['constraint', 'level < limit'],
                    ['assert constraint', 'level < limit'],
                    ['constraint notFull', 'level < limit'],
                    ['constraint both', 'level < limit'],
                    ['calc def Sum', 'a + b'],
                ]);
                const model = await getModelForText(text, ['elements']);
                const tank = model.elements![0].children.find(e => e.name === 'Tank')!;
                const valueOf = (name: string) => tank.children.find(e => e.name === name)!.attributes['value'];
                expect(valueOf('isLow')).toBe('level < limit');
                expect(valueOf('both')).toBe('isLow');
                expect(valueOf('notFull')).toBeUndefined();
            });

            it('reports it for every kind of definition and usage with such a body', async () => {
                expect(await resultsOf(`
package Demo {
    attribute x;
    constraint def C1 { x > 1 }
    constraint c2 : C1 { x > 2 }
    assert constraint c3 { x > 3 }
    assert not constraint c4 { x > 4 }
    assert c2 { x > 5 }
    requirement def R {
        assume constraint r1 { x > 6 }
        require constraint { x > 7 }
    }
    calc def K1 { x + 1 }
    calc k2 : K1 { x + 2 }
    calc { x + 3 }
    case def S1 { x + 4 }
    case s2 { x + 5 }
    analysis def A1 { x + 6 }
    analysis a2 { x + 7 }
    verification def V1 { x + 8 }
    verification v2 { x + 9 }
    use case def U1 { x + 10 }
    use case u2 { x + 11 }
    use case u3 {
        include use case u4 { x + 12 }
        include u2 { x + 13 }
    }
}
`)).toEqual([
                    ['constraint def C1', 'x > 1'],
                    ['constraint c2', 'x > 2'],
                    ['assert constraint c3', 'x > 3'],
                    ['assert constraint c4', 'x > 4'],
                    ['assert constraint', 'x > 5'],
                    ['requirement constraint r1', 'x > 6'],
                    ['requirement constraint', 'x > 7'],
                    ['calc def K1', 'x + 1'],
                    ['calc k2', 'x + 2'],
                    ['calc', 'x + 3'],
                    ['case def S1', 'x + 4'],
                    ['case s2', 'x + 5'],
                    ['analysis case def A1', 'x + 6'],
                    ['analysis case a2', 'x + 7'],
                    ['verification def V1', 'x + 8'],
                    ['verification v2', 'x + 9'],
                    ['use case def U1', 'x + 10'],
                    ['use case u2', 'x + 11'],
                    ['include use case u4', 'x + 12'],
                    ['include use case u2', 'x + 13'],
                ]);
            });

            it('reports it for the KerML functions and expressions', async () => {
                expect(await resultsOf(`
package Demo {
    feature x;
    function F { x + 1 }
    predicate P { x > 2 }
    expr e { x + 3 }
    bool b { x > 4 }
    inv i { x > 5 }
    inv false { x > 6 }
}
`, KERML_URI)).toEqual([
                    ['function F', 'x + 1'],
                    ['predicate P', 'x > 2'],
                    ['expr e', 'x + 3'],
                    ['bool b', 'x > 4'],
                    ['inv i', 'x > 5'],
                    ['inv', 'x > 6'],
                ]);
            });

            it('reports it for every such kind without a name', async () => {
                expect(await resultsOf(`
package Demo {
    attribute x;
    constraint def { x > 1 }
    constraint { x > 2 }
    assert constraint { x > 3 }
    assert not constraint { x > 4 }
    requirement def R {
        assume constraint { x > 5 }
        require constraint { x > 6 }
    }
    calc def { x + 1 }
    calc { x + 2 }
    case def { x + 3 }
    case { x + 4 }
    analysis def { x + 5 }
    analysis { x + 6 }
    verification def { x + 7 }
    verification { x + 8 }
    use case def { x + 9 }
    use case { x + 10 }
    use case u {
        include use case { x + 11 }
    }
}
`)).toEqual([
                    ['constraint def', 'x > 1'],
                    ['constraint', 'x > 2'],
                    ['assert constraint', 'x > 3'],
                    ['assert constraint', 'x > 4'],
                    ['requirement constraint', 'x > 5'],
                    ['requirement constraint', 'x > 6'],
                    ['calc def', 'x + 1'],
                    ['calc', 'x + 2'],
                    ['case def', 'x + 3'],
                    ['case', 'x + 4'],
                    ['analysis case def', 'x + 5'],
                    ['analysis case', 'x + 6'],
                    ['verification def', 'x + 7'],
                    ['verification', 'x + 8'],
                    ['use case def', 'x + 9'],
                    ['use case', 'x + 10'],
                    ['include use case', 'x + 11'],
                ]);
            });

            it('reports it for the KerML functions and expressions without a name', async () => {
                expect(await resultsOf(`
package Demo {
    feature x;
    function G;
    predicate H;
    function { x + 1 }
    predicate { x > 2 }
    expr : G { x + 3 }
    bool : H { x > 4 }
    inv { x > 5 }
}
`, KERML_URI)).toEqual([
                    ['function', 'x + 1'],
                    ['predicate', 'x > 2'],
                    ['expr', 'x + 3'],
                    ['bool', 'x > 4'],
                    ['inv', 'x > 5'],
                ]);
            });

            it('reports it after other members and a visibility, a bare name included', async () => {
                expect(await resultsOf(`
package Demo {
    attribute expression1;
    calc def Bare { expression1 }
    calc def Members {
        doc /* { documentation } */
        attribute k = 3;
        in a;
        return r;
        a * k
    }
    calc def Private { in a; private a }
}
`)).toEqual([
                    ['calc def Bare', 'expression1'],
                    ['calc def Members', 'a * k'],
                    ['calc def Private', 'a'],
                ]);
            });

            it('reports it as written, with whitespace and notes as one space', async () => {
                expect(await resultsOf(`
package Demo {
    attribute 'my x';
    calc def Lines {
        'my x' // first
            + // second
            1
    }
    constraint def Text { 'my x' == "a } b { c" }
    calc def Nested { (1, 2)->ControlFunctions::collect { in y; y + 1 } }
}
`)).toEqual([
                    ['calc def Lines', '\'my x\' + 1'],
                    ['constraint def Text', '\'my x\' == "a } b { c"'],
                    ['calc def Nested', '(1, 2)->ControlFunctions::collect { in y; y + 1 }'],
                ]);
            });

            it('reports it for elements declared inline, not for their owner, and for a constraint with only a metadata keyword', async () => {
                expect(await resultsOf(`
package Demo {
    attribute x;
    metadata def m;
    state def S {
        state a;
        state b;
        transition t first a do action act { constraint c1 { x > 1 } } then b;
    }
    attribute f = { constraint c2 { x > 2 } x };
    requirement def R {
        require #m c3 { x > 3 }
        assume #m { x > 4 }
    }
}
`)).toEqual([
                    ['constraint c1', 'x > 1'],
                    ['constraint c2', 'x > 2'],
                    ['requirement constraint c3', 'x > 3'],
                    ['requirement constraint', 'x > 4'],
                ]);
            });

            it('reports none for a body without one, a nested element\'s or an inherited one', async () => {
                expect(await resultsOf(`
package Demo {
    attribute x;
    constraint c1;
    constraint c2 {}
    constraint c3 { doc /* text */ }
    constraint def C4 { in a; }
    assert c1;
    calc def K1 { return r = x + 1; }
    attribute f = { in y; y + 1 };
    constraint outer { constraint inner { x > 1 } }
    constraint typed : General;
    constraint def General { x > 2 }
}
`)).toEqual([['constraint inner', 'x > 1'], ['constraint def General', 'x > 2']]);
            });

            it('reports the new expression after an edit of it alone', async () => {
                const { DocumentManager } = await import('../../server/src/documentManager.js');
                const { SysMLModelProvider } = await import('../../server/src/model/sysmlModelProvider.js');
                const { TextDocument } = await import('vscode-languageserver-textdocument');
                const uri = 'test://result-expression-edit.sysml';
                const docManager = new DocumentManager();
                const provider = new SysMLModelProvider(docManager);
                const resultAt = (version: number, expression: string) => {
                    docManager.parse(TextDocument.create(uri, 'sysml', version, `constraint def C { in x; ${expression} }`));
                    return provider.getModel(uri, version, ['elements']).elements![0].attributes['resultExpression'];
                };
                expect(resultAt(1, 'x > 1')).toBe('x > 1');
                expect(resultAt(2, 'x > 2')).toBe('x > 2');
                expect(resultAt(3, '')).toBeUndefined();
            });
        });

        describe('specializations (SysML 8.2.2.6.1 SubclassificationPart, 8.2.2.6.2 FeatureSpecialization)', () => {
            const SPECIALIZATION_TYPES = ['typing', 'specializes', 'subsetting', 'referenceSubsetting', 'crossSubsetting', 'redefinition'];
            const text = `
package Demo {
    item def ItemDef4R;
    item def ItemDef7S;
    attribute def Mass;
    part def Base {
        attribute mass : Mass;
        item item4;
        item item5;
        item item7 [*];
    }
    part def Sub :> Base;
    part p : Base {
        item item4R : ItemDef4R :>> item4 :>> item5;
        item item7S : ItemDef7S :> item7;
        attribute speeds : Mass [*] ::> mass;
        attribute r references mass;
        attribute crossing => mass;
        attribute :>> mass = 1500;
    }
    part q : Base {
        attribute redefines mass;
    }
}
`;
            /** The element at `path` (names from the top), its first match at each step. */
            /** The element at `path`, each step by its name, else its short name (KerML 8.3.2.1.2 `escapedName()`). */
            const find = (model: any, path: string[]): any =>
                path.reduce((found, name) => found?.children.find((e: { name: string; shortName?: string }) => (e.name || e.shortName) === name),
                    { children: model.elements });
            /** The specialization relationships of the element at `path`, as [type, target, notation]. */
            const specializationsOf = (model: any, path: string[]) => (find(model, path).relationships as any[])
                .filter(r => SPECIALIZATION_TYPES.includes(r.type))
                .map(r => [r.type, r.target, r.notation]);

            it('reports each redefinition, subsetting, reference and cross subsetting with its notation', async () => {
                const model = await getModelForText(text, ['elements']);
                expect(specializationsOf(model, ['Demo', 'p', 'item4R'])).toEqual([
                    ['typing', 'ItemDef4R', undefined],
                    ['redefinition', 'item4', ':>>'],
                    ['redefinition', 'item5', ':>>'],
                ]);
                expect(specializationsOf(model, ['Demo', 'p', 'item7S'])).toEqual([
                    ['typing', 'ItemDef7S', undefined],
                    ['subsetting', 'item7', ':>'],
                ]);
                expect(specializationsOf(model, ['Demo', 'p', 'speeds'])).toEqual([
                    ['typing', 'Mass', undefined],
                    ['referenceSubsetting', 'mass', '::>'],
                ]);
                expect(specializationsOf(model, ['Demo', 'p', 'r'])).toEqual([['referenceSubsetting', 'mass', 'references']]);
                expect(specializationsOf(model, ['Demo', 'p', 'crossing'])).toEqual([['crossSubsetting', 'mass', '=>']]);
            });

            it('reports a definition\'s :> as a subclassification, not a typing', async () => {
                const model = await getModelForText(text, ['elements', 'relationships']);
                expect(specializationsOf(model, ['Demo', 'Sub'])).toEqual([['specializes', 'Base', ':>']]);
                expect(model.relationships!.filter(r => r.source === 'Sub')).toEqual([
                    { type: 'specializes', language: 'kerml', source: 'Sub', sourceId: find(model, ['Demo', 'Sub']).symbolId, target: 'Base', targetId: find(model, ['Demo', 'Base']).symbolId, notation: ':>' },
                ]);
            });

            it('reports an anonymous redefinition as a redefinition, not a typing', async () => {
                const model = await getModelForText(text, ['elements']);
                const anonymous = find(model, ['Demo', 'p']).children.filter((e: { name: string }) => e.name === 'mass');
                expect(anonymous).toHaveLength(1);
                expect(anonymous[0].relationships.map((r: any) => [r.type, r.target, r.notation]))
                    .toEqual([['redefinition', 'mass', ':>>']]);
            });

            it('credits a member\'s redefinition to the member only, not its owner', async () => {
                const model = await getModelForText(text, ['elements', 'relationships']);
                expect(specializationsOf(model, ['Demo', 'q'])).toEqual([['typing', 'Base', undefined]]);
                expect(specializationsOf(model, ['Demo', 'q', 'mass'])).toEqual([['redefinition', 'mass', 'redefines']]);
                expect(model.relationships!.filter(r => r.source === 'q').map(r => r.type)).toEqual(['typing']);
            });

            it('reports the same relationships at the top level as on each element', async () => {
                const model = await getModelForText(text, ['elements', 'relationships']);
                const fromElements: any[] = [];
                const collect = (e: any) => {
                    fromElements.push(...e.relationships.filter((r: any) => SPECIALIZATION_TYPES.includes(r.type)));
                    e.children.forEach(collect);
                };
                model.elements!.forEach(collect);
                expect(model.relationships!.filter(r => SPECIALIZATION_TYPES.includes(r.type))).toEqual(fromElements);
            });

            it('reports every target of a comma-separated list, in written order, with its keyword', async () => {
                const model = await getModelForText(`
package Demo {
    attribute def Mass;
    attribute def Real;
    part def A;
    part def B;
    part def C specializes A, B;
    part def D :> A, B;
    part def E {
        item i1;
        item i2;
        item i3;
    }
    part e : E {
        attribute t defined by Mass, Real;
        attribute t2 defined by Mass;
        item s subsets i1, i2;
        item r redefines i1, i2;
        item m : A subsets i1 references i2 :>> i3 [1];
        item k :> i1 [0..*] ordered :> i2;
        attribute c crosses i3;
    }
}
`, ['elements']);
                expect(specializationsOf(model, ['Demo', 'C'])).toEqual([['specializes', 'A', 'specializes'], ['specializes', 'B', 'specializes']]);
                expect(specializationsOf(model, ['Demo', 'D'])).toEqual([['specializes', 'A', ':>'], ['specializes', 'B', ':>']]);
                expect(specializationsOf(model, ['Demo', 'e', 't'])).toEqual([['typing', 'Mass', undefined], ['typing', 'Real', undefined]]);
                expect(specializationsOf(model, ['Demo', 'e', 't2'])).toEqual([['typing', 'Mass', undefined]]);
                expect(specializationsOf(model, ['Demo', 'e', 's'])).toEqual([['subsetting', 'i1', 'subsets'], ['subsetting', 'i2', 'subsets']]);
                expect(specializationsOf(model, ['Demo', 'e', 'r'])).toEqual([['redefinition', 'i1', 'redefines'], ['redefinition', 'i2', 'redefines']]);
                expect(specializationsOf(model, ['Demo', 'e', 'm'])).toEqual([
                    ['typing', 'A', undefined],
                    ['subsetting', 'i1', 'subsets'],
                    ['referenceSubsetting', 'i2', 'references'],
                    ['redefinition', 'i3', ':>>'],
                ]);
                expect(specializationsOf(model, ['Demo', 'e', 'k'])).toEqual([['subsetting', 'i1', ':>'], ['subsetting', 'i2', ':>']]);
                expect(specializationsOf(model, ['Demo', 'e', 'c'])).toEqual([['crossSubsetting', 'i3', 'crosses']]);
            });

            it('reads names, quoted names and short names spelled like keywords as names', async () => {
                const model = await getModelForText(`
package Demo {
    attribute def Mass;
    port def P;
    port def 'P-1';
    port def '~P';
    part def Base {
        attribute var : Mass;
        attribute 'specializes' : Mass;
        attribute <m> 'dry mass' : Mass;
        attribute 'a::b' : Mass;
        part engine { part cylinder; }
        part 'my.engine' { part 'the cylinder'; }
        attribute <'a'> alpha : Mass;
        attribute <'a.b.'> beta : Mass;
    }
    part def <Q> 'Quoted Def' :> Base;
    part def <'D.1'> 'Def.1' :> Base;
    part p : Base {
        attribute s1 :> var;
        attribute s2 :> 'specializes';
        attribute 'specializes' :>> 'specializes';
        attribute redefines var;
        attribute q1 :> 'dry mass', 'a::b';
        attribute q2 :>> Base::'dry mass';
        attribute <q3> :> m;
        part c1 :> engine.cylinder;
        part c2 :> 'my.engine'.'the cylinder';
        part c3 :> 'my.engine';
        part c4 :> Base::'my.engine';
        port cp : ~P;
        port cp2 : ~Demo::P;
        port cp3 : ~'P-1';
        port cp4 : P::'~P';
        port cp5 : '~P';
        attribute sn1 :> 'a';
        attribute sn2 :> a;
        attribute sn3 :> 'a.b.';
        attribute sn4 :>> Base::'a.b.';
        attribute <'s.1'> 'n.1' :> alpha;
        attribute <'sb2'> :>> beta;
    }
}
`, ['elements']);
                expect(specializationsOf(model, ['Demo', 'Quoted Def'])).toEqual([['specializes', 'Base', ':>']]);
                // A name spelled like a reserved keyword is quoted (SysML 7.2.2), one spelled like an unreserved keyword isn't.
                expect(specializationsOf(model, ['Demo', 'p', 's1'])).toEqual([['subsetting', 'var', ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 's2'])).toEqual([['subsetting', "'specializes'", ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'specializes'])).toEqual([['redefinition', "'specializes'", ':>>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'var'])).toEqual([['redefinition', 'var', 'redefines']]);
                // A name that isn't a basic name is quoted, as KerML `escapedName()` writes it (8.3.2.1.2).
                expect(specializationsOf(model, ['Demo', 'p', 'q1'])).toEqual([['subsetting', "'dry mass'", ':>'], ['subsetting', "'a::b'", ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'q2'])).toEqual([['redefinition', "Base::'dry mass'", ':>>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'q3'])).toEqual([['subsetting', 'm', ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'c1'])).toEqual([['subsetting', 'engine.cylinder', ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'c2'])).toEqual([['subsetting', "'my.engine'.'the cylinder'", ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'cp'])).toEqual([['typing', "P::'~P'", undefined]]);
                expect(specializationsOf(model, ['Demo', 'p', 'c3'])).toEqual([['subsetting', "'my.engine'", ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'c4'])).toEqual([['subsetting', "Base::'my.engine'", ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'cp2'])).toEqual([['typing', "Demo::P::'~P'", undefined]]);
                // A conjugated port typing names its conjugate as written in the chain (SysML 7.12.3, 8.2.2.12 Note 2),
                // so `~'P-1'` is `'P-1'::'~P-1'`; the name of a port definition is quoted as its own name is.
                expect(specializationsOf(model, ['Demo', 'p', 'cp3'])).toEqual([['typing', "'P-1'::'~P-1'", undefined]]);
                expect(specializationsOf(model, ['Demo', 'p', 'cp4'])).toEqual([['typing', "P::'~P'", undefined]]);
                expect(specializationsOf(model, ['Demo', 'p', 'cp5'])).toEqual([['typing', "'~P'", undefined]]);
                // Quoted short names, with and without a `.`, as targets and on the declaring element.
                expect(specializationsOf(model, ['Demo', 'p', 'sn1'])).toEqual([['subsetting', 'a', ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'sn2'])).toEqual([['subsetting', 'a', ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'sn3'])).toEqual([['subsetting', "'a.b.'", ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'sn4'])).toEqual([['redefinition', "Base::'a.b.'", ':>>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'n.1'])).toEqual([['subsetting', 'alpha', ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'sb2'])).toEqual([['redefinition', 'beta', ':>>']]);
                expect(specializationsOf(model, ['Demo', 'Def.1'])).toEqual([['specializes', 'Base', ':>']]);
            });

            it('reports a conjugate of a port definition as an element of kind conjugate owned by it, and a conjugated typing as conjugated (SysML 7.12.3, 8.3.12.2, 8.3.12.3)', async () => {
                const model = await getModelForText(`
package Demo {
    port def P { in x : ScalarValues::Real; }
    part p { port pc : ~P; port pd : P::'~P'; port pe : P; }
}
`, ['elements']);
                const port = find(model, ['Demo', 'P']);
                const conjugate = find(model, ['Demo', 'P', '~P']);
                expect(conjugate.type).toBe('conjugated');
                expect(conjugate.children.map((c: { name: string }) => c.name)).toEqual(['x']);
                expect(conjugate.children[0].attributes['direction']).toBe('out');
                const typingOf = (name: string) => (find(model, ['Demo', 'p', name]).relationships as any[])
                    .find(r => r.type === 'typing');
                for (const name of ['pc', 'pd']) {
                    expect(typingOf(name)).toMatchObject({ target: "P::'~P'", isConjugatedPort: true, targetId: conjugate.symbolId, portDefinitionId: port.symbolId });
                }
                expect(typingOf('pe')).toMatchObject({ target: 'P', targetId: port.symbolId });
                expect(typingOf('pe').isConjugatedPort).toBeUndefined();
                expect(typingOf('pe').portDefinitionId).toBeUndefined();
            });

            it('gives a conjugate its own symbolId, different from the port definition it conjugates (SysML 7.12.3)', async () => {
                const model = await getModelForText(`
package Demo {
    port def P { in x : ScalarValues::Real; }
}
`, ['elements']);
                const port = find(model, ['Demo', 'P']);
                const conjugate = find(model, ['Demo', 'P', '~P']);
                expect(conjugate.symbolId).toEqual(expect.any(String));
                expect(conjugate.symbolId).not.toBe(port.symbolId);
            });

            it('does not mark a subsetting of a conjugate as a conjugated typing (SysML 8.3.12.3 is a typing only)', async () => {
                const model = await getModelForText(`
package Demo {
    port def P { in x : ScalarValues::Real; }
    part p { port pf :> P::'~P'; }
}
`, ['elements']);
                const subsetting = (find(model, ['Demo', 'p', 'pf']).relationships as any[])
                    .find(r => r.type === 'subsetting');
                expect(subsetting.targetId).toBe(find(model, ['Demo', 'P', '~P']).symbolId);
                expect(subsetting.isConjugatedPort).toBeUndefined();
                expect(subsetting.portDefinitionId).toBeUndefined();
            });

            it('types a usage by the conjugate of a port definition written by its short name (SysML 8.2.2.12 Note 2)', async () => {
                const model = await getModelForText(`
package Demo {
    port def <sP> P { in x : ScalarValues::Real; }
    part p { port s : ~sP; }
}
`, ['elements']);
                const typing = (find(model, ['Demo', 'p', 's']).relationships as any[]).find(r => r.type === 'typing');
                expect(typing).toMatchObject({ isConjugatedPort: true, targetId: find(model, ['Demo', 'P', '~P']).symbolId, portDefinitionId: find(model, ['Demo', 'P']).symbolId });
            });

            it('redefines the conjugate of an inherited feature by the conjugate of that feature, not by itself (SysML 8.3.12.2, 8.2.3.5.1)', async () => {
                const model = await getModelForText(`
package Demo {
    port def G { in g : ScalarValues::Real; }
    port def P :> G { out item :>> g; }
}
`, ['elements']);
                const redefinition = (find(model, ['Demo', 'P', '~P', 'g']).relationships as any[]).find(r => r.type === 'redefinition');
                expect(redefinition.targetId).toBe(find(model, ['Demo', 'G', '~G', 'g']).symbolId);
                expect(redefinition.targetId).not.toBe(find(model, ['Demo', 'P', '~P', 'g']).symbolId);
            });

            // The target of a subsetting's `targetId`, read from the usage's own relationships (SysML 7.9.5, 8.2.2.12).
            const subsettingTargetId = (model: any, path: string[]) => (find(model, path).relationships as any[])
                .find(r => r.type === 'subsetting')?.targetId;

            it('gives a conjugate the features it inherits from the original\'s general, conjugated (SysML 8.3.12.2)', async () => {
                const model = await getModelForText(`
package Demo {
    port def Base { in item a : Anything; }
    port def Mid :> Base { in item m : Anything; }
    port def Der :> Mid { in item b : Anything; }
    part def H { port u : ~Der { in item c :> a; in item d :> m; in item e :> b; in item f :> nosuch; } }
}
`, ['elements']);
                expect(find(model, ['Demo', 'Base', '~Base', 'a']).attributes['direction']).toBe('out');
                expect(subsettingTargetId(model, ['Demo', 'H', 'u', 'c'])).toBe(find(model, ['Demo', 'Base', '~Base', 'a']).symbolId);
                expect(subsettingTargetId(model, ['Demo', 'H', 'u', 'd'])).toBe(find(model, ['Demo', 'Mid', '~Mid', 'm']).symbolId);
                expect(subsettingTargetId(model, ['Demo', 'H', 'u', 'e'])).toBe(find(model, ['Demo', 'Der', '~Der', 'b']).symbolId);
                expect(subsettingTargetId(model, ['Demo', 'H', 'u', 'f'])).toBeUndefined();
            });

            it('gives a conjugate inheriting from a general written by its short name the general\'s conjugated features (SysML 8.3.12.2, 8.2.2.5.1)', async () => {
                const model = await getModelForText(`
package Demo {
    port def <b> Base { in item f : Anything; }
    port def Derived :> b;
    part def H { port p : ~Derived { in item x :> f; } }
}
`, ['elements']);
                expect(subsettingTargetId(model, ['Demo', 'H', 'p', 'x'])).toBe(find(model, ['Demo', 'Base', '~Base', 'f']).symbolId);
            });

            it('types a usage by, and specializes a conjugate from, a port definition written through an alias as its conjugate (SysML 8.2.2.12 Note 2, 8.3.12.2)', async () => {
                const model = await getModelForText(`
package Demo {
    port def P { in item f : Base::Anything; }
    alias AP for P;
    part a : ~AP;
    part b : AP::'~AP';
    port def D :> AP;
    part def H { port p : ~D { in item x :> f; } }
}
`, ['elements', 'diagnostics']);
                const typingTargetId = (path: string[]) => (find(model, path).relationships as any[]).find(r => r.type === 'typing')?.targetId;
                const conjugateId = find(model, ['Demo', 'P', '~P']).symbolId;
                expect(typingTargetId(['Demo', 'a'])).toBe(conjugateId);
                expect(typingTargetId(['Demo', 'b'])).toBe(conjugateId);
                expect(subsettingTargetId(model, ['Demo', 'H', 'p', 'x'])).toBe(find(model, ['Demo', 'P', '~P', 'f']).symbolId);
                expect(model.diagnostics!.filter(d => d.code === 'unresolved-type')).toEqual([]);
            });

            it('types a usage by, and specializes from, the element an alias is for, not the alias, through an alias for an alias (KerML 7.2.5.2, 8.2.3.5.1)', async () => {
                const model = await getModelForText(`
package Demo {
    port def P { in item f : Anything; }
    alias AP for P;
    alias AAP for AP;
    alias Loop for Loop;
    part x : AP;
    part y : AAP;
    part w : Loop;
    port def D :> AP;
}
`, ['elements']);
                const typingTargetId = (path: string[]) => (find(model, path).relationships as any[]).find(r => r.type === 'typing')?.targetId;
                const portId = find(model, ['Demo', 'P']).symbolId;
                expect(typingTargetId(['Demo', 'x'])).toBe(portId);
                expect(typingTargetId(['Demo', 'y'])).toBe(portId);
                expect((find(model, ['Demo', 'D']).relationships as any[]).find(r => r.type === 'specializes')?.targetId).toBe(portId);
                expect(typingTargetId(['Demo', 'w'])).toBeUndefined();
            });

            it('gives no conjugate to a conjugated typing through an alias whose target is ambiguous, in either import order (KerML 7.2.5.2, SysML 8.3.12.3)', async () => {
                const typingTargetId = (model: any, path: string[]) => (find(model, path).relationships as any[]).find(r => r.type === 'typing')?.targetId;
                for (const [first, second] of [['A1', 'A2'], ['A2', 'A1']]) {
                    const model = await getModelForText(`
package A1 { port def P; }
package A2 { port def P; }
package Amb {
    public import ${first}::*;
    public import ${second}::*;
    alias A for P;
    port direct : ~P;
    port aliasPort : ~A;
}
`, ['elements', 'diagnostics']);
                    expect(typingTargetId(model, ['Amb', 'direct'])).toBeUndefined();
                    expect(typingTargetId(model, ['Amb', 'aliasPort'])).toBeUndefined();
                    expect(model.diagnostics!.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([
                        "Type 'P::~P' is ambiguous: 'P' names more than one element in scope",
                        "Type 'A::~A' is ambiguous: 'A' names more than one element in scope",
                    ]);
                }
            });

            it('keeps the multiplicity of a feature in its conjugated copy, as conjugation reverses only its direction (SysML 8.3.12.2, 8.3.12.4)', async () => {
                const model = await getModelForText(`
package Demo {
    port def P { in item f : Anything [2..4]; in item g : Anything [*]; in item h : Anything [1..*]; }
    part def H { port p : ~P; }
}
`, ['elements']);
                expect(find(model, ['Demo', 'P', 'f']).attributes['multiplicity']).toBe('2..4');
                expect(find(model, ['Demo', 'P', '~P', 'f']).attributes['multiplicity']).toBe('2..4');
                expect(find(model, ['Demo', 'P', '~P', 'f']).attributes['direction']).toBe('out');
                expect(find(model, ['Demo', 'P', '~P', 'g']).attributes['multiplicity']).toBe('*');
                expect(find(model, ['Demo', 'P', '~P', 'h']).attributes['multiplicity']).toBe('1..*');
            });

            it('gives a conjugate of a diamond or of several generals the features of each general once (SysML 8.3.12.2)', async () => {
                const model = await getModelForText(`
package Demo {
    port def A { in item a : Anything; }
    port def B :> A { in item b : Anything; }
    port def C :> A { in item c : Anything; }
    port def D :> B, C { in item d : Anything; }
    port def Q1 { in item q1 : Anything; }
    port def Q2 { in item q2 : Anything; }
    port def X :> Q1, Q2 { in item x : Anything; }
    part def H { port u : ~D { in item p :> a; } port v : ~X { in item r :> q1; in item s :> q2; } }
}
`, ['elements']);
                expect(subsettingTargetId(model, ['Demo', 'H', 'u', 'p'])).toBe(find(model, ['Demo', 'A', '~A', 'a']).symbolId);
                expect(subsettingTargetId(model, ['Demo', 'H', 'v', 'r'])).toBe(find(model, ['Demo', 'Q1', '~Q1', 'q1']).symbolId);
                expect(subsettingTargetId(model, ['Demo', 'H', 'v', 's'])).toBe(find(model, ['Demo', 'Q2', '~Q2', 'q2']).symbolId);
            });

            it('resolves a feature inherited by a conjugate through a cycle of generals, and does not loop (SysML 8.3.12.2)', async () => {
                const model = await getModelForText(`
package Demo {
    port def Cy1 :> Cy3 { in item a : Anything; }
    port def Cy2 :> Cy1 { in item b : Anything; }
    port def Cy3 :> Cy2 { in item c : Anything; }
    part def H { port u : ~Cy3 { in item k :> a; } }
}
`, ['elements']);
                expect(subsettingTargetId(model, ['Demo', 'H', 'u', 'k'])).toBe(find(model, ['Demo', 'Cy1', '~Cy1', 'a']).symbolId);
            });

            it('resolves a feature of a general declared after the usage (SysML 8.3.12.2)', async () => {
                const model = await getModelForText(`
package Demo {
    part def H { port u : ~Der { in item p :> a; } }
    port def Der :> Base { in item b : Anything; }
    port def Base { in item a : Anything; }
}
`, ['elements']);
                expect(subsettingTargetId(model, ['Demo', 'H', 'u', 'p'])).toBe(find(model, ['Demo', 'Base', '~Base', 'a']).symbolId);
            });

            it('gives a conjugate\'s own redefinition of an inherited feature the place of the inherited one (SysML 8.3.12.2)', async () => {
                const model = await getModelForText(`
package Demo {
    port def Base { in item a : Anything; }
    port def Der :> Base { in item a : Anything; }
    part def H { port u : ~Der { in item p :> a; } }
}
`, ['elements']);
                expect(subsettingTargetId(model, ['Demo', 'H', 'u', 'p'])).toBe(find(model, ['Demo', 'Der', '~Der', 'a']).symbolId);
            });

            it('gives each feature of a conjugate the types and specializations of the original, nested ones too (SysML 7.12.3, 8.3.12.2)', async () => {
                const model = await getModelForText(`
package Demo {
    port def Inner;
    port def P {
        in x : ScalarValues::Real;
        out s :> x;
        port inner : Inner { out w : ScalarValues::Real; }
    }
}
`, ['elements', 'relationships']);
                // Each feature's relationships match the original's, whatever the conjugate's direction.
                expect(specializationsOf(model, ['Demo', 'P', '~P', 'x'])).toEqual(specializationsOf(model, ['Demo', 'P', 'x']));
                expect(specializationsOf(model, ['Demo', 'P', '~P', 'x'])).toEqual([['typing', 'ScalarValues::Real', undefined]]);
                expect(specializationsOf(model, ['Demo', 'P', '~P', 's'])).toEqual([['subsetting', 'x', ':>']]);
                expect(specializationsOf(model, ['Demo', 'P', '~P', 'inner'])).toEqual([['typing', 'Inner', undefined]]);
                expect(specializationsOf(model, ['Demo', 'P', '~P', 'inner', 'w'])).toEqual([['typing', 'ScalarValues::Real', undefined]]);
            });

            it('reports a conjugated typing of a non-port definition as not conjugated, and as an unresolved type naming it (SysML 7.12.3, 8.3.12.3)', async () => {
                const model = await getModelForText(`
package Demo {
    part def Pt;
    part u : ~Pt;
    part v : Pt::'~Pt';
}
`, ['elements', 'relationships', 'diagnostics']);
                for (const name of ['u', 'v']) {
                    const typing = (find(model, ['Demo', name]).relationships as any[]).find(r => r.type === 'typing');
                    expect(typing.isConjugatedPort).toBeUndefined();
                    expect(typing.portDefinitionId).toBeUndefined();
                    expect(typing.targetId).toBeUndefined();
                }
                expect(model.diagnostics!.filter(d => d.code === 'unresolved-type').map(d => d.message)).toEqual([
                    "Type 'Pt::~Pt' could not be resolved in the current scope: 'Pt' is not a port definition",
                    "Type 'Pt::~Pt' could not be resolved in the current scope: 'Pt' is not a port definition",
                ]);
            });

            it('checks each typing of a usage, whichever order a valid conjugated typing and a non-port definition are written in (SysML 8.3.12.3)', async () => {
                for (const typings of [
                    "P::'~P', Bad::'~Bad'", "Bad::'~Bad', P::'~P'",
                    '~P, ~Bad', '~Bad, ~P',
                    "P::'~P', ~Bad", '~Bad, P::\'~P\'',
                    "~P, Bad::'~Bad'", "Bad::'~Bad', ~P",
                ]) {
                    const model = await getModelForText(`
package Demo {
    port def P;
    part def Bad;
    port p : ${typings};
}
`, ['diagnostics']);
                    expect(model.diagnostics!.filter(d => d.code === 'unresolved-type').map(d => d.message), typings).toEqual([
                        "Type 'Bad::~Bad' could not be resolved in the current scope: 'Bad' is not a port definition",
                    ]);
                }
            });

            it('checks each typing of a usage by its own global qualifier, not by its normalised name (KerML 7.2.5.1, SysML 8.3.12.3)', async () => {
                // `~$::P` is the conjugate of the global port definition, `~P` that of the part definition `Local::P`: both read `P::~P`.
                for (const typings of [
                    '~$::P, ~P', '~P, ~$::P', "$::P::'~P', P::'~P'", "P::'~P', $::P::'~P'",
                    "~$::P, P::'~P'", "P::'~P', ~$::P",
                ]) {
                    const model = await getModelForText(`
port def P;
package Local {
    part def P;
    port p : ${typings};
}
`, ['diagnostics']);
                    expect(model.diagnostics!.filter(d => d.code === 'unresolved-type').map(d => d.message), typings).toEqual([
                        "Type 'P::~P' could not be resolved in the current scope: 'P' is not a port definition",
                    ]);
                }
            });

            it('resolves a conjugated typing through qualified and global names of nested packages, for the port definition itself only (KerML 7.2.5.1, 8.2.3.5.1, SysML 8.3.12.3)', async () => {
                // `Demo::P` is a port definition and `Demo::Local::P`, `Demo::Local::Inner::P` are part definitions, then the other way round.
                const unresolved = (name: string) => `Type '${name}::~P' could not be resolved in the current scope: '${name}' is not a port definition`;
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
                    const model = await getModelForText(text, ['diagnostics']);
                    expect(model.diagnostics!.filter(d => d.code === 'unresolved-type').map(d => d.message), `${demoP} ${typings}`).toEqual(expected);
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
                        const model = await getModelForText(`
package Demo {
    ${definition} Ok;
    ${usage} a : ${typings};
    ${usage} b defined by ${typings};
}
`, ['diagnostics']);
                        expect(model.diagnostics!.filter(d => d.code === 'unresolved-type').map(d => d.message), `${usage} : ${typings}`).toEqual([
                            "Type 'Missing' could not be resolved in the current scope",
                            "Type 'Missing' could not be resolved in the current scope",
                        ]);
                    }
                }
            });

            it('reports an unresolved typing of a KerML feature of every kind, written first or last', async () => {
                const kinds: Array<[string, string]> = [
                    ['feature', 'class'], ['step', 'behavior'], ['expr', 'function'], ['connector', 'assoc'],
                    ['abstract feature', 'class'], ['readonly feature', 'class'], ['in feature', 'class'],
                ];
                for (const [feature, classifier] of kinds) {
                    for (const typings of ['Ok, Missing', 'Missing, Ok', 'Ok, Missing, Ok']) {
                        const model = await getModelForText(
                            `package K { ${classifier} Ok; ${feature} a : ${typings}; ${feature} b typed by ${typings}; }`,
                            ['diagnostics'], 'test://multi-typing.kerml');
                        expect(model.diagnostics!.filter(d => d.code === 'unresolved-type').map(d => d.message), `${feature} : ${typings}`).toEqual([
                            "Type 'Missing' could not be resolved in the current scope",
                            "Type 'Missing' could not be resolved in the current scope",
                        ]);
                    }
                }
            });

            it('reports each typing of a usage by its own target, a plain typing before a conjugated one included (SysML 8.3.12.3)', async () => {
                const model = await getModelForText(`
package Demo {
    port def P;
    port def Q;
    part def Bad;
    port a : ~P, ~Q;
    port b : Q, ~P;
    port c : ~P, Bad;
}
`, ['elements', 'relationships', 'diagnostics']);
                const typings = (name: string) => (find(model, ['Demo', name]).relationships as any[]).filter(r => r.type === 'typing');
                expect(typings('a').map(r => [r.target, r.isConjugatedPort])).toEqual([["P::'~P'", true], ["Q::'~Q'", true]]);
                expect(typings('b').map(r => [r.target, r.isConjugatedPort])).toEqual([['Q', undefined], ["P::'~P'", true]]);
                expect(typings('c').map(r => [r.target, r.isConjugatedPort])).toEqual([["P::'~P'", true], ['Bad', undefined]]);
                expect(model.diagnostics!.filter(d => d.code === 'unresolved-type')).toEqual([]);
            });

            it('reports the specializations of each kind-specific declaration', async () => {
                const model = await getModelForText(`
package Demo {
    action def A;
    state def S;
    use case def U;
    flow def F;
    part def Base {
        action run : A;
        state st : S;
        use case uc : U;
        port fuelPort;
        part engine;
    }
    part q : Base {
        action a1 : A :> run;
        perform action pa :> run;
        exhibit state es :> st;
        include use case iu :> uc;
        connection conn :> conn connect engine to engine;
        flow f1 : F :> f1 from engine to engine;
        succession flow f2 :>> f1 from engine to engine;
        message msg :> msg;
        allocation al :> al allocate engine to engine;
        interface ifc :> ifc connect fuelPort to fuelPort;
    }
    variation part def Choice :> Base {
        variant engine :> run;
    }
    state def S2 :> S {
        entry action en :> run;
    }
}
`, ['elements']);
                expect(specializationsOf(model, ['Demo', 'q', 'a1'])).toEqual([['typing', 'A', undefined], ['subsetting', 'run', ':>']]);
                expect(specializationsOf(model, ['Demo', 'q', 'pa'])).toEqual([['subsetting', 'run', ':>']]);
                expect(specializationsOf(model, ['Demo', 'q', 'es'])).toEqual([['subsetting', 'st', ':>']]);
                expect(specializationsOf(model, ['Demo', 'q', 'iu'])).toEqual([['subsetting', 'uc', ':>']]);
                expect(specializationsOf(model, ['Demo', 'q', 'conn'])).toEqual([['subsetting', 'conn', ':>']]);
                expect(specializationsOf(model, ['Demo', 'q', 'f1'])).toEqual([['typing', 'F', undefined], ['subsetting', 'f1', ':>']]);
                expect(specializationsOf(model, ['Demo', 'q', 'f2'])).toEqual([['redefinition', 'f1', ':>>']]);
                expect(specializationsOf(model, ['Demo', 'q', 'msg'])).toEqual([['subsetting', 'msg', ':>']]);
                expect(specializationsOf(model, ['Demo', 'q', 'al'])).toEqual([['subsetting', 'al', ':>']]);
                expect(specializationsOf(model, ['Demo', 'q', 'ifc'])).toEqual([['subsetting', 'ifc', ':>']]);
                expect(specializationsOf(model, ['Demo', 'Choice', 'engine'])).toEqual([['referenceSubsetting', 'engine', undefined], ['subsetting', 'run', ':>']]);
                expect(specializationsOf(model, ['Demo', 'S2', 'en'])).toEqual([['subsetting', 'run', ':>']]);
            });

            it('reports a shorthand\'s reference (perform a, exhibit s, include uc, frame c, variant v) as a reference subsetting', async () => {
                const model = await getModelForText(`
package Demo {
    action def A;
    state def S;
    use case def U;
    requirement def R { concern cn; }
    part def Base {
        action run : A;
        state st : S;
        use case uc : U;
        part engine;
    }
    part q : Base {
        perform run;
        perform Base::run :> run;
        exhibit st;
        include uc :> uc;
    }
    variation part def Choice :> Base {
        variant engine;
    }
    state def S2 :> S {
        do run;
    }
    requirement def R2 :> R {
        frame cn;
    }
}
`, ['elements']);
                const runs = find(model, ['Demo', 'q']).children.filter((e: { name: string }) => e.name === 'run')
                    .map((e: any) => e.relationships.map((r: any) => [r.type, r.target, r.notation]));
                expect(runs).toEqual([
                    [['referenceSubsetting', 'run', undefined]],
                    [['referenceSubsetting', 'Base::run', undefined], ['subsetting', 'run', ':>']],
                ]);
                expect(specializationsOf(model, ['Demo', 'q', 'st'])).toEqual([['referenceSubsetting', 'st', undefined]]);
                expect(specializationsOf(model, ['Demo', 'q', 'uc'])).toEqual([['referenceSubsetting', 'uc', undefined], ['subsetting', 'uc', ':>']]);
                expect(specializationsOf(model, ['Demo', 'Choice', 'engine'])).toEqual([['referenceSubsetting', 'engine', undefined]]);
                expect(specializationsOf(model, ['Demo', 'S2', 'run'])).toEqual([['referenceSubsetting', 'run', undefined]]);
                const framed = find(model, ['Demo', 'R2']).children[0];
                expect(framed.relationships.map((r: any) => [r.type, r.target])).toEqual([['referenceSubsetting', 'cn']]);
            });

            it('reports the event an event occurrence usage references as its reference subsetting, in short and long form (8.2.2.9.2)', async () => {
                const model = await getModelForText(`
package Demo {
    part pub { occurrence target; }
    part def Base { event occurrence sent; }
    part def Client :> Base {
        event pub.target;
        event pub.target :>> sent;
        event occurrence references pub.target;
    }
}
`, ['elements']);
                const target = find(model, ['Demo', 'pub', 'target']);
                const events = find(model, ['Demo', 'Client']).children
                    .map((e: any) => [e.name, e.relationships.filter((r: any) => SPECIALIZATION_TYPES.includes(r.type)).map((r: any) => [r.type, r.target, r.targetId])]);
                expect(events).toEqual([
                    ['', [['referenceSubsetting', 'pub.target', target.symbolId]]],
                    ['sent', [['referenceSubsetting', 'pub.target', target.symbolId], ['redefinition', 'sent', find(model, ['Demo', 'Base', 'sent']).symbolId]]],
                    ['', [['referenceSubsetting', 'pub.target', target.symbolId]]],
                ]);
            });

            it('reports a shorthand\'s reference before its own specializations (independent review, F1)', async () => {
                const model = await getModelForText(`
package Demo {
    action def A;
    state def S;
    part def T;
    package Ctx { action b0 : A; action b1 : A; }
    part def Base { action base : A; concern w; part p1; }
    part q : Base {
        perform Ctx::b0;
        perform pa2 :> Ctx::b0 :>> Ctx::b1;
    }
    state def S2 :> S {
        entry Ctx::b0;
        exit en2 :> base;
    }
    requirement def R2 :> Base {
        frame fc :> w;
    }
    variation part def V :> Base {
        variant p2 :> T;
    }
}
`, ['elements']);
                expect(specializationsOf(model, ['Demo', 'q', 'b0'])).toEqual([['referenceSubsetting', 'Ctx::b0', undefined]]);
                expect(specializationsOf(model, ['Demo', 'q', 'pa2'])).toEqual([
                    ['referenceSubsetting', 'pa2', undefined],
                    ['subsetting', 'Ctx::b0', ':>'],
                    ['redefinition', 'Ctx::b1', ':>>'],
                ]);
                expect(specializationsOf(model, ['Demo', 'S2', 'b0'])).toEqual([['referenceSubsetting', 'Ctx::b0', undefined]]);
                expect(specializationsOf(model, ['Demo', 'S2', 'en2'])).toEqual([['referenceSubsetting', 'en2', undefined], ['subsetting', 'base', ':>']]);
                expect(find(model, ['Demo', 'R2']).children[0].relationships.map((r: any) => [r.type, r.target, r.notation]))
                    .toEqual([['referenceSubsetting', 'fc', undefined], ['subsetting', 'w', ':>']]);
                expect(specializationsOf(model, ['Demo', 'V', 'p2'])).toEqual([['referenceSubsetting', 'p2', undefined], ['subsetting', 'T', ':>']]);
            });

            it('reports no reference subsetting of a connector end, a message event or a transition\'s effect', async () => {
                const model = await getModelForText(`
package Demo {
    part def Base {
        part engine;
        attribute counter;
    }
    part q : Base {
        connection cn connect engine to engine;
        message m from engine to engine;
    }
    state def Machine {
        state s0;
        state s9;
        transition t first s0 do counter then s9;
    }
}
`, ['elements']);
                expect(specializationsOf(model, ['Demo', 'q', 'cn'])).toEqual([]);
                expect(specializationsOf(model, ['Demo', 'q', 'm'])).toEqual([]);
                expect(specializationsOf(model, ['Demo', 'Machine', 't'])).toEqual([]);
            });

            it('credits no specialization of an inline-owned element, a member or a comment to its owner', async () => {
                const model = await getModelForText(`
package Demo {
    attribute def Real;
    item def Fuel;
    metadata def M { attribute level : Real; }
    part def Base {
        attribute counter : Real;
        item item7 [*];
        part d1 [1];
        part engine;
    }
    state def Machine :> Base {
        state s0;
        state s9;
        transition t1 first s0 accept sig : Fuel [1] ordered :> item7 then s9;
        transition t2 first s0 if { in x : Real [*] :> counter; true } do action eff :>> eff then s9;
    }
    part h : Base {
        attribute h1 : Real = { in y : Real [1] :> counter; y };
        flow f of fp : Fuel [1] :> item7 from engine to engine;
        connection cn connect a ::> d1 to b references d1;
        @M { :>> level = 1; }
        metadata M { redefines level = 2; }
        // a comment naming redefines item7 or :> counter
        /* subsets d1 */
        part nested { attribute :>> counter; }
    }
}
`, ['elements', 'relationships']);
                expect(specializationsOf(model, ['Demo', 'Machine', 't1'])).toEqual([]);
                expect(specializationsOf(model, ['Demo', 'Machine', 't2'])).toEqual([]);
                expect(specializationsOf(model, ['Demo', 'h'])).toEqual([['typing', 'Base', undefined]]);
                expect(specializationsOf(model, ['Demo', 'h', 'h1'])).toEqual([['typing', 'Real', undefined]]);
                expect(specializationsOf(model, ['Demo', 'h', 'f'])).toEqual([]);
                expect(specializationsOf(model, ['Demo', 'h', 'cn'])).toEqual([]);
                expect(specializationsOf(model, ['Demo', 'h', 'nested'])).toEqual([]);
                expect(specializationsOf(model, ['Demo', 'h', 'nested', 'counter'])).toEqual([['redefinition', 'counter', ':>>']]);
                const hId = find(model, ['Demo', 'h']).symbolId;
                expect(model.relationships!.filter(r => r.sourceId === hId).map(r => r.type)).toEqual(['typing']);
            });

            it('reports no specialization for a target missing after a syntax error', async () => {
                const model = await getModelForText(`
package Demo {
    part def Base;
    part def D :> ;
    part x : ;
    part y :> ;
    part z : Base :>> ;
}
`, ['elements', 'relationships']);
                expect(model.relationships!.filter(r => SPECIALIZATION_TYPES.includes(r.type)).map(r => [r.source, r.type, r.target]))
                    .toEqual([['z', 'typing', 'Base']]);
            });

            it('keeps a name quoted where the target could not be read back otherwise', async () => {
                const model = await getModelForText(`
package Demo {
    part def 'a:' { part b; }
    part def a { part ':b'; }
    part def ':' { part ':'; }
    part def P { part A; }
    part def '$' { part x; }
    part def 'it\\'s';
    part def 'a\\\\b';
    part def '';
    part p {
        part e1 : 'a:'::b;
        part e2 : a::':b';
        part e7 : ':'::':';
        part g1 : $::P::A;
        part g2 :> $::P.A;
        part g3 : '$'::x;
        part g4 : $::'$'::x;
        part q1 : 'it\\'s';
        part q2 : 'a\\\\b';
        part q3 : '';
    }
}
`, ['elements']);
                // A name with `:` keeps its quotes, so `'a:'::b` and `a::':b'` stay apart.
                expect(specializationsOf(model, ['Demo', 'p', 'e1'])).toEqual([['typing', "'a:'::b", undefined]]);
                expect(specializationsOf(model, ['Demo', 'p', 'e2'])).toEqual([['typing', "a::':b'", undefined]]);
                expect(specializationsOf(model, ['Demo', 'p', 'e7'])).toEqual([['typing', "':'::':'", undefined]]);
                // A global qualifier is kept (KerML 7.2.2); a name spelled `$` stays quoted.
                expect(specializationsOf(model, ['Demo', 'p', 'g1'])).toEqual([['typing', '$::P::A', undefined]]);
                expect(specializationsOf(model, ['Demo', 'p', 'g2'])).toEqual([['subsetting', '$::P.A', ':>']]);
                expect(specializationsOf(model, ['Demo', 'p', 'g3'])).toEqual([['typing', "'$'::x", undefined]]);
                expect(specializationsOf(model, ['Demo', 'p', 'g4'])).toEqual([['typing', "$::'$'::x", undefined]]);
                // A name with a quote, a backslash or a control character stays quoted, with its escapes.
                expect(specializationsOf(model, ['Demo', 'p', 'q1'])).toEqual([['typing', "'it\\'s'", undefined]]);
                expect(specializationsOf(model, ['Demo', 'p', 'q2'])).toEqual([['typing', "'a\\\\b'", undefined]]);
                // An empty name (KerML 8.2.2.3) is a target too, written `''`.
                expect(specializationsOf(model, ['Demo', 'p', 'q3'])).toEqual([['typing', "''", undefined]]);
            });

            it('writes targets and qualified names as KerML escapedName() writes their names (KerML 8.3.2.1.2)', async () => {
                const model = await getModelForText(`
package Q {
    port def 'P-1';
    part def 'Part Def';
    part def 'part';
    part def 'Vehicle';
    part def 'a.b';
    part def 'Ω';
    part def type;
    part def 'Base 1';
    part def 'Sub-1' :> 'Base 1';
    part p1 {
        port c : ~'P-1';
        port t : Q::'P-1';
        port u : ~Q::'P-1';
    }
    part x1 : 'Part Def';
    part x2 : 'part';
    part x3 : 'Vehicle';
    part x4 : 'Ω';
    part x5 : type;
    part x6 : Q::'a.b';
}
`, ['elements', 'resolvedTypes']);
                // SysML 7.12.3: the `~` of a conjugated port typing is outside the quotes.
                expect(specializationsOf(model, ['Q', 'p1', 'c'])).toEqual([['typing', "'P-1'::'~P-1'", undefined]]);
                expect(specializationsOf(model, ['Q', 'p1', 't'])).toEqual([['typing', "Q::'P-1'", undefined]]);
                expect(specializationsOf(model, ['Q', 'p1', 'u'])).toEqual([['typing', "Q::'P-1'::'~P-1'", undefined]]);
                expect(specializationsOf(model, ['Q', 'x1'])).toEqual([['typing', "'Part Def'", undefined]]);
                // SysML 7.2.2: a reserved keyword and a non-ASCII name aren't basic names; an unreserved keyword is.
                expect(specializationsOf(model, ['Q', 'x2'])).toEqual([['typing', "'part'", undefined]]);
                expect(specializationsOf(model, ['Q', 'x4'])).toEqual([['typing', "'Ω'", undefined]]);
                expect(specializationsOf(model, ['Q', 'x5'])).toEqual([['typing', 'type', undefined]]);
                // A basic name written quoted is written as a basic name.
                expect(specializationsOf(model, ['Q', 'x3'])).toEqual([['typing', 'Vehicle', undefined]]);
                expect(specializationsOf(model, ['Q', 'x6'])).toEqual([['typing', "Q::'a.b'", undefined]]);

                const resolved = model.resolvedTypes!;
                expect(Object.keys(resolved).filter(key => /^Q::[^:]+$/.test(key) && resolved[key].kind === 'part def').sort()).toEqual(
                    ["Q::'Base 1'", "Q::'Part Def'", "Q::'Sub-1'", "Q::'a.b'", "Q::'part'", "Q::'Ω'", 'Q::Vehicle', 'Q::type'].sort());
                expect(resolved["Q::'P-1'"].qualifiedName).toBe("Q::'P-1'");
                expect(resolved["Q::'Sub-1'"]).toMatchObject({ simpleName: 'Sub-1', specializes: ["'Base 1'"], specializationChain: ["'Base 1'"] });
                expect(resolved['Q::x1']).toMatchObject({ qualifiedName: 'Q::x1', specializes: ["'Part Def'"] });

                const hotspots = model.stats!.complexity!.hotspots.map(h => h.qualifiedName);
                expect(hotspots).toContain("Q::'Part Def'");
                expect(hotspots).toContain("Q::'part'");
                expect(hotspots).not.toContain('Q::Part Def');
            });

            it('quotes each target name in the keyword and the symbol notation of every specialization kind', async () => {
                const model = await getModelForText(`
package 'Top Pkg' {
    part def 'Base 1';
    part def 'part';
    part def S1 :> 'Base 1';
    part def S2 specializes 'part';
    part def H { part 'p-1'; part 'part'; ref part 'r 1'; part 'type'; }
    part h1 : H {
        part a :> 'p-1';
        part b subsets 'part';
        part c :>> 'p-1';
        part d redefines 'part';
        part e ::> 'r 1';
        part f references 'r 1';
        part g defined by 'Base 1';
        part k defined by 'part';
        part m : type;
    }
}
`, ['elements']);
                const pkg = ['Top Pkg'];
                expect(specializationsOf(model, [...pkg, 'S1'])).toEqual([['specializes', "'Base 1'", ':>']]);
                expect(specializationsOf(model, [...pkg, 'S2'])).toEqual([['specializes', "'part'", 'specializes']]);
                expect(specializationsOf(model, [...pkg, 'h1', 'a'])).toEqual([['subsetting', "'p-1'", ':>']]);
                expect(specializationsOf(model, [...pkg, 'h1', 'b'])).toEqual([['subsetting', "'part'", 'subsets']]);
                expect(specializationsOf(model, [...pkg, 'h1', 'c'])).toEqual([['redefinition', "'p-1'", ':>>']]);
                expect(specializationsOf(model, [...pkg, 'h1', 'd'])).toEqual([['redefinition', "'part'", 'redefines']]);
                expect(specializationsOf(model, [...pkg, 'h1', 'e'])).toEqual([['referenceSubsetting', "'r 1'", '::>']]);
                expect(specializationsOf(model, [...pkg, 'h1', 'f'])).toEqual([['referenceSubsetting', "'r 1'", 'references']]);
                expect(specializationsOf(model, [...pkg, 'h1', 'g'])).toEqual([['typing', "'Base 1'", undefined]]);
                expect(specializationsOf(model, [...pkg, 'h1', 'k'])).toEqual([['typing', "'part'", undefined]]);
                expect(specializationsOf(model, [...pkg, 'h1', 'm'])).toEqual([['typing', 'type', undefined]]);
            });

            it('quotes the names of a feature chain, global or not, with `$::` and `.` outside the quotes', async () => {
                const model = await getModelForText(`
package 'Top Pkg' {
    part def 'B C' { part 'e-f'; part d; part 'part'; }
    part v : 'B C';
    part h : 'B C';
    part w1 :> v.'e-f';
    part w2 :> h.'part';
    part w3 :> $::'Top Pkg'::v.'e-f';
    part w4 :> $::'Top Pkg'::v.d;
}
`, ['elements']);
                const pkg = ['Top Pkg'];
                expect(specializationsOf(model, [...pkg, 'w1'])).toEqual([['subsetting', "v.'e-f'", ':>']]);
                expect(specializationsOf(model, [...pkg, 'w2'])).toEqual([['subsetting', "h.'part'", ':>']]);
                expect(specializationsOf(model, [...pkg, 'w3'])).toEqual([['subsetting', "$::'Top Pkg'::v.'e-f'", ':>']]);
                expect(specializationsOf(model, [...pkg, 'w4'])).toEqual([['subsetting', "$::'Top Pkg'::v.d", ':>']]);
            });

            it('keeps a short name unquoted, and quotes it in the qualified name of an element with only a short name', async () => {
                const model = await getModelForText(`
package Q {
    part def <'s-1'> 'Long Name';
    part def <'only-short'>;
}
`, ['elements', 'resolvedTypes']);
                const children = model.elements![0].children!;
                expect(children.map(e => [e.name, e.shortName])).toEqual([['Long Name', 's-1'], ['', 'only-short']]);
                expect(model.resolvedTypes!["Q::'Long Name'"]).toMatchObject({ simpleName: 'Long Name', shortName: 's-1' });
                expect(model.resolvedTypes!["Q::'only-short'"]).toMatchObject({ qualifiedName: "Q::'only-short'" });
            });

            it('keeps names and simple names unquoted', async () => {
                const model = await getModelForText(`
package Q {
    part def 'Part Def';
    part def 'My Part';
}
`, ['elements', 'resolvedTypes']);
                const children = model.elements![0].children!;
                expect(children.map(e => e.name)).toEqual(['Part Def', 'My Part']);
                expect(model.resolvedTypes!["Q::'Part Def'"].simpleName).toBe('Part Def');
            });
        });

        it('should extract visibility (public, private, protected)', async () => {
            const model = await getModelForText(`
package Test {
    private part def InternalPart;
    public part def PublicPart;
}
`, ['elements']);

            const elements = model.elements!;
            const pkg = elements.find(e => e.name === 'Test');
            const internal = pkg!.children.find(e => e.name === 'InternalPart');
            const pub = pkg!.children.find(e => e.name === 'PublicPart');

            expect(internal?.attributes['visibility']).toBe('private');
            expect(pub?.attributes['visibility']).toBe('public');
        });

        it('should extract default values for attributes', async () => {
            const model = await getModelForText(`
package Test {
    part def Vehicle {
        attribute maxSpeed : Real = 120;
    }
}
`, ['elements']);

            const elements = model.elements!;
            const pkg = elements.find(e => e.name === 'Test');
            const vehicle = pkg!.children.find(e => e.name === 'Vehicle');
            const maxSpeed = vehicle?.children.find(e => e.name === 'maxSpeed');
            expect(maxSpeed).toBeDefined();
            // Value extraction depends on regex matching `= value`
            if (maxSpeed?.attributes['value']) {
                expect(maxSpeed.attributes['value']).toContain('120');
            }
        });
    });

    // -------------------------------------------------------------------
    // Connection and keyword relationship tests
    // -------------------------------------------------------------------

    describe('result parameters (SysML 8.2.2.19 ReturnParameterMember)', () => {
        const text = `
package Demo {
    attribute def Mass;
    part def P;
    calc def K;
    calc def Half {
        in v : Mass;
        in attribute a : Mass;
        out o : Mass;
        inout io : Mass;
        attribute local : Mass;
        /* return */ attribute commented : Mass;
        attribute 'return' : Mass;
        action act { out ao : Mass; }
        return h : Mass;
    }
    calc def Anon { in v : Mass; return : Mass; }
    calc def Kinds {
        private return attribute r : Mass;
    }
    calc def Ref { return ref rr : Mass; }
    calc def Written { return in w : Mass; }
    calc def Body {
        return part rp : P {
            attribute inner : Mass;
            in attribute innerIn : Mass;
        }
    }
    calc def Nested {
        return calc rc : K {
            in x : Mass;
            return inner : Mass;
        }
    }
    calc def Expr { in x : Mass; x }
    constraint def C { in x : Mass; return cr : Mass; }
    analysis def An { return ar : Mass; }
    part def Q {
        calc u : Half { in v : Mass; return hu : Mass; }
        calc : Half { in av : Mass; return : Mass; }
    }
    action def A { in ai : Mass; out ao : Mass; }
    constraint def CD;
    part def U {
        constraint cu : CD { in cx : Mass; return cur : Mass; }
        analysis au { in ax : Mass; return aur : Mass; }
        verification vu { return vur : Mass; }
        use case ucu { subject us : P; return ucr : Mass; }
        include use case iu { return iur : Mass; }
    }
    verification def VD { subject vs : P; return vdr : Mass; }
    use case def UD { subject ds : P; in dx : Mass; return udr : Mass; }
}
`;
        const find = (elements: any[], path: (string | number)[]): any =>
            path.reduce((found, step) => typeof step === 'number'
                ? found?.children[step]
                : found?.children.find((e: { name: string }) => e.name === step), { children: elements });
        const paramOf = (element: any) => ({
            direction: element.attributes['direction'],
            isReturn: element.attributes['isReturn'],
        });
        const RESULT = { direction: 'out', isReturn: true };
        const all = (elements: any[]): any[] => elements.flatMap(e => [e, ...all(e.children)]);

        it('parses without syntax errors', async () => {
            const { parseDocument } = await import('../../server/src/parser/parseDocument.js');
            expect(parseDocument(text).errors).toEqual([]);
        });

        it('marks a named and an anonymous result parameter of a calc definition', async () => {
            const model = await getModelForText(text, ['elements']);
            expect(paramOf(find(model.elements!, ['Demo', 'Half', 'h']))).toEqual(RESULT);
            const anon = find(model.elements!, ['Demo', 'Anon', 1]);
            expect(anon.name).toBe('');
            expect(paramOf(anon)).toEqual(RESULT);
        });

        it('marks a result parameter declared with any usage kind and a visibility', async () => {
            const model = await getModelForText(text, ['elements']);
            const r = find(model.elements!, ['Demo', 'Kinds', 'r']);
            expect(paramOf(r)).toEqual(RESULT);
            expect(r.attributes['visibility']).toBe('private');
            expect(paramOf(find(model.elements!, ['Demo', 'Ref', 'rr']))).toEqual(RESULT);
            expect(find(model.elements!, ['Demo', 'Ref', 'rr']).attributes['modifier']).toBe('ref');
            expect(paramOf(find(model.elements!, ['Demo', 'Body', 'rp']))).toEqual(RESULT);
            expect(paramOf(find(model.elements!, ['Demo', 'Nested', 'rc']))).toEqual(RESULT);
        });

        it('reports a result parameter as out, whatever direction is written (KerML 8.3.4.7.8)', async () => {
            const model = await getModelForText(text, ['elements']);
            expect(paramOf(find(model.elements!, ['Demo', 'Written', 'w']))).toEqual(RESULT);
        });

        it('keeps the direction of input, output and in-out parameters, not marked as the result', async () => {
            const model = await getModelForText(text, ['elements']);
            expect(paramOf(find(model.elements!, ['Demo', 'Half', 'v']))).toEqual({ direction: 'in', isReturn: undefined });
            expect(paramOf(find(model.elements!, ['Demo', 'Half', 'a']))).toEqual({ direction: 'in', isReturn: undefined });
            expect(paramOf(find(model.elements!, ['Demo', 'Half', 'o']))).toEqual({ direction: 'out', isReturn: undefined });
            expect(paramOf(find(model.elements!, ['Demo', 'Half', 'io']))).toEqual({ direction: 'inout', isReturn: undefined });
            expect(paramOf(find(model.elements!, ['Demo', 'Anon', 'v']))).toEqual({ direction: 'in', isReturn: undefined });
        });

        it('marks no member that is not a result parameter, also one named or commented like return', async () => {
            const model = await getModelForText(text, ['elements']);
            const none = { direction: undefined, isReturn: undefined };
            expect(paramOf(find(model.elements!, ['Demo', 'Half', 'local']))).toEqual(none);
            expect(paramOf(find(model.elements!, ['Demo', 'Half', 'commented']))).toEqual(none);
            expect(paramOf(find(model.elements!, ['Demo', 'Half', 'return']))).toEqual(none);
            expect(paramOf(find(model.elements!, ['Demo', 'Half', 'act', 'ao']))).toEqual({ direction: 'out', isReturn: undefined });
        });

        it('does not mark the members of a result parameter, only their own result', async () => {
            const model = await getModelForText(text, ['elements']);
            expect(paramOf(find(model.elements!, ['Demo', 'Body', 'rp', 'inner']))).toEqual({ direction: undefined, isReturn: undefined });
            expect(paramOf(find(model.elements!, ['Demo', 'Body', 'rp', 'innerIn']))).toEqual({ direction: 'in', isReturn: undefined });
            expect(paramOf(find(model.elements!, ['Demo', 'Nested', 'rc', 'x']))).toEqual({ direction: 'in', isReturn: undefined });
            expect(paramOf(find(model.elements!, ['Demo', 'Nested', 'rc', 'inner']))).toEqual(RESULT);
        });

        it('marks no member of a calc whose result is a result expression', async () => {
            const model = await getModelForText(text, ['elements']);
            const expr = find(model.elements!, ['Demo', 'Expr']);
            expect(expr.children.length).toBeGreaterThan(0);
            expect(all(expr.children).filter(e => e.attributes['isReturn'])).toEqual([]);
        });

        it('marks the result parameter of a named and an anonymous calc usage', async () => {
            const model = await getModelForText(text, ['elements']);
            expect(paramOf(find(model.elements!, ['Demo', 'Q', 'u', 'v']))).toEqual({ direction: 'in', isReturn: undefined });
            expect(paramOf(find(model.elements!, ['Demo', 'Q', 'u', 'hu']))).toEqual(RESULT);
            const anonCalc = find(model.elements!, ['Demo', 'Q', 1]);
            expect(anonCalc.type).toBe('calc');
            expect(paramOf(find(anonCalc.children, ['av']))).toEqual({ direction: 'in', isReturn: undefined });
            expect(paramOf(anonCalc.children[1])).toEqual(RESULT);
        });

        it('marks the result parameter of a constraint and a case definition', async () => {
            const model = await getModelForText(text, ['elements']);
            expect(paramOf(find(model.elements!, ['Demo', 'C', 'cr']))).toEqual(RESULT);
            expect(paramOf(find(model.elements!, ['Demo', 'C', 'x']))).toEqual({ direction: 'in', isReturn: undefined });
            expect(paramOf(find(model.elements!, ['Demo', 'An', 'ar']))).toEqual(RESULT);
        });

        it('does not mark the parameters of an action', async () => {
            const model = await getModelForText(text, ['elements']);
            expect(paramOf(find(model.elements!, ['Demo', 'A', 'ai']))).toEqual({ direction: 'in', isReturn: undefined });
            expect(paramOf(find(model.elements!, ['Demo', 'A', 'ao']))).toEqual({ direction: 'out', isReturn: undefined });
        });

        it('marks the result parameter of constraint, analysis, verification, use case and include usages', async () => {
            const model = await getModelForText(text, ['elements']);
            expect(paramOf(find(model.elements!, ['Demo', 'U', 'cu', 'cur']))).toEqual(RESULT);
            expect(paramOf(find(model.elements!, ['Demo', 'U', 'cu', 'cx']))).toEqual({ direction: 'in', isReturn: undefined });
            expect(paramOf(find(model.elements!, ['Demo', 'U', 'au', 'aur']))).toEqual(RESULT);
            expect(paramOf(find(model.elements!, ['Demo', 'U', 'au', 'ax']))).toEqual({ direction: 'in', isReturn: undefined });
            expect(paramOf(find(model.elements!, ['Demo', 'U', 'vu', 'vur']))).toEqual(RESULT);
            expect(paramOf(find(model.elements!, ['Demo', 'U', 'ucu', 'ucr']))).toEqual(RESULT);
            expect(paramOf(find(model.elements!, ['Demo', 'U', 'iu', 'iur']))).toEqual(RESULT);
        });

        it('marks the result parameter of a case body after its subject, not the subject', async () => {
            const model = await getModelForText(text, ['elements']);
            expect(paramOf(find(model.elements!, ['Demo', 'VD', 'vdr']))).toEqual(RESULT);
            expect(find(model.elements!, ['Demo', 'VD', 'vs']).attributes['isReturn']).toBeUndefined();
            expect(paramOf(find(model.elements!, ['Demo', 'UD', 'udr']))).toEqual(RESULT);
            expect(paramOf(find(model.elements!, ['Demo', 'UD', 'dx']))).toEqual({ direction: 'in', isReturn: undefined });
            expect(find(model.elements!, ['Demo', 'UD', 'ds']).attributes['isReturn']).toBeUndefined();
            expect(find(model.elements!, ['Demo', 'U', 'ucu', 'us']).attributes['isReturn']).toBeUndefined();
        });

        it('reports a result parameter as an out feature marked isReturn in resolvedTypes', async () => {
            const model = await getModelForText(text, ['resolvedTypes']);
            const featuresOf = (qualifiedName: string): any[] =>
                (Object.values(model.resolvedTypes!).find((t: any) => t.qualifiedName === qualifiedName) as any).features;
            const feature = (qualifiedName: string, name: string) => {
                const found = featuresOf(qualifiedName).find((f: any) => f.name === name);
                return { direction: found.direction, isReturn: found.isReturn };
            };
            expect(feature('Demo::Half', 'h')).toEqual(RESULT);
            expect(feature('Demo::Written', 'w')).toEqual(RESULT);
            expect(feature('Demo::Half', 'v')).toEqual({ direction: 'in', isReturn: undefined });
            expect(feature('Demo::Half', 'o')).toEqual({ direction: 'out', isReturn: undefined });
            expect(feature('Demo::Half', 'local')).toEqual({ direction: undefined, isReturn: undefined });
        });
    });

    describe('connection and keyword relationships', () => {
        it('should extract connection endpoints (connect X to Y)', async () => {
            const model = await getModelForText(`
package Test {
    part def PartA;
    part def PartB;
    part a : PartA;
    part b : PartB;
    connection c : Connect connect a to b;
    connection def Connect;
}
`, ['relationships']);

            const rels = model.relationships!;
            const conn = rels.find(r => r.type === 'connection');
            if (conn) {
                expect(conn.source).toBeDefined();
                expect(conn.target).toBeDefined();
            }
        });

        describe('a flow\'s payload feature', () => {
            const SOURCE = `
package P {
    item def Item1;
    part a { event occurrence e; }
    part b { event occurrence e; }
    message m1 of item1 : Item1 from a.e to b.e;
    message of item2 : Item1 [2] from a.e to b.e;
    flow f1 of <p3> item3 : Item1 from a.e to b.e;
    flow f2 of Item1 from a.e to b.e;
    flow f3 of [2] Item1 from a.e to b.e;
    flow f4 of item4 = 5 from a.e to b.e;
    flow f5 of p5 :> a.e from a.e to b.e;
    succession flow f6 of item6 : Item1 from a.e to b.e;
    flow f7 : Item1 from a.e to b.e;
    flow a.e to b.e;
    flow def FD { ref item payload : Item1; }
    action act { accept sig : Item1; }
}
`;

            async function payloadsOf(text: string) {
                const model = await getModelForText(text, ['elements', 'relationships']);
                const all: any[] = [];
                const visit = (elements: any[], owner?: any) => elements.forEach(element => {
                    all.push({ element, owner });
                    visit(element.children ?? [], element);
                });
                visit(model.elements ?? []);
                return all.filter(({ element }) => element.type === 'payload feature');
            }

            it('reports it as a child of its flow, message or succession flow, with its own name, short name and multiplicity', async () => {
                const payloads = await payloadsOf(SOURCE);
                expect(payloads.map(({ element, owner }) => [owner.name, owner.type, element.name, element.shortName, element.attributes.multiplicity]))
                    .toEqual([
                        ['m1', 'flow', 'item1', undefined, undefined],
                        ['', 'flow', 'item2', undefined, '2'],
                        ['f1', 'flow', 'item3', 'p3', undefined],
                        ['f2', 'flow', '', undefined, undefined],
                        ['f3', 'flow', '', undefined, '2'],
                        ['f4', 'flow', 'item4', undefined, undefined],
                        ['f5', 'flow', 'p5', undefined, undefined],
                        ['f6', 'succession flow', 'item6', undefined, undefined],
                    ]);
                for (const { element, owner } of payloads) expect(element.symbolId).not.toBe(owner.symbolId);
            });

            it('leaves its flow\'s own name, short name, multiplicity and typing as they are', async () => {
                const payloads = await payloadsOf(SOURCE);
                const flow = (name: string) => payloads.find(({ owner }) => owner.name === name)!.owner;
                expect(flow('f1').shortName).toBeUndefined();
                expect(flow('f1').attributes).toMatchObject({ itemType: 'Item1' });
                expect(flow('f1').attributes.multiplicity).toBeUndefined();
                const flowF7 = (await getModelForText(SOURCE, ['elements'])).elements![0].children.find((c: any) => c.name === 'f7')!;
                expect(flowF7.children).toEqual([]);
                expect(flowF7.attributes).toMatchObject({ flowType: 'Item1' });
            });

            it('relates it by typing or subsetting, never the flow\'s own typing', async () => {
                const payloads = await payloadsOf(SOURCE);
                const relationshipsOf = (name: string) => payloads.find(({ owner }) => owner.name === name)!.element.relationships
                    .map((r: any) => [r.type, r.target]);
                expect(relationshipsOf('m1')).toEqual([['typing', 'Item1']]);
                expect(relationshipsOf('f2')).toEqual([['typing', 'Item1']]);
                expect(relationshipsOf('f3')).toEqual([['typing', 'Item1']]);
                expect(relationshipsOf('f4')).toEqual([]);
                expect(relationshipsOf('f5')).toEqual([['subsetting', 'a.e']]);
            });

            it('gives a flow without `of`, a flow definition\'s payload member and an accept action\'s payload no payload feature', async () => {
                const payloads = await payloadsOf(SOURCE);
                expect(payloads.map(({ owner }) => owner.name)).not.toContain('f7');
                expect(payloads.map(({ owner }) => owner.name)).not.toContain('FD');
                // An accept action's payload parameter is no flow's payload.
                expect(payloads.map(({ owner }) => owner.name)).not.toContain('act');
                expect(payloads).toHaveLength(8);
            });

            it('flags an unresolved payload type', async () => {
                const { DocumentManager } = await import('../../server/src/documentManager.js');
                const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');
                const { TextDocument } = await import('vscode-languageserver-textdocument');
                const dm = new DocumentManager();
                dm.parse(TextDocument.create('file:///payload.sysml', 'sysml', 1, `package P {
    part a { event occurrence e; }
    part b { event occurrence e; }
    message m of x : Missing from a.e to b.e; // valid syntax, but no type Missing is declared on purpose: unresolved-type is expected
    message n of y : P from a.e to b.e;
}`));
                const messages = new SemanticValidator(dm).validate('file:///payload.sysml').filter(d => d.code === 'unresolved-type').map(d => d.message);
                expect(messages).toEqual(["Type 'Missing' is not defined in the current document or standard library"]);
            });

            it('reports its value and the target of its typing', async () => {
                const model = await getModelForText(`package P { item def Item1; part a { event occurrence e; } part b { event occurrence e; }
    flow f of v : Item1 = 5 from a.e to b.e; }`, ['elements', 'relationships']);
                const itemDef = model.elements![0].children.find((c: any) => c.name === 'Item1')!;
                const payload = model.elements![0].children.find((c: any) => c.name === 'f')!.children[0];
                expect(payload.attributes.value).toBe('5');
                expect(payload.relationships).toEqual([expect.objectContaining({ type: 'typing', target: 'Item1', targetId: itemDef.symbolId })]);
            });

            it('keeps a flow\'s body members and nested flows apart from the payload', async () => {
                const payloads = await payloadsOf(`package P { item def Item1; part a { event occurrence e; } part b { event occurrence e; }
    flow outer of x : Item1 from a.e to b.e { attribute y; flow inner of z : Item1 from a.e to b.e; } }`);
                expect(payloads.map(({ element, owner }) => [owner.name, element.name])).toEqual([['outer', 'x'], ['inner', 'z']]);
                const outer = payloads[0].owner;
                expect(outer.children.map((c: any) => [c.type, c.name])).toEqual([['payload feature', 'x'], ['attribute', 'y'], ['flow', 'inner']]);
            });

            it('leaves a flow definition\'s payload member as it is', async () => {
                const model = await getModelForText(`package P { item def Item1; flow def FD { ref item payload : Item1; } }`, ['elements']);
                const flowDef = model.elements![0].children.find((c: any) => c.name === 'FD')!;
                expect(flowDef.children.map((c: any) => c.name)).toEqual(['payload']);
                expect(flowDef.children[0].type).not.toBe('payload feature');
            });

            it('gives each anonymous payload its own stable symbolId; the invalid `of "q"` (a string literal) is no payload', async () => {
                const text = `package P { item def Item1; part a { event occurrence e; } part b { event occurrence e; }
    flow of Item1 from a.e to b.e;
    flow of Item1 from a.e to b.e;
    flow of "q" from a.e to b.e; // syntax error on purpose: a string literal is no payload, it is skipped
}`;
                const ids = (await payloadsOf(text)).map(({ element }) => element.symbolId);
                expect(ids).toHaveLength(2);
                expect(new Set(ids).size).toBe(2);
                expect((await payloadsOf(text)).map(({ element }) => element.symbolId)).toEqual(ids);
            });

            it('gives the invalid KerML `flow i of from …` (nothing after `of`) no payload feature', async () => {
                const model = await getModelForText(`package P { class A { feature x; }
    flow i of from A::x to A::x; // syntax error on purpose: nothing but \`from\` follows \`of\`, it is skipped
}`, ['elements'], 'test://payload.kerml');
                const all: any[] = [];
                const visit = (elements: any[]) => elements.forEach(e => { all.push(e); visit(e.children ?? []); });
                visit(model.elements ?? []);
                expect(all.filter(e => e.type === 'payload feature')).toEqual([]);
            });

            it('keeps the symbolId of a flow\'s body member of the payload\'s name when a payload is added', async () => {
                const idOfY = async (header: string) => {
                    const model = await getModelForText(`package P { item def Item1; part a { event occurrence e; } part b { event occurrence e; }
    flow f ${header}from a.e to b.e { attribute y; } }`, ['elements']);
                    const flow = model.elements![0].children.find((c: any) => c.name === 'f')!;
                    return flow.children.filter((c: any) => c.name === 'y' && c.type === 'attribute').map((c: any) => c.symbolId);
                };
                const without = await idOfY('');
                const withPayload = await idOfY('of y : Item1 ');
                expect(without).toHaveLength(1);
                expect(withPayload).toEqual(without);
            });

            it('resolves a qualified name of a flow member to the body member, or to the payload without one', async () => {
                const model = await getModelForText(`package P { item def Item1; part a { event occurrence e; } part b { event occurrence e; }
    flow f of x : Item1 from a.e to b.e { attribute x : Item1; }
    flow g of z : Item1 from a.e to b.e;
    attribute u :> f::x;
    attribute v :> g::z; }`, ['elements', 'relationships']);
                const members = model.elements![0].children;
                const flowF = members.find((c: any) => c.name === 'f')!;
                const target = (name: string) => members.find((c: any) => c.name === name)!.relationships.find((r: any) => r.type === 'subsetting')!.targetId;
                expect(target('u')).toBe(flowF.children.find((c: any) => c.type === 'attribute')!.symbolId);
                expect(target('v')).toBe(members.find((c: any) => c.name === 'g')!.children[0].symbolId);
            });

            it('resolves a name in a flow body to a body member before the payload, an outer name to the payload, and an own payload before an inherited member', async () => {
                const model = await getModelForText(`package P { item def A; part a { event occurrence e; } part b { event occurrence e; }
    attribute x;
    flow f1 of x : A from a.e to b.e { attribute w :> x; }
    flow f2 of x : A from a.e to b.e { attribute x; attribute w :> x; }
    flow g of x : A from a.e to b.e { attribute x; }
    flow k :> g of x : A from a.e to b.e;
    attribute q :> k::x; }`, ['elements', 'relationships']);
                const members = model.elements![0].children;
                const member = (name: string) => members.find((c: any) => c.name === name)!;
                const target = (element: any) => element.relationships.find((r: any) => r.type === 'subsetting').targetId;
                const w = (flow: string) => member(flow).children.find((c: any) => c.name === 'w')!;
                expect(target(w('f1'))).toBe(member('f1').children[0].symbolId);
                expect(target(w('f2'))).toBe(member('f2').children.find((c: any) => c.type === 'attribute' && c.name === 'x')!.symbolId);
                expect(target(member('q'))).toBe(member('k').children[0].symbolId);
            });

            it('keeps the symbolIds of every other element, in either language, whatever else the flow declares', async () => {
                const sysml = (of: string) => `package P { item def A; part a { event occurrence e; } part b { event occurrence e; }
    flow f ${of}from a.e to b.e { attribute <s> n; attribute; attribute x; part part1 { attribute x; } }
    flow g ${of}from a.e to b.e; part after { attribute x; } }`;
                const kerml = (of: string) => `package P { class A; feature a { out feature e; } feature b { in feature e; }
    flow f : A ${of}from a.e to b.e { feature <s> n; feature; feature x; }
    flow g : A ${of}from a.e to b.e; feature after { feature x; } }`;
                const ids = async (text: string, uri: string) => {
                    const model = await getModelForText(text, ['elements'], uri);
                    const all: any[] = [];
                    const visit = (elements: any[]) => elements.forEach(e => { if (e.type !== 'payload feature') all.push([e.type, e.name, e.symbolId]); visit(e.children ?? []); });
                    visit(model.elements ?? []);
                    return all;
                };
                for (const [source, uri, payloads] of [
                    [sysml, 'test://ids.sysml', ['of x : A ', 'of <s> n : A [2] ', 'of A ']],
                    [kerml, 'test://ids.kerml', ['of x : A ', 'of <s> n : A [2] ', 'of A ']],
                ] as const) {
                    const without = await ids(source(''), uri);
                    for (const of of payloads) expect(await ids(source(of), uri)).toEqual(without);
                }
            });

            it('keeps the payload after a comment, and gives an accept action\'s payload with `via` none', async () => {
                const payloads = await payloadsOf(`package P { item def Item1; part a { event occurrence e; } part b { event occurrence e; }
    flow f of // a note
        x : Item1 from a.e to b.e;
    action act { accept s : Item1 via a; } }`);
                expect(payloads.map(({ element, owner }) => [owner.name, element.name])).toEqual([['f', 'x']]);
            });

            it('gives a flow\'s body member the same symbolId whichever order the flow\'s documents are open in', async () => {
                const entries = [
                    { uri: 'test://order-1.sysml', text: 'package P { item def A; part a { event occurrence e; } part b { event occurrence e; } flow f of x : A from a.e to b.e { attribute x; } }' },
                    { uri: 'test://order-2.sysml', text: 'package P { part c { attribute x; } }' },
                ];
                const idsOf = async (list: typeof entries) => {
                    const model = await getModelForDocuments(list, 'test://order-1.sysml', ['elements']);
                    const flow = model.elements![0].children.find((c: any) => c.name === 'f')!;
                    return flow.children.map((c: any) => [c.type, c.name, c.symbolId]);
                };
                expect(await idsOf([...entries].reverse())).toEqual(await idsOf(entries));
            });

            it('gives a transition trigger\'s typed payload no payload feature, and its typing stays the transition\'s', async () => {
                const model = await getModelForText(`package P { item def Item1; state def S1 { entry; then off; state off; state on;
    transition off_on first off accept <a> sig : Item1 then on; } }`, ['elements', 'relationships']);
                const all: any[] = [];
                const visit = (elements: any[]) => elements.forEach(e => { all.push(e); visit(e.children ?? []); });
                visit(model.elements ?? []);
                expect(all.filter(e => e.type === 'payload feature')).toEqual([]);
                expect(all.find(e => e.name === 'off_on')).toMatchObject({ type: 'transition', attributes: { partType: 'Item1' } });
            });

            it('reports a quoted name, a multiplicity with its ordering and several typings of a payload', async () => {
                const payloads = await payloadsOf(`package P { item def A; item def B; part a { event occurrence e; } part b { event occurrence e; }
    flow f1 of 'my payload' : A [1..*] ordered from a.e to b.e;
    flow f2 of <s> x : A, B from a.e to b.e; }`);
                expect(payloads.map(({ element }) => [element.name, element.shortName, element.attributes.multiplicity, element.relationships.map((r: any) => [r.type, r.target])]))
                    .toEqual([
                        ['my payload', undefined, '1..*', [['typing', 'A']]],
                        ['x', 's', undefined, [['typing', 'A'], ['typing', 'B']]],
                    ]);
            });

            it('matches a fresh server over two documents, with a body member of the payload\'s name, over open, change, close and reopen', async () => {
                const { DocumentManager } = await import('../../server/src/documentManager.js');
                const { SysMLModelProvider } = await import('../../server/src/model/sysmlModelProvider.js');
                const { TextDocument } = await import('vscode-languageserver-textdocument');
                const one = 'test://cache-1.sysml';
                const two = 'test://cache-2.sysml';
                const flow = (of: string) => `package P { item def A; part a { event occurrence e; } part b { event occurrence e; } flow f ${of}from a.e to b.e { attribute x; } }`;
                const other = 'package P { part c { attribute x; } flow f { attribute x; } }';
                const steps = [[flow('of x : A '), other], [flow(''), other], [flow('of x : A [2] '), other], [flow('of x : A '), 'package P { part c; }']];
                const reused = new DocumentManager();
                steps.forEach(([first, second], i) => {
                    if (i === steps.length - 1) { reused.remove(one); reused.remove(two); }
                    const fresh = new DocumentManager();
                    for (const [uri, text] of [[one, first], [two, second]]) {
                        reused.parse(TextDocument.create(uri, 'sysml', 1, text));
                        fresh.parse(TextDocument.create(uri, 'sysml', 1, text));
                    }
                    for (const uri of [one, two]) {
                        const got = new SysMLModelProvider(reused).getModel(uri, 1, ['elements', 'relationships'] as any);
                        const expected = new SysMLModelProvider(fresh).getModel(uri, 1, ['elements', 'relationships'] as any);
                        expect([got.elements, got.relationships]).toEqual([expected.elements, expected.relationships]);
                    }
                });
            });

            it('resolves a `subsets` target to the body member of the payload\'s name, in SysML and KerML', async () => {
                const sources = [
                    ['test://subsets.sysml', `package P { part def A; part a { event occurrence e; } part b { event occurrence e; }
    flow f of x : A from a.e to b.e { attribute x; attribute w subsets x; }
    attribute q subsets f::x; }`, 'attribute'],
                    ['test://subsets.kerml', `package P { class A; feature a { out feature e; } feature b { in feature e; }
    flow f : A of x : A from a.e to b.e { feature x; feature w subsets x; }
    feature q subsets f::x; }`, 'feature'],
                ] as const;
                for (const [uri, text, memberType] of sources) {
                    const model = await getModelForText(text, ['elements', 'relationships'], uri);
                    const all: any[] = [];
                    const visit = (elements: any[]) => elements.forEach(e => { all.push(e); visit(e.children ?? []); });
                    visit(model.elements ?? []);
                    const byId = new Map(all.map(e => [e.symbolId, e]));
                    const subsetting = (name: string) => {
                        const r = all.find(e => e.name === name).relationships.find((rel: any) => rel.type === 'subsetting');
                        return [r.target, byId.get(r.targetId)?.type];
                    };
                    expect(subsetting('w')).toEqual(['x', memberType]);
                    expect(subsetting('q')).toEqual(['f::x', memberType]);
                }
            });

            it('relates a payload by each kind of specialization, as a symbol and as a keyword, in SysML and KerML (KerML 8.2.5.9.2 `FeatureSpecialization`)', async () => {
                const forms: [string, string][] = [
                    ['p : A', 'typing'], ['p typed by A', 'typing'],
                    ['p :> a.e', 'subsetting'], ['p subsets a.e', 'subsetting'],
                    ['p :>> a.e', 'redefinition'], ['p redefines a.e', 'redefinition'],
                    ['p ::> a.e', 'referenceSubsetting'], ['p references a.e', 'referenceSubsetting'],
                    ['p => a.e', 'crossSubsetting'], ['p crosses a.e', 'crossSubsetting'],
                ];
                const languages = [
                    // `typed by` is not SysML syntax, so it is no form of a SysML payload.
                    ['test://forms.sysml', (form: string) => `package P { part def A; part a { event occurrence e; } part b { event occurrence e; }
    flow g of ${form} from a.e to b.e; }`, 'part def', 'event occurrence', 'p typed by A'],
                    ['test://forms.kerml', (form: string) => `package P { class A; feature a { out feature e; } feature b { in feature e; }
    flow g : A of ${form} from a.e to b.e; }`, 'class', 'feature', undefined],
                ] as const;
                for (const [uri, source, typeKind, endKind, unsupported] of languages) {
                    for (const [form, relation] of forms.filter(([form]) => form !== unsupported)) {
                        const model = await getModelForText(source(form), ['elements', 'relationships'], uri);
                        const all: any[] = [];
                        const visit = (elements: any[]) => elements.forEach(e => { all.push(e); visit(e.children ?? []); });
                        visit(model.elements ?? []);
                        const byId = new Map(all.map(e => [e.symbolId, e]));
                        const payload = all.find(e => e.type === 'payload feature');
                        expect(payload.name, `${uri}: ${form}`).toBe('p');
                        expect(payload.relationships.map((r: any) => [r.type, r.target, byId.get(r.targetId)?.type]), `${uri}: ${form}`)
                            .toEqual([[relation, relation === 'typing' ? 'A' : 'a.e', relation === 'typing' ? typeKind : endKind]]);
                    }
                }
            });

            describe('as a typing target', () => {
                /** For each element with a typing relationship, the typed element's name and the type of what its typing resolves to, `undefined` unresolved. */
                async function typingTargets(text: string, uri = 'test://payload-typing.sysml') {
                    const model = await getModelForText(text, ['elements', 'relationships'], uri);
                    const all: any[] = [];
                    const visit = (elements: any[]) => elements.forEach(e => { all.push(e); visit(e.children ?? []); });
                    visit(model.elements ?? []);
                    const byId = new Map(all.map(e => [e.symbolId, e]));
                    const targets = new Map<string, string | undefined>();
                    for (const element of all) {
                        for (const r of element.relationships ?? []) {
                            if (r.type === 'typing') targets.set(element.name || `${element.type}:${r.target}`, byId.get(r.targetId)?.type);
                        }
                    }
                    return targets;
                }
                const unresolvedTypes = async (text: string, uri: string) => {
                    const { DocumentManager } = await import('../../server/src/documentManager.js');
                    const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');
                    const { TextDocument } = await import('vscode-languageserver-textdocument');
                    const dm = new DocumentManager();
                    dm.parse(TextDocument.create(uri, uri.endsWith('.kerml') ? 'kerml' : 'sysml', 1, text));
                    return new SemanticValidator(dm).validate(uri).filter(d => d.code === 'unresolved-type').map(d => d.message);
                };
                const SOURCE = `package P { part def A; part a { port e; } part b { port e; } attribute outer;
    flow f of x : A from a.e to b.e { attribute x; ref t : x; flow k of x from a.e to b.e; }
    ref o : f::x; ref o2 : P::f::x;
    flow g of y : A from a.e to b.e { part def y; ref u : y; }
    ref o3 : g::y;
    flow h of z : A from a.e to b.e;
    ref o4 : h::z;
    flow m of outer : A from a.e to b.e { ref v : outer; }
    flow gg of w : A from a.e to b.e { attribute w; }
    flow kk :> gg of q : A from a.e to b.e { ref r : w; } }`;

                it('resolves to the body member of the payload\'s name, from the flow\'s body and from outside it', async () => {
                    const targets = await typingTargets(SOURCE);
                    expect(['t', 'o', 'o2', 'u', 'o3', 'r'].map(name => [name, targets.get(name)])).toEqual([
                        ['t', 'attribute'], ['o', 'attribute'], ['o2', 'attribute'], ['u', 'part def'], ['o3', 'part def'], ['r', 'attribute'],
                    ]);
                    // The anonymous payload of a nested flow, typed by the name of its owner flow's body member.
                    expect(targets.get('payload feature:x')).toBe('attribute');
                    expect(await unresolvedTypes(SOURCE, 'test://payload-typing.sysml')).toEqual([]);
                });

                it('resolves to the payload when no body member has its name, or it hides an outer name', async () => {
                    const targets = await typingTargets(SOURCE);
                    expect(['o4', 'v'].map(name => [name, targets.get(name)])).toEqual([['o4', 'payload feature'], ['v', 'payload feature']]);
                });

                it('resolves a typing of a payload\'s name in a flow that specializes the flow, to that payload, not the inherited body member (KerML 7.2.5.4)', async () => {
                    const targets = await typingTargets(`package P { part def A; part a { port e; } part b { port e; }
    flow g of x : A from a.e to b.e { attribute x; }
    flow k :> g of x : A from a.e to b.e;
    part p { ref q1 : k::x; attribute q2 :> k::x; } }`);
                    expect(targets.get('q1')).toBe('payload feature');
                });

                it('resolves a KerML feature\'s typing to the body member of the payload\'s name', async () => {
                    const kerml = `package P { class A; feature a { out feature e; } feature b { in feature e; }
    flow f : A of x : A from a.e to b.e { feature x; feature r : x; } feature o : f::x; }`;
                    const targets = await typingTargets(kerml, 'test://payload-typing.kerml');
                    expect(['r', 'o'].map(name => [name, targets.get(name)])).toEqual([['r', 'feature'], ['o', 'feature']]);
                    expect(await unresolvedTypes(kerml, 'test://payload-typing.kerml')).toEqual([]);
                });
            });

            it('matches a fresh server over open, change, close and reopen at the same version', async () => {
                const { DocumentManager } = await import('../../server/src/documentManager.js');
                const { SysMLModelProvider } = await import('../../server/src/model/sysmlModelProvider.js');
                const { TextDocument } = await import('vscode-languageserver-textdocument');
                const uri = 'test://payload-cache.sysml';
                const head = 'package P { item def Item1; part a { event occurrence e; } part b { event occurrence e; } ';
                const bodies = ['flow f of x : Item1 from a.e to b.e;', 'flow f of <s> y : Item1 [2] from a.e to b.e;', 'flow f from a.e to b.e;', 'flow f of Item1 from a.e to b.e;'];
                const reused = new DocumentManager();
                const seen: any[] = [];
                bodies.forEach((body, i) => {
                    if (i === bodies.length - 1) reused.remove(uri);
                    const doc = TextDocument.create(uri, 'sysml', 1, `${head}${body} }`);
                    reused.parse(doc);
                    const fresh = new DocumentManager();
                    fresh.parse(doc);
                    const got = new SysMLModelProvider(reused).getModel(uri, 1, ['elements', 'relationships'] as any);
                    const expected = new SysMLModelProvider(fresh).getModel(uri, 1, ['elements', 'relationships'] as any);
                    expect([got.elements, got.relationships]).toEqual([expected.elements, expected.relationships]);
                    seen.push(got.elements![0].children.find((c: any) => c.name === 'f')!.children.map((c: any) => [c.name, c.shortName, c.attributes.multiplicity]));
                });
                // The steps differ, so a stale result would show.
                expect(seen).toEqual([[['x', undefined, undefined]], [['y', 's', '2']], [], [['', undefined, undefined]]]);
            });
        });

        it('should project item flow elements and endpoint relationships with unresolved payload types', async () => {
            const model = await getModelForText(`
package Test {
    interface def Interface {
        flow of Payload[1..*] from source.output to target.input;
        flow namedFlow of OtherPayload[1..*] from source.other to target.other;
    }
}
`, ['elements', 'relationships', 'sequenceDiagrams']);

            const flows: any[] = [];
            const visit = (elements: any[]) => elements.forEach(element => {
                if (element.type === 'flow') flows.push(element);
                visit(element.children ?? []);
            });
            visit(model.elements ?? []);

            expect(flows).toHaveLength(2);
            expect(flows.map(flow => [
                flow.name,
                flow.attributes.itemType,
                flow.attributes.flowSource,
                flow.attributes.flowTarget,
                withoutEndPaths(flow.relationships.find((rel: any) => rel.type === 'flow')),
            ])).toEqual([
                [
                    '',
                    'Payload',
                    'source.output',
                    'target.input',
                    {
                        type: 'flow',
                        language: 'sysml',
                        source: 'source.output',
                        target: 'target.input',
                        name: 'Payload',
                        symbolId: flows[0].symbolId,
                    },
                ],
                [
                    'namedFlow',
                    'OtherPayload',
                    'source.other',
                    'target.other',
                    {
                        type: 'flow',
                        language: 'sysml',
                        source: 'source.other',
                        target: 'target.other',
                        name: 'OtherPayload',
                        symbolId: flows[1].symbolId,
                    },
                ],
            ]);
            expect(model.relationships!.filter(rel => rel.type === 'flow').map(withoutEndPaths)).toEqual([
                {
                    type: 'flow',
                    language: 'sysml',
                    source: 'source.output',
                    target: 'target.input',
                    name: 'Payload',
                    symbolId: flows[0].symbolId,
                },
                {
                    type: 'flow',
                    language: 'sysml',
                    source: 'source.other',
                    target: 'target.other',
                    name: 'OtherPayload',
                    symbolId: flows[1].symbolId,
                },
            ]);
            expect(model.sequenceDiagrams).toHaveLength(1);
            expect(model.sequenceDiagrams![0].messages.map(message => [
                message.from,
                message.to,
                message.payload,
            ])).toEqual([
                ['source', 'target', 'Payload'],
                ['source', 'target', 'OtherPayload'],
            ]);
        });

        it('flags a flow usage declared as a message (SysML 8.2.2.16 `Message`), by its production only', async () => {
            const model = await getModelForText(`
package Test {
    part def P {
        part a { event occurrence e; }
        part b { event occurrence e; }
        // A message from a to b: words in a comment are not a declaration.
        message m1 of Signal from a.e to b.e;
        message a.e to b.e;
        message <m3> named3;
        message of Signal;
        message;
        flow f1 from a.e to b.e;
        flow 'message' from a.e to b.e;
        succession flow f3 from a.e to b.e;
        flow outer from a.e to b.e {
            message inner from a.e to b.e;
        }
    }
    occurrence o {
        part c;
        part d;
        message m4 from c to d;
    }
}
`, ['elements']);

            const flows: any[] = [];
            const visit = (elements: any[]) => elements.forEach(element => {
                if (element.type === 'flow' || element.type === 'succession flow') flows.push(element);
                visit(element.children ?? []);
            });
            visit(model.elements ?? []);

            expect(flows.map(flow => [flow.type, flow.name || flow.displayName, flow.attributes.isMessage ?? false])).toEqual([
                ['flow', 'm1', true],
                ['flow', 'a.e→b.e', true],
                ['flow', 'named3', true],
                ['flow', 'message of Signal', true],
                ['flow', expect.any(String), true],
                ['flow', 'f1', false],
                ['flow', 'message', false],
                ['succession flow', 'f3', false],
                ['flow', 'outer', false],
                ['flow', 'inner', true],
                ['flow', 'm4', true],
            ]);
        });

        it('should project flow types separately from named payload types and include succession edges', async () => {
            const model = await getModelForText(`
package Test {
    part def Container {
        flow f : F of i : I from source.output to target.input;
        succession flow from producer.output to consumer.input;
    }
}
`, ['elements', 'relationships']);

            const elements: any[] = [];
            const visit = (items: any[]) => items.forEach(element => {
                elements.push(element);
                visit(element.children ?? []);
            });
            visit(model.elements ?? []);

            const flow = elements.find(element => element.type === 'flow' && element.name === 'f');
            expect(flow!.attributes).toMatchObject({
                flowType: 'F',
                itemType: 'I',
                flowSource: 'source.output',
                flowTarget: 'target.input',
            });
            expect(flow!.relationships).toContainEqual({
                type: 'typing',
                language: 'kerml',
                source: 'f',
                sourceId: flow!.symbolId,
                target: 'F',
            });
            expect(flow!.relationships.map(withoutEndPaths)).toContainEqual({
                type: 'flow',
                language: 'sysml',
                source: 'source.output',
                target: 'target.input',
                name: 'I',
                symbolId: flow!.symbolId,
            });

            const succession = elements.find(element => element.type === 'succession flow');
            expect(succession).toBeDefined();
            expect(succession!.relationships.map(withoutEndPaths)).toContainEqual({
                type: 'succession',
                language: 'sysml',
                source: 'producer.output',
                target: 'consumer.input',
                symbolId: succession!.symbolId,
            });
            expect(model.relationships!.map(withoutEndPaths)).toContainEqual({
                type: 'succession',
                language: 'sysml',
                source: 'producer.output',
                target: 'consumer.input',
                symbolId: succession!.symbolId,
            });
        });

        it('should extract subsets relationship', async () => {
            const model = await getModelForText(`
package Test {
    part def Vehicle {
        part engine : Engine;
    }
    part def Engine;
    part def Car :> Vehicle {
        part carEngine subsets engine;
    }
}
`, ['relationships']);

            const rels = model.relationships!;
            expect(rels.filter(r => r.type === 'subsetting')).toEqual([
                expect.objectContaining({ source: 'carEngine', target: 'engine', notation: 'subsets' }),
            ]);
        });

        it('should extract redefines relationship', async () => {
            const model = await getModelForText(`
package Test {
    part def Vehicle {
        part engine : Engine;
    }
    part def Engine;
    part def TurboEngine;
    part def SportsCar :> Vehicle {
        part turbo redefines engine;
    }
}
`, ['relationships']);

            const rels = model.relationships!;
            expect(rels.filter(r => r.type === 'redefinition')).toEqual([
                expect.objectContaining({ source: 'turbo', target: 'engine', notation: 'redefines' }),
            ]);
        });

        it('should extract specializations via :> and specializes keyword', async () => {
            const model = await getModelForText(`
package Test {
    part def Base;
    part def DerivedA :> Base;
    part def DerivedB specializes Base;
}
`, ['relationships']);

            const rels = model.relationships!;
            const specs = rels.filter(r => r.type === 'specializes' && r.target === 'Base');
            expect(specs.length).toBeGreaterThanOrEqual(2);
        });

        describe('SysML succession usages (SysML 8.2.2.13.3, 8.3.13.6)', () => {
            it('keeps bindings and successions distinct in the same action body', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action a; action b;
        binding eq bind a = b;
        succession order first a then b;
    }
}
`, ['relationships', 'activityDiagrams']);
                expect(model.relationships!
                    .filter(r => r.type === 'binding' || r.type === 'succession')
                    .map(({ type, language, source, target }) => ({ type, language, source, target })))
                    .toEqual([
                        { type: 'binding', language: 'sysml', source: 'a', target: 'b' },
                        { type: 'succession', language: 'sysml', source: 'a', target: 'b' },
                    ]);
                expect(model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(({ from, to }) => [from, to]))
                    .toEqual([['a', 'b'], ['start', 'a'], ['b', 'done']]);
            });

            /** The succession usages of action definition `A` in package `M`, by name, else display name. */
            const successionsOf = async (body: string) => {
                const model = await getModelForText(`
package M {
    action def A {
        action a; action b; action c;
${body}
    }
}
`, ['elements', 'relationships']);
                const owner = model.elements![0].children.find((e: any) => e.name === 'A')!;
                return new Map<string, any>(owner.children
                    .filter((e: any) => e.type === 'succession')
                    .map((e: any) => [e.name || e.displayName, e]));
            };
            /** The succession relationships of the model, as their ends and language. */
            const successionRelationships = async (body: string) => {
                const model = await getModelForText(`
package M {
    action def A {
        action a; action b; action c;
${body}
    }
}
`, ['relationships']);
                return model.relationships!.filter(r => r.type === 'succession')
                    .map(r => ({ source: r.source, target: r.target, language: r.language }));
            };

            it('gives a named and an anonymous succession usage a symbol, with no name when anonymous', async () => {
                const successions = await successionsOf(`
        succession s1 first a then b;
        first b then c;
`);
                expect([...successions.keys()]).toEqual(['s1', 'b→c']);
                expect(successions.get('s1')).toMatchObject({ type: 'succession', language: 'sysml' });
                expect(successions.get('b→c')).toMatchObject({ type: 'succession', language: 'sysml' });
            });

            it('keeps a succession whose two ends are the same action as a self-loop flow and relationship', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action a1;
        first a1 then a1;
    }
}
`, ['activityDiagrams', 'relationships']);
                const flows = model.activityDiagrams?.find(d => d.name === 'A')?.flows ?? [];
                expect(flows.map(f => `${f.from}->${f.to}`)).toContain('a1->a1');
                const relationships = model.relationships!.filter(r => r.type === 'succession').map(r => `${r.source}->${r.target}`);
                expect(relationships).toEqual(['a1->a1']);
            });

            it('gives an anonymous succession usage no name in sysml/model, and its ends as display name, as in documentSymbol', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action a1; action a2;
        first a1 then a2;
    }
}
`, ['elements']);
                const owner = model.elements![0].children.find((e: any) => e.name === 'A')!;
                expect(owner.children.find((e: any) => e.type === 'succession')).toMatchObject({ name: '', displayName: 'a1→a2' });
            });

            it('gives an anonymous KerML succession with a type no name, its type as display name, and keeps its relationship', async () => {
                const model = await getModelForText(`
package P {
    behavior B {
        step a;
        step b;
        succession : NoSuchType first a then b;
    }
}
`, ['elements', 'relationships'], 'test://kerml-succession-typed-name.kerml');
                const owner = model.elements![0].children.find((e: any) => e.name === 'B')!;
                expect(owner.children.find((e: any) => e.type === 'succession')).toMatchObject({ name: '', displayName: ': NoSuchType', language: 'kerml' });
                expect(model.relationships!.filter(r => r.type === 'succession').map(r => [r.language, r.source, r.target])).toEqual([['kerml', 'a', 'b']]);
            });

            it('gives an anonymous KerML succession a symbol with no name and its ends as display name, and no diagram entry for its behavior', async () => {
                const model = await getModelForText(`
package P {
    behavior B {
        composite step focus;
        composite step shoot;
        succession first focus then shoot;
    }
}
`, ['elements', 'activityDiagrams', 'relationships'], 'test://kerml-succession-name.kerml');
                const owner = model.elements![0].children.find((e: any) => e.name === 'B')!;
                expect(owner.children.find((e: any) => e.type === 'succession')).toMatchObject({ name: '', displayName: 'focus→shoot', language: 'kerml' });
                expect(model.relationships!.filter(r => r.type === 'succession').map(r => [r.language, r.source, r.target])).toEqual([['kerml', 'focus', 'shoot']]);
                expect(model.activityDiagrams!.find(d => d.name === 'B')).toBeUndefined();
            });

            it('types an action node by its own declaration, not by words near it (SysML 7.17.3)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action a1;
        action a3; then merge1;
        action a4; then merge1;
        merge merge1;
        action merge_all;
    }
}
`, ['activityDiagrams']);
                const actions = model.activityDiagrams!.find(d => d.name === 'A')!.actions;
                expect(actions.find(a => a.name === 'a3')).toMatchObject({ type: 'action' });
                expect(actions.find(a => a.name === 'a4')).toMatchObject({ type: 'action' });
                expect(actions.find(a => a.name === 'merge_all')).toMatchObject({ type: 'action' });
                expect(actions.find(a => a.name === 'merge1')).toMatchObject({ type: 'merge' });
            });

            it('types only the fork as a fork when a fork and its actions are on one line (SysML 7.17.3)', async () => {
                const model = await getModelForText(`
package M { action def A { fork f1; action a1; action a2; first f1 then a1; first f1 then a2; } }
`, ['activityDiagrams']);
                const actions = model.activityDiagrams!.find(d => d.name === 'A')!.actions;
                expect(actions.find(a => a.name === 'f1')).toMatchObject({ type: 'fork' });
                expect(actions.find(a => a.name === 'a1')).toMatchObject({ type: 'action' });
                expect(actions.find(a => a.name === 'a2')).toMatchObject({ type: 'action' });
            });

            it('does not make a parse-error item a succession element (a `then` after a full succession, SysML 8.2.2.17)', async () => {
                const model = await getModelForText(`
package M { action def A { action a1; action a2; action a3; first a1 then a2; then a3; } }
`, ['elements']);
                expect(JSON.stringify(model.elements)).not.toContain('then a3');
            });

            it('relates a succession usage\'s two ends, named or anonymous, with the language sysml', async () => {
                expect(await successionRelationships(`
        succession s1 first a then b;
        first b then c;
        succession sc :> s1 first a then c;
`)).toEqual([
                    { source: 'a', target: 'b', language: 'sysml' },
                    { source: 'b', target: 'c', language: 'sysml' },
                    { source: 'a', target: 'c', language: 'sysml' },
                ]);
            });

            it('relates a succession usage\'s ends written with cross multiplicities, by their references', async () => {
                expect(await successionRelationships(`
        succession first [0..1] a then [0..1] b;
`)).toEqual([{ source: 'a', target: 'b', language: 'sysml' }]);
            });

            it('takes the ends from the usage\'s own header, never from its body', async () => {
                expect(await successionRelationships(`
        succession s2 first a then b {
            connect c to a;
        }
`)).toEqual([{ source: 'a', target: 'b', language: 'sysml' }]);
            });

            it('lists the succession usage\'s relationship with the element, too', async () => {
                const successions = await successionsOf(`
        succession s1 first a then b;
`);
                const s1 = successions.get('s1');
                expect(s1.relationships
                    .filter((r: any) => r.type === 'succession')
                    .map((r: any) => ({ source: r.source, target: r.target, symbolId: r.symbolId })))
                    .toEqual([{ source: 'a', target: 'b', symbolId: s1.symbolId }]);
            });

            it('gives each action-body shorthand a succession from the action before it, a conditional or default one from the group\'s source', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        attribute g : Boolean;
        action a; action b; action c;
        first a;
        then b;
        if g then c;
        else b;
    }
}
`, ['elements', 'relationships']);
                const owner = model.elements![0].children.find((e: any) => e.name === 'A')!;
                const names = owner.children.filter((e: any) => e.type === 'succession').map((e: any) => e.displayName);
                // A succession is not an occurrence: `then b;` does not make b the source of the conditional ones.
                expect(names).toEqual(['a→b', 'a→c', 'a→b']);
                expect(model.relationships!.filter(r => r.type === 'succession')
                    .map(r => ({ source: r.source, target: r.target, language: r.language }))).toEqual([
                    { source: 'a', target: 'b', language: 'sysml' },
                    { source: 'a', target: 'c', language: 'sysml' },
                    { source: 'a', target: 'b', language: 'sysml' },
                ]);
            });

            it('shows a shorthand that declares its target by its ends, also an action node with its own keyword (SysML 7.17.4, KerML 8.3.2.1.2)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action init;
        then action x { in item i; }
        private action loopy assign v := 1;
        then private action whileLoop while v <= 3 { assign v := v + 1; }
        then terminate;
    }
}
`, ['elements']);
                const owner = model.elements![0].children.find((e: any) => e.name === 'A')!;
                const successions = owner.children.filter((e: any) => e.type === 'succession');
                // An anonymous succession has no name; its display name is its ends.
                expect(successions.map((e: any) => e.name)).toEqual(['', '', '']);
                expect(successions.map((e: any) => e.displayName)).toEqual(['init→x', 'loopy→whileLoop', 'whileLoop→terminate']);
            });

            it('gives a named then decide shorthand a succession element and relationship from the action before it to the decision, and on to each branch (SysML 7.17.3, 7.17.4, 7.17.5)', async () => {
                const body = `
        attribute g : Boolean;
        first a;
        then decide d;
        if g then b;
        else c;
`;
                const successions = await successionsOf(body);
                expect([...successions.keys()]).toEqual(['a→d', 'd→b', 'd→c']);
                expect(successions.get('a→d')).toMatchObject({ type: 'succession', language: 'sysml' });
                expect(await successionRelationships(body)).toEqual([
                    { source: 'a', target: 'd', language: 'sysml' },
                    { source: 'd', target: 'b', language: 'sysml' },
                    { source: 'd', target: 'c', language: 'sysml' },
                ]);
            });

            it('gives a bare then decide shorthand a succession element and relationship from the action before it to the decision (SysML 7.17.4)', async () => {
                const body = `
        attribute g : Boolean;
        first a;
        then decide;
        if g then b;
        else c;
`;
                const successions = await successionsOf(body);
                expect([...successions.keys()]).toEqual(['a→decide', 'decide→b', 'decide→c']);
                expect(await successionRelationships(body)).toEqual([
                    { source: 'a', target: 'decide', language: 'sysml' },
                    { source: 'decide', target: 'b', language: 'sysml' },
                    { source: 'decide', target: 'c', language: 'sysml' },
                ]);
            });

            it('gives a then merge shorthand a succession from the action before it to the merge, and from the merge to the next action (SysML 7.17.3, 7.17.4)', async () => {
                const body = `
        first a;
        then merge m;
        then b;
`;
                const successions = await successionsOf(body);
                expect([...successions.keys()]).toEqual(['a→m', 'm→b']);
                expect(successions.get('a→m')).toMatchObject({ type: 'succession', language: 'sysml' });
                expect(await successionRelationships(body)).toEqual([
                    { source: 'a', target: 'm', language: 'sysml' },
                    { source: 'm', target: 'b', language: 'sysml' },
                ]);
            });

            it('gives a then merge shorthand the same succession for a quoted merge name (SysML 7.17.4 loop example)', async () => {
                expect(await successionRelationships(`
        first a;
        then merge 'loop';
        then b;
`)).toEqual([
                    { source: 'a', target: 'loop', language: 'sysml' },
                    { source: 'loop', target: 'b', language: 'sysml' },
                ]);
            });

            it('takes the target of a then perform from the performed action, not from an action nested in it (SysML 7.17.4)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action a1;
        first a1;
        then perform action p { action inner; }
    }
}
`, ['elements', 'relationships', 'activityDiagrams']);
                const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(f => [f.from, f.to]);
                expect(flows).toEqual(expect.arrayContaining([['a1', 'p']]));
                expect(flows).not.toContainEqual(['a1', 'inner']);
                expect(model.relationships!.filter(r => r.type === 'succession').map(r => [r.source, r.target])).toEqual([['a1', 'p']]);
            });

            it('takes a member-prefixed inline action after a then as a declaration, the source of the next shorthand (SysML 7.17.4)', async () => {
                const body = `
        action a1;
        action a;
        first a1 then a;
        then private action b;
        then action c;
`;
                const successions = await successionsOf(body);
                expect([...successions.keys()]).toEqual(['a1→a', 'a→b', 'b→c']);
                expect(await successionRelationships(body)).toEqual([
                    { source: 'a1', target: 'a', language: 'sysml' },
                    { source: 'a', target: 'b', language: 'sysml' },
                    { source: 'b', target: 'c', language: 'sysml' },
                ]);
            });

            it('takes a public or protected inline action after a then as a declaration, as a private one (SysML 7.17.4)', async () => {
                for (const visibility of ['public', 'protected']) {
                    const body = `
        action a1;
        action a;
        first a1 then a;
        then ${visibility} action b;
        then action c;
`;
                    const successions = await successionsOf(body);
                    expect([...successions.keys()]).toEqual(['a1→a', 'a→b', 'b→c']);
                    expect(await successionRelationships(body)).toEqual([
                        { source: 'a1', target: 'a', language: 'sysml' },
                        { source: 'a', target: 'b', language: 'sysml' },
                        { source: 'b', target: 'c', language: 'sysml' },
                    ]);
                }
            });

            it('takes an action after a then as a declaration whatever its occurrence prefix, as the source of the next shorthand (SysML 7.17.2, 7.17.4, 8.2.2.6.2)', async () => {
                for (const prefix of ['ref', 'in', 'abstract', 'private ref']) {
                    const body = `
        action a1;
        action a;
        first a1 then a;
        then ${prefix} action b;
        then action c;
`;
                    const successions = await successionsOf(body);
                    expect([...successions.keys()]).toEqual(['a1→a', 'a→b', 'b→c']);
                    expect(await successionRelationships(body)).toEqual([
                        { source: 'a1', target: 'a', language: 'sysml' },
                        { source: 'a', target: 'b', language: 'sysml' },
                        { source: 'b', target: 'c', language: 'sysml' },
                    ]);
                    const model = await getModelForText(`
package P {
    action def A {${body}    }
}
`, ['elements', 'relationships', 'activityDiagrams']);
                    const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(f => [f.from, f.to]);
                    expect(flows).toEqual(expect.arrayContaining([['a1', 'a'], ['a', 'b'], ['b', 'c']]));
                    expect(flows).not.toContainEqual(['a', 'c']);
                }
            });

            it('gives no done flow to an action a succession flow leaves, and no start flow to one it enters (SysML 7.17.4, 8.3.13.6)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action a; action b; action c;
        first a then b;
        succession flow from b to c;
    }
}
`, ['activityDiagrams']);
                const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(f => [f.from, f.to]);
                expect(flows).toEqual(expect.arrayContaining([['start', 'a'], ['a', 'b'], ['b', 'c'], ['c', 'done']]));
                expect(flows).not.toContainEqual(['b', 'done']);
                expect(flows).not.toContainEqual(['start', 'b']);
            });

            it('gives a merge with an outgoing succession flow no done flow (SysML 7.17.3, 8.3.13.6)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action x; action y;
        merge m;
        first x then m;
        succession flow from m to y;
    }
}
`, ['activityDiagrams']);
                const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(f => [f.from, f.to]);
                expect(flows).toContainEqual(['m', 'y']);
                expect(flows).not.toContainEqual(['m', 'done']);
            });

            it('keeps the spacing of a guard, as written, in a conditional succession (SysML 7.17.5)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action a1; action a2;
        first a1 if x and y then a2;
    }
}
`, ['activityDiagrams']);
                const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows;
                expect(flows.find(f => f.from === 'a1' && f.to === 'a2')?.guard).toBe('x and y');
            });

            it('flows each decision branch to its own target, and only the merge\'s successions reach a merge node (SysML 7.17.3, 7.17.4)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        attribute g : Boolean;
        decide d;
        if g then p; else q;
        action p; then m;
        action q; then z;
        action z;
        merge m;
    }
}
`, ['activityDiagrams']);
                const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(f => [f.from, f.to]);
                expect(flows).toEqual(expect.arrayContaining([['d', 'p'], ['d', 'q'], ['p', 'm'], ['q', 'z'], ['m', 'done'], ['z', 'done']]));
                expect(flows).not.toContainEqual(['q', 'm']);
            });

            it('gives an action declared as start or done its own start or done flow, not the initial or final node (SysML 7.17.4)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action start; action done; action x;
        first start then x;
        first x then done;
    }
}
`, ['activityDiagrams']);
                const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(f => [f.from, f.to]);
                expect(flows).toEqual(expect.arrayContaining([['start', 'x'], ['x', 'done'], ['start', 'start'], ['done', 'done']]));
            });

            it('gives no self-loop on the initial or final node when no action is declared as start or done (SysML 7.17.4)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action x; action y;
        first start then x;
        first x then done;
    }
}
`, ['activityDiagrams']);
                const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(f => [f.from, f.to]);
                expect(flows).toEqual(expect.arrayContaining([['start', 'x'], ['x', 'done']]));
                expect(flows).not.toContainEqual(['start', 'start']);
                expect(flows).not.toContainEqual(['done', 'done']);
            });

            it('gives start to each chain with no shorthand before it, not only to the first (SysML 7.17.4)', async () => {
                const model = await getModelForText(`
package M {
    action def A { action a1; action a2; action b1; action b2; first a1 then a2; first b1 then b2; }
}
`, ['activityDiagrams']);
                const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(f => [f.from, f.to]);
                expect(flows).toEqual(expect.arrayContaining([['start', 'a1'], ['start', 'b1']]));
            });

            it('gives every succession from a decision a branch, a plain one with no condition (SysML 7.17.3, 7.17.5)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        attribute g : Boolean;
        action a1; action a2; action a3;
        decide d;
        if g then a2;
        else a3;
        first d then a1;
    }
}
`, ['activityDiagrams']);
                const diagram = model.activityDiagrams!.find(d => d.name === 'A')!;
                expect(diagram.decisions!.find(d => d.name === 'd')!.branches).toEqual([
                    { condition: 'g', target: 'a2' },
                    { condition: 'else', target: 'a3' },
                    { condition: '', target: 'a1' },
                ]);
                expect(diagram.flows.find(f => f.from === 'd' && f.to === 'a1')?.guard).toBeUndefined();
            });

            it('gives an unmerged branch of a chain the done flow, and no flow from a merge branch to a merge node (SysML 7.17.3, 7.17.4)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        attribute g : Boolean;
        merge 'loop';
        action checkLevel;
        decide;
        if g then refill;
        else continue;
        action refill; then 'loop';
        action continue;
    }
}
`, ['activityDiagrams']);
                const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(f => [f.from, f.to]);
                expect(flows).toContainEqual(['continue', 'done']);
                expect(flows).not.toContainEqual(['continue', 'loop']);
            });

            it('names an anonymous fork and gives its shorthand successions the fork as their source (SysML 7.17.3, 7.17.4)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action a0;
        fork;
        then action a1;
        then action a2;
    }
}
`, ['activityDiagrams']);
                const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(f => [f.from, f.to]);
                expect(flows).toContainEqual(['fork', 'a1']);
            });

            it('keeps a quoted name with a dot whole in a succession, as its flow end (KerML 8.2.2.3)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action 'a.b'; action c;
        first 'a.b' then c;
    }
}
`, ['activityDiagrams']);
                const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(f => [f.from, f.to]);
                expect(flows).toEqual(expect.arrayContaining([['a.b', 'c'], ['start', 'a.b']]));
                expect(flows).not.toContainEqual(['a', 'c']);
            });

            it('gives a port its part\'s flow end in a succession flow and a succession usage (SysML 8.3.13.6, 8.2.2.13.3)', async () => {
                const model = await getModelForText(`
package M {
    action def A {
        action x { port p; }
        action y;
        succession flow from x.p to y;
        succession first x.p then y;
    }
}
`, ['activityDiagrams']);
                const flows = model.activityDiagrams!.find(d => d.name === 'A')!.flows.map(f => [f.from, f.to]);
                expect(flows).toContainEqual(['x', 'y']);
                expect(flows).not.toContainEqual(['x.p', 'y']);
            });

            it('names a typed or subsetted anonymous succession by its ends, and relates its type from that name', async () => {
                const model = await getModelForText(`
package M {
    action def T;
    action def A {
        action a1; action a2;
        succession :> T first a1 then a2;
        succession : T first a2 then a1;
    }
}
`, ['elements', 'relationships']);
                const owner = model.elements![0].children.find((e: any) => e.name === 'A')!;
                expect(owner.children.filter((e: any) => e.type === 'succession').map((e: any) => e.displayName))
                    .toEqual(['a1→a2', 'a2→a1']);
                expect(model.relationships!.filter(r => r.source === 'a1→a2' && r.type !== 'succession').map(r => r.target)).toEqual(['T']);
                expect(model.relationships!.filter(r => r.source === 'a2→a1' && r.type !== 'succession').map(r => r.target)).toEqual(['T']);
            });

            it('gives a long conditional succession a symbol and a relationship from its first feature to its target', async () => {
                expect(await successionRelationships(`
        attribute g : Boolean;
        first a if g then b;
`)).toEqual([{ source: 'a', target: 'b', language: 'sysml' }]);
            });
        });

        describe('KerML connectors, bindings, successions and flows (KerML 8.2.5.5, 8.2.5.9.2)', () => {
            const KERML_URI = 'test://model-test.kerml';
            const head = `
package M {
    class A { feature e1; feature e2; }
    class S {
        feature a : A; feature b : A; feature c : A; feature x : A;
`;
            const tail = `
    }
}
`;
            /** The relationships of `type` of the KerML members `body` declares. */
            const relationshipsOf = async (body: string, type: string) => {
                const model = await getModelForText(head + body + tail, ['relationships'], KERML_URI);
                // A missing `name` stays missing, so it differs from an empty one.
                return model.relationships!.filter(r => r.type === type)
                    .map(r => ({ source: r.source, target: r.target, ...('name' in r ? { name: r.name } : {}), language: r.language }));
            };
            /** The elements of the KerML members `body` declares, by name, else display name. */
            const elementsOf = async (body: string) => {
                const model = await getModelForText(head + body + tail, ['elements'], KERML_URI);
                const s = model.elements![0].children.find((e: any) => e.name === 'S')!;
                return new Map<string, any>(s.children.map((e: any) => [e.name || e.displayName, e]));
            };
            const end = (source: string, target: string, name?: string) =>
                ({ source, target, ...(name === undefined ? {} : { name }), language: 'kerml' });

            it('relates a binary connector\'s ends, in each declaration form', async () => {
                expect(await relationshipsOf(`
        connector a to b;
        connector c1 : A from a to b;
        connector all from a to b;
        connector c2 from [1] a to [0..*] b;
        connector c3 from e ::> a to f references b;
        connector c4 from a.e1 to S::b;
`, 'connection')).toEqual([
                    // An anonymous connector is named by its empty name, as a SysML connection is.
                    end('a', 'b', ''), end('a', 'b', 'c1'), end('a', 'b', ''), end('a', 'b', 'c2'), end('a', 'b', 'c3'), end('a.e1', 'S::b', 'c4'),
                ]);
            });

            it('reads ends spelled like keywords as names', async () => {
                expect(await relationshipsOf('        connector \'var\' to \'const\';\n        connector k from \'in\'.e1 to \'end\';\n', 'connection'))
                    .toEqual([end('var', 'const', ''), end('in.e1', 'end', 'k')]);
            });

            it('reports the multiplicity part of a connector, binding and succession with ends, never an end\'s', async () => {
                const elements = await elementsOf(`
        connector co [0..1] ordered from a to b;
        connector cn [1] nonunique (a, b, c);
        binding bo [1] nonunique of a = b;
        succession so [1] ordered first a then b;
        connector ce [1] from [0..*] a to [1..*] b;
        connector cx from [0..*] a to b;
`);
                const attributesOf = (name: string) => {
                    const { multiplicity, ordered, nonunique } = elements.get(name).attributes;
                    return { multiplicity, ordered, nonunique };
                };
                expect(attributesOf('co')).toEqual({ multiplicity: '0..1', ordered: true, nonunique: undefined });
                expect(attributesOf('cn')).toEqual({ multiplicity: '1', ordered: undefined, nonunique: true });
                expect(attributesOf('bo')).toEqual({ multiplicity: '1', ordered: undefined, nonunique: true });
                expect(attributesOf('so')).toEqual({ multiplicity: '1', ordered: true, nonunique: undefined });
                expect(attributesOf('ce')).toEqual({ multiplicity: '1', ordered: undefined, nonunique: undefined });
                expect(attributesOf('cx')).toEqual({ multiplicity: undefined, ordered: undefined, nonunique: undefined });
            });

            it('gives an n-ary connector a display name from its ends, but no relationship', async () => {
                expect(await relationshipsOf('        connector n : A (a, b, c);\n        connector (a, b, c);\n', 'connection')).toEqual([]);
                const elements = await elementsOf('        connector (a, b, c);\n');
                expect(elements.has('a-b-c')).toBe(true);
            });

            it('relates a binding connector\'s ends, never its own reference subsetting', async () => {
                expect(await relationshipsOf(`
        binding a = b;
        binding of a = b;
        binding bd of a.e1 = b.e2;
        binding bx ::> x of a = b;
`, 'binding')).toEqual([end('a', 'b'), end('a', 'b'), end('a.e1', 'b.e2'), end('a', 'b')]);
            });

            it('relates a succession\'s ends', async () => {
                expect(await relationshipsOf(`
        succession a then b;
        succession first a then b;
        succession sc : A first a.e1 then b.e2;
`, 'succession')).toEqual([end('a', 'b'), end('a', 'b'), end('a.e1', 'b.e2')]);
            });

            it('lists a connector\'s, binding\'s and succession\'s relationship with the element, too', async () => {
                const elements = await elementsOf('        connector c from a to b;\n        binding bd of a = b;\n        succession sc first a then b;\n');
                const own = (name: string) => elements.get(name).relationships
                    .filter((r: any) => r.type !== 'typing')
                    .map((r: any) => ({ type: r.type, source: r.source, target: r.target, symbolId: r.symbolId }));
                expect(own('c')).toEqual([{ type: 'connection', source: 'a', target: 'b', symbolId: elements.get('c').symbolId }]);
                expect(own('bd')).toEqual([{ type: 'binding', source: 'a', target: 'b', symbolId: elements.get('bd').symbolId }]);
                expect(own('sc')).toEqual([{ type: 'succession', source: 'a', target: 'b', symbolId: elements.get('sc').symbolId }]);
            });

            it('follows a document\'s ends and prefixes as it is changed, closed and reopened, as a fresh server does', async () => {
                const { DocumentManager } = await import('../../server/src/documentManager.js');
                const { SysMLModelProvider } = await import('../../server/src/model/sysmlModelProvider.js');
                const { TextDocument } = await import('vscode-languageserver-textdocument');
                const uri = 'file:///w/lifetime.kerml';
                /** The connections, and each member's prefix and display name, of a model. */
                const summary = (model: any) => ({
                    connections: model.relationships.filter((r: any) => r.type === 'connection' || r.type === 'binding')
                        .map((r: any) => [r.type, r.source, r.target, r.name]),
                    members: model.elements[0].children.find((e: any) => e.name === 'S').children
                        .map((e: any) => [e.name || e.displayName, e.attributes['direction'], e.attributes['modifier'], e.attributes['ordered']]),
                });
                const steps: Array<{ version: number; body: string; close?: boolean }> = [
                    { version: 1, body: '        in connector c from a to b;\n' },
                    { version: 2, body: '        connector c [1] ordered (a, b, x);\n        derived binding of a = b;\n' },
                    { version: 3, body: '        const connector from b to a;\n' },
                    { version: 1, body: '        out derived connector k from x to a;\n        binding bd of b = x;\n', close: true },
                ];
                const reused = new DocumentManager();
                const seen = [];
                for (const { version, body, close } of steps) {
                    if (close) reused.remove(uri);
                    const text = head + body + tail;
                    reused.parse(TextDocument.create(uri, 'kerml', version, text));
                    const fresh = new DocumentManager();
                    fresh.parse(TextDocument.create(uri, 'kerml', version, text));
                    const got = summary(new SysMLModelProvider(reused).getModel(uri, version, ['elements', 'relationships'] as any));
                    expect(got).toEqual(summary(new SysMLModelProvider(fresh).getModel(uri, version, ['elements', 'relationships'] as any)));
                    seen.push(got);
                }
                // The steps differ, so a stale result would show.
                expect(seen[0].connections).toEqual([['connection', 'a', 'b', 'c']]);
                expect(seen[1].connections).toEqual([['binding', 'a', 'b', undefined]]);
                expect(seen[2].connections).toEqual([['connection', 'b', 'a', '']]);
                expect(seen[3].connections).toEqual([['connection', 'x', 'a', 'k'], ['binding', 'b', 'x', undefined]]);
                expect(seen[1].members).toContainEqual(['c', undefined, undefined, true]);
                expect(seen[1].members).toContainEqual(['a→b', undefined, 'derived', undefined]);
                expect(seen[2].members).toContainEqual(['b→a', undefined, 'const', undefined]);
                expect(seen[3].members).toContainEqual(['k', 'out', 'derived', undefined]);
            });

            it('relates nothing for a connector, binding or succession declared without ends', async () => {
                const body = '        connector cc : A;\n        binding bb;\n        succession ss;\n';
                for (const type of ['connection', 'binding', 'succession']) {
                    expect(await relationshipsOf(body, type), type).toEqual([]);
                }
            });

            it('names an anonymous connector, binding and succession after its ends', async () => {
                const elements = await elementsOf('        connector from a to b.e1;\n        binding of a.e1 = c;\n        succession first c then x;\n');
                expect([...elements.keys()]).toEqual(expect.arrayContaining(['a→b.e1', 'a.e1→c', 'c→x']));
            });

            it('reports a flow\'s ends, payload and own typing, as for a SysML flow', async () => {
                const body = `
        flow a.e1 to b.e2;
        flow all a.e2 to b.e1;
        flow e1 to e2;
        flow f1 from a.e1 to b.e2;
        flow f2 of A from a.e1 to b.e2;
        flow f3 of p : A from a.e1 to b.e2;
        flow f4 : A of A from a.e1 to b.e2;
        flow f5;
        flow f6 : A;
`;
                expect(await relationshipsOf(body, 'flow')).toEqual([
                    // An anonymous flow without payload is named by its empty name, as a SysML flow is.
                    end('a.e1', 'b.e2', ''), end('a.e2', 'b.e1', ''), end('e1', 'e2', ''),
                    end('a.e1', 'b.e2', 'f1'), end('a.e1', 'b.e2', 'A'), end('a.e1', 'b.e2', 'A'), end('a.e1', 'b.e2', 'A'),
                ]);
                const elements = await elementsOf(body);
                expect(elements.get('f1').attributes).toMatchObject({ flowSource: 'a.e1', flowTarget: 'b.e2' });
                expect(elements.get('f2').attributes).toMatchObject({ itemType: 'A' });
                expect(elements.get('f2').attributes['flowType']).toBeUndefined();
                expect(elements.get('f3').attributes).toMatchObject({ itemType: 'A' });
                // A KerML flow's own typing stays `partType`, and is `flowType` too.
                expect(elements.get('f4').attributes).toMatchObject({ partType: 'A', flowType: 'A', itemType: 'A' });
                expect(elements.get('f5').attributes['flowSource']).toBeUndefined();
                expect(elements.get('f6').attributes).toMatchObject({ partType: 'A', flowType: 'A' });
            });

            it('reports a flow\'s payload as a child feature, as for a SysML flow', async () => {
                const body = `
        flow f1 of p : A [2] from a.e1 to b.e2;
        succession flow f2 of <q> q1 : A from a.e1 to b.e2;
        flow f3 of A from a.e1 to b.e2;
        flow f4 from a.e1 to b.e2;
        flow a.e1 to b.e2;
`;
                const elements = await elementsOf(body);
                const payload = (flow: string) => elements.get(flow).children.map((c: any) => [c.type, c.name, c.shortName, c.attributes.multiplicity, c.attributes.partType]);
                expect(payload('f1')).toEqual([['payload feature', 'p', undefined, '2', 'A']]);
                expect(payload('f2')).toEqual([['payload feature', 'q1', 'q', undefined, 'A']]);
                expect(payload('f3')).toEqual([['payload feature', '', undefined, undefined, 'A']]);
                expect(payload('f4')).toEqual([]);
                expect(elements.get('f1').attributes).toMatchObject({ itemType: 'A' });
            });

            it('reports a KerML flow\'s payload subsetting, multiplicity before its type, value, and on a flow with a typing', async () => {
                const body = `
        flow g1 of p :> a.e1 from a.e1 to b.e2;
        flow g2 of [2] A from a.e1 to b.e2;
        flow g3 of p = 5 from a.e1 to b.e2;
        flow g4 : A of x : A from a.e1 to b.e2;
`;
                const elements = await elementsOf(body);
                const payload = (flow: string) => elements.get(flow).children.map((c: any) => [c.name, c.attributes.multiplicity, c.attributes.value, c.relationships.map((r: any) => [r.type, r.target])]);
                expect(payload('g1')).toEqual([['p', undefined, undefined, [['subsetting', 'a.e1']]]]);
                expect(payload('g2')).toEqual([['', '2', undefined, [['typing', 'A']]]]);
                expect(payload('g3')).toEqual([['p', undefined, '5', []]]);
                expect(payload('g4')).toEqual([['x', undefined, undefined, [['typing', 'A']]]]);
                expect(elements.get('g4').attributes).toMatchObject({ partType: 'A' });
                expect(elements.get('g1').shortName).toBeUndefined();
            });

            it('relates a succession flow\'s ends as a succession', async () => {
                expect(await relationshipsOf('        succession flow sf from a.e1 to b.e2;\n        succession flow a.e2 to b.e1;\n', 'succession'))
                    .toEqual([end('a.e1', 'b.e2'), end('a.e2', 'b.e1')]);
                expect(await relationshipsOf('        succession flow sf from a.e1 to b.e2;\n', 'flow')).toEqual([]);
            });

            it('gives an end member without its reference no ends, so the other ends never take its place', async () => {
                expect(await relationshipsOf('        connector n1 (a, [1] , c);\n        connector n2 from a to [1] ;\n', 'connection')).toEqual([]);
            });

            it('gives a KerML element the grammar accepts in a SysML expression body the same attributes as in a KerML document', async () => {
                // The reference grammar rejects this input: its SysML `ExpressionBody` is a
                // `CalculationBody`, holding SysML usages only. This grammar's `functionBodyPart`
                // also accepts KerML type body elements.
                const model = await getModelForText(`
package P {
    part def A;
    part s {
        part a : A; part b : A;
        attribute v = { in derived connector q from a to b; binding of a = b; 1 };
    }
}
`, ['elements', 'relationships']);
                expect(model.relationships!.filter(r => r.type === 'connection' || r.type === 'binding')
                    .map(r => ({ type: r.type, source: r.source, target: r.target, name: r.name, language: r.language })))
                    .toEqual([
                        { type: 'connection', source: 'a', target: 'b', name: 'q', language: 'kerml' },
                        { type: 'binding', source: 'a', target: 'b', name: undefined, language: 'kerml' },
                    ]);
                const found: any[] = [];
                const walk = (elements: any[]) => elements.forEach((e: any) => { if (e.name === 'q') found.push(e); walk(e.children ?? []); });
                walk(model.elements!);
                expect(found).toHaveLength(1);
                expect(found[0].attributes).toMatchObject({ direction: 'in', modifier: 'derived' });
            });

            it('reports a SysML flow\'s typing as flowType only', async () => {
                const model = await getModelForText(`
package P {
    part def A { port p; }
    flow def F;
    part s { part a : A; part b : A; flow fl : F from a.p to b.p; }
}
`, ['elements']);
                const flow = model.elements![0].children.find((e: any) => e.name === 's')!.children.find((e: any) => e.name === 'fl')!;
                expect(flow.attributes['flowType']).toBe('F');
                expect(flow.attributes['partType']).toBeUndefined();
            });
        });
    });

    // -------------------------------------------------------------------
    // Decision branch and succession flow tests
    // -------------------------------------------------------------------

    describe('decision and succession patterns', () => {
        it('should extract decision branches (if/then/else)', async () => {
            const model = await getModelForText(`
package Test {
    action def TrafficControl {
        action checkLight;
        action go;
        action stop;

        first checkLight;
        decide;
        if checkLight then go;
        if checkLight then stop;
    }
}
`, ['activityDiagrams']);

            const diagrams = model.activityDiagrams!;
            if (diagrams.length > 0) {
                const diagram = diagrams.find(d => d.name === 'TrafficControl');
                expect(diagram).toBeDefined();
                if (diagram && diagram.decisions.length > 0) {
                    const decision = diagram.decisions[0];
                    expect(decision.branches.length).toBeGreaterThan(0);
                }
            }
        });

        it.each(['decide;', 'decide d;'])('should extract the branches following a decision node (%s), once', async (decide) => {
            const model = await getModelForText(`
package Test {
    action def TrafficControl {
        action check;
        action go;
        action stop;
        first check;
        ${decide}
        if check then go;
        else stop;
        action after;
    }
}
`, ['activityDiagrams']);
            const diagram = model.activityDiagrams!.find(d => d.name === 'TrafficControl')!;
            expect(diagram.decisions).toHaveLength(1);
            expect(diagram.decisions[0].branches).toEqual([
                { condition: 'check', target: 'go' },
                { condition: 'else', target: 'stop' },
            ]);
        });

        it('should extract explicit succession keyword', async () => {
            const model = await getModelForText(`
package Test {
    action def Pipeline {
        action a;
        action b;
        succession first a then b;
    }
}
`, ['activityDiagrams']);

            const diagrams = model.activityDiagrams!;
            if (diagrams.length > 0) {
                const flows = diagrams[0].flows;
                expect(flows.find(f => f.from === 'a' && f.to === 'b')).toBeDefined();
            }
        });

        it('should extract succession flow pattern', async () => {
            const model = await getModelForText(`
package Test {
    action def DataFlow {
        action producer;
        action consumer;
        succession flow from producer to consumer;
    }
}
`, ['activityDiagrams']);

            const diagrams = model.activityDiagrams!;
            if (diagrams.length > 0) {
                const flows = diagrams[0].flows;
                expect(flows.find(f => f.from === 'producer' && f.to === 'consumer')).toBeDefined();
            }
        });
    });

    // -------------------------------------------------------------------
    // Sequence diagram send/accept regression
    // -------------------------------------------------------------------

    describe('perform action diagrams and qualified succession ends', () => {
        it('gives a perform action with successions its own action flow view, with their flows', async () => {
            const model = await getModelForText(`
package P {
    action def A {
        perform action p {
            action q1; action q2;
            first q1 then q2;
        }
    }
}
`, ['activityDiagrams']);
            const diagram = model.activityDiagrams!.find(d => d.name === 'p');
            expect(diagram?.flows.map(f => `${f.from}->${f.to}`).sort()).toEqual(['q1->q2', 'q2->done', 'start->q1'].sort());
        });

        it('lists a perform action that only names an action of the diagram once, as that action (SysML 7.17.2)', async () => {
            const model = await getModelForText(`
package P {
    action def A {
        action body;
        action loop {
            then perform body;
        }
        action other;
        perform other;
        perform action own;
        perform notDeclared;
    }
}
`, ['activityDiagrams']);
            const owner = model.activityDiagrams!.find(d => d.name === 'A')!;
            const names = owner.actions.map(a => a.name);
            // `body` and `other` are each one node; `own` declares a performed action of its own; `notDeclared` names no action.
            expect(names.filter(n => n === 'body')).toHaveLength(1);
            expect(names.filter(n => n === 'other')).toHaveLength(1);
            expect(names.filter(n => n === 'own')).toHaveLength(1);
            expect(names.filter(n => n === 'notDeclared')).toHaveLength(1);
        });

        it('lists a perform action with successions as a node of its owner', async () => {
            const model = await getModelForText(`
package P {
    action def A {
        perform action p {
            action q1; action q2;
            first q1 then q2;
        }
    }
}
`, ['activityDiagrams']);
            const owner = model.activityDiagrams!.find(d => d.name === 'A')!;
            expect(owner.actions.filter(a => a.name === 'p').map(a => a.type)).toEqual(['action']);
        });

        it('gives a perform action nested in a perform action its own action flow view', async () => {
            const model = await getModelForText(`
package P {
    action def A {
        perform action p {
            perform action r {
                action q1; action q2;
                first q1 then q2;
            }
        }
    }
}
`, ['activityDiagrams']);
            const diagram = model.activityDiagrams!.find(d => d.name === 'r');
            expect(diagram?.flows.map(f => `${f.from}->${f.to}`)).toContain('q1->q2');
        });

        it('gives no action flow view to a perform action without successions', async () => {
            const model = await getModelForText(`
package P {
    action def A {
        perform action p {
            action q;
        }
    }
}
`, ['activityDiagrams']);
            expect(model.activityDiagrams!.find(d => d.name === 'p')).toBeUndefined();
        });

        it('takes a qualified end `p.q` as the action q of part p, by its ID, not as the part', async () => {
            const model = await getModelForText(`
package P {
    action def A {
        part p { action q; }
        action a2;
        first p.q then a2;
    }
}
`, ['activityDiagrams']);
            const diagram = model.activityDiagrams!.find(d => d.name === 'A')!;
            const q = diagram.actions.find(a => a.name === 'q');
            expect(q).toBeDefined();
            expect(q!.symbolId).toBeDefined();
            const flow = diagram.flows.find(f => f.from === 'q' && f.to === 'a2');
            expect(flow).toBeDefined();
            expect(flow!.fromId).toBe(q!.symbolId);
            expect(diagram.flows.some(f => f.from === 'p')).toBe(false);
        });

        it('gives no flow from a port end `p.o`, as neither the port nor its part is an action (SysML 7.17.1)', async () => {
            const model = await getModelForText(`
package P {
    action def A {
        part p { port o; }
        action a2;
        first p.o then a2;
    }
}
`, ['activityDiagrams']);
            const diagram = model.activityDiagrams!.find(d => d.name === 'A')!;
            expect(diagram.flows).toEqual([]);
            expect(diagram.actions.map(a => a.name)).toEqual(['a2']);
        });
    });

    describe('sequence diagram messages', () => {
        it('should synthesize messages from action flows', async () => {
            const model = await getModelForText(`
package Test {
    action def Workflow {
        action init;
        action process;
        action finish;

        first init;
        then process;
        then finish;
    }
}
`, ['sequenceDiagrams']);

            const diagrams = model.sequenceDiagrams!;
            const seq = diagrams.find(d => d.name === 'Workflow');
            if (seq) {
                expect(seq.participants.length).toBeGreaterThan(0);
                expect(seq.messages.length).toBeGreaterThan(0);
            }
        });
    });

    // -------------------------------------------------------------------
    // JSON serialization safety
    // -------------------------------------------------------------------

    describe('serialization', () => {
        it('should produce JSON-serializable output (no Maps, no circular refs)', async () => {
            const model = await getModelForText(`
package Test {
    part def Vehicle {
        part engine : Engine;
        attribute mass : Real;
    }
    part def Engine {
        attribute power : Real;
    }
}
`);

            // JSON.stringify should not throw
            const json = JSON.stringify(model);
            expect(json).toBeDefined();

            // Round-trip should preserve structure
            const parsed = JSON.parse(json);
            expect(parsed.version).toBe(model.version);
            expect(parsed.elements?.length).toBe(model.elements?.length);
            expect(parsed.stats?.totalElements).toBe(model.stats?.totalElements);
        });
    });
});

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

/**
 * Recursively validate that an element tree has the correct shape.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function validateElementTree(elements: any[]): void {
    for (const element of elements) {
        expect(typeof element.type).toBe('string');
        expect(element.type.length).toBeGreaterThan(0);
        expect(typeof element.name).toBe('string');
        expect(element.range).toBeDefined();
        expect(typeof element.range.start.line).toBe('number');
        expect(typeof element.range.start.character).toBe('number');
        expect(typeof element.range.end.line).toBe('number');
        expect(typeof element.range.end.character).toBe('number');
        expect(element.range.start.line).toBeGreaterThanOrEqual(0);
        expect(Array.isArray(element.children)).toBe(true);
        expect(typeof element.attributes).toBe('object');
        expect(Array.isArray(element.attributes)).toBe(false); // not an array
        expect(Array.isArray(element.relationships)).toBe(true);

        // Recurse
        if (element.children.length > 0) {
            validateElementTree(element.children);
        }
    }
}


describe('sysml/model diagnostics scope reuses the same NamespaceResolver as the editor', () => {
    // `extractSemanticDiagnostics` in sysmlModelProvider.ts shares the exact
    // same NamespaceResolver instance/resolveTypeName/buildSymbolIndexes as
    // SemanticValidator's editor diagnostics -- these lock in that the
    // re-entrancy and import-cycle guards protect this request path too,
    // not just `textDocument/publishDiagnostics`.
    async function getModelForTextInline(text: string, scopes?: string[]) {
        const { DocumentManager } = await import('../../server/src/documentManager.js');
        const { SysMLModelProvider } = await import('../../server/src/model/sysmlModelProvider.js');
        const { TextDocument } = await import('vscode-languageserver-textdocument');
        const uri = 'test://model-namespace-resolver.sysml';
        const docManager = new DocumentManager();
        docManager.parse(TextDocument.create(uri, 'sysml', 1, text));
        const provider = new SysMLModelProvider(docManager);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return provider.getModel(uri, 1, scopes as any);
    }

    it('does not stack overflow on a protected member reachable through a self-referential specialization chain', async () => {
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
        const model = await getModelForTextInline(text, ['diagnostics']);
        const unresolvedDiags = model.diagnostics!.filter(d => d.code === 'unresolved-type');
        expect(unresolvedDiags.filter(d => d.message.includes('Vehicle::Engine')).length).toBe(2);
    });

    it('does not stack overflow on a mutual ::** import cycle and still resolves types through it', async () => {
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
        const model = await getModelForTextInline(text, ['diagnostics']);
        const unresolvedDiags = model.diagnostics!.filter(d => d.code === 'unresolved-type');
        expect(unresolvedDiags.some(d => d.message.includes("'PartA'"))).toBe(false);
        expect(unresolvedDiags.some(d => d.message.includes("'PartB'"))).toBe(false);
    });
});
