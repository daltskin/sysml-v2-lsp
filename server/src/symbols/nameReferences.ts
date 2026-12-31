import { KerMLLexer } from '../generated/KerMLLexer.js';
import { Location, Position, Range } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../documentManager.js';
import { joinQualifiedName, scanFeaturePaths, splitQualifiedName } from '../utils/identUtils.js';
import { inheritsFeatures, NameResolution, ownerOf, ResolutionMode } from './namespaceResolver.js';
import type { StandardLibrary } from '../library/standardLibrary.js';
import { isAnonymous, SysMLSymbol } from './sysmlElements.js';

export interface NameReference extends Location {
    readonly name: string;
    readonly qualifiedName: string;
    readonly symbol?: SysMLSymbol;
    readonly isDeclaration: boolean;
    readonly isAmbiguous: boolean;
    /** Whether `symbol` is a standard library element's, which is read-only. */
    readonly isStandardLibrary: boolean;
}

/**
 * Source-token references shared by navigation and refactoring, resolved with SysML §7.5 visibility. In a document
 * of the standard library, the declarations are the library's elements, by the library model's ranges (`StandardLibrary`),
 * and a name written in an element's declaration that names one of its own generals is that general, by ID.
 */
export class NameReferences {
    private readonly symbols;
    private readonly symbolTable;
    private readonly indexes;
    private readonly resolver;

    constructor(private readonly documents: DocumentManager) {
        this.symbolTable = documents.getWorkspaceSymbolTable();
        this.symbols = this.symbolTable.getAllSymbols();
        // The table's indexes and resolver, shared with every other consumer of them.
        this.indexes = this.symbolTable.getIndexes();
        this.resolver = this.symbolTable.getResolver();
    }

    at(uri: string, position: Position): NameReference | undefined {
        return this.inDocument(uri, position).find(ref =>
            ref.range.start.line === position.line &&
            ref.range.start.character <= position.character &&
            ref.range.end.character >= position.character);
    }

    to(symbol: SysMLSymbol, includeDeclaration = true): NameReference[] {
        return this.documents.getUris().flatMap(uri => this.inDocument(uri, undefined, symbol))
            .filter(ref => ref.symbol?.symbolId === symbol.symbolId &&
                (includeDeclaration || !ref.isDeclaration));
    }

    private inDocument(uri: string, position?: Position, target?: SysMLSymbol): NameReference[] {
        const text = this.documents.getText(uri);
        const parsed = this.documents.get(uri);
        if (text === undefined || !parsed) return [];
        const doc = TextDocument.create(uri, 'sysml', 0, text);
        const library = this.symbolTable.getElementRegistry().standardLibrary;
        const libraryDocument = library?.isLibraryDocument(uri) ? library : undefined;
        // The document's own declarations, a package's among them however many documents declare it.
        const symbols = libraryDocument ? libraryDocument.symbolsOfDocument(uri) : this.symbolTable.getSymbolsForUri(uri);
        const braces = parsed.tokenStream.getTokens()
            .filter(token => token.type === parsed.language.grammar.kermlToken(KerMLLexer.LBRACE))
            .map(token => doc.offsetAt({ line: token.line - 1, character: token.column }));
        const namespaces = symbols.flatMap(symbol => {
            const start = doc.offsetAt(symbol.range.start);
            const end = doc.offsetAt(symbol.range.end);
            let lo = 0;
            let hi = braces.length;
            while (lo < hi) {
                const mid = (lo + hi) >>> 1;
                if (braces[mid] < start) lo = mid + 1;
                else hi = mid;
            }
            const body = braces[lo];
            return body === undefined || body >= end ? [] : [{ symbol, body, end, start }];
            // A shorthand succession (`then action a { ... }`) and the action it declares share the body: the action, declared later, is the namespace (SysML 7.17.4).
        }).sort((a, b) => (a.end - a.body) - (b.end - b.body) || b.start - a.start);
        const refs: NameReference[] = [];
        const cursor = position ? doc.offsetAt(position) : undefined;
        for (const path of scanFeaturePaths(text)) {
            if (cursor !== undefined && (cursor < path.start || cursor > path.end)) continue;
            if (target && !path.qualifiedNames.some(name => name.segments.some(segment =>
                segment.name === target.name || segment.name === target.shortName))) continue;
            const namespace = namespaces.find(ns => ns.body < path.start && path.end <= ns.end);
            const redefiningOwner = this.redefiningOwner(symbols, doc, path.start, path.end);
            const mode: ResolutionMode = path.qualifiedNames.length !== 1 ? 'reference'
                : this.isGeneral(symbols, doc, path.start, path.end) ? 'general'
                    : this.isImportTarget(uri, symbols, doc, path.qualifiedNames[0], path.start) ? 'import' : 'reference';
            let receiver: SysMLSymbol | undefined;
            let receiverAmbiguous = false;
            for (let group = 0; group < path.qualifiedNames.length; group++) {
                const qualified = path.qualifiedNames[group];
                let resolved: SysMLSymbol | undefined;
                let ambiguous = false;
                // The name resolved as a whole, each segment the element its result is reached through.
                let segments: NameResolution[] | undefined;
                for (let index = 0; index < qualified.segments.length; index++) {
                    const segment = qualified.segments[index];
                    const range = Range.create(doc.positionAt(segment.start), doc.positionAt(segment.end));
                    let before = segment.start - 1;
                    let after = segment.end;
                    while (before >= 0 && /\s/.test(text[before])) before--;
                    while (after < text.length && /\s/.test(text[after])) after++;
                    const atName = (symbol: SysMLSymbol) => symbol.selectionRange.start.line === range.start.line &&
                        symbol.selectionRange.start.character === range.start.character &&
                        symbol.selectionRange.end.character === range.end.character;
                    // `perform a;`, `variant part1;`: named after the feature this token
                    // references, so the token is that reference, never the usage itself.
                    const namedAfter = symbols.find(symbol => symbol.namingReference !== undefined && atName(symbol));
                    const declaration = symbols.find(symbol => !isAnonymous(symbol) && symbol !== namedAfter && (
                        atName(symbol) ||
                        (symbol.shortName === segment.name && text[before] === '<' && text[after] === '>' &&
                            doc.offsetAt(symbol.range.start) <= segment.start &&
                            segment.end < doc.offsetAt(symbol.selectionRange.start))));
                    if (declaration) {
                        resolved = declaration;
                        ambiguous = false;
                    } else if (index > 0 && segments) {
                        resolved = segments[index].symbol;
                        ambiguous = segments[index].ambiguous;
                    } else if (index > 0) {
                        if (resolved) {
                            const result = this.resolver.resolveMemberReference(resolved, segment.name, this.indexes);
                            resolved = result.symbol;
                            ambiguous = result.ambiguous;
                        }
                    } else if (group > 0) {
                        const result: NameResolution = receiver ? this.resolver.resolveFeatureReference(receiver, segment.name, this.indexes)
                            : { ambiguous: receiverAmbiguous };
                        resolved = result.symbol;
                        ambiguous = result.ambiguous;
                    } else if (redefiningOwner) {
                        const result = this.resolver.resolveRedefinedFeature(redefiningOwner, joinQualifiedName([segment.name]), this.indexes, namedAfter);
                        resolved = result.symbol;
                        ambiguous = result.ambiguous;
                    } else {
                        const names = qualified.segments.map(s => s.name);
                        segments = libraryDocument && path.qualifiedNames.length === 1
                            ? this.libraryGeneralNamed(libraryDocument, symbols, namespaces, doc, path.start, path.end, names)
                            : undefined;
                        segments ??= this.resolver.resolveSegmentsIn(namespace?.symbol, names, this.indexes, namedAfter, mode);
                        resolved = segments[0].symbol;
                        ambiguous = segments[0].ambiguous;
                    }
                    if (cursor !== undefined && (cursor < segment.start || cursor > segment.end)) continue;
                    if (target && segment.name !== target.name && segment.name !== target.shortName) continue;
                    refs.push({
                        uri, range, name: segment.name,
                        qualifiedName: index === qualified.segments.length - 1 ? qualified.name : segment.name,
                        symbol: resolved, isDeclaration: declaration !== undefined, isAmbiguous: ambiguous,
                        isStandardLibrary: resolved !== undefined && library?.isLibrarySymbol(resolved) === true,
                    });
                }
                receiver = resolved;
                receiverAmbiguous = ambiguous;
            }
        }
        return refs;
    }

    /**
     * In a standard library document, the general that the name `names` from `start` to `end` is, when written in the
     * declaration of a library element, before its body, and naming one of that element's own generals
     * (`StandardLibrary.generalNamed`): for each segment, the element it names, by ID. Undefined otherwise.
     */
    private libraryGeneralNamed(library: StandardLibrary, symbols: SysMLSymbol[],
        namespaces: readonly { readonly symbol: SysMLSymbol; readonly body: number }[], doc: TextDocument,
        start: number, end: number, names: string[]): NameResolution[] | undefined {
        let declaring: SysMLSymbol | undefined;
        let declaringStart = -1;
        for (const symbol of symbols) {
            const from = doc.offsetAt(symbol.range.start);
            if (start < from || end > doc.offsetAt(symbol.range.end) || from < declaringStart) continue;
            const body = namespaces.find(namespace => namespace.symbol === symbol)?.body;
            if (body !== undefined && body < start) continue;
            declaring = symbol;
            declaringStart = from;
        }
        const ids = declaring && library.generalNamed(declaring.symbolId, names);
        return ids?.map(id => ({ symbol: library.symbolOf(id), ambiguous: false }));
    }

    /**
     * Whether the reference from `start` to `end` is the general of a typing
     * or specialization (not a conjugated one), which resolves to a type,
     * never a package (`NamespaceResolver.resolveTarget`).
     */
    private isGeneral(symbols: SysMLSymbol[], doc: TextDocument, start: number, end: number): boolean {
        return symbols.some(symbol => symbol.ownedSpecializations?.some(specialization =>
            (specialization.kind === 'typing' || specialization.kind === 'specializes') && !specialization.conjugated &&
            specialization.range !== undefined &&
            doc.offsetAt(specialization.range.start) <= start && end <= doc.offsetAt(specialization.range.end)));
    }

    /**
     * Whether the qualified name at `start` is the target of an import of the
     * document: written in that import, with the names of its target, as
     * opposed to a name in its filter condition.
     */
    private isImportTarget(uri: string, symbols: SysMLSymbol[], doc: TextDocument,
        qualified: { readonly segments: readonly { readonly name: string }[] }, start: number): boolean {
        const names = qualified.segments.map(segment => segment.name).join('\0');
        const imports = [...this.indexes.registry.getRootImports(uri), ...symbols.flatMap(symbol => symbol.importTargets ?? [])];
        return imports.some(imp => imp.range !== undefined &&
            doc.offsetAt(imp.range.start) <= start && start < doc.offsetAt(imp.range.end) &&
            splitQualifiedName(imp.target).join('\0') === names);
    }

    /**
     * The type owning the feature whose redefinition target is the reference
     * from `start` to `end` -- which KerML 8.2.3.5.1 resolves from that type's
     * generals; else undefined, also for a feature owned by a package, whose
     * target is resolved as any other name.
     */
    private redefiningOwner(symbols: SysMLSymbol[], doc: TextDocument, start: number, end: number): SysMLSymbol | undefined {
        const redefining = symbols.find(symbol => symbol.redefinedFeatureTargetRanges?.some(range =>
            doc.offsetAt(range.start) <= start && end <= doc.offsetAt(range.end)));
        const owner = redefining && ownerOf(redefining, this.indexes);
        return owner && inheritsFeatures(owner) ? owner : undefined;
    }

}
