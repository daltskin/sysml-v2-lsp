import { CommonToken } from 'antlr4ng';
import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { tokenEndPosition, tokenToRange } from '../../server/src/parser/positionUtils.js';

/** A token with `text` starting at the 1-based `line` and 0-based `column`, as the lexer gives it. */
function token(text: string | undefined, line: number, column: number): CommonToken {
    const t = CommonToken.fromType(1, text);
    t.line = line;
    t.column = column;
    return t;
}

/** The range of the symbol `name` (or its declaration text) in `text`, as `line:character-line:character`. */
function rangeOf(uri: string, text: string, name: string): string | undefined {
    const dm = new DocumentManager();
    dm.parse(TextDocument.create(uri, uri.endsWith('.kerml') ? 'kerml' : 'sysml', 1, text));
    const symbol = dm.getSymbolTable(uri)!.getSymbolsForUri(uri).find(s => s.name === name || s.declaration === name || s.shortName === name);
    const r = symbol?.range;
    return r && `${r.start.line}:${r.start.character}-${r.end.line}:${r.end.character}`;
}

describe('source positions of tokens', () => {
    it('ends a single-line token after its last character, on its own line', () => {
        expect(tokenEndPosition(token('Engine', 3, 4))).toEqual({ line: 2, character: 10 });
        expect(tokenToRange(token('Engine', 3, 4))).toEqual({ start: { line: 2, character: 4 }, end: { line: 2, character: 10 } });
    });

    it('ends a token spanning lines on its last line, after its last character', () => {
        expect(tokenEndPosition(token('/*\n * a\n */', 5, 8))).toEqual({ line: 6, character: 3 });
        expect(tokenEndPosition(token('/* a\n*/', 1, 0))).toEqual({ line: 1, character: 2 });
    });

    it('counts lines by line feeds, as the lexer does, also with carriage returns', () => {
        expect(tokenEndPosition(token('/*\r\n a\r\n */', 1, 0))).toEqual({ line: 2, character: 3 });
    });

    it('ends a token whose text ends with a line feed at the start of the next line', () => {
        expect(tokenEndPosition(token('// note\n', 2, 4))).toEqual({ line: 2, character: 0 });
    });

    it('counts characters on the last line in UTF-16 code units, as LSP positions do', () => {
        expect(tokenEndPosition(token('/*\n 𝒜 */', 1, 0))).toEqual({ line: 1, character: 6 });
    });

    it('gives a token without text a length of one', () => {
        expect(tokenEndPosition(token(undefined, 1, 2))).toEqual({ line: 0, character: 3 });
    });
});

describe('source positions of elements ending in a multi-line token', () => {
    const rep = [
        'package P {',
        '    calc def Square {',
        '        rep inPython language "Python"',
        '        /*',
        '         * def square(x: float) -> float:',
        '         */',
        '        language "alf" /* a',
        '           b */',
        '    }',
        '}',
        '',
    ].join('\n');

    it('ends a textual representation at the end of its body (SysML 8.2.2.4.3)', () => {
        expect(rangeOf('file:///p/a.sysml', rep, 'inPython')).toBe('2:8-5:11');
        expect(rangeOf('file:///p/a.sysml', rep, 'language "alf"')).toBe('6:8-7:15');
    });

    it('ends one the same way in a KerML document (KerML 8.2.3.3.3)', () => {
        const kerml = 'package K {\n    class C {\n        rep <r> language "ocl" /*\n           self.x > 0 */\n    }\n}\n';
        expect(rangeOf('file:///p/a.kerml', kerml, 'r')).toBe('2:8-3:24');
    });

    it('ends one in a document with carriage returns on the same lines', () => {
        expect(rangeOf('file:///p/b.sysml', rep.replace(/\n/g, '\r\n'), 'inPython')).toBe('2:8-5:11');
    });

    it('leaves the ranges of its owner and of elements ending in a single-line token unchanged', () => {
        expect(rangeOf('file:///p/a.sysml', rep, 'Square')).toBe('1:4-8:5');
        expect(rangeOf('file:///p/c.sysml', 'package Q {\n    part def E;\n    rep r language "c" /* one line */\n}\n', 'r')).toBe('2:4-2:37');
        expect(rangeOf('file:///p/c.sysml', 'package Q {\n    part def E;\n}\n', 'E')).toBe('1:4-1:15');
    });
});

