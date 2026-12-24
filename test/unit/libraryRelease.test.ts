import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    BACKUP_PREFIX, ELEMENT_IDS_FILE, compareReleases, isReleaseTag, latestRelease, newerRelease, recordedRelease, replaceLibrary,
} from '../../scripts/libraryRelease.js';

const failing = vi.hoisted(() => ({
    remove: undefined as ((path: string) => boolean) | undefined,
    copy: undefined as ((to: string) => 'fail' | 'truncate' | undefined) | undefined,
}));
vi.mock('node:fs', async importOriginal => {
    const actual = await importOriginal<typeof import('node:fs')>();
    const eperm = (what: string) => Object.assign(new Error(`EPERM: operation not permitted, ${what}`), { code: 'EPERM' });
    return {
        ...actual,
        rmSync: (path: string, options?: import('node:fs').RmOptions) => {
            if (failing.remove?.(path)) throw eperm(`remove '${path}'`);
            actual.rmSync(path, options);
        },
        cpSync: (from: string, to: string, options?: import('node:fs').CopySyncOptions) => {
            const mode = failing.copy?.(to);
            if (mode === 'fail') throw eperm(`copy '${from}'`);
            actual.cpSync(from, to, options);
            if (mode === 'truncate') for (const file of actual.readdirSync(to, { recursive: true, withFileTypes: true })) {
                if (file.isFile()) actual.writeFileSync(join(file.parentPath, file.name), '');
            }
        },
    };
});

describe('library release tags', () => {
    it('takes YYYY-MM and YYYY-MM.N as releases and ignores other tags', () => {
        for (const tag of ['2026-09', '2026-09.1', '2026-10', '2025-12.12']) expect(isReleaseTag(tag), tag).toBe(true);
        for (const tag of ['master', 'v2026-09', '2026-13', '2026-00', '2026-09.0', '2026-9', '2026-09.1.1', '2026-09-rc1', '']) {
            expect(isReleaseTag(tag), tag).toBe(false);
        }
    });

    describe('capped library discovery CLI', () => {
        it('does not propose development tags and preserves uncapped read-only discovery', () => {
            const root = mkdtempSync(join(tmpdir(), 'library-discovery-'));
            const mock = join(root, 'fetch.cjs');
            writeFileSync(mock, `global.fetch = async url => {
                if (!String(url).startsWith('https://api.github.com/repos/Systems-Modeling/SysML-v2-Release/tags?')) throw new Error('Unexpected request');
                return { ok: true, json: async () => ['2026-04', '2026-10'].map(name => ({ name })) };
            };`);
            const script = fileURLToPath(new URL('../../scripts/update-library.ts', import.meta.url));
            const tsx = pathToFileURL(createRequire(import.meta.url).resolve('tsx')).href;
            const run = (...args: string[]) => spawnSync(process.execPath, ['--require', mock, '--import', tsx, script, ...args], { encoding: 'utf8' });
            try {
                const capped = run('--newer', '--through', '2026-04');
                expect(capped.status, capped.stderr).toBe(0);
                expect(capped.stdout.trim()).toBe('');
                const uncapped = run('--newer');
                expect(uncapped.status, uncapped.stderr).toBe(0);
                expect(uncapped.stdout.trim()).toBe('2026-10');
                const latest = run('--latest', '--through', '2026-04');
                expect(latest.status, latest.stderr).toBe(0);
                expect(latest.stdout.trim()).toBe('2026-04');
                for (const args of [['--newer', '--through'], ['--newer', '--through', 'master'], ['--recorded', '--through', '2026-04']]) {
                    const invalid = run(...args);
                    expect(invalid.status).toBe(1);
                    expect(invalid.stderr).toContain('--through');
                }
            } finally {
                rmSync(root, { recursive: true, force: true });
            }
        });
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

    it('limits scheduled discovery to the approved formal-compatible release', () => {
        const tags = ['2026-03', '2026-04', '2026-04.1', '2026-10', 'master'];
        expect(latestRelease(tags, '2026-04')).toBe('2026-04');
        expect(newerRelease(latestRelease(tags, '2026-04'), '2026-04')).toBeUndefined();
        expect(newerRelease(latestRelease(tags, '2026-04'), '2026-03')).toBe('2026-04');
        expect(latestRelease(tags)).toBe('2026-10');
        expect(() => latestRelease(['2026-10'], '2026-04')).toThrow(/no release tag/);
        expect(() => latestRelease(tags, 'master')).toThrow(/not a release tag/);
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

    afterEach(() => {
        failing.remove = undefined;
        failing.copy = undefined;
        rmSync(root, { recursive: true, force: true });
    });

    it('replaces the whole library, its .gitignore included; the element IDs the prepare step writes record the release', () => {
        replaceLibrary(library, staged, '2026-10', work, prepared => write(join(prepared, ELEMENT_IDS_FILE), '{"library":{"release":"2026-10"}}'));
        expect(readFileSync(join(library, 'Kernel Libraries', 'A.kerml'), 'utf8')).toBe('new A');
        expect(readFileSync(join(library, 'Systems Library', 'B.sysml'), 'utf8')).toBe('new B');
        expect(existsSync(join(library, 'Kernel Libraries', 'Gone.kerml'))).toBe(false);
        expect(recordedRelease(library)).toBe('2026-10');
        expect(readFileSync(join(library, '.gitignore'), 'utf8')).toBe('/new/');
        expect(readdirSync(work)).toEqual([]); // nothing of the update is left in the cache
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
        expect(readdirSync(work).map(name => name.replace(/-.*/, ''))).toEqual(['prepared']); // kept, for inspection; no backup was made
    });

    const expectPreviousLibrary = (backupComplete = true) => {
        expect(readdirSync(library).sort()).toEqual(['.element-ids.json', '.gitignore', 'Kernel Libraries']);
        expect(readFileSync(join(library, 'Kernel Libraries', 'A.kerml'), 'utf8')).toBe('old A');
        expect(readFileSync(join(library, 'Kernel Libraries', 'Gone.kerml'), 'utf8')).toBe('old gone');
        expect(readFileSync(join(library, '.gitignore'), 'utf8')).toBe('/bin/');
        expect(recordedRelease(library)).toBe('2026-09');
        const backups = readdirSync(work).filter(name => name.startsWith(`${BACKUP_PREFIX}-`));
        expect(backups).toHaveLength(1); // kept for inspection
        if (backupComplete) expect(readFileSync(join(work, backups[0], 'Kernel Libraries', 'A.kerml'), 'utf8')).toBe('old A');
    };

    const inLibrary = (path: string) => path.startsWith(library + sep);

    it('restores the previous library when copying the new one fails midway', () => {
        failing.copy = to => to.endsWith(join('sysml.library', 'Systems Library')) ? 'fail' : undefined;
        expect(() => replaceLibrary(library, staged, '2026-10', work, prepared => write(join(prepared, ELEMENT_IDS_FILE), '{"library":{"release":"2026-10"}}'))).toThrow(/EPERM/);
        expectPreviousLibrary();
    });

    it('restores the previous library when the copy differs from the release', () => {
        failing.copy = to => to.endsWith(join('sysml.library', 'Systems Library')) ? 'truncate' : undefined;
        expect(() => replaceLibrary(library, staged, '2026-10', work)).toThrow(/differs from its source: Systems Library.B.sysml is not the same/);
        expectPreviousLibrary();
    });

    it('restores the previous library when emptying it fails after some entries are deleted', () => {
        mkdirSync(join(library, 'Kernel Libraries', 'EmptyDir'));
        const last = readdirSync(library).at(-1)!;
        failing.remove = path => inLibrary(path) && path.endsWith(last);
        expect(() => replaceLibrary(library, staged, '2026-10', work)).toThrow(/EPERM/);
        expectPreviousLibrary();
        expect(existsSync(join(library, 'Kernel Libraries', 'EmptyDir'))).toBe(true);
    });

    it('reports the original error, not a failed restore, when nothing in the library can be deleted or replaced', () => {
        failing.remove = inLibrary;
        failing.copy = to => inLibrary(to) ? 'fail' : undefined; // a file that is already the same is not copied back
        expect(() => replaceLibrary(library, staged, '2026-10', work)).toThrow(/^EPERM: .*remove/);
        expectPreviousLibrary();
    });

    it('leaves the library as it is when the backup cannot be made', () => {
        failing.copy = to => to.includes('previous-') ? 'fail' : undefined;
        expect(() => replaceLibrary(library, staged, '2026-10', work)).toThrow(/EPERM/);
        expectPreviousLibrary(false);
    });

    it('reports it when restoring the previous library fails too', () => {
        failing.copy = to => inLibrary(to) ? 'fail' : undefined;
        expect(() => replaceLibrary(library, staged, '2026-10', work)).toThrow(/so did restoring the previous one.*previous-/);
        const [backup] = readdirSync(work).filter(name => name.startsWith(`${BACKUP_PREFIX}-`));
        expect(readFileSync(join(work, backup, 'Kernel Libraries', 'A.kerml'), 'utf8')).toBe('old A'); // the old library is kept there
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
