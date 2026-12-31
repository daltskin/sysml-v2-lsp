/**
 * End-to-end test of a perform usage named after the feature it redefines
 * (SysML 8.3.17.14, KerML 8.3.3.3.4) as the workspace changes around it.
 *
 * `test/unit/documentLifecycle.test.ts` drives one `DocumentManager` directly.
 * This spawns the real, bundled server and drives it over LSP, so it also
 * covers what only `server.ts` does: re-parsing a file from disk on a watched
 * file event and when it is closed, and pushing new diagnostics to an open
 * document that the client never touched.
 *
 * Requires `dist/server/server.js` -- `npm run test:e2e` builds it first.
 */
import { fork } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

type PublishDiagnosticsParams = {
    uri: string;
    diagnostics: { code?: string; message: string }[];
};

type ModelElement = {
    type: string;
    name: string;
    symbolId: string;
    qualifiedName: string | null;
    relationships: { type: string; sourceId: string; targetId?: string }[];
    children: ModelElement[];
};

const serverPath = fileURLToPath(new URL('../../dist/server/server.js', import.meta.url));

/** Starts the real server on workspace `root` and resolves once its workspace scan is done. */
async function startServer(root: string) {
    const rpc = await import('../../server/node_modules/vscode-jsonrpc/lib/node/main.js');
    const child = fork(serverPath, ['--node-ipc'], { silent: true });
    const connection = rpc.createMessageConnection(new rpc.IPCMessageReader(child), new rpc.IPCMessageWriter(child));
    connection.onRequest('client/registerCapability', () => null);
    connection.onRequest('workspace/configuration', () => [{}]);
    let scanned!: () => void;
    const scanDone = new Promise<void>(resolve => { scanned = resolve; });
    connection.onNotification('window/logMessage', (params: { message: string }) => {
        if (params.message.startsWith('Workspace scan:')) scanned();
    });
    const published: PublishDiagnosticsParams[] = [];
    connection.onNotification('textDocument/publishDiagnostics', (params: PublishDiagnosticsParams) => {
        published.push(params);
    });

    /**
     * Sends what `notify` sends, then waits until the server publishes the semantic diagnostics of `uri`
     * (recognized by the `missing-doc` hint of its undocumented definition) with `unresolved`
     * `unresolved-redefinition` errors.
     */
    async function after(notify: () => Promise<void>, uri: string, unresolved: number) {
        const start = published.length;
        await notify();
        const deadline = Date.now() + 10_000;
        while (Date.now() < deadline) {
            const found = published.slice(start).some(p => p.uri === uri
                && p.diagnostics.some(d => d.code === 'missing-doc')
                && p.diagnostics.filter(d => d.code === 'unresolved-redefinition').length === unresolved);
            if (found) return;
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        throw new Error(`No diagnostics for ${uri} with ${unresolved} unresolved: ${JSON.stringify(published.slice(start))}`);
    }

    const notify = (method: string, params: object) => () => connection.sendNotification(method, params);

    /** The elements of `uri` in `sysml/model`, depth first. */
    async function elementsOf(uri: string): Promise<ModelElement[]> {
        const model = await connection.sendRequest<{ elements?: ModelElement[] }>('sysml/model', { textDocument: { uri }, scope: ['elements'] });
        const all: ModelElement[] = [];
        const walk = (elements: ModelElement[]) => elements.forEach(e => { all.push(e); walk(e.children); });
        walk(model.elements ?? []);
        return all;
    }

    connection.listen();
    await connection.sendRequest('initialize', {
        processId: process.pid,
        rootUri: pathToFileURL(root).toString(),
        capabilities: { workspace: { configuration: true } },
        initializationOptions: { isWorkspaceFile: true },
    });
    await connection.sendNotification('initialized', {});
    await scanDone;
    return { after, notify, elementsOf, dispose: () => { connection.dispose(); child.kill(); } };
}

describe('a perform usage named after its redefined feature over workspace changes (real server, over LSP)', () => {
    it('follows a document in the workspace as it changes on disk, is deleted, created, edited unsaved and closed (KerML 7.2.5.2, 8.2.3.5.1)', async () => {
        const base = (feature: string, aliased: string, global: string) =>
            `package Lib {\n    action ${feature}; action k3;\n    alias Al for ${aliased};\n}\naction ${global};\n`;
        const owner = 'package Use {\n    private import Lib::*;\n    perform action :>> k1;\n    perform action :>> Al;\n}\naction def D { perform action :>> g1; }\n';
        const root = await mkdtemp(join(tmpdir(), 'sysml-perform-'));
        const basePath = join(root, 'base.sysml');
        const ownerPath = join(root, 'owner.sysml');
        await writeFile(basePath, base('k1', 'k3', 'g1'));
        await writeFile(ownerPath, owner);
        const baseUri = pathToFileURL(basePath).toString();
        const ownerUri = pathToFileURL(ownerPath).toString();
        const server = await startServer(root);
        const fresh: { dispose(): void }[] = [];
        try {
            /** Each perform usage of the owner's document: its name, ID and its redefinition's target ID (null without one). */
            const performing = async (s = server) => (await s.elementsOf(ownerUri)).filter(e => e.type === 'perform action').map(e => ({
                name: e.name,
                id: e.symbolId,
                redefined: e.relationships.find(r => r.type === 'redefinition' && r.sourceId === e.symbolId)?.targetId ?? null,
            }));
            const idOf = async (qualifiedName: string) => {
                const id = (await server.elementsOf(baseUri)).find(e => e.qualifiedName === qualifiedName)?.symbolId;
                expect(id).toBeTruthy();
                return id!;
            };
            const watched = (type: number) => server.notify('workspace/didChangeWatchedFiles', { changes: [{ uri: baseUri, type }] });

            // The owner opened, the base document scanned from disk: every redefinition resolves.
            await server.after(server.notify('textDocument/didOpen', {
                textDocument: { uri: ownerUri, languageId: 'sysml', version: 1, text: owner },
            }), ownerUri, 0);
            const ids = (await performing()).map(p => p.id);
            expect(new Set(ids).size).toBe(3);
            const first = [await idOf('Lib::k1'), await idOf('Lib::k3'), await idOf('g1')];
            const resolved = ids.map((id, i) => ({ name: ['k1', 'k3', 'g1'][i], id, redefined: first[i] }));
            expect(await performing()).toEqual(resolved);

            // The base document changed on disk: the imported and top-level features renamed, the alias given another member element.
            await server.after(async () => { await writeFile(basePath, base('k9', 'k9', 'g9')); await watched(2)(); }, ownerUri, 2);
            expect(await performing()).toEqual([
                { name: '', id: ids[0], redefined: null },
                { name: 'k9', id: ids[1], redefined: await idOf('Lib::k9') },
                { name: '', id: ids[2], redefined: null },
            ]);

            // Deleted, then created again with its first text.
            await server.after(async () => { await rm(basePath); await watched(3)(); }, ownerUri, 3);
            expect(await performing()).toEqual(ids.map(id => ({ name: '', id, redefined: null })));
            await server.after(async () => { await writeFile(basePath, base('k1', 'k3', 'g1')); await watched(1)(); }, ownerUri, 0);
            expect(await performing()).toEqual(resolved);

            // Opened and edited without saving: the owner follows the editor's text, then, once closed, the text on disk.
            await server.after(server.notify('textDocument/didOpen', {
                textDocument: { uri: baseUri, languageId: 'sysml', version: 1, text: base('k1', 'k3', 'g1') },
            }), ownerUri, 0);
            await server.after(server.notify('textDocument/didChange', {
                textDocument: { uri: baseUri, version: 2 },
                contentChanges: [{ text: base('k9', 'k9', 'g9') }],
            }), ownerUri, 2);
            await server.after(server.notify('textDocument/didClose', { textDocument: { uri: baseUri } }), ownerUri, 0);
            expect(await performing()).toEqual(resolved);

            // A fresh server on the same workspace gives the same.
            const other = await startServer(root);
            fresh.push(other);
            await other.after(other.notify('textDocument/didOpen', {
                textDocument: { uri: ownerUri, languageId: 'sysml', version: 1, text: owner },
            }), ownerUri, 0);
            expect(await performing(other)).toEqual(await performing());
        } finally {
            server.dispose();
            fresh.forEach(s => s.dispose());
            await rm(root, { recursive: true, force: true });
        }
    }, 60_000);
});
