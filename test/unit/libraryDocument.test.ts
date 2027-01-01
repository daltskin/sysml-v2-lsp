/**
 * An opened document of the standard library is read only: it is not part of the workspace, so its text, edited
 * or not, is never the library; its outline, hover and go to definition are the library's elements, by the library model's
 * IDs and ranges.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { DocumentSymbol } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { readLibraryElementIds } from '../../scripts/libraryElementIds.js';
import { DocumentManager } from '../../server/src/documentManager.js';
import { getStandardLibrary, loadStandardLibrary, setStandardLibrary, StandardLibrary } from '../../server/src/library/standardLibrary.js';
import { STANDARD_LIBRARY_MODEL_FILE, type StandardLibraryModel } from '../../server/src/library/standardLibraryModel.js';
import { getLibraryFileContent } from '../../server/src/library/standardLibraryFiles.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import type { SysMLElementDTO, SysMLModelResult } from '../../server/src/model/sysmlModelTypes.js';
import { DefinitionProvider } from '../../server/src/providers/definitionProvider.js';
import { DocumentSymbolProvider } from '../../server/src/providers/documentSymbolProvider.js';
import { HoverProvider } from '../../server/src/providers/hoverProvider.js';
import { SysMLElementKind } from '../../server/src/symbols/sysmlElements.js';

const LIBRARY_DIR = resolve(__dirname, '../../sysml.library');
const SCALAR_VALUES = 'Kernel Libraries/Kernel Data Type Library/ScalarValues.kerml';
const PARTS = 'Systems Library/Parts.sysml';
const ACTIONS = 'Systems Library/Actions.sysml';
const VIEWS = 'Systems Library/Views.sysml';
const VECTOR_FUNCTIONS = 'Kernel Libraries/Kernel Function Library/VectorFunctions.kerml';
const SPATIAL_ITEMS = 'Domain Libraries/Geometry/SpatialItems.sysml';
const CAUSATION = 'Domain Libraries/Cause and Effect/CausationConnections.sysml';

// The expected IDs come from the element ID list extracted from the release's XMI, not from the library model.
const elementIds = readLibraryElementIds(LIBRARY_DIR);

/** The standard ID of the library element with qualified name `name`, from the element ID list. */
function libraryId(name: string): string {
    const id = elementIds.elements[name]?.elementId;
    expect(id, `${name} in the element ID list`).toBeDefined();
    return id!;
}

/** A library document, by its path in the library, as opened with `text` (its own by default). */
function libraryDocument(file: string, text?: string) {
    const path = join(LIBRARY_DIR, ...file.split('/'));
    const content = text ?? readFileSync(path, 'utf8');
    return { uri: pathToFileURL(path).href, lines: content.split('\n'), document: TextDocument.create(pathToFileURL(path).href, file.endsWith('.kerml') ? 'kerml' : 'sysml', 1, content) };
}

/** The position of the `nth` (0-based) `word` on the first line of `lines` containing `lineText`, one character in. */
function positionOf(lines: string[], lineText: string, word: string, nth = 0) {
    const line = lines.findIndex(l => l.includes(lineText));
    expect(line, lineText).toBeGreaterThanOrEqual(0);
    let character = -1;
    for (let i = 0; i <= nth; i++) character = lines[line].indexOf(word, character + 1);
    expect(character, `${word} #${nth} on "${lineText}"`).toBeGreaterThanOrEqual(0);
    return { line, character: character + 1 };
}

const DEMO_URI = 'file:///w/demo.sysml';

/** Open the workspace document typed by `ScalarValues::Real` in `dm`. */
function openRealTyping(dm: DocumentManager): void {
    dm.parse(TextDocument.create(DEMO_URI, 'sysml', 1, 'package Demo { attribute r : ScalarValues::Real; }'));
}

/** The target ID of the typing of the document `openRealTyping` opened, in `sysml/model`. */
function realTypingTarget(dm: DocumentManager): string | undefined {
    const model = new SysMLModelProvider(dm).getModel(DEMO_URI, 1, ['elements', 'relationships']) as unknown as {
        elements: { children: { relationships: { type: string; targetId?: string }[] }[] }[];
    };
    return model.elements[0].children[0].relationships.find(r => r.type === 'typing')?.targetId;
}

describe('an opened standard library document', () => {
    const library = getStandardLibrary()!;

    it('is not part of the workspace, edited or not: a workspace name into the library keeps its standard ID', () => {
        const dm = new DocumentManager();
        openRealTyping(dm);
        expect(realTypingTarget(dm)).toBe(libraryId('ScalarValues::Real'));
        const opened = libraryDocument(SCALAR_VALUES);
        dm.parse(opened.document);
        expect(dm.getWorkspaceSymbolTable().getSymbolsForUri(opened.uri)).toHaveLength(0);
        expect(realTypingTarget(dm)).toBe(libraryId('ScalarValues::Real'));
        // Its text edited: still the library's elements, not the text's.
        const edited = libraryDocument(SCALAR_VALUES, readFileSync(join(LIBRARY_DIR, SCALAR_VALUES), 'utf8').replace('datatype Real ', 'datatype Real2 '));
        dm.parse(TextDocument.create(edited.uri, 'kerml', 2, edited.lines.join('\n')));
        expect(dm.getWorkspaceSymbolTable().getSymbolsForUri(edited.uri)).toHaveLength(0);
        expect(realTypingTarget(dm)).toBe(libraryId('ScalarValues::Real'));
    });

    it('is a library document however its URI is spelled, and no other document is', () => {
        const model = JSON.parse(readFileSync(join(LIBRARY_DIR, STANDARD_LIBRARY_MODEL_FILE), 'utf8')) as StandardLibraryModel;
        const bundled = new StandardLibrary(model, file => `sysml-stdlib:///${file.split('/').map(encodeURIComponent).join('/')}`);
        expect(bundled.isLibraryDocument(`sysml-stdlib:///${SCALAR_VALUES.split('/').map(encodeURIComponent).join('/')}`)).toBe(true);
        expect(bundled.isLibraryDocument(`sysml-stdlib:/${SCALAR_VALUES}`)).toBe(true);
        expect(bundled.isLibraryDocument('sysml-stdlib:/Kernel Libraries/ScalarValues.kerml')).toBe(false);
        expect(library.isLibraryDocument(libraryDocument(SCALAR_VALUES).uri)).toBe(true);
        expect(library.isLibraryDocument('file:///w/ScalarValues.kerml')).toBe(false);
    });

    it('stays out of the workspace under every spelling of its file URI, edited or not', () => {
        const opened = libraryDocument(PARTS);
        const path = new URL(opened.uri).pathname;
        const decoded = decodeURIComponent(path);
        const spellings = [
            `file://${decoded}`,
            `file://${path.replace('/Systems%20Library/', '/Systems%20Library/../Systems%20Library/')}`,
            `file://${path.replace('/Systems%20Library/', '//Systems%20Library/./')}`,
            `file://${path.replace('Parts.sysml', '%50arts.sysml')}`,
        ];
        const dm = new DocumentManager();
        openRealTyping(dm);
        expect(realTypingTarget(dm)).toBe(libraryId('ScalarValues::Real'));
        for (const uri of spellings) {
            expect(library.isLibraryDocument(uri), uri).toBe(true);
            dm.parse(TextDocument.create(uri, 'sysml', 1, opened.lines.join('\n').replace('part def Part ', 'part def Part2 ')));
            expect(dm.getWorkspaceSymbolTable().getSymbolsForUri(uri), uri).toHaveLength(0);
            dm.remove(uri);
        }
        expect(realTypingTarget(dm)).toBe(libraryId('ScalarValues::Real'));
    });

    it('outlines the library elements it declares, by their IDs', () => {
        const dm = new DocumentManager();
        const opened = libraryDocument(SCALAR_VALUES);
        dm.parse(opened.document);
        const outline = new DocumentSymbolProvider(dm).provideDocumentSymbols({ textDocument: { uri: opened.uri } });
        expect(outline.map(symbol => symbol.name)).toEqual(['ScalarValues']);
        const real = outline[0].children!.find(symbol => symbol.name === 'Real');
        expect(real?.selectionRange).toEqual(library.symbolOf(libraryId('ScalarValues::Real'))!.selectionRange);
    });

    it('outlines each element at its own declaration only, and navigates to one without a declaration at its owner\'s', () => {
        const dm = new DocumentManager();
        const opened = libraryDocument(CAUSATION);
        dm.parse(opened.document);
        const flatten = (symbols: DocumentSymbol[]): DocumentSymbol[] => symbols.flatMap(symbol => [symbol, ...flatten(symbol.children ?? [])]);
        const entries = flatten(new DocumentSymbolProvider(dm).provideDocumentSymbols({ textDocument: { uri: opened.uri } }));
        const positions = entries.map(entry => JSON.stringify(entry.selectionRange));
        expect(positions.length - new Set(positions).size).toBe(0);
        expect(entries.map(entry => entry.name)).toContain('theCause');
        // The owned cross feature of `end theCauses [*] occurrence theCause` has no declaration of its own.
        expect(entries.map(entry => entry.name)).not.toContain('theCauses');
        const theCause = library.symbolOf(libraryId('CausationConnections::Causation::theCause'))!;
        const theCauses = library.symbolOf(libraryId('CausationConnections::Causation::theCause::theCauses'))!;
        expect({ uri: theCauses.uri, range: theCauses.selectionRange }).toEqual({ uri: theCause.uri, range: theCause.selectionRange });
    });

    it.each([
        ['a specialization', SCALAR_VALUES, 'datatype Real specializes Complex', 'Complex', 0, 'ScalarValues::Complex'],
        ['a specialization into another document', SCALAR_VALUES, 'abstract datatype ScalarValue specializes', 'DataValue', 0, 'Base::DataValue'],
        ['a declaration', SCALAR_VALUES, 'datatype Real specializes Complex', 'Real', 0, 'ScalarValues::Real'],
        ['a redefinition, qualified', PARTS, 'ref self: Part :>> Item::self', 'self', 1, 'Items::Item::self'],
        ['the qualifier of a redefinition', PARTS, 'ref self: Part :>> Item::self', 'Item', 0, 'Items::Item'],
        ['a typing', PARTS, 'ref self: Part :>> Item::self', 'Part', 0, 'Parts::Part'],
        ['a subsetting', PARTS, 'abstract port ownedPorts', 'ports', 0, 'Ports::ports'],
        ['a redefinition the feature is named after', ACTIONS, 'ref action :>> accepter[0..0];', 'accepter', 0, 'Actions::TransitionAction::accepter'],
        ['the qualifier of a redefinition the feature is named after', VIEWS, 'ref :>> ownedPerformances::this, subperformances::this', 'ownedPerformances', 0, 'Objects::Object::ownedPerformances'],
        ['an inherited feature, qualified', PARTS, 'ref part this : Part :>> Action::this', 'this', 1, 'Occurrences::Occurrence::this'],
    ])('goes to the declaration of the library element %s names, by ID', (_case, file, lineText, word, nth, expected) => {
        const dm = new DocumentManager();
        const opened = libraryDocument(file);
        dm.parse(opened.document);
        const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri: opened.uri }, position: positionOf(opened.lines, lineText, word, nth) });
        const target = library.symbolOf(libraryId(expected))!;
        expect(location).toEqual({ uri: target.uri, range: target.selectionRange });
    });

    it('goes to the feature each of two redefinitions names, segment by segment', () => {
        const dm = new DocumentManager();
        const opened = libraryDocument(VIEWS);
        dm.parse(opened.document);
        const targets = [['ownedPerformances', 0], ['this', 0], ['subperformances', 0], ['this', 1]].map(([word, nth]) => {
            const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri: opened.uri }, position: positionOf(opened.lines, 'ref :>> ownedPerformances::this, subperformances::this', word as string, nth as number) });
            return location && { file: location.uri.split('/').pop(), start: location.range.start };
        });
        expect(targets).toEqual([
            { file: 'Objects.kerml', start: { line: 54, character: 17 } },
            { file: 'Objects.kerml', start: { line: 61, character: 21 } },
            { file: 'Performances.kerml', start: { line: 62, character: 17 } },
            { file: 'Performances.kerml', start: { line: 69, character: 21 } },
        ]);
    });

    it.each([
        // The qualifier is a result parameter, which has no name in the library.
        [VECTOR_FUNCTIONS, 'feature :>> CartesianVectorOf::result::dimension', [
            ['CartesianVectorOf', 'VectorFunctions.kerml', 166, 10], ['result', 'VectorFunctions.kerml', 174, 9], ['dimension', 'VectorFunctions.kerml', 175, 7],
        ]],
        // The qualifier inherits the redefined feature.
        [SPATIAL_ITEMS, 'subitems::localClock', [
            ['subitems', 'Items.sysml', 111, 16], ['localClock', 'Occurrences.kerml', 65, 22],
        ]],
    ] as const)('goes to the redefined feature in %s that %s names, and to its qualifiers', (file, name, expected) => {
        const dm = new DocumentManager();
        const opened = libraryDocument(file);
        dm.parse(opened.document);
        const line = opened.lines.findIndex(l => l.includes(name));
        const start = opened.lines[line].indexOf(name);
        const targets = expected.map(([word]) => {
            const position = { line, character: start + name.indexOf(word) + 1 };
            const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri: opened.uri }, position });
            return location && [word, location.uri.split('/').pop(), location.range.start.line, location.range.start.character];
        });
        expect(targets).toEqual(expected);
    });

    it('goes to the behavior\'s own parameter from a step\'s parameter value, where the step\'s type has one of that name (KerML 7.4.7.2)', () => {
        const dm = new DocumentManager();
        const opened = libraryDocument('Kernel Libraries/Kernel Function Library/OccurrenceFunctions.kerml');
        dm.parse(opened.document);
        const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri: opened.uri }, position: positionOf(opened.lines, 'in startIndex = index;', 'index') });
        const target = library.symbolOf(libraryId('OccurrenceFunctions::addNewAt::index'))!;
        expect(location).toEqual({ uri: target.uri, range: target.selectionRange });
    });

    it('hovers the library element declared at a position, as a standard library element', () => {
        const dm = new DocumentManager();
        const opened = libraryDocument(SCALAR_VALUES);
        dm.parse(opened.document);
        for (const word of ['datatype', 'Real']) {
            const hover = new HoverProvider(dm).provideHover({ textDocument: { uri: opened.uri }, position: positionOf(opened.lines, 'datatype Real specializes Complex', word) });
            const value = (hover?.contents as { value: string }).value;
            expect(value).toMatch(/^\*\*Standard Library\*\* `ScalarValues::Real`/);
            expect(value).toContain('datatype Real specializes Complex');
        }
    });

    it('hovers an unnamed library element with its metaclass, declaration and package', () => {
        const dm = new DocumentManager();
        const opened = libraryDocument('Systems Library/Items.sysml');
        dm.parse(opened.document);
        const hover = new HoverProvider(dm).provideHover({ textDocument: { uri: opened.uri }, position: positionOf(opened.lines, 'assert constraint {', 'assert') });
        const lines = (hover?.contents as { value: string }).value.split('\n');
        expect(lines[0]).toBe('**Standard Library** AssertConstraintUsage');
        expect(lines).toContain('assert constraint {');
        expect(lines).toContain('Package: `Items`');
    });

    it('gives a parameter of an expression body no qualified name (KerML 8.3.2.1.2), its hover its name and package', () => {
        const file = 'Domain Libraries/Analysis/SampledFunctions.sysml';
        const opened = libraryDocument(file);
        const position = { line: 75, character: 40 };
        expect(library.symbolAt(opened.uri, position)).toMatchObject({ name: 'x', qualifiedName: undefined });
        expect(library.symbolOf(libraryId('SampledFunctions::Sample::sampling'))?.qualifiedName).toBe('SampledFunctions::Sample::sampling');
        const dm = new DocumentManager();
        dm.parse(opened.document);
        const lines = (new HoverProvider(dm).provideHover({ textDocument: { uri: opened.uri }, position })?.contents as { value: string }).value.split('\n');
        expect(lines[0]).toBe('**Standard Library** `x`');
        expect(lines).toContain('Package: `SampledFunctions`');
    });

    it('has its text as soon as the standard library is loaded', () => {
        const before = getStandardLibrary();
        try {
            expect(loadStandardLibrary(join(LIBRARY_DIR, '..', 'dist', 'server')).error).toBeUndefined();
            expect(getLibraryFileContent(libraryDocument(PARTS).uri)).toBe(readFileSync(join(LIBRARY_DIR, PARTS), 'utf8'));
        } finally {
            setStandardLibrary(before);
        }
    });
});

/** The elements of a model, or the entries of an outline, owners before their members. */
function flatten<T extends { children?: T[] }>(entries: readonly T[]): T[] {
    return entries.flatMap(entry => [entry, ...flatten(entry.children ?? [])]);
}

/** Open the library document `file` in `dm`, with `text` (its own by default), and give its model and outline. */
function modelOf(dm: DocumentManager, file: string, text?: string) {
    const opened = libraryDocument(file, text);
    dm.parse(opened.document);
    const model = new SysMLModelProvider(dm).getModel(opened.uri, 1) as Required<SysMLModelResult>;
    return { uri: opened.uri, model, elements: flatten(model.elements), outline: flatten(new DocumentSymbolProvider(dm).provideDocumentSymbols({ textDocument: { uri: opened.uri } })) };
}

/** Where an element or outline entry is, as text to compare. */
const at = ({ start, end }: { start: { line: number; character: number }; end: { line: number; character: number } }) => `${start.line}:${start.character}-${end.line}:${end.character}`;

/** The relationships between a type and its general, in `sysml/model` (KerML 8.3.3.1.8). */
const SPECIALIZATIONS = new Set(['typing', 'specializes', 'subsetting', 'redefinition', 'referenceSubsetting', 'crossSubsetting']);

describe('sysml/model of an opened standard library document', () => {
    const library = getStandardLibrary()!;
    const ITEMS = 'Systems Library/Items.sysml';
    const BASE = 'Kernel Libraries/Kernel Semantic Library/Base.kerml';
    const PORTS = 'Systems Library/Ports.sysml';

    it.each([[ITEMS, 'Items::Item', 32, 39], [BASE, 'Base::Anything', 13, 11]])('gives the elements and relationships of %s', (file, name, elementCount, relationshipCount) => {
        const { model, elements } = modelOf(new DocumentManager(), file);
        expect(elements).toHaveLength(elementCount);
        expect(model.relationships).toHaveLength(relationshipCount);
        expect(model.stats.totalElements).toBe(elementCount);
        expect(model.diagnostics).toEqual([]);
        expect(elements.find(element => element.qualifiedName === name)?.symbolId).toBe(libraryId(name));
    });

    it('gives a relationship its target\'s standard ID, in the same document and in another', () => {
        const { model } = modelOf(new DocumentManager(), SCALAR_VALUES);
        const targetOf = (source: string) => model.relationships.find(r => r.type === 'specializes' && r.sourceId === libraryId(source))?.targetId;
        expect(targetOf('ScalarValues::Real')).toBe(libraryId('ScalarValues::Complex'));
        expect(targetOf('ScalarValues::ScalarValue')).toBe(libraryId('Base::DataValue'));
    });

    it('gives the general of a conjugated port definition no ID of another element', () => {
        const { model, elements } = modelOf(new DocumentManager(), PORTS);
        const conjugate = elements.find(({ name }) => name === '~Port')!;
        const generals = model.relationships.filter(({ type, sourceId }) => type === 'specializes' && sourceId === conjugate.symbolId);
        expect(generals.map(({ target, targetId }) => ({ target, targetId }))).toEqual([{ target: 'Object', targetId: undefined }]);
    });

    it('has the element a workspace document\'s targetId names', () => {
        const dm = new DocumentManager();
        openRealTyping(dm);
        const target = realTypingTarget(dm);
        expect(modelOf(dm, SCALAR_VALUES).elements.filter(element => element.symbolId === target).map(element => element.name)).toEqual(['Real']);
    });

    // The IDs are those the XMI of the library's release gives these elements, which have no name.
    it.each([
        ['a result parameter', 'Kernel Libraries/Kernel Function Library/BaseFunctions.kerml', 15, 'feature', 'ad0c4c7a-b4fc-5ee3-bf32-b240d4503465'],
        ['a binding', 'Kernel Libraries/Kernel Function Library/SequenceFunctions.kerml', 88, 'binding', 'dc8c7bb0-0ded-5783-b66d-f75c90a725fc'],
        ['a connection', 'Domain Libraries/Geometry/ShapeItems.sysml', 436, 'connection', '8b0af561-a286-586c-ac21-1367f16936dd'],
        ['a succession', 'Kernel Libraries/Kernel Function Library/OccurrenceFunctions.kerml', 126, 'succession', '5e6552ef-7a7d-587e-adbd-b187929b748b'],
        ['an invariant', 'Kernel Libraries/Kernel Data Type Library/Collections.kerml', 75, 'inv', 'f90b1073-cb4d-54a6-abc7-04ab58a19940'],
        ['an assert constraint', ITEMS, 52, 'assert constraint', 'a04ccda1-94a0-567f-b7cb-a7ef6f93071b'],
        ['a required constraint', 'Domain Libraries/Analysis/TradeStudies.sysml', 77, 'requirement constraint', 'a2499388-b619-535b-a9ba-ea314a79e6f4'],
        ['a subject', 'Systems Library/Requirements.sysml', 112, 'subject', '1c303c59-4154-55e3-a930-8307693eaff6'],
        ['a relationship declared on its own', 'Kernel Libraries/Kernel Semantic Library/Occurrences.kerml', 107, 'subset', '13f56e56-bbe0-5d34-bbb4-40db9a92963c'],
        ['a parameter of an expression body', 'Domain Libraries/Analysis/SampledFunctions.sysml', 42, 'ref', '1ba933c6-53bb-5c8c-976f-67a9e027de92'],
        ['a loop', 'Systems Library/Actions.sysml', 524, 'while', '99865fa8-767e-5861-9271-52036d531c5d'],
        ['an assignment in the body of a loop', 'Systems Library/Actions.sysml', 526, 'assign', '64c014cd-0b63-5cd2-86df-44d92bb8f912'],
        ['an action in the body of a loop', 'Systems Library/Actions.sysml', 527, 'perform action', '60494147-832b-56a1-af28-30e5a6a1b9b6'],
    ])('has %s, by its standard ID, also in the outline', (_case, file, line, type, id) => {
        const { elements, outline } = modelOf(new DocumentManager(), file);
        const element = elements.find(({ symbolId }) => symbolId === id);
        expect(element).toMatchObject({ type, range: { start: { line: line - 1 } } });
        expect(outline.map(({ range }) => at(range))).toContain(at(element!.range));
    });

    it('is the library\'s while the document is edited, and after it is closed and opened again', () => {
        const dm = new DocumentManager();
        const { uri, elements, outline } = modelOf(dm, SCALAR_VALUES);
        const ids = elements.map(element => element.symbolId);
        const edited = modelOf(dm, SCALAR_VALUES, 'package Other { datatype Mine; }');
        expect(edited.elements.map(element => element.symbolId)).toEqual(ids);
        expect(edited.outline).toEqual(outline);
        dm.remove(uri);
        expect(new SysMLModelProvider(dm).getModel(uri, 1)).toEqual({ version: -1 });
        expect(modelOf(dm, SCALAR_VALUES).elements.map(element => element.symbolId)).toEqual(ids);
    });

    it('is not parsed again when the document is edited', () => {
        const dm = new DocumentManager();
        const { uri } = modelOf(dm, SCALAR_VALUES);
        const table = dm.getStandardLibraryDocument(uri)!.symbolTable;
        modelOf(dm, SCALAR_VALUES, 'package Other { datatype Mine; }');
        expect(dm.getStandardLibraryDocument(uri)!.symbolTable).toBe(table);
        dm.cacheTextOnly(uri, 3, 'package Another;', 'kerml');
        expect(dm.getStandardLibraryDocument(uri)!.symbolTable).toBe(table);
    });

    it('is read in the library\'s own language, whatever language its client gives', () => {
        const { uri, document } = libraryDocument(BASE);
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, document.getText()));
        const { elements, relationships } = new SysMLModelProvider(dm).getModel(uri, 1);
        const expected = modelOf(new DocumentManager(), BASE).model;
        expect(expected.elements.length).toBeGreaterThan(0);
        expect({ elements, relationships }).toEqual({ elements: expected.elements, relationships: expected.relationships });
    });

    it('is the library\'s beside a workspace package of the same name', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///w/items.sysml', 'sysml', 1, 'package Items { part def Item; }'));
        const { elements } = modelOf(dm, ITEMS);
        expect(elements).toHaveLength(32);
        expect(elements.find(element => element.qualifiedName === 'Items::Item')?.symbolId).toBe(libraryId('Items::Item'));
    });

    it('leaves what names resolve to in the workspace as it is', () => {
        // The binding's end is reached through features the library's own document declares and inherits.
        const text = 'package Demo { private import Transfers::*; part def P { action a : AcceptPerformance { bind payload = acceptedTransfer.payload; } } item i : Items::Item; }';
        const demoModel = (dm: DocumentManager) => {
            dm.parse(TextDocument.create(DEMO_URI, 'sysml', 1, text));
            const { elements, relationships, diagnostics } = new SysMLModelProvider(dm).getModel(DEMO_URI, 1);
            return { elements, relationships, diagnostics };
        };
        const model = JSON.parse(readFileSync(join(LIBRARY_DIR, STANDARD_LIBRARY_MODEL_FILE), 'utf8')) as StandardLibraryModel;
        // What is resolved in the library is kept with it: each side has a library for which nothing has been resolved yet.
        const setNewLibrary = () => setStandardLibrary(new StandardLibrary(model, file => pathToFileURL(join(LIBRARY_DIR, ...file.split('/'))).href));
        const before = getStandardLibrary();
        try {
            setNewLibrary();
            const opened = new DocumentManager();
            for (const file of ['Kernel Libraries/Kernel Semantic Library/Transfers.kerml', ITEMS]) modelOf(opened, file);
            const after = demoModel(opened);
            setNewLibrary();
            expect(after).toEqual(demoModel(new DocumentManager()));
        } finally {
            setStandardLibrary(before);
        }
    });

    it('has, for every library document, every element it declares, as its outline has, and the target of every specialization, by standard ID', () => {
        const files = readdirSync(LIBRARY_DIR, { recursive: true, withFileTypes: true })
            .filter(entry => entry.isFile() && /\.(sysml|kerml)$/.test(entry.name))
            .map(entry => relative(LIBRARY_DIR, join(entry.parentPath, entry.name)).split(sep).join('/'));
        expect(files).toHaveLength(94);
        let elementCount = 0;
        let outlineCount = 0;
        let relationshipCount = 0;
        const withoutStandardId: string[] = [];
        for (const file of files) {
            const dm = new DocumentManager();
            const { uri, model, elements, outline } = modelOf(dm, file);
            const declared = library.symbolsOfDocument(uri);
            expect(declared.length, file).toBeGreaterThan(0);
            const ids = new Set(elements.map(({ symbolId }) => symbolId));
            expect(ids.size, file).toBe(elements.length);
            expect(declared.filter(({ symbolId }) => !ids.has(symbolId)).map(({ symbolId }) => symbolId), file).toEqual([]);
            expect(outline, file).toHaveLength(declared.length);
            expect(model.diagnostics, file).toEqual([]);
            // Those the library has: not those copied into the conjugated port definition `~Port` and its features (below).
            const isCopied = (sourceId: string) => !library.getElement(sourceId) || library.getElement(sourceId)!.kind === SysMLElementKind.ConjugatedPortDef;
            const specializations = model.relationships.filter(({ type, sourceId }) => SPECIALIZATIONS.has(type) && (sourceId === undefined || !isCopied(sourceId)));
            expect(specializations.filter(({ targetId }) => targetId === undefined || !library.getElement(targetId)).map(({ source, target }) => `${source} ${target}`), file).toEqual([]);
            elementCount += elements.length;
            outlineCount += outline.length;
            relationshipCount += model.relationships.length;
            const places = new Set(elements.map(({ range }) => at(range)));
            expect(outline.filter(({ range }) => !places.has(at(range))).map(({ name }) => name), file).toEqual([]);
            const isStandard = ({ symbolId }: SysMLElementDTO) => library.getElement(symbolId) !== undefined;
            withoutStandardId.push(...elements.filter(element => !isStandard(element)).map(() => file));
        }
        // Every declaration of the library's text the server has an element for, and their relationships.
        expect({ outlineCount, elementCount, relationshipCount }).toEqual({ outlineCount: 10801, elementCount: 10808, relationshipCount: 13209 });
        // The features the server copies into the conjugated port definition `~Port`, which the standard has none of.
        expect(withoutStandardId).toEqual(Array.from({ length: 6 }, () => PORTS));
    }, 60_000);
});
