/**
 * Tests for `ElementLookupProvider.elementLookup` (`sysml/elementLookup`).
 *
 * Uses dynamic imports so vscode-languageserver and
 * vscode-languageserver-textdocument resolve from server/node_modules.
 */
import { describe, expect, it, vi } from 'vitest';
import type { SysMLElementLookupResult } from '../../server/src/model/elementLookupTypes.js';

describe('ElementLookupProvider', () => {

    it('reflects live LSP edits before debounced validation runs', async () => {
        const { build } = await import('esbuild');
        const { spawn } = await import('node:child_process');
        const { mkdtemp, rm } = await import('node:fs/promises');
        const { tmpdir } = await import('node:os');
        const { join } = await import('node:path');
        const { createMessageConnection, StreamMessageReader, StreamMessageWriter } = await import('vscode-languageserver/node');
        const directory = await mkdtemp(join(tmpdir(), 'sysml-lookup-'));

        try {
            await build({
                entryPoints: {
                    server: 'server/src/server.ts',
                    parseWorker: 'server/src/parser/parseWorker.ts',
                },
                bundle: true,
                platform: 'node',
                format: 'cjs',
                outdir: directory,
                logLevel: 'silent',
            });
            const child = spawn(process.execPath, [join(directory, 'server.js'), '--stdio'], {
                stdio: ['pipe', 'pipe', 'pipe'],
            });
            const exited = new Promise<void>(resolve => child.once('exit', () => resolve()));
            const connection = createMessageConnection(
                new StreamMessageReader(child.stdout),
                new StreamMessageWriter(child.stdin),
            );
            child.stderr.resume();
            connection.onClose(() => connection.dispose());
            connection.listen();
            const deadline = setTimeout(() => child.kill(), 20000);

            try {
                await connection.sendRequest('initialize', { processId: null, rootUri: null, capabilities: {} });
                await connection.sendNotification('initialized', {});
                const uri = 'untitled:live-lookup.sysml';
                await connection.sendNotification('textDocument/didOpen', {
                    textDocument: { uri, languageId: 'sysml', version: 1, text: 'part def Before;' },
                });
                const params = { queries: [{ name: 'Before' }, { name: 'After' }] };
                const initial = await connection.sendRequest<SysMLElementLookupResult>('sysml/elementLookup', params);
                expect(initial.results.Before).toHaveLength(1);

                await connection.sendNotification('textDocument/didChange', {
                    textDocument: { uri, version: 2 },
                    contentChanges: [{ text: 'part def After;' }],
                });
                const renamed = await connection.sendRequest<SysMLElementLookupResult>('sysml/elementLookup', params);
                expect(renamed.indexingComplete).toBe(true);
                expect(renamed.results.Before).toEqual([]);
                expect(renamed.results.After).toHaveLength(1);

                await connection.sendNotification('textDocument/didChange', {
                    textDocument: { uri, version: 3 },
                    contentChanges: [{
                        range: { start: { line: 0, character: 0 }, end: { line: 0, character: 15 } },
                        text: '',
                    }],
                });
                const removed = await connection.sendRequest<SysMLElementLookupResult>('sysml/elementLookup', params);
                expect(removed.results.Before).toEqual([]);
                expect(removed.results.After).toEqual([]);
            } finally {
                clearTimeout(deadline);
                connection.dispose();
                child.kill();
                await exited;
            }
        } finally {
            await rm(directory, { recursive: true, force: true });
        }
    });

    it.each(['package', 'part def', 'part'])('does not assign a child alias to an unaliased %s', async (kind) => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
        const uri = 'test://parent.sysml';
        const dm = await setupMulti([{
            uri,
            text: `${kind} Parent { part <childAlias> child; }`,
        }]);
        expect(dm.get(uri)?.errors).toEqual([]);
        const provider = new ElementLookupProvider(dm);
        const { results } = provider.elementLookup({ queries: [
            { name: 'childAlias', kind: 'shortName' },
            { name: 'Parent' },
        ] });
        expect(results.childAlias.map(match => match.qualifiedName)).toEqual(['Parent::child']);
        expect(results.Parent[0].shortName).toBeUndefined();
    });

    /** Helper: Create a TextDocument from raw SysML text */
    async function makeDoc(text: string, uri = 'test://test.sysml', version = 1) {
        const { TextDocument } = await import('vscode-languageserver-textdocument');
        return TextDocument.create(uri, 'sysml', version, text);
    }

    /** Helper: Parse multiple texts into the same DocumentManager, mirroring a multi-file workspace */
    async function setupMulti(entries: { text: string; uri: string }[]) {
        const { DocumentManager } = await import('../../server/src/documentManager.js');
        const dm = new DocumentManager();
        for (const { text, uri } of entries) {
            const doc = await makeDoc(text, uri);
            dm.parse(doc);
        }
        return dm;
    }

    it('reports a null qualified name, and the symbol ID, for a member of an anonymous element', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
        const text = `
package Demo {
    part a { port p; }
    part b { port p; }
    connect a.p to b.p { attribute flowRate; }
}`;
        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const { results } = new ElementLookupProvider(dm).elementLookup({ queries: [{ name: 'flowRate' }, { name: 'a' }] });
        expect(results.flowRate.map(m => [m.qualifiedName, typeof m.symbolId])).toEqual([[null, 'string']]);
        expect(results.a.map(m => m.qualifiedName)).toEqual(['Demo::a']);
    });

    it('finds a member of an anonymous element within the scope of its nearest named owner', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
        const text = `
package Demo {
    part def Engine;
    part car {
        part : Engine {
            part : Engine { attribute rpm; }
        }
    }
}
package Other;`;
        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);
        // rpm is two anonymous levels below car: placed by car, its nearest owner with a qualified name.
        for (const scope of ['Demo', 'Demo::car']) {
            const { results } = provider.elementLookup({ queries: [{ name: 'rpm', scope }] });
            expect(results.rpm.map(m => m.qualifiedName)).toEqual([null]);
        }
        const { results } = provider.elementLookup({ queries: [{ name: 'rpm', scope: 'Other' }] });
        expect(results.rpm).toEqual([]);
    });

    it('returns an empty array for a name that does not exist', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def Wheel;`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'Engine' }] });

        expect(results).toEqual({ Engine: [] });
    });

    it.each([
        { name: 'P', kind: 'name' as const },
        { name: 'Root::P', kind: 'qualifiedName' as const },
        { name: 'P', kind: 'name' as const, scope: 'Root' },
        { name: 'P', kind: 'qualifiedName' as const, scope: 'Root' },
        { name: 'pkg', kind: 'shortName' as const, scope: 'Root' },
    ])('returns one match per reopened package for $kind lookup of $name', async (query) => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
        const dm = await setupMulti([
            { uri: 'test://a.sysml', text: 'package Root { package <pkg> P { part def A; } }' },
            { uri: 'test://b.sysml', text: 'package Root { package <pkg> P { part def B; } }' },
        ]);
        const provider = new ElementLookupProvider(dm);
        const { results } = provider.elementLookup({ queries: [query, { name: 'A' }, { name: 'B' }] });

        expect(results[query.name]).toHaveLength(1);
        expect(results[query.name][0]).toMatchObject({
            qualifiedName: 'Root::P',
            type: 'package',
            uri: 'test://a.sysml',
            range: dm.getSymbolTable('test://a.sysml')!.getSymbol('Root::P')!.range,
        });
        expect(results.A.map(match => match.qualifiedName)).toEqual(['Root::P::A']);
        expect(results.B.map(match => match.qualifiedName)).toEqual(['Root::P::B']);
    });

    it('deduplicates same-file package fragments without hiding other namespaces or definition collisions', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
        const dm = await setupMulti([
            { uri: 'test://a.sysml', text: 'package P; package P; part def P; package Other { package P; }' },
            { uri: 'test://b.sysml', text: 'package P; part def P;' },
        ]);
        const provider = new ElementLookupProvider(dm);
        const { results } = provider.elementLookup({ queries: [{ name: 'P' }] });

        expect(results.P).toHaveLength(4);
        expect(results.P.filter(match => match.type === 'package').map(match => match.qualifiedName))
            .toEqual(['P', 'Other::P']);
        expect(results.P.filter(match => match.type === 'part def').map(match => match.uri))
            .toEqual(['test://a.sysml', 'test://b.sysml']);
    });

    it('keeps aliases declared only on later package fragments searchable', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
        const dm = await setupMulti([
            { uri: 'test://a.sysml', text: 'package P;' },
            { uri: 'test://b.sysml', text: 'package <pkg> P;' },
            { uri: 'test://c.sysml', text: 'package <other> P;' },
        ]);
        const provider = new ElementLookupProvider(dm);
        const { results } = provider.elementLookup({ queries: [
            { name: 'P' },
            { name: 'pkg', kind: 'shortName' },
            { name: 'other', kind: 'shortName' },
        ] });

        expect(results.P).toHaveLength(1);
        expect(results.pkg).toHaveLength(1);
        expect(results.other).toHaveLength(1);
        expect(results.pkg[0]).toMatchObject({ qualifiedName: 'P', shortName: 'pkg', uri: 'test://b.sysml' });
        expect(results.other[0]).toMatchObject({ qualifiedName: 'P', shortName: 'other', uri: 'test://c.sysml' });
    });

    it('updates the representative package fragment after an unsaved rename and deletion', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
        const dm = await setupMulti([
            { uri: 'test://a.sysml', text: 'package P;' },
            { uri: 'test://b.sysml', text: '\npackage P;' },
        ]);
        const provider = new ElementLookupProvider(dm);
        const params = { queries: [{ name: 'P' }, { name: 'Q' }] };
        expect(provider.elementLookup(params).results.P.map(match => match.uri)).toEqual(['test://a.sysml']);

        dm.parse(await makeDoc('package Q;', 'test://a.sysml', 2));
        const renamed = provider.elementLookup(params).results;
        expect(renamed.P).toHaveLength(1);
        expect(renamed.P[0]).toMatchObject({ uri: 'test://b.sysml', range: { start: { line: 1 } } });
        expect(renamed.Q.map(match => match.uri)).toEqual(['test://a.sysml']);

        dm.parse(await makeDoc('', 'test://b.sysml', 2));
        expect(provider.elementLookup(params).results.P).toEqual([]);
        dm.remove('test://a.sysml');
        expect(provider.elementLookup(params).results.Q).toEqual([]);
    });

    it('finds exactly one match for a bare name that exists once', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def Wheel;`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'Wheel' }] });

        expect(results.Wheel).toHaveLength(1);
        expect(results.Wheel[0].name).toBe('Wheel');
        expect(results.Wheel[0].shortName).toBeUndefined();
        expect(results.Wheel[0].qualifiedName).toBe('Wheel');
        expect(results.Wheel[0].type).toBe('part def');
        expect(results.Wheel[0].uri).toBe('test://a.sysml');
        // `part def Wheel;` is on line 1 (line 0 is the leading blank line in `text`).
        expect(results.Wheel[0].range.start.line).toBe(1);
        expect(typeof results.Wheel[0].range.start.character).toBe('number');
        expect(typeof results.Wheel[0].range.end.line).toBe('number');
        expect(typeof results.Wheel[0].range.end.character).toBe('number');
    });

    it('finds a match at any nesting depth, not just top-level', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
package A {
    part def Wheel;
}`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'Wheel' }] });

        expect(results.Wheel).toHaveLength(1);
        expect(results.Wheel[0].qualifiedName).toBe('A::Wheel');
    });

    it('finds every match for a bare name declared both globally and nested in a package', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def Wheel;
package A {
    part def Wheel;
}`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'Wheel' }] });

        expect(results.Wheel).toHaveLength(2);
        expect(new Set(results.Wheel.map(m => m.qualifiedName))).toEqual(new Set(['Wheel', 'A::Wheel']));
    });

    it('finds an exact match by full qualified name, distinguishing same-named elements in different packages', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const textA = `
package PkgA {
    part def Wheel;
}`;
        const textB = `
package PkgB {
    part def Wheel;
}`;

        const dm = await setupMulti([
            { uri: 'test://a.sysml', text: textA },
            { uri: 'test://b.sysml', text: textB },
        ]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'PkgA::Wheel' }] });

        expect(results['PkgA::Wheel']).toHaveLength(1);
        expect(results['PkgA::Wheel'][0].qualifiedName).toBe('PkgA::Wheel');
        expect(results['PkgA::Wheel'][0].uri).toBe('test://a.sysml');
    });

    it('returns no results for a qualified-name query when the declaration is actually global, not in that package', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `part def Wheel;`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'A::Wheel' }] });

        expect(results).toEqual({ 'A::Wheel': [] });
    });

    it('returns two separate matches for a genuine same-name collision, not a "duplicate" label', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def Wheel;`;

        const dm = await setupMulti([
            { uri: 'test://a.sysml', text },
            { uri: 'test://b.sysml', text },
        ]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'Wheel' }] });

        expect(results.Wheel).toHaveLength(2);
        expect(new Set(results.Wheel.map(m => m.uri))).toEqual(new Set(['test://a.sysml', 'test://b.sysml']));
    });

    // SysML v2 identifiers are case-sensitive -- a definition and a same-named-but-case usage
    // of it are two different, both-legal elements.
    it('is case-sensitive', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def Wheel;
part wheel : Wheel;`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'Wheel' }, { name: 'wheel' }] });

        expect(results.Wheel.map(m => m.qualifiedName)).toEqual(['Wheel']);
        expect(results.wheel.map(m => m.qualifiedName)).toEqual(['wheel']);
    });

    it('batches multiple queries in one request, keyed by each query\'s name', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def Wheel;
part def Engine;`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({
            queries: [{ name: 'Wheel' }, { name: 'DoesNotExist' }, { name: 'Engine' }],
        });

        expect(Object.keys(results)).toEqual(['Wheel', 'DoesNotExist', 'Engine']);
        expect(results.Wheel.map(m => m.qualifiedName)).toEqual(['Wheel']);
        expect(results.DoesNotExist).toEqual([]);
        expect(results.Engine.map(m => m.qualifiedName)).toEqual(['Engine']);
    });

    it('restricts a bare-name match to the given scope, excluding same-named elements outside it', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def Wheel;
package A {
    part def Wheel;
}
package B {
    part def Wheel;
}`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'Wheel', scope: 'A' }] });

        expect(results.Wheel).toHaveLength(1);
        expect(results.Wheel[0].qualifiedName).toBe('A::Wheel');
    });

    it('treats an empty scope the same as no scope -- searches the whole workspace', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def Wheel;
package A {
    part def Wheel;
}`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'Wheel', scope: '' }] });

        expect(results.Wheel).toHaveLength(2);
    });

    it('treats an empty scope the same as no scope for a qualified-name query too', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
package A {
    part def Wheel;
}
package X {
    package A {
        part def Wheel;
    }
}`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'A::Wheel', scope: '' }] });

        expect(results['A::Wheel']).toHaveLength(2);
        expect(new Set(results['A::Wheel'].map(m => m.qualifiedName))).toEqual(new Set(['A::Wheel', 'X::A::Wheel']));
    });

    it('finds a match nested arbitrarily deep under scope, not just direct children', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
package A {
    package Inner {
        part def Wheel;
    }
}`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'Wheel', scope: 'A' }] });

        expect(results.Wheel).toHaveLength(1);
        expect(results.Wheel[0].qualifiedName).toBe('A::Inner::Wheel');
    });

    it('find match if name is a part of the qualified name, but for a specific scope', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
package A {
    part def Wheel;
}
package X {
    package A {
        part def Wheel;
    }
}`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'A::Wheel', scope: 'X' }] });

        expect(results['A::Wheel']).toHaveLength(1);
        expect(results['A::Wheel'][0].qualifiedName).toBe('X::A::Wheel');
    });

    it('find match if name is a part of the qualified name, without scope', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
package A {
    part def Wheel;
}
package X {
    package A {
        part def Wheel;
    }
}`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'A::Wheel' }] });

        expect(results['A::Wheel']).toHaveLength(2);
        expect(new Set(results['A::Wheel'].map(m => m.qualifiedName))).toEqual(new Set(['A::Wheel', 'X::A::Wheel']));
    });

    it('ignores a scope that is already the leading segment of a qualified name, instead of doubling it up', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
package A {
    part def Wheel;
}
package X {
    package A {
        part def Wheel;
    }
}`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        // scope "A" is already the leading segment of name "A::Wheel" -- prepending it would
        // build the nonsensical target "A::A::Wheel", which must not happen. Instead this must
        // behave exactly like the no-scope case: match "A::Wheel" itself and, as a trailing
        // segment, "X::A::Wheel" too.
        const { results } = provider.elementLookup({ queries: [{ name: 'A::Wheel', scope: 'A' }] });

        expect(results['A::Wheel']).toHaveLength(2);
        expect(new Set(results['A::Wheel'].map(m => m.qualifiedName))).toEqual(new Set(['A::Wheel', 'X::A::Wheel']));
    });

    it('matches a declared shortName alias only when kind is explicitly "shortName"', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def <whl> Wheel;`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({
            queries: [{ name: 'whl', kind: 'shortName' }, { name: 'Wheel' }],
        });

        expect(results.whl).toHaveLength(1);
        expect(results.whl[0].name).toBe('Wheel');
        expect(results.whl[0].shortName).toBe('whl');
        expect(results.whl[0].qualifiedName).toBe('Wheel');
        expect(results.Wheel).toHaveLength(1);
        expect(results.Wheel[0].shortName).toBe('whl');
        expect(results.Wheel[0].qualifiedName).toBe('Wheel');
    });

    it('never infers kind "shortName" -- a plain name query must not fall back to matching a short-name alias', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def <whl> Wheel;`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'whl' }] });

        expect(results.whl).toEqual([]);
    });

    it('finds an element with a short name and no name by its short name only (KerML 8.3.2.1.2)', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def <whl>;`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'whl', kind: 'shortName' }] });

        expect(results.whl).toHaveLength(1);
        expect(results.whl[0]).toMatchObject({ name: '', shortName: 'whl', qualifiedName: 'whl' });

        // It has no name, so a name query does not find it.
        const { results: byPlainName } = provider.elementLookup({ queries: [{ name: 'whl', kind: 'name' }] });
        expect(byPlainName.whl ?? []).toHaveLength(0);
    });

    it('restricts a shortName-kind match to the given scope too', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def <whl> Wheel;
package A {
    part def <whl> Wheel;
}`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'whl', kind: 'shortName', scope: 'A' }] });

        expect(results.whl).toHaveLength(1);
        expect(results.whl[0].qualifiedName).toBe('A::Wheel');
    });

    it('does not double-count a declaration reachable through an import in another file', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const textA = `
package PkgA {
    part def Wheel;
}`;
        const textB = `
package PkgB {
    private import PkgA::*;
}`;

        const dm = await setupMulti([
            { uri: 'test://a.sysml', text: textA },
            { uri: 'test://b.sysml', text: textB },
        ]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: 'PkgA::Wheel' }] });

        expect(results['PkgA::Wheel']).toHaveLength(1);
    });

    it('reflects an element added via an unsaved edit (no save required)', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
        const { TextDocument } = await import('vscode-languageserver-textdocument');

        const text = `
part def Wheel;`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        expect(provider.elementLookup({ queries: [{ name: 'Engine' }] }).results.Engine).toEqual([]);

        // Simulate a didChange: same URI, bumped version, new content, never saved to disk.
        const edited = TextDocument.create('test://a.sysml', 'sysml', 2, `part def Wheel;\npart def Engine;`);
        dm.parse(edited);

        const { results } = provider.elementLookup({ queries: [{ name: 'Engine' }] });
        expect(results.Engine).toHaveLength(1);
    });

    it('reflects an element removed via an unsaved edit', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
        const { TextDocument } = await import('vscode-languageserver-textdocument');

        const text = `
part def Wheel;
part def Engine;`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        expect(provider.elementLookup({ queries: [{ name: 'Engine' }] }).results.Engine).toHaveLength(1);

        const edited = TextDocument.create('test://a.sysml', 'sysml', 2, `part def Wheel;`);
        dm.parse(edited);

        const { results } = provider.elementLookup({ queries: [{ name: 'Engine' }] });
        expect(results.Engine).toEqual([]);
    });

    it('reports indexingComplete: true once the (single-document, non-workspace) scan has nothing pending', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def Wheel;`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { indexingComplete } = provider.elementLookup({ queries: [{ name: 'Wheel' }] });
        expect(indexingComplete).toBe(true);
    });

    it('reports indexingComplete: false while a workspace scan is in flight, so an empty result is not mistaken for "doesn\'t exist"', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
        const { DocumentManager } = await import('../../server/src/documentManager.js');

        const dm = new DocumentManager();
        dm.setWorkspaceScanComplete(false);
        const provider = new ElementLookupProvider(dm);

        const { results, indexingComplete } = provider.elementLookup({ queries: [{ name: 'Wheel' }] });
        expect(indexingComplete).toBe(false);
        expect(results.Wheel).toEqual([]);
    });

    // "__proto__" is a legal SysML identifier but, as a key on a plain {} object, is
    // special-cased by JS to set the object's prototype rather than a real own
    // property -- silently dropping the entry instead of storing it. `results` must
    // be built on a null-prototype object so this key behaves like any other.
    it('returns matches for the element name "__proto__" and survives JSON round-tripping', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');

        const text = `
part def __proto__;`;

        const dm = await setupMulti([{ uri: 'test://a.sysml', text }]);
        const provider = new ElementLookupProvider(dm);

        const { results } = provider.elementLookup({ queries: [{ name: '__proto__' }] });

        expect(Object.prototype.hasOwnProperty.call(results, '__proto__')).toBe(true);
        expect(results.__proto__).toHaveLength(1);
        expect(results.__proto__[0].qualifiedName).toBe('__proto__');

        const roundTripped = JSON.parse(JSON.stringify({ results }));
        expect(roundTripped.results.__proto__).toHaveLength(1);
        expect(roundTripped.results.__proto__[0].qualifiedName).toBe('__proto__');
    });

    describe('qualified names in the textual notation (KerML 8.2.3.5.1, 8.3.2.1.2)', () => {
        const text = `
package Q {
    port def 'P-1';
    part def 'part';
    part def 'Vehicle';
    part def type;
    part def 'it\\'s';
    package 'P 2' { part def 'a::b'; part def Inner; }
}`;
        async function lookup(queries: { name: string; kind?: 'name' | 'shortName' | 'qualifiedName'; scope?: string }[]) {
            const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
            const dm = await setupMulti([{ uri: 'test://q.sysml', text }]);
            return new ElementLookupProvider(dm).elementLookup({ queries }).results;
        }

        it('reports a qualified name with each name as escapedName() writes it', async () => {
            const results = await lookup([{ name: 'P-1' }, { name: 'part' }, { name: 'Vehicle' }, { name: 'type' }, { name: "it's" }, { name: 'a::b', kind: 'name' }]);
            expect(results['P-1'].map(m => m.qualifiedName)).toEqual(["Q::'P-1'"]);
            expect(results.part.map(m => m.qualifiedName)).toEqual(["Q::'part'"]);
            expect(results.Vehicle.map(m => m.qualifiedName)).toEqual(['Q::Vehicle']);
            expect(results.type.map(m => m.qualifiedName)).toEqual(['Q::type']);
            expect(results["it's"].map(m => m.qualifiedName)).toEqual(["Q::'it\\'s'"]);
            expect(results['a::b'].map(m => [m.name, m.qualifiedName])).toEqual([['a::b', "Q::'P 2'::'a::b'"]]);
        });

        it('finds an element by any valid spelling of its qualified name, as a full name and as a suffix', async () => {
            // `Q::part` is read as KerML, where `part` is a name (SysML v2 8.2.2.1.2).
            const queries = ["Q::'P-1'", "'P-1'", "Q::'part'", 'Q::part', 'Q::Vehicle', "Q::'Vehicle'", 'Q::type', "Q::'it\\'s'", "Q::'P 2'::'a::b'", "'P 2'::'a::b'", "Q :: 'P-1'"];
            const results = await lookup(queries.map(name => ({ name, kind: 'qualifiedName' as const })));
            for (const name of queries) expect(results[name], name).toHaveLength(1);
            expect(results["Q::'Vehicle'"][0].qualifiedName).toBe('Q::Vehicle');
        });

        it('finds nothing for text that is not a qualified name, including the unquoted spelling of a name that needs quotes', async () => {
            const queries = ['Q::P-1', 'Q::package', 'Q::P 2::Inner', 'Q::it\\\'s', 'Q::'];
            const results = await lookup(queries.map(name => ({ name, kind: 'qualifiedName' as const })));
            for (const name of queries) expect(results[name], name).toEqual([]);
        });

        it('reads a scope as a qualified name too', async () => {
            const results = await lookup([
                { name: "'a::b'", kind: 'qualifiedName', scope: "Q::'P 2'" },
                { name: 'Inner', scope: "Q::'P 2'" },
                { name: "'P 2'::Inner", kind: 'qualifiedName', scope: 'Q' },
                { name: "Q::'P 2'::Inner", kind: 'qualifiedName', scope: 'Q' },
            ]);
            expect(results["'a::b'"].map(m => m.qualifiedName)).toEqual(["Q::'P 2'::'a::b'"]);
            expect(results.Inner.map(m => m.qualifiedName)).toEqual(["Q::'P 2'::Inner"]);
            expect(results["'P 2'::Inner"].map(m => m.qualifiedName)).toEqual(["Q::'P 2'::Inner"]);
            expect(results["Q::'P 2'::Inner"].map(m => m.qualifiedName)).toEqual(["Q::'P 2'::Inner"]);
            // A scope that isn't a qualified name matches nothing.
            const invalid = await lookup([{ name: 'Inner', scope: 'Q::P 2' }]);
            expect(invalid.Inner).toEqual([]);
        });

        const rooted = `
part def 'Root Def';
part def RootB;
package N2 { part def 'Root Def'; part def RootB; }
package Q { part def 'Vehicle'; port def 'P-1'; part def <'only-short'>; }`;
        async function lookupIn(source: string, queries: { name: string; kind?: 'name' | 'shortName' | 'qualifiedName'; scope?: string }[]) {
            const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
            const dm = await setupMulti([{ uri: 'test://rooted.sysml', text: source }]);
            return new ElementLookupProvider(dm).elementLookup({ queries }).results;
        }
        const qualifiedNames = (matches: { qualifiedName: string | null }[]) => matches.map(m => m.qualifiedName).sort();

        it('reads a query as a qualified name when it is written other than as its one name, also at the root', async () => {
            const results = await lookupIn(rooted, [
                { name: "'Root Def'" }, { name: "'RootB'" }, { name: "'Vehicle'" }, { name: "'P-1'" }, { name: 'Root Def' }, { name: 'RootB' },
            ]);
            // A qualified name in the notation, matched as before: as the full name or a suffix of one.
            expect(qualifiedNames(results["'Root Def'"])).toEqual(["'Root Def'", "N2::'Root Def'"]);
            expect(qualifiedNames(results["'RootB'"])).toEqual(['N2::RootB', 'RootB']);
            expect(qualifiedNames(results["'Vehicle'"])).toEqual(['Q::Vehicle']);
            expect(qualifiedNames(results["'P-1'"])).toEqual(["Q::'P-1'"]);
            // Text that is its own one name, or no qualified name at all, is a name, matched as declared.
            expect(qualifiedNames(results['Root Def'])).toEqual(["'Root Def'", "N2::'Root Def'"]);
            expect(qualifiedNames(results.RootB)).toEqual(['N2::RootB', 'RootB']);
        });

        it('matches a global name (`$::`) exactly from the root, never as a suffix and not relative to scope (KerML 7.2.5.1)', async () => {
            const results = await lookupIn(rooted, [
                { name: "$::'Root Def'" }, { name: '$::RootB', kind: 'qualifiedName' }, { name: '$::Q::Vehicle' }, { name: "$::Q::'P-1'" },
                { name: "$::'P-1'" }, { name: '$::Vehicle', scope: 'Q' }, { name: "$ :: N2 :: 'Root Def'" },
            ]);
            expect(qualifiedNames(results["$::'Root Def'"])).toEqual(["'Root Def'"]);
            expect(qualifiedNames(results['$::RootB'])).toEqual(['RootB']);
            expect(qualifiedNames(results['$::Q::Vehicle'])).toEqual(['Q::Vehicle']);
            expect(qualifiedNames(results["$::Q::'P-1'"])).toEqual(["Q::'P-1'"]);
            expect(results["$::'P-1'"]).toEqual([]);
            expect(results['$::Vehicle']).toEqual([]);
            expect(qualifiedNames(results["$ :: N2 :: 'Root Def'"])).toEqual(["N2::'Root Def'"]);
        });

        it('leaves out a query without a string name, and matches nothing for a scope that is not a string', async () => {
            const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
            const dm = await setupMulti([{ uri: 'test://rooted.sysml', text: rooted }]);
            // Malformed queries as a client could send them over JSON-RPC.
            const queries = [
                { name: null }, { name: 42 }, {}, null, { name: 'RootB', scope: 7 }, { name: "'P-1'", scope: ['Q'] }, { name: 'Vehicle', scope: null },
            ] as unknown as { name: string }[];
            const results = new ElementLookupProvider(dm).elementLookup({ queries }).results;
            expect(Object.keys(results).sort()).toEqual(["'P-1'", 'RootB', 'Vehicle']);
            expect(results.RootB).toEqual([]);
            expect(results["'P-1'"]).toEqual([]);
            expect(qualifiedNames(results.Vehicle)).toEqual(['Q::Vehicle']);
        });

        it('reads a global scope as the same path from the root', async () => {
            const results = await lookupIn(rooted, [
                { name: 'Vehicle', scope: '$::Q' }, { name: "'P-1'", kind: 'qualifiedName', scope: '$::Q' }, { name: 'RootB', scope: '$::N2' },
            ]);
            expect(qualifiedNames(results.Vehicle)).toEqual(['Q::Vehicle']);
            expect(qualifiedNames(results["'P-1'"])).toEqual(["Q::'P-1'"]);
            expect(qualifiedNames(results.RootB)).toEqual(['N2::RootB']);
        });

        it('finds every element by the qualified name it reports, and by that name made global', async () => {
            const { escapedQualifiedName } = await import('../../server/src/utils/identUtils.js');
            const { SYSML_RESERVED_KEYWORDS } = await import('../../server/src/utils/sysmlKeywords.js');
            const { DocumentManager } = await import('../../server/src/documentManager.js');
            const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
            const source = `${rooted}
package 'Top Pkg' {
    part def 'part'; part def type; part def language; part def 'class'; part def 'it\\'s'; part def 'a\\\\b';
    part def 'tab\\there'; part def 'Ω'; part def '1st'; part def 'a.b'; part def '~P'; part def '$';
    part def 'A::B' { part 'x y'; part 'part'; }
    package 'P 2' { part def <'s-1'> 'Long Name'; part def <only> ; }
}`;
            const dm = new DocumentManager();
            dm.parse(await makeDoc(source, 'test://round-trip.sysml'));
            const symbols = dm.getWorkspaceSymbolTable().getAllSymbolsIncludingDuplicates().filter(sym => sym.qualifiedName !== undefined);
            expect(symbols.length).toBeGreaterThan(25);
            const reported = symbols.map(sym => escapedQualifiedName(sym.qualifiedName!, SYSML_RESERVED_KEYWORDS));
            const queries = reported.flatMap(name => [{ name }, { name: `$::${name}` }]);
            const results = new ElementLookupProvider(dm).elementLookup({ queries }).results;
            symbols.forEach((sym, i) => {
                expect(results[reported[i]].map(m => m.symbolId), reported[i]).toContain(sym.symbolId);
                expect(results[`$::${reported[i]}`].map(m => m.symbolId), `$::${reported[i]}`).toEqual([sym.symbolId]);
            });
        });
    });

    describe('a query for the documents of a language, read in its notation (SysML v2 8.2.2.1.2)', () => {
        // `part`, `action` and `state` are names in KerML, `feature`, `function` and `behavior` names in SysML.
        // Package `Shared` is declared in both documents.
        const kerml = `
package K {
    classifier part;
    classifier action { feature 'feature'; }
    package state { classifier Inner; }
}
package Shared { classifier FromKerML; }`;
        const sysml = `
package S {
    part def feature;
    part def function { attribute 'part'; }
    package behavior { part def Inner; }
}
package Shared { part def FromSysML; }`;
        type Query = { name: string; kind?: 'name' | 'shortName' | 'qualifiedName'; scope?: string; documentLanguage?: unknown };

        async function workspace() {
            const { TextDocument } = await import('vscode-languageserver-textdocument');
            const { DocumentManager } = await import('../../server/src/documentManager.js');
            const dm = new DocumentManager();
            dm.parse(TextDocument.create('test://k.kerml', 'kerml', 1, kerml));
            dm.parse(TextDocument.create('test://s.sysml', 'sysml', 1, sysml));
            return dm;
        }

        async function lookupAll(queries: Query[]) {
            const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
            return new ElementLookupProvider(await workspace()).elementLookup({ queries: queries as never }).results;
        }
        const qualifiedNames = (matches: { qualifiedName: string | null }[]) => matches.map(m => m.qualifiedName).sort();

        it('reports qualified names escaped against the keywords of each element\'s own document', async () => {
            const results = await lookupAll([{ name: 'part' }, { name: 'feature' }, { name: 'Inner' }]);
            expect(qualifiedNames(results.part)).toEqual(['K::part', "S::function::'part'"]);
            expect(qualifiedNames(results.feature)).toEqual(["K::action::'feature'", 'S::feature']);
            expect(qualifiedNames(results.Inner)).toEqual(['K::state::Inner', 'S::behavior::Inner']);
        });

        it('without a document language, searches every document, reading a name and a scope as SysML, then as KerML', async () => {
            const results = await lookupAll([
                { name: 'K::part' }, { name: 'S::feature' }, { name: 'K::state::Inner', kind: 'qualifiedName' },
                { name: 'S::behavior::Inner', kind: 'qualifiedName' }, { name: 'action::\'feature\'' }, { name: '$::K::action' },
                { name: 'Inner', scope: 'K::state' }, { name: "'Inner'", kind: 'qualifiedName', scope: 'S::behavior' },
                { name: "K::'part'" }, { name: "S::'feature'" }, { name: 'Shared' },
            ]);
            expect(qualifiedNames(results['K::part'])).toEqual(['K::part']);
            expect(qualifiedNames(results['S::feature'])).toEqual(['S::feature']);
            expect(qualifiedNames(results['K::state::Inner'])).toEqual(['K::state::Inner']);
            expect(qualifiedNames(results['S::behavior::Inner'])).toEqual(['S::behavior::Inner']);
            expect(qualifiedNames(results["action::'feature'"])).toEqual(["K::action::'feature'"]);
            expect(qualifiedNames(results['$::K::action'])).toEqual(['K::action']);
            expect(qualifiedNames(results.Inner)).toEqual(['K::state::Inner']);
            expect(qualifiedNames(results["'Inner'"])).toEqual(['S::behavior::Inner']);
            expect(qualifiedNames(results["K::'part'"])).toEqual(['K::part']);
            expect(qualifiedNames(results["S::'feature'"])).toEqual(['S::feature']);
            expect(qualifiedNames(results.Shared)).toEqual(['Shared']);
        });

        it('finds nothing for text neither reads: a keyword both reserve, or a name each reads only in the other', async () => {
            const results = await lookupAll([
                { name: 'K::package', kind: 'qualifiedName' }, { name: 'part::feature', kind: 'qualifiedName' },
                { name: 'Inner', scope: 'state::behavior' },
            ]);
            expect(results['K::package']).toEqual([]);
            expect(results['part::feature']).toEqual([]);
            expect(results.Inner).toEqual([]);
        });

        it('with a document language, matches only elements of its documents, reading a name and a scope in its notation', async () => {
            const read = async (documentLanguage: 'kerml' | 'sysml') => lookupAll([
                { name: 'K::part', documentLanguage }, { name: 'S::feature', documentLanguage }, { name: "K::'part'", documentLanguage },
                { name: 'part', documentLanguage }, { name: 'Inner', scope: 'K::state', documentLanguage },
                { name: "'Inner'", kind: 'qualifiedName', scope: 'S::behavior', documentLanguage }, { name: 'Shared', documentLanguage },
            ]);
            const asKerML = await read('kerml');
            expect(qualifiedNames(asKerML['K::part'])).toEqual(['K::part']);
            expect(asKerML['S::feature']).toEqual([]);
            expect(qualifiedNames(asKerML["K::'part'"])).toEqual(['K::part']);
            expect(qualifiedNames(asKerML.part)).toEqual(['K::part']);
            expect(qualifiedNames(asKerML.Inner)).toEqual(['K::state::Inner']);
            expect(asKerML["'Inner'"]).toEqual([]);
            expect(asKerML.Shared.map(m => m.uri)).toEqual(['test://k.kerml']);
            const asSysML = await read('sysml');
            // `K::part` is no qualified name in SysML; `K::'part'` is, but names an element of a KerML document.
            expect(asSysML['K::part']).toEqual([]);
            expect(qualifiedNames(asSysML['S::feature'])).toEqual(['S::feature']);
            expect(asSysML["K::'part'"]).toEqual([]);
            expect(qualifiedNames(asSysML.part)).toEqual(["S::function::'part'"]);
            expect(asSysML.Inner).toEqual([]);
            expect(qualifiedNames(asSysML["'Inner'"])).toEqual(['S::behavior::Inner']);
            expect(asSysML.Shared.map(m => m.uri)).toEqual(['test://s.sysml']);
        });

        it('restricts by the document\'s language, not by the language of the element\'s kind', async () => {
            // A package's kind is KerML's in either document (KerML 8.3.4.13.4).
            const all = await lookupAll([{ name: 'Shared' }, { name: 'S' }]);
            expect(all.S.map(m => m.language)).toEqual(['kerml']);
            const results = await lookupAll([{ name: 'S', documentLanguage: 'sysml' }, { name: 'K', documentLanguage: 'sysml' }]);
            expect(results.S.map(m => m.uri)).toEqual(['test://s.sysml']);
            expect(results.K).toEqual([]);
        });

        it('follows the language the document was opened in, else its extension', async () => {
            const { TextDocument } = await import('vscode-languageserver-textdocument');
            const { DocumentManager } = await import('../../server/src/documentManager.js');
            const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
            const dm = new DocumentManager();
            // Opened as KerML under a `.sysml` name, and as SysML under a `.kerml` one.
            dm.parse(TextDocument.create('test://opened-as-kerml.sysml', 'kerml', 1, 'package A { classifier part; }'));
            dm.parse(TextDocument.create('test://opened-as-sysml.kerml', 'sysml', 1, 'package B { part def feature; }'));
            const results = new ElementLookupProvider(dm).elementLookup({ queries: [
                { name: 'A::part', documentLanguage: 'kerml' }, { name: 'B::feature', documentLanguage: 'sysml' },
                { name: 'part', documentLanguage: 'sysml' }, { name: 'feature', documentLanguage: 'kerml' },
            ] }).results;
            expect(results['A::part'].map(m => m.uri)).toEqual(['test://opened-as-kerml.sysml']);
            expect(results['B::feature'].map(m => m.uri)).toEqual(['test://opened-as-sysml.kerml']);
            expect(results.part).toEqual([]);
            expect(results.feature).toEqual([]);
        });

        it('fails the whole request with InvalidParams for a document language that is neither kerml nor sysml', async () => {
            const { ErrorCodes } = await import('vscode-languageserver/node');
            for (const documentLanguage of ['KerML', 'uml', '', null, 7, ['kerml']]) {
                let error: unknown;
                try {
                    await lookupAll([{ name: 'K::part' }, { name: 'part', documentLanguage }]);
                } catch (e) {
                    error = e;
                }
                expect(error, JSON.stringify(documentLanguage)).toMatchObject({ code: ErrorCodes.InvalidParams });
                expect((error as Error).message).toContain(JSON.stringify(documentLanguage));
            }
        });

        // The server loads the parsers' DFA snapshots at startup (see dfaLoader); its documents are parsed
        // in a worker, so a lookup can meet the snapshot's states before any parse settles them.
        it.each(['without', 'with'])('finds every element of both documents by the qualified name it reports, also made global, without a document language and with its own, %s the DFA snapshots loaded', async (snapshots) => {
            if (snapshots === 'with') {
                vi.resetModules();
                const { loadDFASnapshots } = await import('../../server/src/parser/dfaLoader.js');
                expect(loadDFASnapshots()).toBeGreaterThan(0);
            }
            try {
                await expectEveryReportedNameFound();
            } finally {
                // Later tests get parsers without the snapshots.
                if (snapshots === 'with') vi.resetModules();
            }
        });

        async function expectEveryReportedNameFound() {
            const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
            const dm = await workspace();
            const symbols = dm.getWorkspaceSymbolTable().getAllSymbolsIncludingDuplicates().filter(sym => sym.qualifiedName !== undefined);
            expect(new Set(symbols.map(sym => dm.getLanguage(sym.uri).id))).toEqual(new Set(['kerml', 'sysml']));
            const provider = new ElementLookupProvider(dm);
            const reported = provider.elementLookup({ queries: symbols.map(sym => ({ name: sym.name ?? '' })) }).results;
            for (const sym of symbols) {
                // A package declared in both documents is reported once, by one of its declarations.
                const match = reported[sym.name ?? ''].find(m => m.symbolId === sym.symbolId)!;
                for (const documentLanguage of [undefined, dm.getLanguage(match.uri).id]) {
                    const results = provider.elementLookup({ queries: [
                        { name: match.qualifiedName!, kind: 'qualifiedName', documentLanguage }, { name: `$::${match.qualifiedName}`, documentLanguage },
                    ] }).results;
                    expect(results[match.qualifiedName!].map(m => m.symbolId), `${match.qualifiedName} ${documentLanguage}`).toContain(sym.symbolId);
                    expect(results[`$::${match.qualifiedName}`].map(m => m.symbolId), `$::${match.qualifiedName} ${documentLanguage}`).toEqual([sym.symbolId]);
                }
            }
        }
    });

});
