import { fork } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, it } from 'vitest';
import { Diagnostic } from 'vscode-languageserver/node';

const serverPath = fileURLToPath(new URL('../../dist/server/server.js', import.meta.url));

/** KerML declarations (KerML 8.2), none of which the SysML grammar parses. */
const KERML_TEXT = 'package K {\n    classifier C;\n    class Cl;\n    behavior B;\n    function f { in x : C; return r : C; }\n    feature g : C;\n}\n';

/**
 * Through the real LSP transport, a document is parsed with the grammar of its language, in the
 * parse worker and on the main thread alike: the language its client gives, `kerml` or `sysml`,
 * whatever its file name, and else the one its extension gives.
 */
it('parses a document with the grammar of the language its client gives, else of its extension', async () => {
    const rpc = await import('../../server/node_modules/vscode-jsonrpc/lib/node/main.js');
    const child = fork(serverPath, ['--node-ipc'], { silent: true });
    const connection = rpc.createMessageConnection(new rpc.IPCMessageReader(child), new rpc.IPCMessageWriter(child));
    connection.onRequest('client/registerCapability', () => null);
    connection.onRequest('workspace/configuration', (params: { items: unknown[] }) => params.items.map(() => ({})));
    const published = new Map<string, Diagnostic[][]>();
    connection.onNotification('textDocument/publishDiagnostics', (params: { uri: string; diagnostics: Diagnostic[] }) => {
        published.set(params.uri, [...(published.get(params.uri) ?? []), params.diagnostics]);
    });
    const workerParsed = new Set<string>();
    connection.onNotification('sysml/status', (params: { state: string; message: string; uri?: string }) => {
        if (params.state === 'end' && params.uri && params.message.includes('worker + main')) workerParsed.add(params.uri);
    });
    connection.listen();
    const documents = [
        { uri: 'file:///kerml-doc.kerml', languageId: 'kerml', kerml: true },
        { uri: 'file:///kerml-doc-2.kerml', languageId: 'sysml', kerml: false },
        { uri: 'file:///kerml-doc.sysml', languageId: 'sysml', kerml: false },
        { uri: 'file:///kerml-doc-2.sysml', languageId: 'kerml', kerml: true },
        { uri: 'file:///kerml-doc-3.kerml', languageId: 'plaintext', kerml: true },
        { uri: 'untitled:Untitled-1', languageId: 'kerml', kerml: true },
        // A KerML syntax error, after the KerML documents above: the worker's and the main
        // thread's KerML parsers clear their pre-seeded DFA states and report it.
        { uri: 'file:///kerml-doc-4.kerml', languageId: 'kerml', kerml: false, text: 'package K { part p; }\n' },
        { uri: 'file:///kerml-doc-5.kerml', languageId: 'kerml', kerml: true },
    ];
    try {
        await connection.sendRequest('initialize', { processId: process.pid, rootUri: null, capabilities: {} });
        await connection.sendNotification('initialized', {});
        for (const { uri, languageId, text } of documents) {
            await connection.sendNotification('textDocument/didOpen', { textDocument: { uri, languageId, version: 1, text: text ?? KERML_TEXT } });
        }
        const deadline = Date.now() + 15_000;
        while (documents.some(({ uri }) => !workerParsed.has(uri) || (published.get(uri)?.length ?? 0) < 2) && Date.now() < deadline) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        for (const { uri, kerml } of documents) {
            const sets = published.get(uri) ?? [];
            expect(workerParsed.has(uri), `${uri} parsed by the worker`).toBe(true);
            expect(sets.length, uri).toBeGreaterThanOrEqual(2);
            for (const diagnostics of sets) {
                const syntaxErrors = diagnostics.filter(d => d.severity === 1 && d.code === undefined);
                expect(syntaxErrors.length > 0, `${uri}: ${syntaxErrors.map(d => d.message).join('; ')}`).toBe(!kerml);
            }
        }
        await connection.sendRequest('shutdown');
        await connection.sendNotification('exit');
    } finally {
        connection.dispose();
        child.kill();
    }
}, 30_000);

/**
 * A file the server reads from disk, not open in the client, is parsed with the grammar of its
 * extension: when it is closed and read again, and when it is created or changed on disk while
 * closed. Its KerML elements stay in the model, and other documents keep resolving them.
 */
it('parses a file read from disk with the grammar of its extension, after a close and a change on disk', async () => {
    const rpc = await import('../../server/node_modules/vscode-jsonrpc/lib/node/main.js');
    const folder = mkdtempSync(join(tmpdir(), 'language-from-disk-'));
    const uriOf = (name: string) => pathToFileURL(join(folder, name)).toString();
    const packageText = 'package wheels {\n    class Wheel;\n}\n';
    writeFileSync(join(folder, 'wheels.kerml'), packageText);
    const vehicleText = 'package vehicles {\n    private import wheels::*;\n    class Vehicle {\n        feature w[4] : Wheel;\n    }\n}\n';
    const child = fork(serverPath, ['--node-ipc'], { silent: true });
    const connection = rpc.createMessageConnection(new rpc.IPCMessageReader(child), new rpc.IPCMessageWriter(child));
    connection.onRequest('client/registerCapability', () => null);
    connection.onRequest('workspace/configuration', (params: { items: unknown[] }) => params.items.map(() => ({})));
    connection.listen();
    type Element = { name: string; type: string; children: Element[] };
    /** The names and kinds of `name`'s elements, as `sysml/model` reports them. */
    const elementsOf = async (name: string) => {
        const model = await connection.sendRequest('sysml/model', { textDocument: { uri: uriOf(name) }, scope: ['elements'] }) as { elements: Element[] };
        const flat = (elements: Element[]): string[] => elements.flatMap(e => [`${e.type} ${e.name}`, ...flat(e.children)]);
        return flat(model.elements);
    };
    /** Whether the vehicle's typing resolves to an element (`targetId`). */
    const typingResolves = async () => {
        const model = await connection.sendRequest('sysml/model', { textDocument: { uri: uriOf('vehicle.kerml') }, scope: ['relationships'] }) as { relationships: { type: string; targetId?: string }[] };
        const typings = model.relationships.filter(r => r.type === 'typing');
        expect(typings).toHaveLength(1);
        return typings[0].targetId !== undefined;
    };
    try {
        await connection.sendRequest('initialize', { processId: process.pid, rootUri: pathToFileURL(folder).toString(), capabilities: {} });
        await connection.sendNotification('initialized', {});
        await connection.sendNotification('textDocument/didOpen', { textDocument: { uri: uriOf('vehicle.kerml'), languageId: 'kerml', version: 1, text: vehicleText } });
        await connection.sendNotification('textDocument/didOpen', { textDocument: { uri: uriOf('wheels.kerml'), languageId: 'kerml', version: 1, text: packageText } });
        expect(await elementsOf('wheels.kerml')).toEqual(['package wheels', 'class Wheel']);

        // Closed: read again from disk.
        await connection.sendNotification('textDocument/didClose', { textDocument: { uri: uriOf('wheels.kerml') } });
        expect(await elementsOf('wheels.kerml')).toEqual(['package wheels', 'class Wheel']);
        expect(await typingResolves()).toBe(true);

        // Changed on disk while closed.
        writeFileSync(join(folder, 'wheels.kerml'), 'package wheels {\n    class Wheel;\n    classifier Rim;\n}\n');
        await connection.sendNotification('workspace/didChangeWatchedFiles', { changes: [{ uri: uriOf('wheels.kerml'), type: 2 }] });
        expect(await elementsOf('wheels.kerml')).toEqual(['package wheels', 'class Wheel', 'classifier Rim']);
        expect(await typingResolves()).toBe(true);

        // Created on disk, never opened.
        writeFileSync(join(folder, 'tyres.kerml'), 'package tyres {\n    class Tyre;\n}\n');
        await connection.sendNotification('workspace/didChangeWatchedFiles', { changes: [{ uri: uriOf('tyres.kerml'), type: 1 }] });
        expect(await elementsOf('tyres.kerml')).toEqual(['package tyres', 'class Tyre']);

        await connection.sendRequest('shutdown');
        await connection.sendNotification('exit');
    } finally {
        connection.dispose();
        child.kill();
        rmSync(folder, { recursive: true, force: true });
    }
}, 30_000);
