import {
    DocumentSymbol,
    DocumentSymbolParams,
} from 'vscode-languageserver/node';
import { DocumentManager } from '../documentManager.js';
import { SysMLSymbol, displayName, toMetaclassName } from '../symbols/sysmlElements.js';
import { toSysMLSymbolKind } from './symbolKindMapping.js';

/**
 * Provides document symbols for the outline panel and breadcrumbs.
 * Walks the symbol table and builds a hierarchical DocumentSymbol tree;
 * for a standard library document, the library's elements it declares.
 */
export class DocumentSymbolProvider {

    constructor(private documentManager: DocumentManager) { }

    provideDocumentSymbols(params: DocumentSymbolParams): DocumentSymbol[] {
        // The workspace symbol table's: a usage named after a feature in another
        // document is named after it, and named again when that document changes.
        // Conjugates (SysML 8.3.12.2 conjugated port definitions and their features) have no text of their own.
        // A standard library document's are the library's elements it declares, by the library model's ranges.
        const workspace = this.documentManager.getWorkspaceSymbolTable();
        const library = workspace.getElementRegistry().standardLibrary;
        const uri = params.textDocument.uri;
        const symbols = (library?.isLibraryDocument(uri) ? library.symbolsOfDocument(uri) : workspace.getSymbolsForUri(uri))
            .filter(sym => !sym.conjugated);

        // Build hierarchical structure
        return this.buildHierarchy(symbols);
    }

    private buildHierarchy(symbols: SysMLSymbol[]): DocumentSymbol[] {
        // Separate top-level symbols from children, linked by their owner's symbol ID
        const topLevel: SysMLSymbol[] = [];
        const ids = new Set(symbols.map(sym => sym.symbolId));
        const childrenOf = new Map<string, SysMLSymbol[]>();

        for (const sym of symbols) {
            if (!sym.parentId || !ids.has(sym.parentId)) {
                topLevel.push(sym);
            } else {
                const siblings = childrenOf.get(sym.parentId) ?? [];
                siblings.push(sym);
                childrenOf.set(sym.parentId, siblings);
            }
        }

        const buildSymbol = (sym: SysMLSymbol): DocumentSymbol => {
            const children = childrenOf.get(sym.symbolId) ?? [];
            return {
                name: displayName(sym),
                detail: toMetaclassName(sym.kind),
                kind: toSysMLSymbolKind(sym.kind),
                range: sym.range,
                selectionRange: sym.selectionRange,
                children: children.map(buildSymbol),
            };
        };

        return topLevel.map(buildSymbol);
    }
}
