import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readLibraryElementIds } from '../../scripts/libraryElementIds.js';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { SemanticValidator } from '../../server/src/providers/semanticValidator.js';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { getStandardLibrary, loadStandardLibrary, setStandardLibrary, StandardLibrary } from '../../server/src/library/standardLibrary.js';
import { STANDARD_LIBRARY_MODEL_FILE, type StandardLibraryModel } from '../../server/src/library/standardLibraryModel.js';
import { parseDocument } from '../../server/src/parser/parseDocument.js';
import type { RegistryRelationship } from '../../server/src/symbols/elementRegistry.js';
import { SymbolTable } from '../../server/src/symbols/symbolTable.js';

const LIBRARY_DIR = resolve(__dirname, '../../sysml.library');
const model = JSON.parse(readFileSync(join(LIBRARY_DIR, STANDARD_LIBRARY_MODEL_FILE), 'utf8')) as StandardLibraryModel;
const uriOf = (file: string) => pathToFileURL(join(LIBRARY_DIR, ...file.split('/'))).href;

// The expected IDs come from the element ID list extracted from the release's XMI, not from the model under test.
const elementIds = readLibraryElementIds(LIBRARY_DIR);

/** The standard ID of the library element with qualified name `name`, from the element ID list. */
function libraryId(name: string): string {
    const id = elementIds.elements[name]?.elementId;
    expect(id, `${name} in the element ID list`).toBeDefined();
    return id!;
}

/** The workspace of `text` (one document), with the library of the process. */
function workspace(text: string) {
    const uri = 'file:///w/a.sysml';
    const table = new SymbolTable();
    table.buildAll([[uri, parseDocument(text)]]);
    const registry = table.getElementRegistry();
    const indexes = table.getIndexes();
    const resolver = table.getResolver();
    const relationshipAt = (line: number, kind: RegistryRelationship['kind']) => {
        const found = registry.getRelationships().filter(r => r.kind === kind && r.declarations.some(d => d.range.start.line === line));
        expect(found, `one ${kind} at line ${line}`).toHaveLength(1);
        return found[0];
    };
    return {
        table, registry, indexes, resolver,
        /** The target ID of the relationship of `kind` written at `line`. */
        targetAt: (line: number, kind: RegistryRelationship['kind']) => resolver.resolveTarget(relationshipAt(line, kind), indexes).targetId,
    };
}

describe('the standard library by ID (KerML 9.1, SysML 9.1)', () => {
    let library: StandardLibrary;
    const loaded = getStandardLibrary();
    beforeAll(() => {
        library = new StandardLibrary(model, uriOf);
        setStandardLibrary(library);
    });
    afterAll(() => setStandardLibrary(loaded));

    it('refuses a model of another version', () => {
        expect(() => new StandardLibrary({ ...model, version: model.version + 1 }, uriOf)).toThrow(/version/);
    });

    it('gives a qualified library name its standard ID as targetId', () => {
        const { targetAt } = workspace('part p : Parts::Part;');
        expect(targetAt(0, 'typing')).toBe(libraryId('Parts::Part'));
    });

    it('resolves a name imported from the library (SysML 7.5.3)', () => {
        const { targetAt } = workspace(`package P {
    private import ScalarValues::*;
    attribute a : Real;
}`);
        expect(targetAt(2, 'typing')).toBe(libraryId('ScalarValues::Real'));
    });

    it('resolves a name imported from the library by a document-level import (SysML 7.5.5)', () => {
        const { targetAt } = workspace(`private import ScalarValues::*;
part def A { attribute n : String; }`);
        expect(targetAt(1, 'typing')).toBe(libraryId('ScalarValues::String'));
    });

    it('hides a member imported at document level behind a library top-level package of its name (KerML 7.2.5.4)', () => {
        const { targetAt } = workspace(`package Q { package Parts { part def Part; } }
private import Q::*;
part p : Parts::Part;`);
        expect(targetAt(2, 'typing')).toBe(libraryId('Parts::Part'));
    });

    it('resolves through the library\'s own public re-exports, as the release resolved them', () => {
        const { targetAt } = workspace(`package P {
    private import ISQ::*;
    attribute m : MassValue;
}`);
        expect(targetAt(2, 'typing')).toBe(libraryId('ISQBase::MassValue'));
    });

    it('leaves a library name that is not visible unresolved', () => {
        const { targetAt } = workspace('attribute a : Real;');
        expect(targetAt(0, 'typing')).toBeUndefined();
    });

    it('follows a library alias to the element it is for (KerML 7.2.5.2)', () => {
        const { targetAt } = workspace('part w : ShapeItems::Wedge;');
        const alias = elementIds.aliases['ShapeItems::Wedge'];
        expect(alias?.targetId).toBe(libraryId('ShapeItems::RightTriangularPrism'));
        expect(targetAt(0, 'typing')).toBe(alias.targetId);
    });

    it('resolves a redefinition to a feature inherited from the library (KerML 8.2.3.5.1)', () => {
        const { targetAt } = workspace(`part def W :> Parts::Part {
    :>> localClock;
}`);
        expect(targetAt(1, 'redefinition')).toBe(libraryId('Occurrences::Occurrence::localClock'));
    });

    it('names a perform usage from its inherited library action without a false error (SysML 8.3.17.14)', () => {
        const uri = 'file:///library-perform.sysml';
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, `package LibraryControl {
    action def Test :> Actions::Action {
        perform action :>> start;
        perform action :>> trulyMissing;
    }
}`));
        const table = dm.getWorkspaceSymbolTable();
        const registry = table.getElementRegistry();
        const redefinition = registry.getRelationships().find(r => r.kind === 'redefinition' && r.target === 'start')!;
        expect(table.getResolver().resolveTarget(redefinition, table.getIndexes()).targetId)
            .toBe(libraryId('Actions::Action::start'));
        const model = new SysMLModelProvider(dm).getModel(uri, 1, ['elements', 'diagnostics']);
        const test = model.elements![0].children.find(e => e.name === 'Test')!;
        expect(test.children[0]).toMatchObject({ name: 'start', declaredName: null });
        const editor = new SemanticValidator(dm).validate(uri).filter(d => d.code === 'unresolved-redefinition');
        const reported = model.diagnostics!.filter(d => d.code === 'unresolved-redefinition');
        expect(editor.map(d => [d.severity, d.message])).toEqual([
            [1, "Redefined feature 'trulyMissing' is not defined (KerML 8.2.3.5.1)"],
        ]);
        expect(reported.map(d => [d.severity, d.message])).toEqual([
            ['error', "Redefined feature 'trulyMissing' is not defined (KerML 8.2.3.5.1)"],
        ]);
    });

    it('resolves a feature chain through a library type\'s features (KerML 7.3.4.6)', () => {
        const { targetAt } = workspace(`part p : Parts::Part;
ref x :> p.self;`);
        expect(targetAt(1, 'subsetting')).toBe(libraryId('Parts::Part::self'));
    });

    it('leaves out of a library type\'s members the inherited features it redefines, by ID', () => {
        const { registry, indexes, resolver } = workspace('');
        const part = registry.getElement(libraryId('Parts::Part'))!;
        const self = resolver.getResolvedMembers(part, indexes).get('self') ?? [];
        expect(self.map(member => member.symbol.symbolId)).toEqual([libraryId('Parts::Part::self')]);
    });

    it('hides a library package behind a workspace top-level element of its name (KerML 8.2.3.5.4)', () => {
        const { targetAt, registry } = workspace(`package Parts { part def Part; }
part p : Parts::Part;`);
        const targetId = targetAt(1, 'typing');
        expect(targetId).toBeDefined();
        expect(registry.isStandardLibraryElement(registry.getElement(targetId!)!)).toBe(false);
    });

    it('computes a library namespace\'s members once for the process, not per edit', () => {
        const first = workspace('part p : Parts::Part;');
        const second = workspace('part q : Parts::Part;');
        const part = first.registry.getElement(libraryId('Parts::Part'))!;
        expect(second.resolver.getResolvedMembers(part, second.indexes)).toBe(first.resolver.getResolvedMembers(part, first.indexes));
    });

    it('keeps library elements out of the workspace\'s symbols and elements', () => {
        const { table, registry } = workspace('part p : Parts::Part;');
        const ids = new Set(model.elements.map(element => element.id));
        expect(table.getAllSymbols().filter(symbol => ids.has(symbol.symbolId))).toEqual([]);
        expect(registry.getElements().filter(element => ids.has(element.symbolId))).toEqual([]);
    });

    it('gives a library symbol the model\'s document, range, owner and documentation', () => {
        const symbol = library.symbolOf(libraryId('Parts::Part'))!;
        const element = model.elements.find(e => e.id === symbol.symbolId)!;
        expect(symbol.uri).toBe(uriOf(model.files[element.file!]));
        expect(symbol.range.start.line).toBe(element.range![0]);
        expect(symbol.parentId).toBe(libraryId('Parts'));
        expect(symbol.documentation).toMatch(/most general class/);
        expect(library.symbolOf(symbol.symbolId)).toBe(symbol);
    });
});

describe('without a standard library', () => {
    const loaded = getStandardLibrary();
    beforeAll(() => setStandardLibrary(undefined));
    afterAll(() => setStandardLibrary(loaded));

    it('leaves a library name unresolved', () => {
        const { targetAt } = workspace('part p : Parts::Part;');
        expect(targetAt(0, 'typing')).toBeUndefined();
    });

    it('is what a server whose library model does not load has: the load reports why, and no library is set', () => {
        setStandardLibrary(loaded);
        // A server directory with no `../../sysml.library` beside it.
        const root = mkdtempSync(join(tmpdir(), 'no-library-'));
        try {
            const { library, error } = loadStandardLibrary(join(root, 'dist', 'server'));
            expect(library).toBeUndefined();
            expect(error).toContain(STANDARD_LIBRARY_MODEL_FILE);
            expect(getStandardLibrary()).toBeUndefined();
            const { targetAt } = workspace('part p : Parts::Part;');
            expect(targetAt(0, 'typing')).toBeUndefined();
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
