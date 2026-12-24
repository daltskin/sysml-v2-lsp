/**
 * An opened document of the standard library is read only: it is not part of the workspace, so its text, edited
 * or not, is never the library; its outline, hover and go to definition are the library's elements, by the library model's
 * IDs and ranges.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { DocumentSymbol } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { readLibraryElementIds } from '../../scripts/libraryElementIds.js';
import { DocumentManager } from '../../server/src/documentManager.js';
import { getStandardLibrary, StandardLibrary } from '../../server/src/library/standardLibrary.js';
import { STANDARD_LIBRARY_MODEL_FILE, type StandardLibraryModel } from '../../server/src/library/standardLibraryModel.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { DefinitionProvider } from '../../server/src/providers/definitionProvider.js';
import { DocumentSymbolProvider } from '../../server/src/providers/documentSymbolProvider.js';
import { HoverProvider } from '../../server/src/providers/hoverProvider.js';

const LIBRARY_DIR = resolve(__dirname, '../../sysml.library');
const SCALAR_VALUES = 'Kernel Libraries/Kernel Data Type Library/ScalarValues.kerml';
const PARTS = 'Systems Library/Parts.sysml';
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
        ['an inherited feature, qualified', PARTS, 'ref part this : Part :>> Action::this', 'this', 1, 'Occurrences::Occurrence::this'],
    ])('goes to the declaration of the library element %s names, by ID', (_case, file, lineText, word, nth, expected) => {
        const dm = new DocumentManager();
        const opened = libraryDocument(file);
        dm.parse(opened.document);
        const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri: opened.uri }, position: positionOf(opened.lines, lineText, word, nth) });
        const target = library.symbolOf(libraryId(expected))!;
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
});
