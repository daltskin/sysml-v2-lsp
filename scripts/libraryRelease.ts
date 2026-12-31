/**
 * Release handling of the SysML v2 standard library copy in `sysml.library/`.
 *
 * The copy comes from a release tag of `Systems-Modeling/SysML-v2-Release`, never from a branch;
 * `library.release` in `sysml.library/.element-ids.json` records which one. Only a monthly release or one of its updates is a
 * release tag: `YYYY-MM` or `YYYY-MM.N`. Used by `update-library.ts`.
 *
 * The update, in steps (`update-library.ts` does 1 and the download of 2, `withCache` the cache handling of 2 and 8, `replaceLibrary` 3 to 8):
 * 1. Choose the release: the one asked for or the latest, and only a release tag, never a branch.
 * 2. Refuse to start when the cache (`.sysml-library-cache/`) holds the backup of a failed update; otherwise empty
 *    the cache and download the release into it. Only its `sysml.library/` and `sysml.library.xmi/` are unpacked.
 * 3. Copy the release's `sysml.library/` to a prepared directory in the cache and run the prepare step on it:
 *    it extracts the element IDs from the XMI files and writes `.element-ids.json`, which records the release.
 *    If this fails, `sysml.library/` has not been touched.
 * 4. Copy the entries of `sysml.library/` to a backup directory in the cache (`previous-*`) and verify the copy
 *    (SHA-256). If this fails, `sysml.library/` has not been touched.
 * 5. Delete all entries of `sysml.library/`.
 * 6. Copy the prepared entries into `sysml.library/` and verify the copy against the prepared directory (SHA-256):
 *    every file present, equal and no other.
 * 7. If step 5 or 6 fails (a read-only or locked file, for example), restore the old library from the backup and
 *    rethrow the error: when step 6 had started, first empty `sysml.library/` of what is left of the new library;
 *    then copy back the backup's files that are missing or differ (a file that is already the same is left alone,
 *    as replacing it can fail on a read-only directory or a locked file although nothing is wrong with it) and
 *    verify the result (SHA-256). If restoring fails too, the error says so and names the backup.
 * 8. If everything worked, remove the prepared and backup directories and, unless `--keep-cache` is given, the cache.
 *    If anything failed, they all stay, for inspection and recovery; the next `make update-library` refuses to start
 *    while the cache holds a backup, so a kept backup is never emptied by the next run.
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { type Dirent, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { STANDARD_LIBRARY_MODEL_FILE } from '../server/src/library/standardLibraryModel.js';

export const LIBRARY_REPO = 'Systems-Modeling/SysML-v2-Release';
/** The model files of the library. */
const MODEL_FILE = /\.(sysml|kerml)$/;
/** The file of the element IDs of the library, in the library directory; it records the release the copy comes from. */
export const ELEMENT_IDS_FILE = '.element-ids.json';

/** The start of the name of the backup directory of the previous library, in the cache. */
export const BACKUP_PREFIX = 'previous';

const RELEASE_TAG = /^(\d{4})-(0[1-9]|1[0-2])(?:\.([1-9]\d*))?$/;

/** Whether `tag` is a release tag: `YYYY-MM` or `YYYY-MM.N`. */
export function isReleaseTag(tag: string): boolean {
    return RELEASE_TAG.test(tag);
}

/** The [year, month, update] of a release tag; a release without an update is update 0. */
function versionOf(tag: string): [number, number, number] {
    const match = RELEASE_TAG.exec(tag);
    if (!match) throw new Error(`'${tag}' is not a release tag (YYYY-MM or YYYY-MM.N)`);
    return [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)];
}

/** Negative when release `a` is older than `b`, positive when newer, 0 when the same. */
export function compareReleases(a: string, b: string): number {
    const [va, vb] = [versionOf(a), versionOf(b)];
    return va[0] - vb[0] || va[1] - vb[1] || va[2] - vb[2];
}

/** The latest release among `tags`, optionally capped at an explicitly approved release; throws when there is none. */
export function latestRelease(tags: readonly string[], through?: string): string {
    if (through !== undefined && !isReleaseTag(through)) throw new Error(`'${through}' is not a release tag (YYYY-MM or YYYY-MM.N)`);
    const releases = tags.filter(isReleaseTag)
        .filter(tag => through === undefined || compareReleases(tag, through) <= 0)
        .sort(compareReleases);
    if (releases.length === 0) throw new Error(`no release tag (YYYY-MM or YYYY-MM.N) among ${tags.length} tags of ${LIBRARY_REPO}`);
    return releases[releases.length - 1];
}

/** `latest` when it is newer than `recorded` (or nothing is recorded), else undefined: never an older release. */
export function newerRelease(latest: string, recorded: string | undefined): string | undefined {
    return recorded === undefined || compareReleases(latest, recorded) > 0 ? latest : undefined;
}

/**
 * The release recorded in `libraryDir`: by its element ID list, else by its library model (`release`); undefined
 * when neither records one.
 */
export function recordedRelease(libraryDir: string): string | undefined {
    const read = (file: string): unknown => {
        const path = join(libraryDir, file);
        return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined;
    };
    return (read(ELEMENT_IDS_FILE) as { library?: { release?: string } } | undefined)?.library?.release
        ?? (read(STANDARD_LIBRARY_MODEL_FILE) as { release?: string } | undefined)?.release;
}

/** The files `dir` holds, recursively, as paths relative to `dir`. */
function filesUnder(dir: string): string[] {
    return readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry: Dirent) => entry.isFile())
        .map((entry: Dirent) => join(entry.parentPath, entry.name).slice(dir.length + 1));
}

/** The SHA-256 of each file under `dir`, keyed by its path relative to `dir`. */
function hashesUnder(dir: string): Map<string, string> {
    return new Map(filesUnder(dir).map(file => [file, createHash('sha256').update(readFileSync(join(dir, file))).digest('hex')]));
}

/** Throws unless `copyDir` holds exactly the files of `sourceDir`, with the same content. */
function verifyCopy(copyDir: string, sourceDir: string): void {
    const expected = hashesUnder(sourceDir);
    const actual = hashesUnder(copyDir);
    for (const [file, hash] of expected) {
        if (actual.get(file) !== hash) throw new Error(`the copy differs from its source: ${file} is ${actual.has(file) ? 'not the same' : 'missing'}`);
    }
    for (const file of actual.keys()) {
        if (!expected.has(file)) throw new Error(`the copy differs from its source: ${file} is not in the source`);
    }
}

/** Copy every entry of `fromDir` into `toDir`, replacing what is there. */
function copyEntries(fromDir: string, toDir: string): void {
    for (const name of readdirSync(fromDir)) cpSync(join(fromDir, name), join(toDir, name), { recursive: true, force: true });
}

/**
 * Copy the files of `backupDir` back into `libraryDir`, those that are not there yet or differ. A file that is already
 * the same is left alone: replacing it can fail (a read-only directory, a locked file) although nothing is wrong with it.
 */
function restoreFiles(backupDir: string, libraryDir: string): void {
    const present = hashesUnder(libraryDir);
    for (const [file, hash] of hashesUnder(backupDir)) {
        if (present.get(file) === hash) continue;
        mkdirSync(dirname(join(libraryDir, file)), { recursive: true });
        cpSync(join(backupDir, file), join(libraryDir, file), { force: true });
    }
    // The empty directories of the backup are not files: bring them back too.
    for (const entry of readdirSync(backupDir, { recursive: true, withFileTypes: true }) as Dirent[]) {
        if (entry.isDirectory()) mkdirSync(join(libraryDir, join(entry.parentPath, entry.name).slice(backupDir.length + 1)), { recursive: true });
    }
}

/**
 * Replace the entries of `libraryDir` by a copy of those of `preparedDir`, with the old ones saved in `backupDir` meanwhile.
 *
 * 1. The old entries are copied to `backupDir` and the copy is verified. If that fails, `libraryDir` has not been changed.
 * 2. The entries of `libraryDir` are deleted.
 * 3. The prepared entries are copied into `libraryDir`, and `verifyCopy` checks the result file by file (SHA-256).
 *
 * If step 2 or 3 fails (a read-only or locked file, for example), `libraryDir` is emptied of whatever is left of
 * the new library (when step 3 had started), the old files are copied back from `backupDir` where they are missing
 * or differ (`restoreFiles`) and verified, and the error is rethrown.
 * `backupDir` is left as it is, for the caller to keep when this throws.
 */
function install(libraryDir: string, preparedDir: string, backupDir: string): void {
    copyEntries(libraryDir, backupDir);
    verifyCopy(backupDir, libraryDir);
    let installing = false;
    try {
        for (const name of readdirSync(libraryDir)) rmSync(join(libraryDir, name), { recursive: true, force: true });
        installing = true;
        copyEntries(preparedDir, libraryDir);
        verifyCopy(libraryDir, preparedDir);
    } catch (error) {
        try {
            // Not yet installing: the old entries that are left are the originals; only what is missing or differs is copied back.
            if (installing) for (const name of readdirSync(libraryDir)) rmSync(join(libraryDir, name), { recursive: true, force: true });
            restoreFiles(backupDir, libraryDir);
            verifyCopy(libraryDir, backupDir);
        } catch (restoreError) {
            throw new Error(`installing the library failed (${String(error)}) and so did restoring the previous one (${String(restoreError)}); it is in ${backupDir}`);
        }
        throw error;
    }
}

/**
 * Install the release `release` in `libraryDir`: everything in `stagedDir` (a `sysml.library/` of the
 * release) and the element ID list. Whatever else `libraryDir` holds is removed.
 *
 * Nothing is installed before the release is complete: a copy of `stagedDir` is made in a new
 * directory in `workDir` (the cache, on the same file system as `libraryDir`), and `prepare` runs on
 * it, writing the element ID list (which records `release`) and throwing when that cannot be done. If it
 * throws, `libraryDir` has not been touched. Only then is the copy installed and verified, see `install`.
 */
export function replaceLibrary(libraryDir: string, stagedDir: string, release: string, workDir: string, prepare: (preparedDir: string) => void = () => {}): void {
    if (!isReleaseTag(release)) throw new Error(`'${release}' is not a release tag (YYYY-MM or YYYY-MM.N)`);
    if (!filesUnder(stagedDir).some(file => MODEL_FILE.test(file))) throw new Error(`release ${release} has no .sysml or .kerml library files`);
    mkdirSync(workDir, { recursive: true });
    const prepared = mkdtempSync(join(workDir, 'prepared-'));
    for (const name of readdirSync(stagedDir)) {
        cpSync(join(stagedDir, name), join(prepared, name), { recursive: true });
    }
    prepare(prepared);
    const backup = mkdtempSync(join(workDir, `${BACKUP_PREFIX}-`));
    install(libraryDir, prepared, backup);
    rmSync(prepared, { recursive: true, force: true });
    rmSync(backup, { recursive: true, force: true });
}

/**
 * Run `work` with `cacheDir` as an empty cache, and clean up after it (steps 2 and 8 of the update).
 *
 * It refuses to start while the cache holds the backup of an update that failed, so that backup is
 * never emptied by the next run; otherwise it empties the cache first. If `work` throws, the whole
 * cache stays (the backup, the prepared copy and the download included) and the error is rethrown. If it
 * works, the cache is removed, unless `keepCache`.
 */
export async function withCache(cacheDir: string, keepCache: boolean, work: () => void | Promise<void>): Promise<void> {
    if (existsSync(cacheDir) && readdirSync(cacheDir).some(name => name.startsWith(`${BACKUP_PREFIX}-`))) {
        throw new Error(`${cacheDir} holds the backup of the library of an update that failed; restore from it if sysml.library/ is incomplete, then remove ${cacheDir} and run the update again`);
    }
    rmSync(cacheDir, { recursive: true, force: true });
    try {
        await work();
    } catch (error) {
        console.error(`The update failed; ${cacheDir} is kept, with the downloaded release and, if one was made, the backup of the library.`);
        throw error;
    }
    if (!keepCache) rmSync(cacheDir, { recursive: true, force: true });
}

/**
 * Download release `release` into `cacheDir`: its `sysml.library/` is `library` and its `sysml.library.xmi/`
 * `xmi`, in `<cacheDir>/<release>/files/`. Only those two are unpacked.
 */
export async function downloadRelease(release: string, cacheDir: string): Promise<{ library: string; xmi: string }> {
    const dir = join(cacheDir, release);
    const files = join(dir, 'files');
    const result = { library: join(files, 'sysml.library'), xmi: join(files, 'sysml.library.xmi') };
    const response = await fetch(`https://github.com/${LIBRARY_REPO}/archive/refs/tags/${release}.tar.gz`);
    if (!response.ok) throw new Error(`could not download release ${release} of ${LIBRARY_REPO}: HTTP ${response.status}`);
    mkdirSync(files, { recursive: true });
    try {
        const archive = join(dir, 'release.tar.gz');
        writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
        const unpacked = spawnSync('tar', ['xzf', archive, '-C', files, '--strip-components=1', '--wildcards', '*/sysml.library/*', '*/sysml.library.xmi/*'], { encoding: 'utf8' });
        if (unpacked.status !== 0) throw new Error(`could not unpack release ${release}: ${unpacked.stderr}`);
        rmSync(archive);
    } catch (error) {
        rmSync(dir, { recursive: true, force: true });
        throw error;
    }
    return result;
}
