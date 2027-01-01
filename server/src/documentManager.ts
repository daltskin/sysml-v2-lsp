import { TextDocument } from 'vscode-languageserver-textdocument';
import { type LanguageDefinition, languageOf } from './language/languages.js';
import { standardLibraryDocument, type StandardLibraryDocument } from './library/standardLibraryDocument.js';
import { getLibraryFileContent } from './library/standardLibraryFiles.js';
import { Diagnostic } from 'vscode-languageserver/node';
import { parseDocument, parseDocumentBatch, ParseResult } from './parser/parseDocument.js';
import { SymbolTable } from './symbols/symbolTable.js';
import { stripComments } from './utils/identUtils.js';

/**
 * Manages parsed documents — caches parse results by URI and content hash.
 * Re-parses only when the document content has changed.
 */
export class DocumentManager {
    private cache = new Map<string, CachedDocument>();
    /** Shared workspace-wide symbol table — rebuilt incrementally. */
    private wsSymbolTable = new SymbolTable();
    /**
     * The revision (`getRevision`) of each URI's text last built into the
     * workspace table. Not its version: a file read from disk always has
     * version 0, also after it changed there.
     */
    private wsBuiltRevisions = new Map<string, number>();
    /**
     * Whether the initial workspace-wide file scan has finished. `true` by
     * default (single-file mode has nothing to scan); the server sets this
     * `false` while `scanWorkspaceFoldersAsync` is in flight so consumers
     * (e.g. `sysml/elementLookup`) can tell an empty result from "not
     * indexed yet" apart from "genuinely doesn't exist".
     */
    private workspaceScanComplete = true;
    /**
     * Last version given to a stand-in text by `withTexts`. Caches keyed by
     * version assume one text per uri and version, so each stand-in gets a
     * version outside the LSP integer range (LSP 3.17, base types).
     * These internal positive versions are never sent to the client.
     */
    private temporaryVersion = 2 ** 31 - 1;
    /** Last revision given to a cached text (`getRevision`); never reused. */
    private lastRevision = 0;
    /**
     * Counts the calls to `invalidateSymbols`: a symbol rebuild that is not caused by a text
     * change, so a cache of resolved symbol IDs can tell it apart from its text revisions.
     */
    private symbolGeneration = 0;

    /**
     * Parse a document and cache the result.
     * Returns the cached result if the content hasn't changed.
     */
    parse(document: TextDocument): ParseResult {
        const uri = document.uri;
        const version = document.version;
        const language = languageOf(uri, document.languageId);
        const text = document.getText();
        const cached = this.cache.get(uri);

        if (cached && isCurrent(cached, version, language, text) && !cached.needsParse) {
            return cached.result;
        }

        const result = parseDocument(text, language);

        this.cache.set(uri, {
            version,
            revision: ++this.lastRevision,
            text,
            result,
            needsParse: false,
            libraryDocument: cached?.libraryDocument,
        });

        return result;
    }

    /**
     * Parse a document using the batch-optimised path (reuses lexer/parser
     * instances across calls).  Use this for workspace scanning where many
     * files are parsed sequentially and the per-file constructor overhead
     * matters.
     */
    parseBatch(uri: string, version: number, text: string): ParseResult {
        const language = languageOf(uri);
        const cached = this.cache.get(uri);
        if (cached && isCurrent(cached, version, language, text) && !cached.needsParse) {
            return cached.result;
        }

        const result = parseDocumentBatch(text, language);

        this.cache.set(uri, {
            version,
            revision: ++this.lastRevision,
            text,
            result,
            needsParse: false,
        });

        return result;
    }

    /**
     * Cache the document text and version without parsing.
     * The actual ANTLR parse is deferred until a provider needs the
     * symbol table (via `getSymbolTable` / `getWorkspaceSymbolTable`).
     * This avoids the double-parse penalty when a parse worker has
     * already produced diagnostics for this version.
     */
    cacheTextOnly(uri: string, version: number, text: string, languageId?: string): void {
        const language = languageOf(uri, languageId);
        const cached = this.cache.get(uri);
        // Don't overwrite a fully parsed entry for the same version and text
        if (cached && isCurrent(cached, version, language, text) && !cached.needsParse) {
            return;
        }
        this.cache.set(uri, {
            version,
            revision: ++this.lastRevision,
            text,
            // Stub result — will be replaced by real parse when needed
            result: {
                tree: null,
                tokenStream: null as any,
                parser: null as any,
                lexer: null as any,
                language,
                errors: [],
                timing: { lexMs: 0, parseMs: 0 },
            },
            needsParse: true,
            libraryDocument: cached?.libraryDocument,
        });
    }

    /**
     * Ensure the cached entry for a URI has been fully parsed.
     * Called lazily by symbol table accessors.
     */
    private ensureParsed(uri: string): void {
        const cached = this.cache.get(uri);
        if (!cached || !cached.needsParse) return;
        const result = parseDocument(cached.text, cached.result.language);
        cached.result = result;
        cached.needsParse = false;
        cached.symbolTable = undefined; // invalidate stale symbol table
    }

    /**
     * Get the cached parse result for a URI, or undefined if not cached.
     * Triggers a lazy parse if the entry was created via cacheTextOnly.
     */
    get(uri: string): ParseResult | undefined {
        this.ensureParsed(uri);
        return this.cache.get(uri)?.result;
    }

    /**
     * The language a document is parsed with: the one its cached parse used
     * (from the client's `languageId`), else the one its URI gives. A standard
     * library document's is the library's own, whatever its client gives.
     */
    getLanguage(uri: string): LanguageDefinition {
        if (this.wsSymbolTable.getElementRegistry().standardLibrary?.isLibraryDocument(uri)) return languageOf(uri);
        return this.cache.get(uri)?.result.language ?? languageOf(uri);
    }

    /**
     * Get the cached text for a URI.
     */
    getText(uri: string): string | undefined {
        return this.cache.get(uri)?.text;
    }

    /**
     * Get the cached document version for a URI.
     */
    getVersion(uri: string): number {
        return this.cache.get(uri)?.version ?? -1;
    }

    /**
     * The revision of the text cached for a URI, or -1 if none: a number
     * given to each text the cache takes, and never given again. Unlike the
     * version, which starts over when a closed document is opened again, it
     * tells two texts of a URI apart over the server's lifetime.
     */
    getRevision(uri: string): number {
        return this.cache.get(uri)?.revision ?? -1;
    }

    /**
     * Get the text with comments stripped (cached per version).
     * Avoids running the 2-pass regex on the same text multiple times.
     */
    getStrippedText(uri: string): string | undefined {
        const cached = this.cache.get(uri);
        if (!cached) return undefined;
        if (cached.strippedText === undefined) {
            cached.strippedText = stripComments(cached.text);
        }
        return cached.strippedText;
    }

    /**
     * Get the parse time in milliseconds for a URI.
     */
    getParseTimeMs(uri: string): number {
        const cached = this.cache.get(uri);
        if (!cached) return 0;
        const t = cached.result.timing;
        return t.lexMs + t.parseMs;
    }

    /**
     * Get detailed timing breakdown for a URI.
     */
    getTimingBreakdown(uri: string): { lexMs: number; parseMs: number } {
        const cached = this.cache.get(uri);
        if (!cached) return { lexMs: 0, parseMs: 0 };
        return { lexMs: cached.result.timing.lexMs, parseMs: cached.result.timing.parseMs };
    }

    /**
     * Get a cached symbol table for a URI, building it if necessary.
     * The symbol table is cached alongside the parse result and only
     * rebuilt when the document version changes.
     */
    getSymbolTable(uri: string): SymbolTable | undefined {
        this.ensureParsed(uri);
        const cached = this.cache.get(uri);
        if (!cached) return undefined;

        if (!cached.symbolTable) {
            const st = new SymbolTable();
            st.build(uri, cached.result);
            cached.symbolTable = st;
        }
        return cached.symbolTable;
    }

    /**
     * For an opened document of the standard library, its declarations with their standard IDs and the library's own
     * text; undefined for any other document. Kept while the document is open, also when its text is edited: it
     * depends on the library's text only.
     */
    getStandardLibraryDocument(uri: string): StandardLibraryDocument | undefined {
        const library = this.wsSymbolTable.getElementRegistry().standardLibrary;
        if (!library?.isLibraryDocument(uri)) return undefined;
        const cached = this.cache.get(uri);
        if (!cached) return undefined;
        const text = getLibraryFileContent(uri) ?? cached.text;
        if (cached.libraryDocument?.library !== library || cached.libraryDocument.text !== text) {
            const language = this.getLanguage(uri);
            const isParsedAsLibrary = cached.text === text && cached.result.language === language;
            if (isParsedAsLibrary) this.ensureParsed(uri);
            cached.libraryDocument = standardLibraryDocument(library, uri, text, isParsedAsLibrary ? cached.result : parseDocument(text, language));
        }
        return cached.libraryDocument;
    }

    /**
     * Get a workspace-wide symbol table covering all cached documents.
     *
     * Incrementally maintained — only re-builds URIs whose text has
     * changed since the last call.  All 6+ providers that
     * previously built their own private tables should use this instead.
     * A document of the standard library, opened to be read, is not part of
     * the workspace: the library's elements are the library model's
     * (`StandardLibrary`), never its text's.
     */
    getWorkspaceSymbolTable(): SymbolTable {
        const changed: Array<[string, ParseResult]> = [];
        const standardLibrary = this.wsSymbolTable.getElementRegistry().standardLibrary;
        for (const [uri, cached] of this.cache) {
            if (standardLibrary?.isLibraryDocument(uri)) continue;
            // Ensure lazy-cached entries are parsed before building workspace table
            if (cached.needsParse) {
                this.ensureParsed(uri);
            }
            if (this.wsBuiltRevisions.get(uri) === cached.revision) continue;
            changed.push([uri, cached.result]);
            this.wsBuiltRevisions.set(uri, cached.revision);
        }
        // Built together, so a usage named after a feature in another of them is named after it.
        if (changed.length > 0) this.wsSymbolTable.buildAll(changed);
        return this.wsSymbolTable;
    }

    /**
     * Rebuild the symbol tables of `uris` on next use, e.g. after their projectId
     * changed, which changes their symbol IDs (see `setFolderProjectIds`).
     */
    invalidateSymbols(uris: readonly string[]): void {
        this.symbolGeneration++;
        for (const uri of uris) {
            const cached = this.cache.get(uri);
            if (cached) cached.symbolTable = undefined;
            this.wsBuiltRevisions.delete(uri);
        }
    }

    /**
     * The number of `invalidateSymbols` calls so far: it changes when symbols are rebuilt
     * without a text change, which `getRevision` does not show.
     */
    getSymbolGeneration(): number {
        return this.symbolGeneration;
    }

    /**
     * Cache semantic diagnostics for the current document version.
     */
    setSemanticDiagnostics(uri: string, diagnostics: Diagnostic[]): void {
        const cached = this.cache.get(uri);
        if (!cached) return;
        cached.semanticDiagnostics = {
            version: cached.version,
            diagnostics,
        };
    }

    /**
     * Return cached semantic diagnostics if they match the current document version.
     */
    getSemanticDiagnostics(uri: string): Diagnostic[] | undefined {
        const cached = this.cache.get(uri);
        if (!cached?.semanticDiagnostics) return undefined;
        if (cached.semanticDiagnostics.version !== cached.version) return undefined;
        return cached.semanticDiagnostics.diagnostics;
    }

    /**
     * Remove a document from the cache (called on document close).
     */
    remove(uri: string): void {
        this.cache.delete(uri);
        // Also evict from the workspace symbol table
        this.wsSymbolTable.removeUri(uri);
        this.wsBuiltRevisions.delete(uri);
    }

    /**
     * Runs `fn` with each text standing in for the document at its uri (or
     * added as a new document), all at once, then restores the previous
     * state. `fn` must be synchronous: no other request can run in between,
     * so no other request ever sees the temporary texts. Every text is
     * parsed before anything changes. The stand-ins get versions no real
     * document has, so caches keyed by version never confuse them with the
     * real documents.
     */
    withTexts<T>(documents: readonly { uri: string; text: string }[], fn: () => T): T {
        if (!Number.isSafeInteger(this.temporaryVersion + documents.length)) {
            throw new RangeError('Temporary document version space exhausted.');
        }
        // A stand-in is parsed with the language of the open document it stands in for (its `languageId`).
        const parsed = documents.map(({ uri, text }) => ({ uri, text, result: parseDocument(text, this.getLanguage(uri)) }));
        const previous = new Map(parsed.map(({ uri }) => [uri, this.cache.get(uri)]));
        for (const { uri, text, result } of parsed) {
            this.cache.set(uri, { version: ++this.temporaryVersion, revision: ++this.lastRevision, text, result, needsParse: false });
        }
        try {
            return fn();
        } finally {
            for (const [uri, entry] of previous) {
                if (entry) this.cache.set(uri, entry);
                else this.cache.delete(uri);
                // Drop the stand-in's symbols; the real document's are rebuilt on next use.
                this.wsSymbolTable.removeUri(uri);
                this.wsBuiltRevisions.delete(uri);
            }
        }
    }

    /**
     * Get all cached URIs.
     */
    getUris(): string[] {
        return Array.from(this.cache.keys());
    }

    /** Mark the initial workspace scan as in-progress or finished. */
    setWorkspaceScanComplete(complete: boolean): void {
        this.workspaceScanComplete = complete;
    }

    /** Whether the initial workspace scan has finished — see the field's own doc comment. */
    isWorkspaceScanComplete(): boolean {
        return this.workspaceScanComplete;
    }
}

interface CachedDocument {
    version: number;
    /** This text's revision (`DocumentManager.getRevision`). */
    revision: number;
    text: string;
    result: ParseResult;
    /** Lazily built and cached symbol table — invalidated on re-parse. */
    symbolTable?: SymbolTable;
    /** For a document of the standard library, its declarations by their standard IDs, built on first use and kept when the text changes. */
    libraryDocument?: StandardLibraryDocument;
    /** Semantic diagnostics for a specific version, if computed. */
    semanticDiagnostics?: {
        version: number;
        diagnostics: Diagnostic[];
    };
    /** When true, this entry was created via cacheTextOnly and needs parsing before symbol table access. */
    needsParse?: boolean;
    /** Lazily computed comment-stripped text — invalidated on version change. */
    strippedText?: string;
}

/**
 * Whether `cached` holds `text` at `version` in `language`. The text counts
 * too: a file read from disk always has version 0, also after it changed there.
 */
function isCurrent(cached: CachedDocument, version: number, language: LanguageDefinition, text: string): boolean {
    return cached.version === version && cached.result.language === language && cached.text === text;
}
