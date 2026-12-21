import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { rejectedTokenIndexes } from '../../server/src/parser/keywordAsName.js';
import { flagUnknownIdentifiers, validateKeywordsFromTokens } from '../../server/src/parser/parseWorker.js';
import { DiagnosticsProvider } from '../../server/src/providers/diagnosticsProvider.js';
import { validateKeywords } from '../../server/src/providers/keywordValidator.js';
import { SemanticValidator } from '../../server/src/providers/semanticValidator.js';

/** The diagnostics of `text`, opened in a document of `language`, by the check that reports them. */
function diagnosticsOf(language: 'kerml' | 'sysml', text: string) {
    const dm = new DocumentManager();
    const uri = `file:///c/doc.${language}`;
    const result = dm.parse(TextDocument.create(uri, language, 1, `${text}\n`));
    const grammar = result.language.grammar;
    return {
        syntax: new DiagnosticsProvider(dm).getDiagnostics(uri).map(d => d.message),
        // The main thread's and the parse worker's keyword checks give the same messages.
        keywords: validateKeywords(result).map(d => d.message),
        workerKeywords: validateKeywordsFromTokens(grammar, result.tokenStream, undefined, rejectedTokenIndexes(grammar, result.tree, result.errors.map(e => e.offendingSymbol), result.tokenStream.getTokens()), result.tree).map(d => d.message),
        unknown: flagUnknownIdentifiers(grammar, result.tokenStream).map(d => d.message),
        semantic: (code: string) => new SemanticValidator(dm).validate(uri).filter(d => d.code === code).map(d => d.message),
    };
}

describe('keyword diagnostics by the document\'s language', () => {
    it('matches a misspelled keyword against KerML\'s keywords (KerML 8.2.2.6)', () => {
        const { keywords, workerKeywords, unknown } = diagnosticsOf('kerml', 'package P { clasifier A; behavor B; }');
        const expected = ["Unknown keyword 'clasifier'. Did you mean 'classifier'?", "Unknown keyword 'behavor'. Did you mean 'behavior'?"];
        expect(keywords).toEqual(expected);
        expect(workerKeywords).toEqual(expected);
        expect(unknown).toEqual([
            "Unexpected 'clasifier'. Expected a KerML keyword (package, classifier, feature, behavior, etc.)",
            "Unexpected 'behavor'. Expected a KerML keyword (package, classifier, feature, behavior, etc.)",
        ]);
    });

    it('says a keyword only SysML has is not a KerML one (SysML 8.2.2.1.2)', () => {
        const { keywords, workerKeywords, unknown } = diagnosticsOf('kerml', 'package P { part def A; action b; }');
        const expected = ["'part' is a SysML keyword, not a KerML one", "'def' is a SysML keyword, not a KerML one", "'action' is a SysML keyword, not a KerML one"];
        expect(keywords).toEqual(expected);
        expect(workerKeywords).toEqual(expected);
        expect(unknown).toEqual([]);
    });

    it('flags an unknown word where a KerML statement starts, and a reserved KerML keyword used as a name', () => {
        expect(diagnosticsOf('kerml', 'package P { banana A; }').unknown).toEqual(["Unexpected 'banana'. Expected a KerML keyword (package, classifier, feature, behavior, etc.)"]);
        expect(diagnosticsOf('kerml', 'package P { classifier class; }').syntax).toEqual(["'class' is a reserved KerML keyword and cannot be used as a name. Consider renaming it (e.g., 'myClass')."]);
    });

    it('does not treat a function call at the start of a body expression as a misplaced keyword', () => {
        const sysml = diagnosticsOf('sysml', [
            'package P {',
            '  private import NumericalFunctions::*;',
            '  constraint def C {',
            '    in x : ScalarValues::Integer[1..*];',
            '    sum(x) <= 42',
            '  }',
            '}',
        ].join('\n'));
        expect([sysml.syntax, sysml.keywords, sysml.workerKeywords, sysml.unknown]).toEqual([[], [], [], []]);

        const kerml = diagnosticsOf('kerml', [
            'package P {',
            '  private import NumericalFunctions::*;',
            '  inv { isZero(0) }',
            '}',
        ].join('\n'));
        expect([kerml.syntax, kerml.keywords, kerml.workerKeywords, kerml.unknown]).toEqual([[], [], [], []]);

        const sysmlControl = diagnosticsOf('sysml', 'package P { constraint def C { 42 <= 42 } }');
        const kermlControl = diagnosticsOf('kerml', 'package P { inv { 0 == 0 } }');
        expect([sysmlControl.syntax, sysmlControl.workerKeywords, sysmlControl.unknown]).toEqual([[], [], []]);
        expect([kermlControl.syntax, kermlControl.workerKeywords, kermlControl.unknown]).toEqual([[], [], []]);

        expect(diagnosticsOf('sysml', 'package P { banana A; }').unknown).toEqual([
            "Unexpected 'banana'. Expected a SysML keyword (package, part, attribute, action, etc.)",
        ]);
    });

    it('never flags the name of a metadata annotation, written with `@` or `#` (KerML 8.2.5.12)', () => {
        const checks = diagnosticsOf('kerml', 'package P { metaclass Classifed; metaclass Clasified; @Classifed { } classifier C { @Clasified; } #Classifed feature f; }');
        expect([checks.keywords, checks.workerKeywords, checks.unknown]).toEqual([[], [], []]);
    });

    it.each([
        'end #cause cause1 : A;',
        'end #cause origin1 : A;',
        "end #cause 'cause1' : A;",
        'end #CauseAndEffect::cause cause1 : A;',
        'end #effect #cause cause1 : A;',
        'end #cause <cause1> cause2 : A;',
        'end #cause\n cause1 // name, not a keyword\n : A;',
        '#cause atribute : A;',
        '#cause atribute : A = null;',
        '#cause atribute : A { attribute b : A; }',
    ])('accepts a metadata-prefixed usage name: %s (SysML 8.2.2.27)', member => {
        const checks = diagnosticsOf('sysml', `package P { part def A; connection def Link { ${member} } }`);
        expect([checks.syntax, checks.keywords, checks.workerKeywords, checks.unknown]).toEqual([[], [], [], []]);
    });

    it('does not hide a nearby typo or syntax error when a metadata-prefixed usage has a name', () => {
        const checks = diagnosticsOf('sysml', 'package P { part def A; connection def Link { end #cause cause1 : A; atribute def B; part def C { in attribute in y; } } }');
        expect(checks.keywords).toEqual(["Unknown keyword 'atribute'. Did you mean 'attribute'?"]);
        expect(checks.workerKeywords).toEqual(checks.keywords);
        expect(checks.unknown).toEqual(["Unexpected 'atribute'. Expected a SysML keyword (package, part, attribute, action, etc.)"]);
        expect(checks.syntax.some(message => message.startsWith("extraneous input 'in'"))).toBe(true);
    });

    it.each([
        '#cause atribute b : A;',
        '#cause atribute b {}',
        '#cause atribute def B;',
    ])('keeps typo hints when recovery leaves an incomplete metadata-prefixed usage: %s', member => {
        const checks = diagnosticsOf('sysml', `package P { part def A; connection def Link { ${member} } }`);
        expect(checks.syntax.length).toBeGreaterThan(0);
        expect(checks.keywords).toEqual(["Unknown keyword 'atribute'. Did you mean 'attribute'?"]);
        expect(checks.workerKeywords).toEqual(checks.keywords);
    });

    it('never flags a name spelled like a SysML keyword, nor a reference or an expression', () => {
        const checks = diagnosticsOf('kerml', [
            'package P {',
            '    classifier part; classifier action :> part;',
            '    feature state : part; feature item : action [1] redefines state;',
            '    function calc { in attribute : part; return : part; attribute }',
            '    // part def A; action b;',
            '    doc /* part def A; */',
            '}',
        ].join('\n'));
        expect([checks.syntax, checks.keywords, checks.workerKeywords, checks.unknown]).toEqual([[], [], [], []]);
    });

    it('never flags a name spelled like a SysML keyword in an expression or chain that parses (KerML 8.2.5.8)', () => {
        const checks = diagnosticsOf('kerml', [
            'package P {',
            '    feature part [*];',
            '    feature action [*];',
            '    feature v = 1 + part[1];',
            '    inv { action [1] == 1 }',
            '    feature w = (part [2]);',
            '    feature clas [*]; feature z = 1 + clas[1];',
            '}',
        ].join('\n'));
        expect([checks.syntax, checks.keywords, checks.workerKeywords, checks.unknown]).toEqual([[], [], [], []]);
        // Next to a member with a syntax error, only that member's words are checked.
        const mixed = diagnosticsOf('kerml', 'package P { feature part [*]; part def A; feature v = 1 + part[1]; }');
        expect(mixed.keywords).toEqual(["'part' is a SysML keyword, not a KerML one", "'def' is a SysML keyword, not a KerML one"]);
        expect(mixed.workerKeywords).toEqual(mixed.keywords);
    });

    it('gives the same keyword diagnostics on the main thread and in the parse worker, also after `->` in a broken member', () => {
        for (const text of [
            'package A { feature w; feature v = w->part { in x; x } +; }',
            'package A { feature w; feature v = w->clas { in x; x } +; }',
            'package A { part def X; feature v = 1 + part[1]; }',
        ]) {
            const { keywords, workerKeywords } = diagnosticsOf('kerml', text);
            expect(workerKeywords, text).toEqual(keywords);
        }
        // `part` after `->` is an invocation's target, a name.
        expect(diagnosticsOf('kerml', 'package A { feature w; feature v = w->part { in x; x } +; }').workerKeywords).toEqual([]);
    });

    it('hints at a reserved KerML keyword used as a name, as KerML reserves every keyword (KerML 8.2.2.1)', () => {
        // `feature`, `type` and `step` are names in SysML only (its `unreservedKeyword`).
        for (const [text, word] of [['package P { class then feature x; }', 'then'], ['package P { class then type t; }', 'then'], ['package P { class then; }', 'then']]) {
            expect(diagnosticsOf('kerml', text).syntax, text).toContain(`'${word}' is a reserved KerML keyword and cannot be used as a name. Consider renaming it (e.g., 'myThen').`);
        }
        // In SysML, a name may still be followed by an unreserved keyword used as a name.
        expect(diagnosticsOf('sysml', 'package P { part def then feature; }').syntax.filter(m => m.includes('reserved'))).toEqual([]);
    });

    it('keeps SysML\'s keyword messages in a SysML document', () => {
        const { keywords, workerKeywords, unknown } = diagnosticsOf('sysml', 'package P { atribute def A; part def B; }');
        expect(keywords).toEqual(["Unknown keyword 'atribute'. Did you mean 'attribute'?"]);
        expect(workerKeywords).toEqual(["Unknown keyword 'atribute'. Did you mean 'attribute'?"]);
        expect(unknown).toEqual(["Unexpected 'atribute'. Expected a SysML keyword (package, part, attribute, action, etc.)"]);
        expect(diagnosticsOf('sysml', 'package P { part def part; }').syntax).toEqual(["'part' is a reserved SysML keyword and cannot be used as a name. Consider renaming it (e.g., 'myPart')."]);
    });
});
