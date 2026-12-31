/**
 * Identity of document URIs independent of how they are spelled.
 *
 * The same document can reach the server under different spellings: on
 * Windows, a client may send `file:///c%3A/dir/a.sysml` for an open document,
 * while `pathToFileURL` on a scanned path yields `file:///C:/dir/a.sysml`.
 */

/**
 * Canonical key of a URI, so that the spellings of one Windows file compare
 * equal: a `file://` URI's drive letter is lowercased and its percent-encoded
 * colon (`%3A`) decoded. The rest of the URI, including its path case, is kept
 * as is, as distinct documents may differ only in case.
 */
export function canonicalUri(uri: string): string {
    return uri.replace(/^file:\/\/\/([A-Za-z])(?::|%3[Aa])(?=\/|$)/, (_m, drive: string) => `file:///${drive.toLowerCase()}:`);
}

/** Whether the document `uri` is inside the folder `folderUri` (see `canonicalUri`). */
export function isInFolder(uri: string, folderUri: string): boolean {
    const folder = canonicalUri(folderUri);
    return canonicalUri(uri).startsWith(folder.endsWith('/') ? folder : `${folder}/`);
}

/** Whether two URIs name the same document (see `canonicalUri`). */
export function isSameDocumentUri(a: string, b: string): boolean {
    return a === b || canonicalUri(a) === canonicalUri(b);
}

/**
 * Canonical key of the URI of a standard library document, so that the spellings of one document compare
 * equal. A client opening a bundled `sysml-stdlib:///…` URI may send it back as `sysml-stdlib:/…` (an empty
 * authority dropped), and percent-encoded differently: the scheme and leading slashes are stripped and the
 * rest decoded. A `file:` URI likewise, with its path's `.` and `..` segments resolved and repeated slashes
 * collapsed. Any other URI as `canonicalUri` gives it.
 */
export function canonicalLibraryUri(uri: string): string {
    if (/^file:/i.test(uri)) return canonicalFileUri(uri);
    if (!/^sysml-stdlib:/i.test(uri)) return canonicalUri(uri);
    const withoutScheme = uri.replace(/^sysml-stdlib:\/*/i, '');
    try {
        return `sysml-stdlib:${decodeURIComponent(withoutScheme)}`;
    } catch {
        return `sysml-stdlib:${withoutScheme}`;
    }
}

/** A `file:` URI with its path decoded, its `.` and `..` segments resolved and repeated slashes collapsed (see `canonicalUri`). */
function canonicalFileUri(uri: string): string {
    try {
        const url = new URL(uri);
        const path = decodeURIComponent(url.pathname).replace(/\/{2,}/g, '/');
        return canonicalUri(`file://${url.host}${path}`);
    } catch {
        return canonicalUri(uri);
    }
}
