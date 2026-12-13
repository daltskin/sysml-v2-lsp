/**
 * Tests for writing names as KerML `escapedName()` does (KerML 8.3.2.1.2), for qualified names
 * reported by the server, and for reading a qualified name written in the textual notation
 * (KerML 8.2.3.5.1).
 */
import { describe, expect, it } from 'vitest';
import {
    escapedName, escapedQualifiedName, joinQualifiedName, joinReference, parseQualifiedName,
} from '../../server/src/utils/identUtils.js';
import { SYSML_KEYWORDS, SYSML_RESERVED_KEYWORDS } from '../../server/src/utils/sysmlKeywords.js';
import { KERML_GRAMMAR, SYSML_GRAMMAR } from '../../server/src/language/grammarBinding.js';
import { KERML_LANGUAGE } from '../../server/src/language/languages.js';

/** SysML's reserved keywords, which these cases are written against. */
const SYSML = SYSML_RESERVED_KEYWORDS;

describe('escapedName', () => {
    it('keeps a basic name, including one spelled like an unreserved keyword of the grammar', () => {
        for (const name of ['Vehicle', '_x1', 'type', 'feature', 'var', 'class', 'datatype', 'bool']) expect(escapedName(name, SYSML)).toBe(name);
    });

    it('quotes a name spelled like a reserved keyword (SysML v2 7.2.2, 8.2.2.1.2)', () => {
        for (const name of ['part', 'specializes', 'true', 'language', 'locale', 'crosses']) expect(escapedName(name, SYSML)).toBe(`'${name}'`);
    });

    it('quotes a name that has not the form of a basic name', () => {
        expect(escapedName('P-1', SYSML)).toBe("'P-1'");
        expect(escapedName('Part Def', SYSML)).toBe("'Part Def'");
        expect(escapedName('a.b', SYSML)).toBe("'a.b'");
        expect(escapedName('a::b', SYSML)).toBe("'a::b'");
        expect(escapedName('~P', SYSML)).toBe("'~P'");
        expect(escapedName('$', SYSML)).toBe("'$'");
        expect(escapedName('1st', SYSML)).toBe("'1st'");
        expect(escapedName('Ω', SYSML)).toBe("'Ω'");
        expect(escapedName('', SYSML)).toBe("''");
    });

    it('escapes a quote, a backslash and control characters (KerML 8.2.2.3)', () => {
        expect(escapedName("it's", SYSML)).toBe("'it\\'s'");
        expect(escapedName('a\\b', SYSML)).toBe("'a\\\\b'");
        expect(escapedName('a\tb\nc', SYSML)).toBe("'a\\tb\\nc'");
        expect(escapedName('a\bb\fc"d', SYSML)).toBe("'a\\bb\\fc\"d'");
    });

    it('writes a carriage return `\\r`, which KerML Table 4 lacks, and other control characters as is', () => {
        expect(escapedName('a\rb', SYSML)).toBe("'a\\rb'");
        expect(escapedName('a\u0001b', SYSML)).toBe("'a\u0001b'");
    });

    it("takes the reserved keywords from the grammar: every lexer keyword its `name` rule doesn't accept", () => {
        const unreserved = ['assoc', 'behavior', 'bool', 'chains', 'class', 'classifier', 'composite',
            'conjugate', 'conjugates', 'conjugation', 'connector', 'const', 'datatype', 'differences',
            'disjoining', 'disjoint', 'expr', 'feature', 'featured', 'featuring', 'function', 'interaction',
            'intersects', 'inv', 'inverse', 'inverting', 'member', 'metaclass', 'multiplicity', 'namespace',
            'portion', 'predicate', 'redefinition', 'specialization', 'step', 'struct', 'subclassifier',
            'subset', 'subtype', 'type', 'typed', 'typing', 'unions', 'var'];
        expect([...SYSML_KEYWORDS].filter(keyword => !SYSML_RESERVED_KEYWORDS.has(keyword)).sort()).toEqual(unreserved.sort());
        for (const keyword of SYSML_RESERVED_KEYWORDS) expect(SYSML_KEYWORDS.has(keyword)).toBe(true);
    });
});

describe('escapedName in a KerML document', () => {
    it('quotes a KerML keyword, but not a word only SysML reserves (KerML 8.3.2.1.2, 8.2.2.1)', async () => {
        const { KERML_LANGUAGE } = await import('../../server/src/language/languages.js');
        const kerml = KERML_LANGUAGE.reservedKeywords;
        for (const name of ['part', 'action', 'state', 'def']) expect(escapedName(name, kerml)).toBe(name);
        for (const name of ['class', 'feature', 'type', 'member', 'behavior']) expect(escapedName(name, kerml)).toBe(`'${name}'`);
    });
});

describe('escapedQualifiedName', () => {
    it('writes each segment of an internal qualified name as escapedName() does', () => {
        expect(escapedQualifiedName(joinQualifiedName(['Q', 'P-1']), SYSML)).toBe("Q::'P-1'");
        expect(escapedQualifiedName(joinQualifiedName(['Q', 'Part Def', 'part']), SYSML)).toBe("Q::'Part Def'::'part'");
        expect(escapedQualifiedName(joinQualifiedName(['a::b', 'c']), SYSML)).toBe("'a::b'::c");
        expect(escapedQualifiedName(joinQualifiedName(["it's", ' x ']), SYSML)).toBe("'it\\'s'::' x '");
        expect(escapedQualifiedName(joinQualifiedName(['Q', 'Vehicle']), SYSML)).toBe('Q::Vehicle');
    });
});

describe('joinReference', () => {
    it('writes each name as escapedName() does, with `$::`, `.` and `~` outside the quotes', () => {
        expect(joinReference([{ global: false, names: ['P-1'] }], true, SYSML)).toBe("~'P-1'");
        expect(joinReference([{ global: false, names: ['Q', 'P-1'] }], true, SYSML)).toBe("~Q::'P-1'");
        expect(joinReference([{ global: false, names: ['tank a'] }, { global: false, names: ['out-1'] }], false, SYSML)).toBe("'tank a'.'out-1'");
        expect(joinReference([{ global: true, names: ['Q', 'part'] }], false, SYSML)).toBe("$::Q::'part'");
        expect(joinReference([{ global: false, names: ['Q', 'type'] }], false, SYSML)).toBe('Q::type');
        expect(joinReference([{ global: false, names: ['Q', 'class'] }], false, SYSML)).toBe('Q::class');
        expect(joinReference([{ global: false, names: ['Q', 'language'] }], false, SYSML)).toBe("Q::'language'");
    });
});

describe('parseQualifiedName', () => {
    const local = (...names: string[]) => ({ global: false, names });
    /** The SysML grammar alone, which these cases are written against. */
    const SYSML_ONLY = [SYSML_GRAMMAR];

    it('reads basic and unrestricted names, separated by `::`', () => {
        expect(parseQualifiedName("Q::'P-1'", SYSML_ONLY)).toEqual(local('Q', 'P-1'));
        expect(parseQualifiedName("Q::'part'", SYSML_ONLY)).toEqual(local('Q', 'part'));
        expect(parseQualifiedName("'Vehicle'", SYSML_ONLY)).toEqual(local('Vehicle'));
        expect(parseQualifiedName('Q::type', SYSML_ONLY)).toEqual(local('Q', 'type'));
        expect(parseQualifiedName("Q::'class'", SYSML_ONLY)).toEqual(local('Q', 'class'));
        expect(parseQualifiedName('Q::class', SYSML_ONLY)).toEqual(local('Q', 'class'));
        expect(parseQualifiedName("'a::b'::c", SYSML_ONLY)).toEqual(local('a::b', 'c'));
        expect(parseQualifiedName("'it\\'s'::'a\\\\b'", SYSML_ONLY)).toEqual(local("it's", 'a\\b'));
        expect(parseQualifiedName("''", SYSML_ONLY)).toEqual(local(''));
        expect(parseQualifiedName("Q :: 'P-1'", SYSML_ONLY)).toEqual(local('Q', 'P-1'));
        expect(parseQualifiedName("\tQ ::\n'P-1' ", SYSML_ONLY)).toEqual(local('Q', 'P-1'));
    });

    it('reads a global qualified name, `$::` first (KerML 7.2.5.1, 8.2.3.5.1)', () => {
        expect(parseQualifiedName('$::Q', SYSML_ONLY)).toEqual({ global: true, names: ['Q'] });
        expect(parseQualifiedName("$::Q::'P-1'", SYSML_ONLY)).toEqual({ global: true, names: ['Q', 'P-1'] });
        expect(parseQualifiedName("$ :: 'Root Def'", SYSML_ONLY)).toEqual({ global: true, names: ['Root Def'] });
    });

    it('reads names, whitespace and notes as the lexer does: any escape, only space, tab, CR and LF, `//` notes skipped', () => {
        // The lexer accepts any character after `\`; one KerML Table 4 doesn't list stays as written.
        expect(parseQualifiedName("E::'unk\\qx'", SYSML_ONLY)).toEqual(local('E', 'unk\\qx'));
        expect(parseQualifiedName("E::'a\\'b'", SYSML_ONLY)).toEqual(local('E', "a'b"));
        expect(parseQualifiedName("E::'line\nbreak'", SYSML_ONLY)).toEqual(local('E', 'line\nbreak'));
        expect(parseQualifiedName("\r\nQ\t::\r\nVehicle\n", SYSML_ONLY)).toEqual(local('Q', 'Vehicle'));
        expect(parseQualifiedName("Q:: // note\nVehicle", SYSML_ONLY)).toEqual(local('Q', 'Vehicle'));
        for (const space of ['\u00a0', '\u2003', '\f', '\v']) {
            expect(parseQualifiedName(`Q::${space}Vehicle`, SYSML_ONLY), JSON.stringify(space)).toBeUndefined();
        }
    });

    it('reads nothing from text that is not one qualified name', () => {
        for (const text of ['', ' ', 'Q::P-1', 'Q::part', 'Q::language', 'part', 'Part Def', 'Q::', '::Q', 'Q:::R',
            "Q::'open", '$Q', '$::', 'Q::$::R', 'a.b', '~P', 'Q::Vehicle;', 'Q Vehicle',
            'Q::/* c */Vehicle', "Q::'a\\'"]) {
            expect(parseQualifiedName(text, SYSML_ONLY), text).toBeUndefined();
        }
    });

    it('reads back what escapedQualifiedName() writes', () => {
        const names = ['Q', 'P-1', 'part', 'a::b', "it's", '', 'Ω', 'type', 'language', 'class', 'a\\b',
            '"x"', 'tab\there', 'line\nbreak', 'bs\bff\f', 'cr\rx', '$', '~P', 'a.b', '1st'];
        expect(parseQualifiedName(escapedQualifiedName(joinQualifiedName(names), SYSML), SYSML_ONLY)).toEqual(local(...names));
    });

    it('reads names in the notation of the grammar given: a keyword KerML reserves and SysML does not, and the reverse', () => {
        // `part` is a SysML keyword and a KerML name; `feature` the reverse (SysML v2 8.2.2.1.2, KerML 8.2.2.6).
        expect(parseQualifiedName('P::part', [KERML_GRAMMAR])).toEqual(local('P', 'part'));
        expect(parseQualifiedName('P::part', [SYSML_GRAMMAR])).toBeUndefined();
        expect(parseQualifiedName('P::feature', [SYSML_GRAMMAR])).toEqual(local('P', 'feature'));
        expect(parseQualifiedName('P::feature', [KERML_GRAMMAR])).toBeUndefined();
        expect(parseQualifiedName('$::part::x', [KERML_GRAMMAR])).toEqual({ global: true, names: ['part', 'x'] });
    });

    it('reads with the first grammar that reads the whole text, in either order, and with none reads nothing', () => {
        for (const grammars of [[KERML_GRAMMAR, SYSML_GRAMMAR], [SYSML_GRAMMAR, KERML_GRAMMAR]]) {
            expect(parseQualifiedName('P::part', grammars)).toEqual(local('P', 'part'));
            expect(parseQualifiedName('P::feature', grammars)).toEqual(local('P', 'feature'));
            expect(parseQualifiedName("P::'part'::'feature'", grammars)).toEqual(local('P', 'part', 'feature'));
            // A keyword both reserve, and a mix of one only KerML reads with one only SysML reads.
            expect(parseQualifiedName('P::package', grammars)).toBeUndefined();
            expect(parseQualifiedName('part::feature', grammars)).toBeUndefined();
        }
        expect(parseQualifiedName('P::Q', [])).toBeUndefined();
    });

    it('reads back what escapedQualifiedName() writes against KerML\'s reserved keywords, with the KerML grammar', () => {
        const names = ['Q', 'part', 'action', 'feature', 'class', 'a::b', "it's", 'type'];
        expect(parseQualifiedName(escapedQualifiedName(joinQualifiedName(names), KERML_LANGUAGE.reservedKeywords), [KERML_GRAMMAR]))
            .toEqual(local(...names));
    });
});
