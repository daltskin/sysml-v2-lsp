import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const serverPath = fileURLToPath(new URL('../../dist/server/server.js', import.meta.url));

/** A KerML document whose names include `part` and `state`, SysML keywords but KerML names (KerML 8.2.2.6). */
const KERML_TEXT = 'package P {\n    classifier part;\n    package state { classifier Inner; }\n}\n';

/** A SysML document whose names include `feature`, a KerML keyword but a SysML name. */
const SYSML_TEXT = 'package S {\n    part def feature;\n}\n';

type Match = { symbolId: string; qualifiedName: string | null; uri: string };

/**
 * Through the real LSP transport, with the DFA snapshots loaded at startup and documents parsed in
 * the worker, `sysml/elementLookup` finds every element again by the qualified name it reports
 * (KerML 8.2.3.5.1, 8.3.2.1.2): as is, made global (`$::`, KerML 7.2.5.1), and with the
 * `documentLanguage` of its document.
 */
it('finds every element again by the qualified name it reports, with the DFA snapshots loaded', async () => {
    const rpc = await import('../../server/node_modules/vscode-jsonrpc/lib/node/main.js');
    const child = fork(serverPath, ['--node-ipc'], { silent: true });
    const connection = rpc.createMessageConnection(new rpc.IPCMessageReader(child), new rpc.IPCMessageWriter(child));
    connection.onRequest('client/registerCapability', () => null);
    connection.onRequest('workspace/configuration', (params: { items: unknown[] }) => params.items.map(() => ({})));
    const logs: string[] = [];
    connection.onNotification('window/logMessage', (params: { message: string }) => logs.push(params.message));
    connection.listen();
    const lookup = async (queries: { name: string; documentLanguage?: string }[]) =>
        (await connection.sendRequest('sysml/elementLookup', { queries }) as { results: Record<string, Match[]> }).results;
    try {
        await connection.sendRequest('initialize', { processId: process.pid, rootUri: null, capabilities: {} });
        await connection.sendNotification('initialized', {});
        // The server loads the snapshots once initialized; the lookups below come after.
        const snapshotLoaded = () => logs.some(message => /^DFA snapshot loaded: [1-9]/.test(message));
        const deadline = Date.now() + 10_000;
        while (!snapshotLoaded() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
        expect(snapshotLoaded(), logs.join('\n')).toBe(true);
        await connection.sendNotification('textDocument/didOpen', { textDocument: { uri: 'file:///p.kerml', languageId: 'kerml', version: 1, text: KERML_TEXT } });
        await connection.sendNotification('textDocument/didOpen', { textDocument: { uri: 'file:///s.sysml', languageId: 'sysml', version: 1, text: SYSML_TEXT } });

        // First, text neither grammar reads as a qualified name (a keyword both reserve, a missing
        // name, a name each reads only in the other) and a name nothing declares: no matches, and
        // the lookups after them still find their elements.
        const unread = ['P::package', 'P::', 'part::feature', 'P::Missing'];
        const none = await lookup(unread.map(name => ({ name })));
        for (const name of unread) expect(none[name], name).toEqual([]);

        // A document language other than kerml or sysml fails the whole request.
        await expect(lookup([{ name: 'P::part', documentLanguage: 'uml' }])).rejects.toMatchObject({ code: rpc.ErrorCodes.InvalidParams });

        const reported = await lookup([{ name: 'part' }, { name: 'Inner' }, { name: 'feature' }]);
        expect(reported.part.map(m => m.qualifiedName)).toEqual(['P::part']);
        expect(reported.Inner.map(m => m.qualifiedName)).toEqual(['P::state::Inner']);
        expect(reported.feature.map(m => m.qualifiedName)).toEqual(['S::feature']);

        for (const match of [...reported.part, ...reported.Inner, ...reported.feature]) {
            const name = match.qualifiedName!;
            const documentLanguage = match.uri.endsWith('.kerml') ? 'kerml' : 'sysml';
            const found = await lookup([{ name }, { name: `$::${name}` }]);
            expect(found[name].map(m => m.symbolId), name).toContain(match.symbolId);
            expect(found[`$::${name}`].map(m => m.symbolId), `$::${name}`).toEqual([match.symbolId]);
            const inLanguage = await lookup([{ name, documentLanguage }]);
            expect(inLanguage[name].map(m => m.symbolId), `${name} ${documentLanguage}`).toEqual([match.symbolId]);
        }

        await connection.sendRequest('shutdown');
        await connection.sendNotification('exit');
    } finally {
        connection.dispose();
        child.kill();
    }
}, 30_000);
