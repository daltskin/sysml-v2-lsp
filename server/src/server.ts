import { languageOf } from './language/languages.js';
import {
    CodeActionKind,
    CodeActionParams,
    CompletionItem,
    DefinitionParams,
    Diagnostic,
    DidChangeConfigurationNotification,
    DocumentFormattingParams,
    DocumentRangeFormattingParams,
    DocumentSymbol,
    DocumentSymbolParams,
    FoldingRange,
    FoldingRangeParams,
    Hover,
    InitializeParams,
    InitializeResult,
    Location,
    ReferenceParams,
    RenameParams,
    SemanticTokens,
    SemanticTokensLegend,
    SemanticTokensParams,
    TextDocumentPositionParams,
    TextDocuments,
    TextDocumentSyncKind,
    TextEdit,
    WorkspaceEdit,
    WorkspaceFoldersChangeEvent,
} from 'vscode-languageserver/node';

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from './documentManager.js';
import { getStandardLibrary, loadStandardLibrary } from './library/standardLibrary.js';
import { getLibraryFileContent, initStandardLibraryFiles } from './library/standardLibraryFiles.js';
import { ElementLookupProvider } from './model/elementLookupProvider.js';
import type { SysMLElementLookupParams } from './model/elementLookupTypes.js';
import { SysMLModelProvider } from './model/sysmlModelProvider.js';
import type { SysMLModelParams } from './model/sysmlModelTypes.js';
import { loadDFASnapshots } from './parser/dfaLoader.js';
import { createServerConnection } from './platform/connection.js';
import { CodeActionProvider } from './providers/codeActionProvider.js';
import { CompletionProvider } from './providers/completionProvider.js';
import { DefinitionProvider } from './providers/definitionProvider.js';
import { DiagnosticsProvider } from './providers/diagnosticsProvider.js';
import { DocumentSymbolProvider } from './providers/documentSymbolProvider.js';
import { FoldingRangeProvider } from './providers/foldingRangeProvider.js';
import { FormattingProvider } from './providers/formattingProvider.js';
import { HoverProvider } from './providers/hoverProvider.js';
import { validateKeywords } from './providers/keywordValidator.js';
import { ReferencesProvider } from './providers/referencesProvider.js';
import { RenameProvider } from './providers/renameProvider.js';
import { SemanticTokensProvider, tokenModifiers, tokenTypes } from './providers/semanticTokensProvider.js';
import { SemanticValidator } from './providers/semanticValidator.js';
import { readTextValidationSettings, TextValidationProvider, type ValidateTextParams, type ValidateTextResult } from './providers/textValidationProvider.js';
import type { ClearCacheResult, ServerStatsResult } from './serverStatsTypes.js';
import { isInFolder, isSameDocumentUri } from './utils/documentUri.js';
import { DEFAULT_SKIP_DIRS, findSysMLFilesAsync, readFilesBatch } from './utils/fileDiscovery.js';
import { DEFAULT_URL_PREFIX, type FolderProjectId, getUrlPrefix, setFolderProjectIds, setProjectId } from './utils/uuid.js';
import { SYMBOL_ID_SCHEME } from './symbols/ids.js';

/** Convert a file:// URI to a filesystem path, returning undefined for non-file URIs. */
function toFsPath(uri: string): string | undefined {
    try {
        if (uri.startsWith('file://')) return fileURLToPath(uri);
    } catch { /* ignore malformed URIs */ }
    return undefined;
}

// Create a connection using all proposed LSP features.  The transport
// (Node IPC vs browser Web Worker) is selected by the platform module,
// which the browser build swaps via the esbuild resolver plugin.
const connection = createServerConnection();

// Text document manager — handles open/change/close lifecycle
const documents = new TextDocuments<TextDocument>(TextDocument);

// Server start timestamp (for uptime reporting)
const serverStartTime = Date.now();

// Core services
// The standard library by ID, before any symbol table: each element registry reads it when created.
const standardLibraryLoad = loadStandardLibrary(__dirname);
const documentManager = new DocumentManager();
const modelProvider = new SysMLModelProvider(documentManager);
const elementLookupProvider = new ElementLookupProvider(documentManager);
const diagnosticsProvider = new DiagnosticsProvider(documentManager);
const completionProvider = new CompletionProvider(documentManager);
const hoverProvider = new HoverProvider(documentManager);
const definitionProvider = new DefinitionProvider(documentManager);
const referencesProvider = new ReferencesProvider(documentManager);
const documentSymbolProvider = new DocumentSymbolProvider(documentManager);
const semanticTokensProvider = new SemanticTokensProvider(documentManager);
const foldingRangeProvider = new FoldingRangeProvider(documentManager);
const renameProvider = new RenameProvider(documentManager);
const codeActionProvider = new CodeActionProvider(documentManager);
const formattingProvider = new FormattingProvider(documents);
const semanticValidator = new SemanticValidator(documentManager);
const textValidationProvider = new TextValidationProvider(documentManager, semanticValidator, isReported);

// Share the server-level semantic validator with hover so it reuses cached indexes.
hoverProvider.setSemanticValidator(semanticValidator);

let hasConfigurationCapability = false;
let hasWorkspaceFolderCapability = false;

/** Workspace folder roots (file-system paths), kept in step with `workspaceFolderUris`. */
let workspaceRoots: string[] = [];

/** Workspace folder URIs, from initialization and `workspace/didChangeWorkspaceFolders`. */
let workspaceFolderUris: string[] = [];

/** The file-system paths of `folderUris`, skipping any that aren't files. */
function rootsOf(folderUris: readonly string[]): string[] {
    return folderUris.map(uri => toFsPath(uri)).filter((p): p is string => p !== undefined);
}

/** True when the client opened a `.code-workspace` file (multi-file project). */
let isWorkspaceFile = false;

let preloadOnOpen: 'always' | 'workspaceOnly' | 'never' = 'workspaceOnly';

let disabledDiagnosticCodes: ReadonlySet<string> = new Set();

/** Whether `diagnostic` is reported to the client: its code isn't in `sysml.validation.disabledCodes`. */
function isReported(diagnostic: Diagnostic): boolean {
    return diagnostic.code === undefined || !disabledDiagnosticCodes.has(String(diagnostic.code));
}

function publishDiagnostics(uri: string, diagnostics: Diagnostic[]): void {
    connection.sendDiagnostics({ uri, diagnostics: diagnostics.filter(isReported) });
}

/** User-configurable set of directory names to skip during workspace scan. */
let skipDirs: ReadonlySet<string> = new Set(DEFAULT_SKIP_DIRS);

/** Set to true after onInitialized completes (DFA loaded, library indexed). */
let serverReady = false;

let resolveInitialization!: () => void;
/**
 * Resolves when the `initialized` phase is done: settings and each folder's
 * projectId pulled from the client, library indexed, DFA loaded. A request
 * whose answer depends on it, such as one reporting symbol IDs, waits for it
 * rather than answer with symbol IDs that change once the projectIds arrive.
 */
const initialization = new Promise<void>(resolve => { resolveInitialization = resolve; });
/** URIs of documents opened before the server was ready. */
const earlyOpenUris = new Set<string>();

// --------------------------------------------------------------------------
// Parse worker bridge
// --------------------------------------------------------------------------

/** Next request ID for the parse worker. */
let workerRequestId = 0;

/**
 * Compile-time flag injected by esbuild's `define` in the browser build.
 * It is left undefined in the Node builds, so guard every read with `typeof`.
 */
declare const __SYSML_BROWSER_SERVER__: boolean | undefined;

/** True when running inside the browser (Web Worker) language-server bundle. */
const isBrowserServer =
    typeof __SYSML_BROWSER_SERVER__ !== 'undefined' && __SYSML_BROWSER_SERVER__;

/** The parse worker thread (spawned lazily). */
let parseWorker: Worker | undefined;
/** True when the worker is available (spawned + not crashed). */
let workerReady = false;

/**
 * Spawn the parse worker.  Called once from onInitialized after the
 * DFA snapshot is loaded on the main thread.  The worker loads its own
 * snapshot independently.
 */
function spawnParseWorker(): void {
    // The browser has no worker_threads; parsing runs inline on the
    // language-server worker. Skip the spawn (and its misleading failure
    // log) entirely rather than attempting and catching the throw.
    if (isBrowserServer) {
        connection.console.log('Parse worker disabled in browser; parsing runs inline');
        return;
    }
    const workerPath = path.join(__dirname, 'parseWorker.js');
    try {
        parseWorker = new Worker(workerPath);
        parseWorker.on('message', handleWorkerMessage);
        parseWorker.on('error', (err) => {
            connection.console.log(`Parse worker error: ${err.message}`);
            workerReady = false;
        });
        parseWorker.on('exit', (code) => {
            connection.console.log(`Parse worker exited with code ${code}`);
            workerReady = false;
            parseWorker = undefined;
        });
        workerReady = true;
        connection.console.log('Parse worker spawned');
    } catch (err) {
        connection.console.log(`Failed to spawn parse worker: ${err}`);
    }
}

/**
 * Handle messages from the parse worker.
 */
function handleWorkerMessage(msg: any): void {
    // Warm-up completion notification
    if (msg.warmup) {
        connection.console.log(
            `Worker DFA warm-up: ${msg.elapsed} ms, ` +
            `${msg.chunksCompleted}/${msg.totalChunks} chunks` +
            (msg.interrupted ? ' (interrupted by real parse)' : ''),
        );
        return;
    }

    // Parse response — deliver fast diagnostics
    const { uri, version, errors, keywordDiagnostics } = msg;

    // Skip if the document was closed or re-edited since
    const doc = documents.get(uri);
    if (!doc || doc.version !== version) return;

    // Convert worker errors → LSP Diagnostics
    // Worker errors are already 0-based (errorListener converts ANTLR 1-based lines).
    const diagnostics: import('vscode-languageserver/node').Diagnostic[] = [];
    for (const e of errors) {
        const line = Math.max(0, e.line);
        diagnostics.push({
            severity: 1, // Error
            range: {
                start: { line, character: e.column },
                end: { line, character: e.column + (e.length || 1) },
            },
            message: e.message,
            source: 'sysml',
        });
    }
    for (const kd of keywordDiagnostics) {
        diagnostics.push({
            severity: kd.severity,
            range: kd.range,
            message: kd.message,
            source: 'sysml',
            code: kd.code,
        });
    }

    // Send worker diagnostics immediately (fast path)
    publishDiagnostics(uri, diagnostics);

    // Run the main-thread parse via setImmediate so the event loop
    // processes diagnostic notifications first.  The main-thread parse
    // is needed for the symbol table (hover, completion, go-to-def)
    // and semantic tokens (colorisation).
    setImmediate(() => {
        const currentDoc = documents.get(uri);
        if (!currentDoc || currentDoc.version !== version) return;

        documentManager.parse(currentDoc);

        // Re-derive syntax diagnostics from the main-thread parse, retaining
        // the errors already reported by the worker.
        const correctedDiags = diagnosticsProvider.getDiagnostics(uri);

        // Re-add keyword diagnostics from the main-thread parse
        const parseResult = documentManager.get(uri);
        if (parseResult) {
            correctedDiags.push(...validateKeywords(parseResult));
        }

        publishDiagnostics(uri, correctedDiags);

        connection.sendNotification('sysml/status', {
            state: 'end',
            message: `Parsed ${uri.split('/').pop()} (worker + main)`,
            fileName: uri.split('/').pop(),
            uri,
        });

        // Deferred semantic validation
        const existingSemantic = semanticTimers.get(uri);
        if (existingSemantic) clearTimeout(existingSemantic);
        semanticTimers.set(uri, setTimeout(() => {
            semanticTimers.delete(uri);
            if (documentManager.getVersion(uri) !== version) return;
            if (!documents.get(uri)) return;
            const semanticDiags = semanticValidator.validate(uri);
            documentManager.setSemanticDiagnostics(uri, semanticDiags);

            // Merge corrected diagnostics with semantic diagnostics
            const allDiags = [...correctedDiags, ...semanticDiags];
            publishDiagnostics(uri, allDiags);
        }, 50));
    });
}

/**
 * Send a parse request to the worker.  Returns true if the worker
 * accepted the request, false if the worker is unavailable (fallback
 * to main-thread parsing).
 */
function requestWorkerParse(document: TextDocument): boolean {
    if (!workerReady || !parseWorker) return false;
    const id = ++workerRequestId;
    parseWorker.postMessage({
        id,
        text: document.getText(),
        uri: document.uri,
        version: document.version,
        language: languageOf(document.uri, document.languageId).id,
    });
    return true;
}

// --------------------------------------------------------------------------
// Lifecycle
// --------------------------------------------------------------------------

connection.onInitialize((params: InitializeParams): InitializeResult => {
    const capabilities = params.capabilities;

    hasConfigurationCapability = !!(
        capabilities.workspace && !!capabilities.workspace.configuration
    );
    hasWorkspaceFolderCapability = !!(
        capabilities.workspace && !!capabilities.workspace.workspaceFolders
    );

    // Check if the client opened a .code-workspace file
    const initOpts = params.initializationOptions as { isWorkspaceFile?: boolean; projectId?: string } | undefined;
    isWorkspaceFile = initOpts?.isWorkspaceFile ?? false;
    // KerML 9.1: each top-level element needs a unique URL; a client sets its project's ID.
    if (initOpts?.projectId !== undefined && !setProjectId(initOpts.projectId)) {
        connection.console.warn(`projectId is not a UUID: ${initOpts.projectId}; symbol IDs are unique only within this workspace`);
    }

    // Capture workspace folder roots for background file scanning.
    if (params.workspaceFolders) {
        workspaceFolderUris = params.workspaceFolders.map(f => f.uri);
        workspaceRoots = rootsOf(workspaceFolderUris);
    } else if (params.rootUri) {
        const root = toFsPath(params.rootUri);
        if (root) workspaceRoots = [root];
    }

    const legend: SemanticTokensLegend = {
        tokenTypes,
        tokenModifiers,
    };

    const result: InitializeResult = {
        capabilities: {
            textDocumentSync: TextDocumentSyncKind.Incremental,

            // Completion
            completionProvider: {
                resolveProvider: true,
                triggerCharacters: ['.', ':', ' '],
            },

            // Hover
            hoverProvider: true,

            // Go to definition
            definitionProvider: true,

            // Find references
            referencesProvider: true,

            // Document symbols (outline)
            documentSymbolProvider: true,

            // Semantic tokens
            semanticTokensProvider: {
                full: true,
                legend,
            },

            // Folding ranges
            foldingRangeProvider: true,

            // Rename
            renameProvider: {
                prepareProvider: true,
            },

            // Code actions (quick fixes)
            codeActionProvider: {
                codeActionKinds: [
                    CodeActionKind.QuickFix,
                ],
            },

            // Document formatting
            documentFormattingProvider: true,
            documentRangeFormattingProvider: true,
        },
        // The server's own information, beside the LSP capabilities: the derivation of the
        // symbol IDs every request reports (`SYMBOL_ID_SCHEME`).
        sysml: { symbolIdScheme: SYMBOL_ID_SCHEME },
    };

    if (hasWorkspaceFolderCapability) {
        result.capabilities.workspace = {
            workspaceFolders: {
                supported: true,
                changeNotifications: true,
            },
        };
    }

    return result;
});

connection.onInitialized(async () => {
    if (hasConfigurationCapability) {
        connection.client.register(
            DidChangeConfigurationNotification.type,
            undefined
        );
    }
    // Before awaiting the client, so a folder change made meanwhile isn't missed
    if (hasWorkspaceFolderCapability) {
        connection.workspace.onDidChangeWorkspaceFolders(event => {
            onWorkspaceFoldersChanged(event).catch(e => connection.console.error(`Workspace folder change failed: ${e}`));
        });
    }
    if (hasConfigurationCapability) {
        // Pull initial settings from the client
        await pullSettings().catch(() => { /* best effort */ });
        // Each folder's projectId, before any of its documents is scanned
        await pullFolderProjectIds().catch(() => { /* best effort */ });
    }

    // The standard library's documents, read on first use, for go to definition and hover into the library.
    initStandardLibraryFiles(__dirname);
    if (standardLibraryLoad.library) {
        connection.console.log(`SysML v2 Language Server initialized (standard library ${standardLibraryLoad.library.release}, ${standardLibraryLoad.library.getRootIds().length} library packages)`);
    } else {
        connection.console.error(`Standard library model not loaded, library names are unresolved: ${standardLibraryLoad.error}`);
    }

    // Pre-populate the SysML and KerML parsers' ANTLR4 DFAs from their
    // build-time snapshots.
    // Loads serialized DFA states (~20 ms) so most grammar paths are
    // instant.  Uncovered paths self-heal via the LL fallback — the
    // DFA is never cleared.  See parseDocument.ts for details.
    const dfaT0 = Date.now();
    try {
        const dfaStates = loadDFASnapshots();
        connection.console.log(
            `DFA snapshot loaded: ${dfaStates} states in ${Date.now() - dfaT0} ms`
        );
    } catch (e) {
        connection.console.log(
            `DFA snapshot load failed (will use cold DFA): ${e}`
        );
    }

    // Scan workspace folders for .sysml files and pre-parse them so
    // cross-file type references resolve even before files are opened.
    // Server is marked ready immediately; scan runs asynchronously.
    serverReady = true;
    resolveInitialization();
    spawnParseWorker();

    if (workspaceRoots.length > 0
        && (preloadOnOpen === 'always'
            || (preloadOnOpen === 'workspaceOnly' && isWorkspaceFile))) {
        scanWorkspaceFolders(workspaceRoots).then(({ fileCount, scanMs }) => {
            connection.console.log(
                `Workspace scan: pre-parsed ${fileCount} .sysml files in ${scanMs} ms`
            );
            // Re-validate open documents now that cross-file symbols are available
            revalidateOpenDocuments();
        });
    }

    // Re-validate any documents that were opened before the DFA was loaded.  The
    // early parse may have produced false-positive syntax errors
    // because the cold DFA doesn't cover all grammar paths.
    serverReady = true;
    if (earlyOpenUris.size > 0) {
        connection.console.log(
            `Re-validating ${earlyOpenUris.size} document(s) opened before server was ready`
        );
        for (const uri of earlyOpenUris) {
            const doc = documents.get(uri);
            if (doc) validateDocument(doc);
        }
        earlyOpenUris.clear();
    }
});

// --------------------------------------------------------------------------
// Settings
// --------------------------------------------------------------------------

/**
 * Fetch the current workspace and scan settings from the client and apply them.
 */
async function pullSettings(): Promise<void> {
    if (!hasConfigurationCapability) return;
    const config = await connection.workspace.getConfiguration('sysml.scan');
    applySettings(config);
    const workspace = await connection.workspace.getConfiguration('sysml.workspace');
    const policy = workspace?.preloadOnOpen;
    preloadOnOpen = policy === 'always' || policy === 'never' ? policy : 'workspaceOnly';
    const validation = await connection.workspace.getConfiguration('sysml.validation');
    const codes: unknown = validation?.disabledCodes;
    disabledDiagnosticCodes = new Set(Array.isArray(codes)
        ? codes.filter((code): code is string => typeof code === 'string') : []);
    const experimental = await connection.workspace.getConfiguration('sysml.experimental');
    textValidationProvider.configure(readTextValidationSettings(experimental?.validateText));
}

/**
 * Apply a settings object from the client.
 */
function applySettings(config: Record<string, unknown> | undefined): void {
    if (!config) return;
    const raw = config.skipDirectories;
    if (Array.isArray(raw) && raw.every((v: unknown) => typeof v === 'string')) {
        skipDirs = new Set(raw as string[]);
    }
}

connection.onDidChangeConfiguration((_change) => {
    // Re-fetch settings from the client (LSP spec says the notification
    // payload format varies by client, so always pull explicitly).
    pullSettings().then(() => pullFolderProjectIds()).then(() => revalidateOpenDocuments()).catch(() => { /* best effort */ });
});

/**
 * Wrap `task` so that the latest call wins: a call that a later one superseded
 * resolves with that later call instead of its own result. `task` is given
 * `isSuperseded`, to check after each await and drop work that would apply an
 * outdated answer.
 */
function latestWins(task: (isSuperseded: () => boolean) => Promise<void>): () => Promise<void> {
    let calls = 0;
    let latest: Promise<void> = Promise.resolve();
    return () => {
        const call = ++calls;
        const isSuperseded = () => call !== calls;
        const run = task(isSuperseded).then(() => (isSuperseded() ? latest : undefined));
        latest = run;
        return run;
    };
}

/**
 * Ask the client for each workspace folder's projectId (`sysml.project`,
 * scoped to the folder: `{ projectId }`), so a document in a folder gets symbol
 * IDs unique to that folder's projectId (KerML 9.1). A folder without an answer
 * uses `initializationOptions.projectId`. Documents whose projectId changed get their
 * symbol tables rebuilt. The latest call wins: an answer that arrives after a later
 * call started is dropped, since the folders or settings may have changed meanwhile.
 */
const pullFolderProjectIds = latestWins(async isSuperseded => {
    if (!hasConfigurationCapability) return;
    const folderUris = [...workspaceFolderUris];
    const answers: unknown[] = folderUris.length === 0 ? []
        : await connection.workspace.getConfiguration(folderUris.map(scopeUri => ({ scopeUri, section: 'sysml.project' })));
    if (isSuperseded()) return;
    const projectIds = folderUris.flatMap((folderUri, i): FolderProjectId[] => {
        const projectId = (answers[i] as { projectId?: unknown } | null | undefined)?.projectId;
        return typeof projectId === 'string' ? [{ folderUri, projectId }] : [];
    });

    const uris = documentManager.getUris();
    const prefixBefore = new Map(uris.map(uri => [uri, getUrlPrefix(uri)]));
    const rejected = setFolderProjectIds(projectIds);
    for (const entry of rejected) {
        connection.console.warn(`projectId of ${entry.folderUri} is not a UUID: ${entry.projectId}; ignored, so its documents use the projectId of an enclosing folder, else initializationOptions.projectId, else the default prefix`);
    }
    const stale = uris.filter(uri => getUrlPrefix(uri) !== prefixBefore.get(uri));
    documentManager.invalidateSymbols(stale);
    if (stale.length > 0) {
        connection.console.debug(`Rebuilding the symbols of ${stale.length} document(s) after a projectId change (symbol generation ${documentManager.getSymbolGeneration()}); satisfy and verify caches are recomputed on the next validation`);
    }
    logFolderPrefixes(new Set(projectIds.filter(p => !rejected.includes(p)).map(p => p.folderUri)));
});

/** The URL prefix each folder's documents were last logged with (`logFolderPrefixes`). */
const loggedFolderPrefixes = new Map<string, string>();

/**
 * Log, for each workspace folder whose prefix changed, the URL prefix of its
 * top-level elements and where it comes from, so a client can see which
 * projectId its symbol IDs are derived from.
 */
function logFolderPrefixes(ownProjectIds: ReadonlySet<string>): void {
    for (const folderUri of workspaceFolderUris) {
        // The prefix of a document directly in the folder
        const prefix = getUrlPrefix(`${folderUri.endsWith('/') ? folderUri : `${folderUri}/`}_.sysml`);
        if (loggedFolderPrefixes.get(folderUri) === prefix) continue;
        loggedFolderPrefixes.set(folderUri, prefix);
        const source = ownProjectIds.has(folderUri) ? 'its projectId'
            : prefix === getUrlPrefix() ? (prefix === DEFAULT_URL_PREFIX ? 'the default prefix, no projectId' : 'initializationOptions.projectId')
            : "an enclosing folder's projectId";
        const folderPath = toFsPath(folderUri) ?? folderUri;
        connection.console.debug(`Folder ${folderPath}: element ID namespace ${prefix} (${source}; ID namespace only, no network access)`);
    }
    for (const folderUri of loggedFolderPrefixes.keys()) {
        if (!workspaceFolderUris.includes(folderUri)) loggedFolderPrefixes.delete(folderUri);
    }
}

/**
 * Follow the client's workspace folders: forget the documents scanned from a
 * removed folder, ask for the projectIds, and scan the added folders.
 */
async function onWorkspaceFoldersChanged(event: WorkspaceFoldersChangeEvent): Promise<void> {
    // Before the initial scan, which then scans the folders as changed here
    const initialScanPending = !serverReady;
    const removed = new Set(event.removed.map(f => f.uri));
    workspaceFolderUris = [...workspaceFolderUris.filter(uri => !removed.has(uri)), ...event.added.map(f => f.uri)];
    workspaceRoots = rootsOf(workspaceFolderUris);
    dropDocumentsOutsideWorkspace(event.removed.map(f => f.uri));

    await pullFolderProjectIds().catch(() => { /* best effort */ });
    if (initialScanPending) return;

    // A folder removed while its projectId was asked for isn't scanned
    const addedRoots = rootsOf(event.added.map(f => f.uri).filter(uri => workspaceFolderUris.includes(uri)));
    if (addedRoots.length > 0 && (preloadOnOpen === 'always' || (preloadOnOpen === 'workspaceOnly' && isWorkspaceFile))) {
        const { fileCount, scanMs } = await scanWorkspaceFolders(addedRoots);
        connection.console.log(`Workspace scan: pre-parsed ${fileCount} .sysml files of ${addedRoots.length} added folder(s) in ${scanMs} ms`);
    }
    revalidateOpenDocuments();
}

/**
 * Forget the documents scanned from the folders `folderUris` that no current
 * workspace folder contains; open documents stay.
 */
function dropDocumentsOutsideWorkspace(folderUris: readonly string[]): void {
    for (const uri of documentManager.getUris()) {
        if (openDocumentFor(uri)) continue;
        if (folderUris.some(f => isInFolder(uri, f)) && !isInWorkspace(uri)) {
            documentManager.remove(uri);
        }
    }
}

/** Whether the document `uri` is inside a current workspace root. */
function isInWorkspace(uri: string): boolean {
    return workspaceRoots.some(root => isInFolder(uri, pathToFileURL(root).toString()));
}

// --------------------------------------------------------------------------
// Workspace file scanning
// --------------------------------------------------------------------------

/**
 * The open editor document for `uri`, matched by document identity rather
 * than spelling: a client may send `file:///c%3A/...` for a file the server
 * itself spells `file:///C:/...` (see `isSameDocumentUri`).
 */
function openDocumentFor(uri: string): TextDocument | undefined {
    return documents.get(uri) ?? documents.all().find(d => isSameDocumentUri(d.uri, uri));
}

/**
 * Evict entries parsed under another spelling of `uri`'s file, so one file
 * never contributes its symbols twice (e.g. once scanned from disk, once
 * opened by the client).
 */
function dropOtherSpellings(uri: string): void {
    for (const other of documentManager.getUris()) {
        if (other !== uri && isSameDocumentUri(other, uri)) {
            documentManager.remove(other);
        }
    }
}

/**
 * Pre-parse a .sysml or .kerml file from disk into the document manager
 * so its symbols are available for cross-file resolution, in the language of
 * its extension: a file read from disk has no client language (`languageOf`).
 * Skips files already managed by the TextDocuments sync (i.e. open in the editor).
 * `uri` defaults to the path's own `file://` URI; pass the client's URI when known.
 */
function parseWorkspaceFile(filePath: string, uri: string = pathToFileURL(filePath).toString()): boolean {
    // Don't overwrite documents the editor has open — those are authoritative.
    if (openDocumentFor(uri)) return false;
    // Nor read the standard library's text: its elements are the library model's.
    if (isLibraryDocument(uri)) return false;

    let content: string;
    try {
        content = fs.readFileSync(filePath, 'utf-8');
    } catch {
        return false;
    }

    dropOtherSpellings(uri);
    const doc = TextDocument.create(uri, languageOf(uri).id, 0, content);
    documentManager.parse(doc);
    return true;
}

/** Number of workspace scans running; the workspace is fully indexed only when none is. */
let runningScans = 0;

/**
 * Scan the folders `roots` (`scanWorkspaceFoldersAsync`). The workspace scan is
 * reported complete only once every running scan is done, e.g. when a folder is
 * added while the initial scan still runs.
 */
async function scanWorkspaceFolders(roots: string[]): Promise<{ fileCount: number; scanMs: number }> {
    runningScans++;
    documentManager.setWorkspaceScanComplete(false);
    try {
        return await scanWorkspaceFoldersAsync(roots);
    } finally {
        if (--runningScans === 0) documentManager.setWorkspaceScanComplete(true);
    }
}

/**
 * Asynchronously scan workspace folders with concurrent file discovery
 * and reading, then parse sequentially using the batch parser.
 *
 * Pipeline: discover files (async) → read all files (concurrent batches)
 * → parse each file (sequential, batch-optimised) → yield periodically.
 */
async function scanWorkspaceFoldersAsync(
    roots: string[],
): Promise<{ fileCount: number; scanMs: number }> {
    const scanT0 = Date.now();

    // Phase 1: Discover all .sysml/.kerml files concurrently
    const fileArrays = await Promise.all(roots.map(r => findSysMLFilesAsync(r, skipDirs)));
    const allFiles: string[] = [];
    for (const arr of fileArrays) allFiles.push(...arr);

    // Phase 2: Read all file contents concurrently (batches of 32)
    const fileContents = await readFilesBatch(allFiles, 32);

    // Phase 3: Parse sequentially using batch-optimised parser (shared instances)
    let fileCount = 0;
    for (let i = 0; i < allFiles.length; i++) {
        const filePath = allFiles[i];
        const uri = pathToFileURL(filePath).toString();
        // Don't overwrite documents the editor has open
        if (openDocumentFor(uri)) continue;
        // Nor bring back a document of a folder removed during the scan
        if (!isInWorkspace(uri)) continue;
        // Nor read the standard library's text, in a folder that holds it: its elements are the library model's.
        if (isLibraryDocument(uri)) continue;
        const content = fileContents.get(filePath);
        if (content === undefined) continue;

        documentManager.parseBatch(uri, 0, content);
        fileCount++;

        // Yield every 4 files so pending LSP requests can be served
        if ((i + 1) % 4 === 0) {
            await new Promise<void>(resolve => setImmediate(resolve));
        }
    }

    return { fileCount, scanMs: Date.now() - scanT0 };
}

/**
 * Re-run semantic validation on all currently open documents.
 * Called when background workspace files change, which may resolve
 * or introduce new cross-file type reference diagnostics.
 */
function revalidateOpenDocuments(): void {
    for (const doc of documents.all()) {
        validateDocument(doc);
    }
}

// --------------------------------------------------------------------------
// Document sync — parse on open/change
// --------------------------------------------------------------------------

/** Debounced timer for cross-file re-validation after a document opens or changes. */
let crossFileRevalidateTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Debounce delay in ms before re-validating every open document after one
 * document's symbols change (open, edit, or a workspace file-watcher event).
 * Longer than `DEBOUNCE_MS` since the work it guards is O(open documents),
 * not O(1) -- worth waiting for edits to fully settle before paying that
 * cost, rather than re-running it on every pause in typing. One constant
 * shared by both callers, `onDidChangeContent` and `onDidOpen`.
 */
const CROSS_FILE_REVALIDATE_DEBOUNCE_MS = 500;

/**
 * (Re)start the debounced cross-file revalidation timer -- called after a
 * document opens or its content settles, since either can change its
 * contribution to workspace-wide symbol conflicts and leave other open
 * documents' diagnostics stale otherwise.
 */
function scheduleCrossFileRevalidate(): void {
    if (crossFileRevalidateTimer) clearTimeout(crossFileRevalidateTimer);
    crossFileRevalidateTimer = setTimeout(() => {
        crossFileRevalidateTimer = undefined;
        revalidateOpenDocuments();
    }, CROSS_FILE_REVALIDATE_DEBOUNCE_MS);
}

documents.onDidOpen((event) => {
    // The file may already be parsed from disk under another URI spelling.
    dropOtherSpellings(event.document.uri);

    if (!serverReady) {
        // Server not fully initialized (DFA not loaded yet).  Queue
        // the URI for re-validation after onInitialized completes.
        // Still parse it so symbols are available, but don't send
        // diagnostics that may be false positives.
        earlyOpenUris.add(event.document.uri);
        documentManager.parse(event.document);
        return;
    }

    validateDocument(event.document);

    // A newly opened file adds symbols to the workspace table.
    // Debounce cross-file re-validation so bulk-opening many files
    // (e.g. workspace scan) doesn't cause O(n²) validateDocument calls.
    scheduleCrossFileRevalidate();
});

/** Pending debounce timers keyed by document URI. */
const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Pending deferred semantic validation timers keyed by document URI. */
const semanticTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Debounce delay in ms — avoids re-parsing on every keystroke. */
const DEBOUNCE_MS = 200;

documents.onDidChangeContent((event) => {
    const uri = event.document.uri;
    documentManager.cacheTextOnly(uri, event.document.version, event.document.getText(), event.document.languageId);
    const existing = debounceTimers.get(uri);
    if (existing) clearTimeout(existing);

    debounceTimers.set(uri, setTimeout(() => {
        debounceTimers.delete(uri);
        // The document may have been closed before the debounce fired.
        if (!documents.get(uri)) {
            return;
        }
        validateDocument(event.document);

        // An edit can change this document's contribution to workspace-wide
        // symbol conflicts (e.g. renaming away a name collision, or
        // introducing one) — other open documents whose diagnostics depend
        // on that (ambiguous-namespace-name, unresolved-type) would
        // otherwise keep showing stale results until closed and reopened.
        scheduleCrossFileRevalidate();
    }, DEBOUNCE_MS));
});

documents.onDidClose((event) => {
    const uri = event.document.uri;

    const debounceTimer = debounceTimers.get(uri);
    if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimers.delete(uri);
    }

    const semanticTimer = semanticTimers.get(uri);
    if (semanticTimer) {
        clearTimeout(semanticTimer);
        semanticTimers.delete(uri);
    }

    documentManager.remove(event.document.uri);
    // Clear diagnostics for closed documents
    publishDiagnostics(event.document.uri, []);

    // When a file is closed, re-parse it from disk so its symbols
    // remain available for cross-file resolution.
    const fsPath = toFsPath(event.document.uri);
    if (fsPath && (fsPath.endsWith('.sysml') || fsPath.endsWith('.kerml'))) {
        parseWorkspaceFile(fsPath, uri);
    }

    // Closing can change the file's symbols (unsaved edits dropped, or the
    // file gone from disk), so other open documents' conflicts may change too.
    scheduleCrossFileRevalidate();
});

// --------------------------------------------------------------------------
// Watched file events — pick up changes to .sysml files on disk
// --------------------------------------------------------------------------

connection.onDidChangeWatchedFiles((params) => {
    let changed = false;
    for (const change of params.changes) {
        const fsPath = toFsPath(change.uri);
        if (!fsPath) continue;

        // 1 = Created, 2 = Changed, 3 = Deleted
        if (change.type === 3) {
            // File deleted — remove from document manager, under any spelling
            for (const uri of documentManager.getUris()) {
                if (isSameDocumentUri(uri, change.uri)) {
                    documentManager.remove(uri);
                    changed = true;
                }
            }
        } else {
            // Created or changed — re-parse from disk (if not open in editor)
            if (!openDocumentFor(change.uri) && (fsPath.endsWith('.sysml') || fsPath.endsWith('.kerml'))) {
                if (parseWorkspaceFile(fsPath, change.uri)) {
                    changed = true;
                }
            }
        }
    }

    // Re-validate open documents so cross-file diagnostics update.
    if (changed) {
        revalidateOpenDocuments();
    }
});

/**
 * Whether `uri` is a document of the standard library: opened, it is read only, for its outline, highlighting and
 * navigation by the library's IDs. It is not part of the workspace and has no diagnostics.
 */
function isLibraryDocument(uri: string): boolean {
    return getStandardLibrary()?.isLibraryDocument(uri) === true;
}

async function validateDocument(document: TextDocument): Promise<void> {
    if (!documents.get(document.uri)) {
        return;
    }

    if (isLibraryDocument(document.uri)) {
        // Parsed on first use, for its outline and highlighting only.
        documentManager.cacheTextOnly(document.uri, document.version, document.getText(), document.languageId);
        publishDiagnostics(document.uri, []);
        return;
    }

    const fileName = document.uri.split('/').pop() ?? document.uri;

    // Notify the client that parsing has started
    connection.sendNotification('sysml/status', {
        state: 'begin',
        message: `Parsing ${fileName}`,
        fileName,
        uri: document.uri,
    });

    // Try the worker first — it runs the ANTLR parse off the main
    // thread so hover/completion/go-to-def stay responsive.
    // The worker posts diagnostics back via handleWorkerMessage,
    // which also kicks off the main-thread parse for the symbol table.
    if (requestWorkerParse(document)) {
        // Cache the text without parsing — the ANTLR parse is deferred
        // until a provider actually needs the parse tree or symbol
        // table (lazy via ensureParsed).  The worker handles fast
        // diagnostics; the main-thread parse in handleWorkerMessage's
        // setImmediate callback is the single parse for this version.
        documentManager.cacheTextOnly(
            document.uri,
            document.version,
            document.getText(),
            document.languageId,
        );
        return;
    }

    // Fallback: main-thread parse (worker unavailable or not started)
    const parseT0 = Date.now();
    documentManager.parse(document);
    const parseMs = Date.now() - parseT0;

    // Collect diagnostics from all sources (syntax errors — fast)
    const diagnostics = diagnosticsProvider.getDiagnostics(document.uri);

    // Keyword validation (misspelled keywords — fast)
    const parseResult = documentManager.get(document.uri);
    if (parseResult) {
        diagnostics.push(...validateKeywords(parseResult));
    }

    // Send fast diagnostics immediately so the user sees syntax errors
    publishDiagnostics(document.uri, diagnostics);

    // Notify the client that parsing is complete
    connection.sendNotification('sysml/status', {
        state: 'end',
        message: `Parsed ${fileName} (${parseMs} ms)`,
        fileName,
        uri: document.uri,
    });

    // Defer semantic validation — yield the event loop first so LSP
    // requests (hover, completion, etc.) can be served promptly.
    const version = document.version;
    const existingSemantic = semanticTimers.get(document.uri);
    if (existingSemantic) {
        clearTimeout(existingSemantic);
    }

    const semanticTimer = setTimeout(() => {
        semanticTimers.delete(document.uri);

        // Skip if the document has been re-parsed since we started
        if (documentManager.getVersion(document.uri) !== version) return;

        // Skip if the document was closed while timer was pending.
        if (!documents.get(document.uri)) return;

        const semanticDiags = semanticValidator.validate(document.uri);
        documentManager.setSemanticDiagnostics(document.uri, semanticDiags);
        if (semanticDiags.length === 0) return;

        // Merge with current diagnostics
        diagnostics.push(...semanticDiags);
        publishDiagnostics(document.uri, diagnostics);
    }, 50);
    semanticTimers.set(document.uri, semanticTimer);
}

// --------------------------------------------------------------------------
// LSP feature handlers
// --------------------------------------------------------------------------

connection.onCompletion(
    (params: TextDocumentPositionParams): CompletionItem[] => {
        return completionProvider.provideCompletions(params);
    }
);

connection.onCompletionResolve(
    (item: CompletionItem): CompletionItem => {
        return completionProvider.resolveCompletion(item);
    }
);

connection.onHover(
    (params: TextDocumentPositionParams): Hover | null => {
        return hoverProvider.provideHover(params);
    }
);

connection.onDefinition(
    (params: DefinitionParams): Location | null => {
        return definitionProvider.provideDefinition(params);
    }
);

connection.onReferences(
    (params: ReferenceParams): Location[] => {
        return referencesProvider.provideReferences(params);
    }
);

connection.onDocumentSymbol(
    (params: DocumentSymbolParams): DocumentSymbol[] => {
        return documentSymbolProvider.provideDocumentSymbols(params);
    }
);

connection.languages.semanticTokens.on(
    (params: SemanticTokensParams): SemanticTokens => {
        return semanticTokensProvider.provideSemanticTokens(params);
    }
);

connection.onFoldingRanges(
    (params: FoldingRangeParams): FoldingRange[] => {
        return foldingRangeProvider.provideFoldingRanges(params);
    }
);

connection.onPrepareRename(
    (params: TextDocumentPositionParams) => {
        return renameProvider.prepareRename(params);
    }
);

connection.onRenameRequest(
    (params: RenameParams): WorkspaceEdit | null => {
        return renameProvider.provideRename(params);
    }
);

connection.onCodeAction(
    (params: CodeActionParams) => {
        return codeActionProvider.provideCodeActions(params);
    }
);

connection.onDocumentFormatting(
    (params: DocumentFormattingParams): TextEdit[] => {
        return formattingProvider.provideDocumentFormatting(params);
    }
);

connection.onDocumentRangeFormatting(
    (params: DocumentRangeFormattingParams): TextEdit[] => {
        return formattingProvider.provideRangeFormatting(params);
    }
);

// --------------------------------------------------------------------------
// Custom LSP requests
// --------------------------------------------------------------------------

/**
 * `sysml/model` — returns the parsed semantic model for a document.
 * Drives the Model Explorer, Dashboard, Feature Inspector, and status bar metrics.
 */
connection.onRequest('sysml/model', async (params: SysMLModelParams) => {
    await initialization;
    return modelProvider.getModel(
        params.textDocument.uri,
        documentManager.getVersion(params.textDocument.uri),
        params.scope,
    );
});

/**
 * `sysml/elementLookup` — batch, exact-match lookup of elements by name
 * across the whole workspace. Unscoped: no import/namespace-aware
 * resolution, no fuzzy/substring matching -- see `elementLookupTypes.ts`.
 */
connection.onRequest('sysml/elementLookup', async (params: SysMLElementLookupParams) => {
    await initialization;
    return elementLookupProvider.elementLookup(params);
});

/**
 * `sysml/validateText` (experimental) — validates text fragments against
 * the elaborated model without opening a document or publishing
 * diagnostics; see `TextValidationProvider`. Answered only when
 * `sysml.experimental.validateText.enabled` is set, within its limits.
 */
connection.onRequest('sysml/validateText', async (params: ValidateTextParams): Promise<ValidateTextResult> => {
    await initialization;
    return textValidationProvider.validate(params);
});

/**
 * `sysml/serverStats` — returns server health/memory statistics.
 * Drives the LSP Health section of the status bar tooltip.
 */
connection.onRequest('sysml/serverStats', (): ServerStatsResult => {
    const mem = (typeof process !== 'undefined' && typeof process.memoryUsage === 'function')
        ? process.memoryUsage()
        : { heapUsed: 0, heapTotal: 0, rss: 0, external: 0 } as NodeJS.MemoryUsage;
    const toMB = (bytes: number) => Math.round(bytes / 1024 / 1024);
    return {
        uptime: Math.round((Date.now() - serverStartTime) / 1000),
        memory: {
            heapUsed: toMB(mem.heapUsed),
            heapTotal: toMB(mem.heapTotal),
            rss: toMB(mem.rss),
            external: toMB(mem.external),
        },
        caches: {
            documents: documentManager.getUris().length,
            symbolTables: 0,
            semanticTokens: 0,
        },
    };
});

/**
 * `sysml/clearCache` — flushes all in-memory caches.
 * Returns the number of evicted entries per cache category.
 */
connection.onRequest('sysml/clearCache', (): ClearCacheResult => {
    const docCount = documentManager.getUris().length;
    // Remove all cached documents
    for (const uri of documentManager.getUris()) {
        documentManager.remove(uri);
    }
    return {
        documents: docCount,
        symbolTables: 0,
        semanticTokens: 0,
    };
});

/**
 * `sysml/libraryContent` — returns the raw text of a bundled standard
 * library file by URI.  Lets the editor open `sysml-stdlib:` documents
 * (Go-to-Definition into the standard library) in the browser build,
 * where the library lives only in memory inside the worker.
 */
connection.onRequest('sysml/libraryContent', (params: { uri: string }) => {
    return getLibraryFileContent(params?.uri) ?? null;
});

// --------------------------------------------------------------------------
// Start
// --------------------------------------------------------------------------

documents.listen(connection);
connection.listen();
