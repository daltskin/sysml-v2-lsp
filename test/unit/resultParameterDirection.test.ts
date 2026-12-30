import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { SemanticValidator } from '../../server/src/providers/semanticValidator.js';
import { DiagnosticSeverity, Range } from 'vscode-languageserver/node';

const uri = 'test://result-direction.sysml';
const CODE = 'invalid-parameter-direction';

function parse(text: string): DocumentManager {
    const dm = new DocumentManager();
    const { errors } = dm.parse(TextDocument.create(uri, 'sysml', 1, text));
    expect(errors).toEqual([]);
    return dm;
}

/** The text a single-line range covers. */
function textAt(text: string, range: Range): string {
    expect(range.end.line).toBe(range.start.line);
    return text.split('\n')[range.start.line].slice(range.start.character, range.end.character);
}

function directionDiagnostics(text: string) {
    return new SemanticValidator(parse(text)).validate(uri).filter(d => d.code === CODE);
}

/** Each declaration whose body can hold a result parameter (SysML 8.2.2.19, 8.2.2.20, 7.22 to 7.25). */
const OWNERS = [
    'calc def C', 'calc c', 'constraint def C', 'constraint c', 'assert constraint c',
    'case def C', 'case c', 'analysis def C', 'analysis c', 'verification def C', 'verification c',
    'use case def C', 'use case c',
];
const inBody = (owner: string, member: string) => `package Demo {
    attribute def Mass;
    part def P;
    calc def K;
    metadata def MD;
    ${owner} { ${member} }
}`;

describe('direction of a result parameter (SysML 8.2.2.19, KerML 8.3.4.6.4, 8.3.4.7.8)', () => {
    describe.each(OWNERS)('in `%s`', owner => {
        it.each(['in', 'inout'])('reports `return %s` as an error on the direction keyword', direction => {
            const text = inBody(owner, `return ${direction} r : Mass;`);
            const diagnostics = directionDiagnostics(text);
            expect(diagnostics).toHaveLength(1);
            expect(diagnostics[0].severity).toBe(DiagnosticSeverity.Error);
            expect(diagnostics[0].message).toBe("The result parameter 'r' must have direction out");
            expect(textAt(text, diagnostics[0].range)).toBe(direction);
            expect(diagnostics[0].range.start.character).toBe(text.split('\n')[5].indexOf(`return ${direction}`) + 'return '.length);
        });

        it.each(['return out r : Mass;', 'return r : Mass;', 'return : Mass;'])('does not report `%s`', member => {
            expect(directionDiagnostics(inBody(owner, member))).toEqual([]);
        });
    });

    it.each([
        'private return in r : Mass;',
        'return in attribute r : Mass;',
        'return in ref r : Mass;',
        'return in abstract part r : P;',
        'return in derived constant attribute r : Mass;',
        'return in calc r : K { in x : Mass; }',
        'return in r : Mass = 1;',
    ])('reports `%s`, whatever the usage and its other prefixes', member => {
        const text = inBody('calc def C', member);
        const diagnostics = directionDiagnostics(text);
        expect(diagnostics).toHaveLength(1);
        expect(textAt(text, diagnostics[0].range)).toBe('in');
    });

    it.each([
        ['return in r : Mass = a;', "The result parameter 'r' must have direction out"],
        ['return in <s> r : Mass;', "The result parameter 'r' must have direction out"],
        ['return in <s> : Mass;', "The result parameter 's' must have direction out"],
        ['return in calc c { return y : Mass; }', "The result parameter 'c' must have direction out"],
        ['return in :>> base;', "The result parameter 'base' must have direction out"],
        ['return in : Mass = a;', "The result parameter 'a' must have direction out"],
        ['return in = a;', "The result parameter 'a' must have direction out"],
        ['return inout attribute = a + 1;', "The result parameter 'a + 1' must have direction out"],
        ['return in assert x;', "The result parameter 'assert x' must have direction out"],
        ['return in bind a = base;', "The result parameter 'a→base' must have direction out"],
        ["return in bind 'in x' = base;", "The result parameter 'in x→base' must have direction out"],
        ['return in#MD attribute;', "The result parameter '#MD attribute' must have direction out"],
        ['return in;', 'The result parameter must have direction out'],
        ['return in { attribute z : Mass; }', 'The result parameter must have direction out'],
        ['return in : Mass;', 'The result parameter must have direction out'],
        ['return in :> base;', 'The result parameter must have direction out'],
        ['return in attribute : Mass;', 'The result parameter must have direction out'],
        ['return in attribute;', 'The result parameter must have direction out'],
        ['return in calc { return y : Mass; }', 'The result parameter must have direction out'],
        ['return in calc { a + a }', 'The result parameter must have direction out'],
    ])('shows neither the direction nor the type of `%s` in the message', (member, message) => {
        const diagnostics = directionDiagnostics(inBody('calc def C', `in a : Mass; attribute base : Mass; attribute 'in x' : Mass; constraint x; ${member}`));
        expect(diagnostics.map(d => d.message)).toEqual([message]);
    });

    it('covers a result parameter in an expression body (KerML 8.2.5.7.1), and not its other parameters', () => {
        const text = inBody('calc def C', 'in xs : Mass [*]; xs->select {in x : Mass; return in r : Mass; x == r}');
        const diagnostics = directionDiagnostics(text);
        expect(diagnostics.map(d => textAt(text, d.range))).toEqual(['in']);
        const symbols = parse(text).getSymbolTable(uri)!.getSymbolsForUri(uri);
        expect(symbols.filter(s => s.isReturn).map(s => s.name)).toEqual(['r']);
        expect(diagnostics[0].data).toEqual({ symbolId: symbols.find(s => s.name === 'r')!.symbolId });
    });

    it.each([
        'in a : Mass; out b : Mass; inout c : Mass; return r : Mass;',
        'return calc c { in x : Mass; inout y : Mass; }',
        "in 'return' : Mass; return r : Mass;",
        'action a { in x : Mass; inout y : Mass; }',
    ])('does not report the parameters of `%s`', body => {
        expect(directionDiagnostics(inBody('calc def C', body))).toEqual([]);
    });

    it.each([
        ['the direction of its owned cross feature (SysML 8.2.2.6.2)', 'return end in c : Mass attribute e;'],
        ['a result parameter named `in`', "return 'in' : Mass;"],
        ['notes with `return in`', 'return // return in x\n r : Mass; // return in x'],
        ['a documentation with `return in`', 'return r : Mass { doc /* return in x : Mass; */ }'],
    ])('does not take as the direction of a result parameter: %s', (_, body) => {
        const text = inBody('calc def C', `${body}\n`);
        expect(directionDiagnostics(text)).toEqual([]);
        expect(parse(text).getSymbolTable(uri)!.getSymbolsForUri(uri).filter(s => s.isReturn)).toHaveLength(1);
    });

    it('is also reported by the static validation of symbols', () => {
        const symbols = parse(inBody('calc def C', 'return in r : Mass;')).getSymbolTable(uri)!.getSymbolsForUri(uri);
        const diagnostics = SemanticValidator.validateSymbols(symbols, new Set()).filter(d => d.code === CODE);
        expect(diagnostics.map(d => d.data)).toEqual([{ symbolId: symbols.find(s => s.name === 'r')!.symbolId }]);
    });

    it('is in the diagnostics of `sysml/model` by symbol ID, and the parameter stays an out result', () => {
        const text = inBody('calc def C', 'return in r : Mass;');
        const dm = parse(text);
        const id = dm.getSymbolTable(uri)!.getSymbolsForUri(uri).find(s => s.name === 'r')!.symbolId;
        const model = new SysMLModelProvider(dm).getModel(uri, 1, ['elements', 'diagnostics']);

        const diagnostics = model.diagnostics!.filter(d => d.code === CODE);
        expect(diagnostics).toEqual([expect.objectContaining({
            id, elementName: 'r', severity: 'error', message: "The result parameter 'r' must have direction out",
        })]);
        expect(textAt(text, diagnostics[0].range)).toBe('in');

        const calc = model.elements![0].children.find(e => e.name === 'C')!;
        expect(calc.children[0].attributes).toEqual(expect.objectContaining({ direction: 'out', isReturn: true }));
    });
});

describe('result parameter in KerML (KerML 8.2.5.7.1 ReturnFeatureMember)', () => {
    const kermlUri = 'test://result-direction.kerml';
    const kerml = (member: string, owner = 'function F') => `package Demo {
    datatype Mass;
    function G;
    ${owner} { ${member} }
}`;
    const KERML_OWNERS = ['function F', 'predicate F', 'expr f', 'bool f', 'inv f'];

    function parseKerML(text: string): DocumentManager {
        const dm = new DocumentManager();
        const { errors } = dm.parse(TextDocument.create(kermlUri, 'kerml', 1, text));
        expect(errors).toEqual([]);
        return dm;
    }
    const diagnosticsOf = (text: string) =>
        new SemanticValidator(parseKerML(text)).validate(kermlUri).filter(d => d.code === CODE);
    const symbolsOf = (text: string) => parseKerML(text).getSymbolTable(kermlUri)!.getSymbolsForUri(kermlUri);

    describe.each(KERML_OWNERS)('in `%s`', owner => {
        it.each(['in', 'inout'])('reports `return %s` as an error on the direction keyword', direction => {
            const text = kerml(`return ${direction} r : Mass;`, owner);
            const diagnostics = diagnosticsOf(text);
            expect(diagnostics.map(d => [d.severity, d.message]))
                .toEqual([[DiagnosticSeverity.Error, "The result parameter 'r' must have direction out"]]);
            expect(textAt(text, diagnostics[0].range)).toBe(direction);
        });

        it.each(['return out r : Mass;', 'return r : Mass;', 'return : Mass;', 'return feature r : Mass;'])('does not report `%s`, a result parameter', member => {
            const text = kerml(member, owner);
            expect(diagnosticsOf(text)).toEqual([]);
            expect(symbolsOf(text).filter(s => s.isReturn)).toHaveLength(1);
        });
    });

    it.each([
        ['return in r : Mass = a;', "The result parameter 'r' must have direction out"],
        ['return in feature = a;', "The result parameter 'a' must have direction out"],
        ['return in : Mass;', 'The result parameter must have direction out'],
        ['return in feature;', 'The result parameter must have direction out'],
    ])('shows neither the direction nor the type of `%s` in the message', (member, message) => {
        expect(diagnosticsOf(kerml(`in a : Mass; ${member}`)).map(d => d.message)).toEqual([message]);
    });

    it('marks only the result parameter, not other parameters or its own members', () => {
        const symbols = symbolsOf(kerml('in a : Mass; out b : Mass; feature c : Mass; return expr e : G { in x : Mass; }'));
        expect(symbols.filter(s => s.isReturn).map(s => s.name)).toEqual(['e']);
    });

    it('is an out result in `sysml/model`, whatever direction is written, with the error by symbol ID', () => {
        const text = kerml('in a : Mass; return in r : Mass;');
        const model = new SysMLModelProvider(parseKerML(text)).getModel(kermlUri, 1, ['elements', 'diagnostics']);
        const [a, r] = model.elements![0].children.find(e => e.name === 'F')!.children;
        expect(a.attributes).toEqual(expect.objectContaining({ direction: 'in' }));
        expect(a.attributes['isReturn']).toBeUndefined();
        expect(r.attributes).toEqual(expect.objectContaining({ direction: 'out', isReturn: true }));
        const diagnostics = model.diagnostics!.filter(d => d.code === CODE);
        expect(diagnostics.map(d => d.id)).toEqual([symbolsOf(text).find(s => s.name === 'r')!.symbolId]);
        expect(textAt(text, diagnostics[0].range)).toBe('in');
    });
});
