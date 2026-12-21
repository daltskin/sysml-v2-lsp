import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    ELEMENT_IDS_FILE, compareReleases, isReleaseTag, latestRelease, newerRelease, recordedRelease, replaceLibrary,
} from '../../scripts/libraryRelease.js';

describe('library release tags', () => {
    it('takes YYYY-MM and YYYY-MM.N as releases and ignores other tags', () => {
        for (const tag of ['2026-09', '2026-09.1', '2026-10', '2025-12.12']) expect(isReleaseTag(tag), tag).toBe(true);
        for (const tag of ['master', 'v2026-09', '2026-13', '2026-00', '2026-09.0', '2026-9', '2026-09.1.1', '2026-09-rc1', '']) {
            expect(isReleaseTag(tag), tag).toBe(false);
        }
    });

    it('orders releases by version', () => {
        expect(compareReleases('2026-09.1', '2026-09')).toBeGreaterThan(0);
        expect(compareReleases('2026-09.1', '2026-10')).toBeLessThan(0);
        expect(compareReleases('2026-09.2', '2026-09.10')).toBeLessThan(0);
        expect(compareReleases('2025-12', '2026-01')).toBeLessThan(0);
        expect(compareReleases('2026-10', '2026-10')).toBe(0);
    });

    it('takes the latest release and fails without one', () => {
        expect(latestRelease(['2026-09', 'master', '2026-10', '2026-09.1', 'v1'])).toBe('2026-10');
        expect(() => latestRelease(['master', 'v1'])).toThrow(/no release tag/);
        expect(() => latestRelease([])).toThrow(/no release tag/);
    });

    it('never moves to an older release', () => {
        expect(newerRelease('2026-10', '2026-09.1')).toBe('2026-10');
        expect(newerRelease('2026-10', undefined)).toBe('2026-10');
        expect(newerRelease('2026-10', '2026-10')).toBeUndefined();
        expect(newerRelease('2026-09.1', '2026-10')).toBeUndefined();
    });
});

describe('replacing the library copy', () => {
    let root: string;
    let library: string;
    let staged: string;
    let work: string;

    const write = (file: string, text: string) => {
        mkdirSync(join(file, '..'), { recursive: true });
        writeFileSync(file, text);
    };

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'library-release-test-'));
        library = join(root, 'sysml.library');
        staged = join(root, 'staged');
        work = join(root, '.sysml-library-cache');
        write(join(library, 'Kernel Libraries', 'A.kerml'), 'old A');
        write(join(library, 'Kernel Libraries', 'Gone.kerml'), 'old gone');
        write(join(library, ELEMENT_IDS_FILE), '{"library":{"release":"2026-09"}}');
        write(join(library, '.gitignore'), '/bin/');
        write(join(staged, '.gitignore'), '/new/');
        write(join(staged, 'Kernel Libraries', 'A.kerml'), 'new A');
        write(join(staged, 'Systems Library', 'B.sysml'), 'new B');
    });

    afterEach(() => rmSync(root, { recursive: true, force: true }));

    it('replaces the whole library, its .gitignore included; the element IDs the prepare step writes record the release', () => {
        replaceLibrary(library, staged, '2026-10', work, prepared => write(join(prepared, ELEMENT_IDS_FILE), '{"library":{"release":"2026-10"}}'));
        expect(readFileSync(join(library, 'Kernel Libraries', 'A.kerml'), 'utf8')).toBe('new A');
        expect(readFileSync(join(library, 'Systems Library', 'B.sysml'), 'utf8')).toBe('new B');
        expect(existsSync(join(library, 'Kernel Libraries', 'Gone.kerml'))).toBe(false);
        expect(recordedRelease(library)).toBe('2026-10');
        expect(readFileSync(join(library, '.gitignore'), 'utf8')).toBe('/new/');
    });

    it('fails for a branch name or another tag, changing nothing', () => {
        for (const tag of ['master', 'v1.0', '2026-9']) {
            expect(() => replaceLibrary(library, staged, tag, work)).toThrow(/not a release tag/);
        }
        expect(readFileSync(join(library, 'Kernel Libraries', 'A.kerml'), 'utf8')).toBe('old A');
        expect(recordedRelease(library)).toBe('2026-09');
    });

    it('fails for a release without library files, changing nothing', () => {
        rmSync(staged, { recursive: true });
        write(join(staged, 'README.md'), 'nothing');
        expect(() => replaceLibrary(library, staged, '2026-10', work)).toThrow(/no .sysml or .kerml/);
        expect(readFileSync(join(library, 'Kernel Libraries', 'A.kerml'), 'utf8')).toBe('old A');
    });

    it('installs nothing, the recorded release included, when the preparation fails', () => {
        write(join(staged, 'NEW.md'), 'new root file');
        expect(() => replaceLibrary(library, staged, '2026-10', work, prepared => {
            write(join(prepared, ELEMENT_IDS_FILE), 'half written');
            throw new Error('extraction failed');
        })).toThrow('extraction failed');
        expect(readFileSync(join(library, 'Kernel Libraries', 'A.kerml'), 'utf8')).toBe('old A');
        expect(readFileSync(join(library, 'Kernel Libraries', 'Gone.kerml'), 'utf8')).toBe('old gone');
        expect(existsSync(join(library, 'Systems Library'))).toBe(false);
        expect(recordedRelease(library)).toBe('2026-09');
        expect(readFileSync(join(library, '.gitignore'), 'utf8')).toBe('/bin/');
        expect(existsSync(join(library, 'NEW.md'))).toBe(false);
        expect(readdirSync(root).sort()).toEqual(['.sysml-library-cache', 'staged', 'sysml.library']);
        expect(readdirSync(work)).toEqual([]);
    });

    it('installs what the release has, whatever its folders are called, and removes the rest', () => {
        write(join(library, 'Old Folder', 'Old.sysml'), 'old');
        write(join(library, '.project'), 'old project');
        write(join(staged, 'New Folder', 'N.sysml'), 'new N');
        write(join(staged, '.project'), 'new project');
        replaceLibrary(library, staged, '2026-10', work);
        expect(readdirSync(library).sort()).toEqual(['.gitignore', '.project', 'Kernel Libraries', 'New Folder', 'Systems Library']);
        expect(readFileSync(join(library, 'New Folder', 'N.sysml'), 'utf8')).toBe('new N');
        expect(readFileSync(join(library, '.project'), 'utf8')).toBe('new project');
        expect(readFileSync(join(library, '.gitignore'), 'utf8')).toBe('/new/');
    });
});
