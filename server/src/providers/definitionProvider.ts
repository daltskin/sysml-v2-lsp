import {
    DefinitionParams,
    Location,
    Position,
} from 'vscode-languageserver/node';
import { DocumentManager } from '../documentManager.js';
import { NameReferences } from '../symbols/nameReferences.js';

/**
 * Provides go-to-definition for SysML elements.
 * Resolves symbol at cursor → jumps to its declaration. A reference to a
 * standard library element jumps to its declaration in the library's
 * document, by the element's ID (`StandardLibrary`), from a workspace
 * document and from a library document alike.
 */
export class DefinitionProvider {

    constructor(private documentManager: DocumentManager) { }

    provideDefinition(params: DefinitionParams): Location | null {
        const symbolTable = this.documentManager.getSymbolTable(params.textDocument.uri);
        if (!symbolTable) {
            return null;
        }

        // Workspace-wide symbol table for cross-file lookups (imports etc.)
        const wsSymbolTable = this.documentManager.getWorkspaceSymbolTable();
        const reference = new NameReferences(this.documentManager).at(params.textDocument.uri, params.position);
        if (reference?.isAmbiguous) return null;
        if (reference?.symbol && !reference.isDeclaration) {
            return { uri: reference.symbol.uri, range: reference.symbol.selectionRange };
        }
        // A name that resolves to no element where it is written has no definition (SysML 7.5.5), whatever is
        // declared under that name elsewhere.
        if (reference && !reference.isDeclaration) return null;
        // A standard library document has no workspace symbols: only its references and declarations navigate, by ID.
        if (wsSymbolTable.getElementRegistry().standardLibrary?.isLibraryDocument(params.textDocument.uri)) {
            return reference?.symbol ? { uri: reference.symbol.uri, range: reference.symbol.selectionRange } : null;
        }

        // The element declared at the cursor, by its name or its short name (SysML 7.2.2), else what's at the cursor
        const symbol = (reference?.isDeclaration ? reference.symbol : undefined) ?? symbolTable.findSymbolAtPosition(
            params.textDocument.uri,
            params.position.line,
            params.position.character,
        );

        if (!symbol) return null;

        // If the symbol has a type, try to navigate to the type definition. A conjugated port typing (`~P`, typed as
        // `P::~P`) navigates to its port definition `P`, which has the conjugate's text (none of its own).
        // A declaration with a type or another owned specialization (`subsets`, `redefines`, `references`, `:>`).
        if (symbol.typeName || symbol.ownedSpecializations?.length) {
            // The element the type or general resolves to, by ID: a standard library element among them.
            const typed = this.typeTargetAt(params.textDocument.uri, symbol.selectionRange.start);
            if (typed) return typed;
        }
        return {
            uri: symbol.uri,
            range: symbol.selectionRange,
        };
    }

    /**
     * The declaration of the element the type of the workspace's declaration at `position` of `uri` resolves
     * to, by ID (`SymbolTable.typeTargetOf`); null when it has none or it doesn't resolve.
     */
    private typeTargetAt(uri: string, position: Position): Location | null {
        const workspace = this.documentManager.getWorkspaceSymbolTable();
        const declaration = workspace.findSymbolAtPosition(uri, position.line, position.character);
        const target = declaration && workspace.typeTargetOf(declaration);
        return target ? { uri: target.uri, range: target.selectionRange } : null;
    }
}
