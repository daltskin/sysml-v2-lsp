import {
    DiagnosticSeverity,
    Hover,
    MarkupContent,
    MarkupKind,
    TextDocumentPositionParams,
} from 'vscode-languageserver/node';
import { DocumentManager } from '../documentManager.js';
import { getLibraryFileLine } from '../library/standardLibraryFiles.js';
import { displayName, isAnonymous, KerMLElementKind, memberNamesOf, SysMLSymbol, toMetaclassName } from '../symbols/sysmlElements.js';
import { NameReferences } from '../symbols/nameReferences.js';
import { splitQualifiedName, writtenQualifiedName } from '../utils/identUtils.js';
import type { SemanticValidator } from './semanticValidator.js';

/**
 * Provides hover information for SysML elements.
 * Shows element kind, type, and documentation on hover. A standard library
 * element, referenced or as a type, is the element the name resolves to by ID
 * (`StandardLibrary`), with its declaration from the library's document.
 */
export class HoverProvider {

    private _semanticValidator: SemanticValidator | undefined;

    constructor(private documentManager: DocumentManager) { }

    /** Inject the server-level SemanticValidator so hover reuses cached data. */
    setSemanticValidator(validator: SemanticValidator): void {
        this._semanticValidator = validator;
    }

    provideHover(params: TextDocumentPositionParams): Hover | null {
        const symbolTable = this.documentManager.getSymbolTable(params.textDocument.uri);
        if (!symbolTable) {
            return null;
        }

        const reference = new NameReferences(this.documentManager).at(params.textDocument.uri, params.position);
        if (reference?.isAmbiguous) return null;

        // Find symbol at hover position: in a standard library document, the library element declared there
        const library = this.documentManager.getWorkspaceSymbolTable().getElementRegistry().standardLibrary;
        const symbol = reference?.symbol ?? (library?.isLibraryDocument(params.textDocument.uri)
            ? library.symbolAt(params.textDocument.uri, params.position)
            : symbolTable.findSymbolAtPosition(params.textDocument.uri, params.position.line, params.position.character));

        if (!symbol) return null;

        // Build hover content
        const lines: string[] = this.isStandardLibrarySymbol(symbol)
            ? this.libraryElementLines(symbol)
            : this.elementLines(symbol);

        // Attach semantic diagnostics near the hovered symbol to provide
        // actionable guidance directly in hover.
        // Use cached diagnostics only — never trigger a full validation
        // from hover, as it blocks the response.  The deferred 50 ms
        // timer in validateDocument will populate the cache.
        const semanticDiags = this.documentManager.getSemanticDiagnostics(params.textDocument.uri);
        const hoverDiags = (semanticDiags ?? []).filter((d) =>
            this.rangeContainsPosition(d.range, params.position),
        );

        if (hoverDiags.length > 0) {
            lines.push('\n---\n**Semantic Feedback**');
            for (const d of hoverDiags.slice(0, 3)) {
                const sev = d.severity === DiagnosticSeverity.Error
                    ? 'Error'
                    : d.severity === DiagnosticSeverity.Warning
                        ? 'Warning'
                        : 'Hint';
                lines.push(`- **${sev}**: ${d.message}`);
                const hint = this.getRepairHint(String(d.code ?? ''));
                if (hint) {
                    lines.push(`  - Suggestion: ${hint}`);
                }
            }
        }

        const content: MarkupContent = {
            kind: MarkupKind.Markdown,
            value: lines.join('\n'),
        };

        return {
            contents: content,
            range: reference?.range ?? symbol.selectionRange,
        };
    }

    /** The hover of a workspace element: metaclass, name, qualified name, type and documentation. */
    private elementLines(symbol: SysMLSymbol): string[] {
        const lines: string[] = [];
        const metaclass = toMetaclassName(symbol.kind);
        lines.push(isAnonymous(symbol) ? `**${metaclass}**` : `**${metaclass}** \`${displayName(symbol)}\``);

        // Qualified name -- an anonymous element, and any member of one, has none (KerML)
        if (symbol.qualifiedName === undefined) {
            lines.push('\nNo qualified name');
        } else if (!memberNamesOf(symbol).includes(symbol.qualifiedName)) {
            lines.push(`\nQualified name: \`${symbol.qualifiedName}\``);
        }

        if (symbol.kind === KerMLElementKind.Alias) lines.push(this.aliasedElementLine(symbol));

        // Type info — with the library type's declaration and documentation when the typing resolves to one
        if (symbol.typeName) {
            lines.push(`\nType: \`${symbol.typeName}\``);
            const workspace = this.documentManager.getWorkspaceSymbolTable();
            const declaration = workspace.findSymbolAtPosition(symbol.uri, symbol.selectionRange.start.line, symbol.selectionRange.start.character);
            const type = declaration && workspace.typeTargetOf(declaration);
            if (type) {
                lines.push(...this.libraryDeclarationLines(type));
                if (type.documentation && this.isStandardLibrarySymbol(type)) lines.push(`\n${type.documentation}`);
            }
        }

        // Documentation from the local symbol
        if (symbol.documentation) {
            lines.push(`\n---\n${symbol.documentation}`);
        }
        return lines;
    }

    /** What `alias` is for (KerML 7.2.5.2): the element's metaclass and qualified name, or that its target is not resolved. */
    private aliasedElementLine(alias: SysMLSymbol): string {
        const workspace = this.documentManager.getWorkspaceSymbolTable();
        // The workspace's declaration, whose owner the target is resolved from.
        const declaration = workspace.getSymbolById(alias.symbolId) ?? alias;
        const { symbol, ambiguous } = workspace.getResolver().aliasedElementOf(declaration, workspace.getIndexes());
        if (!symbol) {
            return `\nAlias for: \`${writtenQualifiedName(alias.aliasTarget ?? { names: [] })}\`, which is ${ambiguous ? 'ambiguous' : 'not resolved'}`;
        }
        const name = isAnonymous(symbol) ? '' : ` \`${symbol.qualifiedName ?? displayName(symbol)}\``;
        return `\nAlias for: **${toMetaclassName(symbol.kind)}**${name}`;
    }

    /**
     * The hover of a standard library element: marked as such with its qualified name, then its declaration, its
     * top-level package and its documentation.
     */
    private libraryElementLines(symbol: SysMLSymbol): string[] {
        const name = symbol.qualifiedName ?? (isAnonymous(symbol) ? undefined : displayName(symbol));
        const lines = [name === undefined ? '**Standard Library**' : `**Standard Library** \`${name}\``];
        const declaration = getLibraryFileLine(symbol.uri, symbol.range.start.line)?.trim();
        if (declaration) lines.push(`\n\`\`\`sysml\n${declaration}\n\`\`\``);
        const libraryPackage = this.libraryPackageOf(symbol);
        if (libraryPackage) lines.push(`\nPackage: \`${libraryPackage}\``);
        if (symbol.documentation) lines.push(`\n---\n${symbol.documentation}`);
        return lines;
    }

    /** Whether `symbol` is a standard library element's, not a workspace declaration. */
    private isStandardLibrarySymbol(symbol: SysMLSymbol): boolean {
        return this.documentManager.getWorkspaceSymbolTable().getElementRegistry().standardLibrary?.isLibrarySymbol(symbol) === true;
    }

    /**
     * For a standard library element: its top-level package and its declaration's first line, from the
     * library's document at the element's range; nothing for a workspace element.
     */
    private libraryDeclarationLines(symbol: SysMLSymbol): string[] {
        if (!this.isStandardLibrarySymbol(symbol)) return [];
        const lines: string[] = [];
        const libraryPackage = this.libraryPackageOf(symbol);
        if (libraryPackage) lines.push(`\nFrom: \`${libraryPackage}\``);
        const declaration = getLibraryFileLine(symbol.uri, symbol.range.start.line)?.trim();
        if (declaration) lines.push(`\n\`\`\`sysml\n${declaration}\n\`\`\``);
        return lines;
    }

    /** The top-level package of a standard library element; undefined for that package itself. */
    private libraryPackageOf(symbol: SysMLSymbol): string | undefined {
        const [libraryPackage] = splitQualifiedName(symbol.qualifiedName ?? '');
        return libraryPackage && libraryPackage !== symbol.qualifiedName ? libraryPackage : undefined;
    }

    private rangeContainsPosition(
        range: { start: { line: number; character: number }; end: { line: number; character: number } },
        position: { line: number; character: number },
    ): boolean {
        const afterStart =
            position.line > range.start.line
            || (position.line === range.start.line && position.character >= range.start.character);
        const beforeEnd =
            position.line < range.end.line
            || (position.line === range.end.line && position.character <= range.end.character);
        return afterStart && beforeEnd;
    }

    private getRepairHint(code: string): string | undefined {
        switch (code) {
            case 'invalid-redefinition-multiplicity':
                return 'Align the redefined feature multiplicity with its base feature bounds.';
            case 'incompatible-port-types':
                return 'Connect endpoints with matching port types, or update one endpoint type.';
            case 'unresolved-constraint-reference':
                return 'Fix the reference path or add the missing feature in the referenced type.';
            case 'unresolved-type':
                return 'Define/import the missing type or correct the type name.';
            case 'invalid-multiplicity':
                return 'Use a valid bound where lower <= upper and lower is non-negative.';
            default:
                return undefined;
        }
    }
}
