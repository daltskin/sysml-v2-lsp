/**
 * Go-to-definition on standard-library names, quoted short names (`'Ω'`,
 * SI.sysml: `attribute <'Ω'> ohm`) included: to the element the name resolves
 * to by ID, at its declaration in the library's document.
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { describe, expect, it } from 'vitest';

const TEXT = `package P {
    private import SI::*;
    private import SI::'Ω';
    attribute byShortName = 'Ω';
    attribute byName = ohm;
    attribute qualifiedShortName = SI::'Ω';
    attribute qualifiedName = SI::ohm;
    attribute subsetting :> 'Ω';
    attribute quantity = 1 ['Ω'];
    attribute unquotedShortName = kg;
    attribute missing = 'Ωx';
}
`;

/** The 0-based line of SI.sysml declaring `declaration`. */
function lineInSI(declaration: string): number {
    const si = resolve(__dirname, '..', '..', 'sysml.library', 'Domain Libraries', 'Quantities and Units', 'SI.sysml');
    return readFileSync(si, 'utf8').split('\n').findIndex(line => line.includes(declaration));
}

/** Go-to-definition at `column` (0-based) of the line of TEXT starting with `linePrefix`. */
async function definitionAt(linePrefix: string, column: number) {
    const { TextDocument } = await import('vscode-languageserver-textdocument');
    const { DocumentManager } = await import('../../server/src/documentManager.js');
    const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
    const uri = 'test://library-navigation.sysml';
    const dm = new DocumentManager();
    dm.parse(TextDocument.create(uri, 'sysml', 1, TEXT));
    const line = TEXT.split('\n').findIndex(l => l.trimStart().startsWith(linePrefix));
    expect(line).toBeGreaterThanOrEqual(0);
    return new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position: { line, character: column } });
}

/** The column of the last `text` on the line of TEXT starting with `linePrefix`. */
function columnOf(linePrefix: string, text: string): number {
    const line = TEXT.split('\n').find(l => l.trimStart().startsWith(linePrefix))!;
    return line.lastIndexOf(text);
}

describe('Definition Provider: standard-library short names', () => {
    it.each([
        ['a quoted short name in a value', 'attribute byShortName', "'Ω'"],
        ['the name of the same element', 'attribute byName', 'ohm'],
        ['a qualified quoted short name', 'attribute qualifiedShortName', "'Ω'"],
        ['a qualified name', 'attribute qualifiedName', 'ohm'],
        ['a quoted short name in a membership import', "private import SI::'Ω'", "'Ω'"],
        ['a quoted short name in a subsetting', 'attribute subsetting', "'Ω'"],
        ['a quoted short name as the unit of a quantity', 'attribute quantity', "'Ω'"],
    ])('goes to the declaration of ohm from %s', async (_case, linePrefix, name) => {
        const start = columnOf(linePrefix, name);
        // On the opening quote (or first character) and inside the name.
        for (const column of [start, start + 1]) {
            const location = await definitionAt(linePrefix, column);
            expect(location).not.toBeNull();
            expect(fileURLToPath(location!.uri)).toMatch(/SI\.sysml$/);
            expect(location!.range.start.line).toBe(lineInSI("attribute <'Ω'> ohm"));
        }
    });

    it('goes to the declaration of an unquoted short name (kg)', async () => {
        const location = await definitionAt('attribute unquotedShortName', columnOf('attribute unquotedShortName', 'kg'));
        expect(location).not.toBeNull();
        expect(fileURLToPath(location!.uri)).toMatch(/SI\.sysml$/);
        expect(location!.range.start.line).toBe(lineInSI('attribute <kg> kilogram'));
    });

    it('finds nothing for a quoted name the library does not have', async () => {
        const location = await definitionAt('attribute missing', columnOf('attribute missing', "'Ωx'") + 1);
        expect(location).toBeNull();
    });
});

describe('Definition and hover: a declaration with a standard library general', () => {
    const DECLARATIONS = `package Q {
    attribute def Mass :> ISQ::MassValue;
    part p :> Parts::parts;
    part bySubsets subsets Parts::parts;
    part byRedefines redefines Parts::parts;
    part byReferences references Parts::parts;
    part byWorkspace subsets L::local;
    attribute redefinedInPackage :>> ISQ::mass;
}
package L {
    part local;
}
`;

    /** Go to definition and hover on the name declared on `line` of DECLARATIONS. */
    async function atDeclaration(line: number, name: string) {
        return atColumn(line, DECLARATIONS.split('\n')[line].indexOf(` ${name} `) + 2);
    }

    /** Go to definition and hover at `character` of `line` of DECLARATIONS. */
    async function atColumn(line: number, character: number) {
        const { TextDocument } = await import('vscode-languageserver-textdocument');
        const { DocumentManager } = await import('../../server/src/documentManager.js');
        const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
        const { HoverProvider } = await import('../../server/src/providers/hoverProvider.js');
        const uri = 'test://library-generals.sysml';
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, DECLARATIONS));
        const position = { line, character };
        const hover = new HoverProvider(dm).provideHover({ textDocument: { uri }, position });
        return {
            location: new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position }),
            hover: (hover?.contents as { value: string } | undefined)?.value ?? '',
        };
    }

    it.each([
        ['a specialization', 1, 'Mass', /ISQBase\.sysml$/, 'attribute def MassValue', 'ISQBase'],
        ['a subsetting', 2, 'p', /Parts\.sysml$/, 'abstract part parts', 'Parts'],
    ])('goes to the library general of %s, by ID, and hovers its declaration', async (_case, line, name, file, declaration, libraryPackage) => {
        const { location, hover } = await atDeclaration(line, name);
        expect(location).not.toBeNull();
        expect(fileURLToPath(location!.uri)).toMatch(file);
        expect(hover).toContain(`From: \`${libraryPackage}\``);
        expect(hover).toContain(declaration);
    });

    it.each([
        ['subsets', 3, 'bySubsets'],
        ['redefines', 4, 'byRedefines'],
        ['references', 5, 'byReferences'],
    ])('goes to the library general of a keyword %s, by ID', async (_keyword, line, name) => {
        const { location } = await atDeclaration(line, name);
        expect(location).not.toBeNull();
        expect(fileURLToPath(location!.uri)).toMatch(/Parts\.sysml$/);
    });

    it('goes to the workspace general of a keyword subsetting', async () => {
        const { location } = await atDeclaration(6, 'byWorkspace');
        expect(location?.uri).toBe('test://library-generals.sysml');
        expect(location?.range.start.line).toBe(10);
    });

    // KerML 8.2.3.5.1 resolves a redefined feature from the owning type's generals; a package has none, so the
    // qualified name is resolved as any other name.
    it.each([
        ['ISQ', /ISQ\.sysml$/],
        ['mass', /ISQBase\.sysml$/],
    ])('goes to the library element %s names in a redefinition owned by a package', async (name, file) => {
        const text = DECLARATIONS.split('\n')[7];
        const { location } = await atColumn(7, text.lastIndexOf(name) + 1);
        expect(location).not.toBeNull();
        expect(fileURLToPath(location!.uri)).toMatch(file);
    });
});

describe('Hover: a reference to a standard library element', () => {
    const REFERENCES = `package P {
    attribute m = ISQ::mass;
    attribute q = ISQ::MassValue;
}
`;

    /** The hover lines, without blank ones, at the last `name` on `line` of REFERENCES. */
    async function hoverLines(line: number, name: string): Promise<string[]> {
        const { TextDocument } = await import('vscode-languageserver-textdocument');
        const { DocumentManager } = await import('../../server/src/documentManager.js');
        const { HoverProvider } = await import('../../server/src/providers/hoverProvider.js');
        const uri = 'test://library-hover.sysml';
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, REFERENCES));
        const character = REFERENCES.split('\n')[line].lastIndexOf(name) + 1;
        const hover = new HoverProvider(dm).provideHover({ textDocument: { uri }, position: { line, character } });
        return ((hover?.contents as { value: string } | undefined)?.value ?? '').split('\n').filter(l => l);
    }

    it('marks the element it resolves to, by ID, as a standard library element, with its declaration and package', async () => {
        const lines = await hoverLines(1, 'mass');
        expect(lines[0]).toBe('**Standard Library** `ISQBase::mass`');
        expect(lines).toContain('```sysml');
        expect(lines.some(l => l.startsWith('attribute mass'))).toBe(true);
        expect(lines).toContain('Package: `ISQBase`');
    });

    it('shows a standard library element\'s documentation', async () => {
        const lines = await hoverLines(2, 'MassValue');
        expect(lines[0]).toBe('**Standard Library** `ISQBase::MassValue`');
        expect(lines).toContain('---');
        expect(lines.some(l => l.includes('name: Mass'))).toBe(true);
    });

    it('names no package for a library top-level package', async () => {
        const lines = await hoverLines(1, 'ISQ');
        expect(lines[0]).toBe('**Standard Library** `ISQ`');
        expect(lines.some(l => l.startsWith('Package:'))).toBe(false);
    });
});

describe('Definition: a declaration typed by a standard library element', () => {
    const TYPED = `package Q {
    attribute def Real;
}
package W {
    private import ScalarValues::*;
    attribute x : Real;
}
`;

    it('goes to the element its type resolves to by ID, not to a workspace element of the same name', async () => {
        const { TextDocument } = await import('vscode-languageserver-textdocument');
        const { DocumentManager } = await import('../../server/src/documentManager.js');
        const { DefinitionProvider } = await import('../../server/src/providers/definitionProvider.js');
        const uri = 'test://library-typing.sysml';
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, TYPED));
        const position = { line: 5, character: TYPED.split('\n')[5].indexOf(' x ') + 1 };
        const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position });
        expect(location).not.toBeNull();
        expect(fileURLToPath(location!.uri)).toMatch(/ScalarValues\.kerml$/);
    });
});
