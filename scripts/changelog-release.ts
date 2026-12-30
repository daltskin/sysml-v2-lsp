#!/usr/bin/env npx tsx
/**
 * Prepare the version that takes a new standard library release.
 *
 * Turns the `[Unreleased]` section of `CHANGELOG.md` into the next minor version's, with a `Changed`
 * entry that names the library release, and adds a new empty `[Unreleased]` section above it.
 * Prints the version; the workflow sets it in `package.json`. Used by the library watcher workflow.
 *
 * Usage:
 *   npx tsx scripts/changelog-release.ts <release> <previous release>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The minor version after `version` (`0.49.0` gives `0.50.0`). */
export function nextMinor(version: string): string {
    const match = /^(\d+)\.(\d+)\.\d+$/.exec(version);
    if (!match) throw new Error(`'${version}' is not a version (MAJOR.MINOR.PATCH)`);
    return `${match[1]}.${Number(match[2]) + 1}.0`;
}

/** The changelog entry for the library release. */
export function libraryEntry(release: string, previous: string | undefined): string {
    return `- The standard library is that of SysML v2 release ${release}${previous ? `; it was ${previous}` : ''}.`;
}

/**
 * `changelog` with its `[Unreleased]` section as the section of `version`, a `Changed` entry for the
 * library release added to it, and a new empty `[Unreleased]` section above it.
 */
export function stampChangelog(changelog: string, version: string, release: string, previous: string | undefined): string {
    const heading = /^## \[Unreleased\][ \t]*\r?\n/m.exec(changelog);
    if (!heading) throw new Error('CHANGELOG.md has no [Unreleased] section');
    const start = heading.index + heading[0].length;
    const next = /^## \[/m.exec(changelog.slice(start));
    const end = next ? start + next.index : changelog.length;
    const entry = libraryEntry(release, previous);
    let body = changelog.slice(start, end).replace(/^\s+/, '').replace(/\s+$/, '');
    const changed = /^### Changed[ \t]*$/m.exec(body);
    if (changed) {
        const after = body.slice(changed.index + changed[0].length);
        const following = /^### /m.exec(after);
        const sectionEnd = changed.index + changed[0].length + (following ? following.index : after.length);
        const section = body.slice(0, sectionEnd).replace(/\s+$/, '');
        body = `${section}\n${entry}${following ? `\n\n${body.slice(sectionEnd)}` : ''}`;
    } else {
        const fixed = /^### Fixed[ \t]*$/m.exec(body);
        const block = `### Changed\n\n${entry}`;
        body = fixed ? `${body.slice(0, fixed.index)}${block}\n\n${body.slice(fixed.index)}` : body ? `${body}\n\n${block}` : block;
    }
    return `${changelog.slice(0, heading.index)}## [Unreleased]\n\n## [${version}]\n\n${body}\n\n${changelog.slice(end)}`.replace(/\n+$/, '\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
    const [release, previous] = process.argv.slice(2);
    if (!release) {
        console.error('usage: changelog-release.ts <release> <previous release>');
        process.exit(1);
    }
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const packageFile = join(root, 'package.json');
    const version = nextMinor((JSON.parse(readFileSync(packageFile, 'utf8')) as { version: string }).version);
    writeFileSync(join(root, 'CHANGELOG.md'), stampChangelog(readFileSync(join(root, 'CHANGELOG.md'), 'utf8'), version, release, previous || undefined));
    console.log(version);
}
