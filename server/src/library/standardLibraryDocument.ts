/**
 * The declarations of a document of the standard library as symbols, for what shows a document as it is written: its
 * outline and `sysml/model`. They are parsed from the library's own text, not from an edited one, and each has the
 * standard ID (KerML 9.1, SysML 9.1) of the library element it declares.
 */
import type { Range } from 'vscode-languageserver';
import type { ParseResult } from '../parser/parseDocument.js';
import type { RegistryRelationship } from '../symbols/elementRegistry.js';
import { getKind, type OwnedSpecialization, SysMLElementKind, type SysMLSymbol } from '../symbols/sysmlElements.js';
import { SymbolTable } from '../symbols/symbolTable.js';
import type { StandardLibrary } from './standardLibrary.js';

/** A document of the standard library: its symbols, in a table of their own, and the text they are parsed from. */
export interface StandardLibraryDocument {
    readonly library: StandardLibrary;
    readonly symbolTable: SymbolTable;
    readonly text: string;
    /** The library's relationship each parsed specialization is, with its target by ID, as the release resolved it. */
    readonly relationships: ReadonlyMap<OwnedSpecialization, RegistryRelationship>;
}

/** The document `uri` of `library`, from the library's own text `text` and its parse `parsed`. */
export function standardLibraryDocument(library: StandardLibrary, uri: string, text: string, parsed: ParseResult): StandardLibraryDocument {
    const idAt = new Map(library.symbolsOfDocument(uri).map(symbol => [siteOf(symbol), symbol.symbolId]));
    const symbolTable = new SymbolTable(undefined, (symbol, ownerId) => symbol.conjugated
        ? impliedConjugateId(library, symbol, ownerId)
        : idAt.get(siteOf(symbol)));
    symbolTable.build(uri, parsed);
    const relationships = new Map(symbolTable.getSymbolsForUri(uri).flatMap(symbol => relationshipsOf(library, symbol)));
    return { library, symbolTable, text, relationships };
}

/**
 * The library's relationship of each specialization written in the declaration of `symbol`: the element's own, in the
 * order written, which the library keeps; for a relationship declared on its own (KerML 8.2.4.1.2), the element itself.
 * None when the library does not have the same ones, nor for an implied conjugated port definition (SysML 8.3.12.2):
 * its only relationship is the conjugation, and what `symbol` has is its original's.
 */
function relationshipsOf(library: StandardLibrary, symbol: SysMLSymbol): [OwnedSpecialization, RegistryRelationship][] {
    if (symbol.conjugated) return [];
    const written = symbol.ownedSpecializations ?? [];
    const ids = written.some(({ specific }) => specific) ? [symbol.symbolId] : library.getElement(symbol.symbolId)?.ownedRelationshipIds ?? [];
    const recorded = ids.flatMap(id => library.getRelationship(id) ?? []).filter(({ kind }) => kind !== 'import');
    if (recorded.length !== written.length || recorded.some(({ kind }, index) => kind !== written[index].kind)) return [];
    return written.map((specialization, index) => [specialization, recorded[index]]);
}

/** Where and as what `symbol` is declared: unique in its document. */
function siteOf(symbol: SysMLSymbol): string {
    const at = ({ start, end }: Range) => `${start.line}:${start.character}-${end.line}:${end.character}`;
    return `${symbol.kind.metaclass} ${getKind(symbol.kind)} ${at(symbol.range)} ${at(symbol.selectionRange)}`;
}

/** The ID of the conjugated port definition implied in the port definition with `ownerId` (SysML 8.3.12.2), which has no declaration. */
function impliedConjugateId(library: StandardLibrary, symbol: SysMLSymbol, ownerId: string | undefined): string | undefined {
    if (symbol.kind !== SysMLElementKind.ConjugatedPortDef || ownerId === undefined) return undefined;
    return library.getElement(ownerId)?.ownedElementIds.find(id => library.getElement(id)?.kind === SysMLElementKind.ConjugatedPortDef);
}
