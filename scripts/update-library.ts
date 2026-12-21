#!/usr/bin/env npx tsx
/**
 * Update the SysML v2 standard library copy in `sysml.library/` to a release.
 *
 * Replaces the copy with the `sysml.library/` of a release tag of `Systems-Modeling/SysML-v2-Release`,
 * records the tag, and extracts the element IDs of the new library (`.element-ids.json`) from the
 * release's XMI files. Called by
 * `make update-library`, which then regenerates the DFA snapshots. A failed download, a tag that is
 * not a release or a failed extraction leaves the copy as it was. The release is downloaded and
 * prepared in `.sysml-library-cache/`, which is emptied before the run and, unless `--keep-cache` is
 * given, after a run that worked. After a failure it is kept, the backup of the library included, and
 * the next run refuses to start until it is removed.
 *
 * Usage:
 *   npx tsx scripts/update-library.ts [<release>] [--keep-cache]
 *                                                     the release to take (default: the latest); with
 *                                                     --keep-cache, the downloaded release stays in the cache
 *   npx tsx scripts/update-library.ts --latest        print the latest release tag
 *   npx tsx scripts/update-library.ts --recorded      print the release tag the copy comes from
 *   npx tsx scripts/update-library.ts --newer         print the latest release tag if it is newer than the recorded one
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeLibraryElementIds } from './libraryElementIds.js';
import { BACKUP_PREFIX, LIBRARY_REPO, isReleaseTag, latestRelease, newerRelease, recordedRelease, replaceLibrary } from './libraryRelease.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const libraryDir = join(root, 'sysml.library');
/** Where the release is downloaded and prepared (git-ignored). */
const cacheDir = join(root, '.sysml-library-cache');
/** The names of all tags of the release repository. */
async function fetchTags(): Promise<string[]> {
    const headers: Record<string, string> = { Accept: 'application/vnd.github+json' };
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const tags: string[] = [];
    for (let page = 1; ; page++) {
        const response = await fetch(`https://api.github.com/repos/${LIBRARY_REPO}/tags?per_page=100&page=${page}`, { headers });
        if (!response.ok) throw new Error(`could not list the tags of ${LIBRARY_REPO}: HTTP ${response.status}`);
        const names = ((await response.json()) as { name: string }[]).map(tag => tag.name);
        tags.push(...names);
        if (names.length < 100) return tags;
    }
}

/**
 * Download release `release` into the (empty) cache directory: its `sysml.library/` is `library` and its
 * `sysml.library.xmi/` `xmi`.
 */
async function downloadRelease(release: string): Promise<{ library: string; xmi: string }> {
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

/** Replace the copy by release `release` (the latest when undefined) and extract its element IDs. */
async function update(release: string | undefined, keepCache: boolean): Promise<void> {
    const tag = release ?? latestRelease(await fetchTags());
    if (!isReleaseTag(tag)) throw new Error(`'${tag}' is not a release of ${LIBRARY_REPO} (YYYY-MM or YYYY-MM.N): a branch or another tag is not taken`);
    const before = recordedRelease(libraryDir);
    if (existsSync(cacheDir) && readdirSync(cacheDir).some(name => name.startsWith(`${BACKUP_PREFIX}-`))) {
        throw new Error(`${cacheDir} holds the backup of the library of an update that failed; restore from it if sysml.library/ is incomplete, then remove ${cacheDir} and run the update again`);
    }
    rmSync(cacheDir, { recursive: true, force: true });
    try {
        const downloaded = await downloadRelease(tag);
        replaceLibrary(libraryDir, downloaded.library, tag, cacheDir, prepared => {
            console.log(`Extracted the IDs of ${writeLibraryElementIds(downloaded.xmi, prepared, tag)} library elements.`);
        });
    } catch (error) {
        console.error(`The update failed; ${cacheDir} is kept, with the downloaded release and, if one was made, the backup of the library.`);
        throw error;
    }
    if (!keepCache) rmSync(cacheDir, { recursive: true, force: true });
    console.log(`The standard library is that of SysML v2 release ${tag}${before ? `; it was ${before}` : ''}.`);
}

async function main(): Promise<void> {
    const arguments_ = process.argv.slice(2);
    const keepCache = arguments_.includes('--keep-cache');
    const [argument] = arguments_.filter(argument => argument !== '--keep-cache');
    if (argument === '--latest') console.log(latestRelease(await fetchTags()));
    else if (argument === '--recorded') console.log(recordedRelease(libraryDir) ?? '');
    else if (argument === '--newer') console.log(newerRelease(latestRelease(await fetchTags()), recordedRelease(libraryDir)) ?? '');
    else await update(argument || undefined, keepCache);
}

main().catch((error: Error) => {
    console.error(`Error: ${error.message}`);
    process.exit(1);
});
