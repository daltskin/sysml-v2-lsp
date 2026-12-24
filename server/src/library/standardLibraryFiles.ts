/**
 * The text of the bundled standard library's documents, by URI: what a client opens on go to
 * definition into the library (`sysml/libraryContent`, for the browser build, where the library
 * lives only in memory), and the declaration lines hover shows. Read once, on first use; no index:
 * the library's elements are found by ID (`StandardLibrary`).
 */

import { loadLibraryFiles } from '../platform/libraryFiles.js';
import { canonicalLibraryUri } from '../utils/documentUri.js';

/** The directory of the running server module, from which the library's documents are read. */
let serverDir: string | undefined;

/** Each document's text by URI, and by its canonical URI (`canonicalLibraryUri`), once read. */
let contents: { byUri: Map<string, string>; byNormalizedUri: Map<string, string> } | undefined;

/** Each document's lines, once split. */
const linesByUri = new Map<string, string[]>();

/**
 * Where the library's documents are read from: the directory of the running server module.
 * Forgets what was read before.
 */
export function initStandardLibraryFiles(dir: string): void {
    serverDir = dir;
    contents = undefined;
    linesByUri.clear();
}

/** The documents' text, read on first use. */
function documents(): NonNullable<typeof contents> {
    if (!contents) {
        const files = serverDir === undefined ? [] : loadLibraryFiles(serverDir);
        contents = {
            byUri: new Map(files.map(file => [file.uri, file.content])),
            byNormalizedUri: new Map(files.map(file => [canonicalLibraryUri(file.uri), file.content])),
        };
    }
    return contents;
}

/** The text of the library document `uri`; undefined for any other URI. */
export function getLibraryFileContent(uri: string): string | undefined {
    const { byUri, byNormalizedUri } = documents();
    return byUri.get(uri) ?? byNormalizedUri.get(canonicalLibraryUri(uri));
}

/** Line `line` (0-based) of the library document `uri`; undefined for any other URI or line. */
export function getLibraryFileLine(uri: string, line: number): string | undefined {
    let lines = linesByUri.get(uri);
    if (!lines) {
        const content = getLibraryFileContent(uri);
        if (content === undefined) return undefined;
        lines = content.split(/\r?\n/);
        linesByUri.set(uri, lines);
    }
    return lines[line];
}
