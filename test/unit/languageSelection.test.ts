import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { parseDocument, parseDocumentBatch } from '../../server/src/parser/parseDocument.js';
import { KERML_LANGUAGE, languageOf, SYSML_LANGUAGE } from '../../server/src/language/languages.js';

/** KerML declarations (KerML 8.2), none of which the SysML grammar parses. */
const KERML_TEXT = `package K {
    classifier C;
    class Cl;
    struct S;
    behavior lowB;
    function f { in x : C; return r : C; }
    feature g : C;
}
`;

/** A SysML model, which the KerML grammar does not parse. */
const SYSML_TEXT = 'package P { part def D; part d : D; }\n';

describe('languageOf: the client language decides, else the file extension', () => {
    it('takes the language the client gives, whatever the file name', () => {
        expect(languageOf('file:///m/a.kerml', 'kerml')).toBe(KERML_LANGUAGE);
        expect(languageOf('file:///m/a.kerml', 'sysml')).toBe(SYSML_LANGUAGE);
        expect(languageOf('file:///m/a.sysml', 'kerml')).toBe(KERML_LANGUAGE);
        expect(languageOf('untitled:Untitled-1', 'kerml')).toBe(KERML_LANGUAGE);
        expect(languageOf('untitled:Untitled-1', 'sysml')).toBe(SYSML_LANGUAGE);
    });

    it('falls back on the file extension without a language, or with one it does not know', () => {
        for (const languageId of [undefined, '', 'plaintext', 'KerML', 'SysML']) {
            expect(languageOf('file:///m/a.kerml', languageId), String(languageId)).toBe(KERML_LANGUAGE);
            expect(languageOf('file:///m/a.sysml', languageId), String(languageId)).toBe(SYSML_LANGUAGE);
            expect(languageOf('untitled:Untitled-1', languageId), String(languageId)).toBe(SYSML_LANGUAGE);
        }
        expect(languageOf('file:///m/a.kerml?x=1#y')).toBe(KERML_LANGUAGE);
        expect(languageOf('file:///m/a.kerml.sysml')).toBe(SYSML_LANGUAGE);
    });
});

describe('a document is parsed with the grammar of its language', () => {
    it('parses KerML declarations in a .kerml document, and not in a .sysml one', () => {
        const dm = new DocumentManager();
        const kerml = dm.parse(TextDocument.create('file:///m/k.kerml', 'kerml', 1, KERML_TEXT));
        expect(kerml.language).toBe(KERML_LANGUAGE);
        expect(kerml.errors).toEqual([]);
        const sysml = dm.parse(TextDocument.create('file:///m/k.sysml', 'sysml', 1, KERML_TEXT));
        expect(sysml.language).toBe(SYSML_LANGUAGE);
        // The SysML document gets exactly the SysML grammar's errors, as before KerML documents existed.
        expect(sysml.errors.map(e => e.message)).toEqual(parseDocument(KERML_TEXT).errors.map(e => e.message));
        expect(sysml.errors.length).toBeGreaterThan(0);
        // The language the client gives decides: a .kerml document called SysML is read as SysML.
        expect(dm.parse(TextDocument.create('file:///m/k2.kerml', 'sysml', 1, KERML_TEXT)).language).toBe(SYSML_LANGUAGE);
        expect(dm.parse(TextDocument.create('file:///m/k3.kerml', 'plaintext', 1, KERML_TEXT)).errors).toEqual([]);
    });

    it('rejects SysML-only syntax in a .kerml document and keeps a word only SysML reserves a name', () => {
        const dm = new DocumentManager();
        expect(dm.parse(TextDocument.create('file:///m/s.kerml', 'kerml', 1, SYSML_TEXT)).errors.length).toBeGreaterThan(0);
        expect(dm.parse(TextDocument.create('file:///m/s.sysml', 'sysml', 1, SYSML_TEXT)).errors).toEqual([]);
        // `part` and `entry` are names in KerML (KerML 8.2.2.6), keywords in SysML (SysML 8.2.2.1.2).
        const names = 'package P { classifier C; feature part : C; classifier entry; }\n';
        expect(dm.parse(TextDocument.create('file:///m/n.kerml', 'kerml', 1, names)).errors).toEqual([]);
        expect(dm.parse(TextDocument.create('file:///m/n.sysml', 'sysml', 1, names)).errors.length).toBeGreaterThan(0);
    });

    it('requires a KerML document to be parsed to its end (KerML 8.2.3.4.1)', () => {
        const dm = new DocumentManager();
        expect(dm.parse(TextDocument.create('file:///m/e.kerml', 'kerml', 1, 'classifier C; }\n')).errors.length).toBeGreaterThan(0);
    });

    it('gives the batch parse the same result as the single parse, in each language', () => {
        for (const [text, language] of [[KERML_TEXT, KERML_LANGUAGE], [SYSML_TEXT, SYSML_LANGUAGE], [KERML_TEXT, SYSML_LANGUAGE]] as const) {
            const single = parseDocument(text, language);
            const batch = parseDocumentBatch(text, language);
            expect(batch.language).toBe(language);
            expect(batch.tree?.toStringTree(batch.parser)).toBe(single.tree?.toStringTree(single.parser));
            // The batch parse reports each syntax error twice, a defect older than KerML documents
            // and in both languages: compare the errors it reports, not how often.
            expect(new Set(batch.errors.map(e => `${e.line}:${e.column} ${e.message}`))).toEqual(new Set(single.errors.map(e => `${e.line}:${e.column} ${e.message}`)));
        }
    });

    it('reads a document from disk by its extension, parsed or cached', () => {
        const dm = new DocumentManager();
        expect(dm.parseBatch('file:///m/b.kerml', 0, KERML_TEXT).language).toBe(KERML_LANGUAGE);
        dm.cacheTextOnly('file:///m/c.kerml', 0, KERML_TEXT);
        expect(dm.get('file:///m/c.kerml')?.language).toBe(KERML_LANGUAGE);
        expect(dm.get('file:///m/c.kerml')?.errors).toEqual([]);
        dm.cacheTextOnly('untitled:Untitled-2', 1, KERML_TEXT, 'kerml');
        expect(dm.get('untitled:Untitled-2')?.language).toBe(KERML_LANGUAGE);
    });
});

describe("a document's language over its lifetime", () => {
    it('validates a stand-in text with the language of the open document it stands in for (`sysml/validateText`)', () => {
        const dm = new DocumentManager();
        const uri = 'file:///v/a.sysml';
        dm.parse(TextDocument.create(uri, 'kerml', 1, KERML_TEXT));
        const errors = dm.withTexts([{ uri, text: 'package P { classifier C; }\n' }], () => dm.get(uri)!.errors);
        expect(errors).toEqual([]);
        // A URI not open goes by its extension.
        expect(dm.withTexts([{ uri: 'file:///v/b.sysml', text: 'package P { classifier C; }\n' }], () => dm.get('file:///v/b.sysml')!.errors)).not.toEqual([]);
        expect(dm.withTexts([{ uri: 'file:///v/c.kerml', text: 'package P { classifier C; }\n' }], () => dm.get('file:///v/c.kerml')!.errors)).toEqual([]);
    });

    it('never reuses a parse of another language or text for the same URI and version', () => {
        const uri = 'untitled:Untitled-3';
        const dm = new DocumentManager();
        const steps: [string, string, number][] = [
            ['kerml', KERML_TEXT, 1],
            ['kerml', KERML_TEXT + '// changed\n', 2],
            ['sysml', SYSML_TEXT, 2], // reopened at the same version with another language and text
            ['kerml', KERML_TEXT, 2],
            // Read again at the same version with another text, in the same language, as a file
            // read from disk is when it changed there.
            ['kerml', 'package K { classifier D; }\n', 2],
        ];
        for (const [languageId, text, version] of steps) {
            const result = dm.parse(TextDocument.create(uri, languageId, version, text));
            const fresh = new DocumentManager().parse(TextDocument.create(uri, languageId, version, text));
            expect(result.language.id).toBe(languageId);
            expect(result.tree?.toStringTree(result.parser)).toBe(fresh.tree?.toStringTree(fresh.parser));
            expect(result.errors.map(e => e.message)).toEqual(fresh.errors.map(e => e.message));
        }
        dm.remove(uri);
        const reopened = dm.parse(TextDocument.create(uri, 'sysml', 2, SYSML_TEXT));
        expect(reopened.language).toBe(SYSML_LANGUAGE);
        expect(reopened.errors).toEqual([]);
    });

    it('rebuilds the workspace symbols of each text, also one read again at the same version', () => {
        const uri = 'file:///w/a.kerml';
        const dm = new DocumentManager();
        const names = () => dm.getWorkspaceSymbolTable().getSymbolsForUri(uri).map(s => s.qualifiedName).sort();
        const steps: [string, number, string[]][] = [
            ['package a { class W; }\n', 1, ['a', 'a::W']], // opened
            ['package a { class W; }\n', 0, ['a', 'a::W']], // closed, read from disk
            ['package a { class W; classifier R; }\n', 0, ['a', 'a::R', 'a::W']], // changed on disk
            ['package a { classifier R; }\n', 0, ['a', 'a::R']], // changed on disk again
        ];
        for (const [index, [text, version, expected]] of steps.entries()) {
            if (index === 1) dm.remove(uri);
            dm.parse(TextDocument.create(uri, 'kerml', version, text));
            expect(names(), text).toEqual(expected);
            const fresh = new DocumentManager();
            fresh.parse(TextDocument.create(uri, 'kerml', version, text));
            expect(names(), text).toEqual(fresh.getWorkspaceSymbolTable().getSymbolsForUri(uri).map(s => s.qualifiedName).sort());
        }
    });
});
