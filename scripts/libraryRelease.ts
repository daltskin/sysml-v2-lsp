/**
 * Release handling of the SysML v2 standard library copy in `sysml.library/`.
 *
 * The copy comes from a release tag of `Systems-Modeling/SysML-v2-Release`, never from a branch;
 * `library.release` in `sysml.library/.element-ids.json` records which one. Only a monthly release or one of its updates is a
 * release tag: `YYYY-MM` or `YYYY-MM.N`. Used by `update-library.ts`.
 */
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const LIBRARY_REPO = 'Systems-Modeling/SysML-v2-Release';
/** The model files of the library. */
const MODEL_FILE = /\.(sysml|kerml)$/;
/** The subdirectories of the library directory a release replaces. */
const RELEASE_DIRS = ['Domain Libraries', 'Kernel Libraries', 'Systems Library'];
/** The file of the element IDs of the library, in the library directory; it records the release the copy comes from. */
export const ELEMENT_IDS_FILE = '.element-ids.json';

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

/** The latest release among `tags`, ignoring every tag that is not a release tag; throws when there is none. */
export function latestRelease(tags: readonly string[]): string {
    const releases = tags.filter(isReleaseTag).sort(compareReleases);
    if (releases.length === 0) throw new Error(`no release tag (YYYY-MM or YYYY-MM.N) among ${tags.length} tags of ${LIBRARY_REPO}`);
    return releases[releases.length - 1];
}

/** `latest` when it is newer than `recorded` (or nothing is recorded), else undefined: never an older release. */
export function newerRelease(latest: string, recorded: string | undefined): string | undefined {
    return recorded === undefined || compareReleases(latest, recorded) > 0 ? latest : undefined;
}

/** The release recorded in `libraryDir`; undefined when none is. */
export function recordedRelease(libraryDir: string): string | undefined {
    const file = join(libraryDir, ELEMENT_IDS_FILE);
    return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as { library: { release: string } }).library.release : undefined;
}

/** The files `dir` holds, recursively, as paths relative to `dir`. */
function filesUnder(dir: string): string[] {
    return readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => join(entry.parentPath, entry.name).slice(dir.length + 1));
}

/**
 * Replace the release directories of `libraryDir` by those of `stagedDir` (a `sysml.library/` of a
 * release), then run `afterwards` on the new copy, which writes the element IDs, and with them records
 * `release`. If anything fails, the copy and its element IDs are what they were before.
 */
export function replaceLibrary(libraryDir: string, stagedDir: string, release: string, afterwards: () => void = () => {}): void {
    if (!isReleaseTag(release)) throw new Error(`'${release}' is not a release tag (YYYY-MM or YYYY-MM.N)`);
    if (!filesUnder(stagedDir).some(file => MODEL_FILE.test(file))) throw new Error(`release ${release} has no .sysml or .kerml library files`);
    const backup = mkdtempSync(join(tmpdir(), 'sysml-library-backup-'));
    const owned = [...RELEASE_DIRS, ELEMENT_IDS_FILE];
    const kept = owned.filter(name => existsSync(join(libraryDir, name)));
    for (const name of kept) cpSync(join(libraryDir, name), join(backup, name), { recursive: true });
    try {
        for (const name of RELEASE_DIRS) rmSync(join(libraryDir, name), { recursive: true, force: true });
        for (const name of readdirSync(stagedDir)) cpSync(join(stagedDir, name), join(libraryDir, name), { recursive: true });
        afterwards();
    } catch (error) {
        for (const name of owned) rmSync(join(libraryDir, name), { recursive: true, force: true });
        for (const name of kept) renameSync(join(backup, name), join(libraryDir, name));
        throw error;
    } finally {
        rmSync(backup, { recursive: true, force: true });
    }
}
