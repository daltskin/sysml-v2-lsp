import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import type { SysMLElementDTO } from '../../server/src/model/sysmlModelTypes.js';

const sysmlUri = 'test://negated.sysml';
const kermlUri = 'test://negated.kerml';

/** Every element of `uri` in the model, in document order, each before its children. */
function elementsOf(dm: DocumentManager, uri: string, version = 1): SysMLElementDTO[] {
    const todo = [...(new SysMLModelProvider(dm).getModel(uri, version, ['elements']).elements ?? [])].reverse();
    const found: SysMLElementDTO[] = [];
    while (todo.length > 0) {
        const element = todo.pop()!;
        found.push(element);
        todo.push(...[...element.children].reverse());
    }
    return found;
}

/** The elements of `text`, which must have no syntax error. */
function parsed(text: string, uri = sysmlUri): SysMLElementDTO[] {
    const dm = new DocumentManager();
    const result = dm.parse(TextDocument.create(uri, uri === kermlUri ? 'kerml' : 'sysml', 1, text));
    expect(result.errors, text).toEqual([]);
    return elementsOf(dm, uri);
}

/** The `isNegated` attribute of each element of type `type`, in document order. */
function negationsOf(elements: SysMLElementDTO[], type: string): unknown[] {
    return elements.filter(e => e.type === type).map(e => e.attributes['isNegated']);
}

/** `member` in a part definition, with the elements it names. */
const inPart = (member: string) => `package Demo {
    constraint def Limit;
    constraint c;
    attribute a : ScalarValues::Boolean;
    requirement def Safety;
    requirement safe : Safety;
    part engine;
    part def Engine {
        ${member}
    }
}`;

describe('negated assert constraint and satisfy requirement usages, and KerML invariants (KerML 8.3.4.7.5)', () => {
    it('marks only the negated ones of a part definition, named or not (SysML 7.20.3, 7.21.4)', () => {
        const elements = parsed(`package Demo {
    constraint def Limit;
    constraint overheated;
    requirement def Safety;
    part def Engine {
        assert constraint c1 : Limit;
        assert not constraint c2 : Limit;
        assert overheated;
        assert not overheated;
        satisfy requirement s1 : Safety;
        assert not satisfy requirement s2 : Safety;
    }
}`);
        expect(negationsOf(elements, 'assert constraint')).toEqual([undefined, true, undefined, true]);
        expect(negationsOf(elements, 'satisfy requirement')).toEqual([undefined, true]);
        const marked = elements.filter(e => 'isNegated' in e.attributes);
        expect(marked).toHaveLength(3);
    });

    it.each([
        'c;',
        'c { attribute x; }',
        'constraint;',
        'constraint {a}',
        'constraint n;',
        'constraint n : Limit;',
        'constraint : Limit;',
        'constraint n : Limit {a}',
    ])('tells `assert not %s` from the same usage without `not` (SysML 8.2.2.20)', rest => {
        expect(negationsOf(parsed(inPart(`assert ${rest}`)), 'assert constraint')).toEqual([undefined]);
        expect(negationsOf(parsed(inPart(`assert not ${rest}`)), 'assert constraint')).toEqual([true]);
    });

    it.each([
        'safe;',
        'safe by engine;',
        'safe { attribute x; }',
        'requirement n;',
        'requirement n : Safety;',
        'requirement : Safety;',
        'requirement n : Safety by engine;',
        'requirement n : Safety by engine { attribute x; }',
    ])('tells a negated `satisfy %s` from one that is not, with and without `assert` (SysML 8.2.2.21.2)', rest => {
        const negation = (prefix: string) => negationsOf(parsed(inPart(`${prefix}satisfy ${rest}`)), 'satisfy requirement');
        expect(negation('')).toEqual([undefined]);
        expect(negation('assert ')).toEqual([undefined]);
        expect(negation('not ')).toEqual([true]);
        expect(negation('assert not ')).toEqual([true]);
    });

    it('takes no `not` or `false` of an expression, a value or a nested element for the element\'s own (SysML 8.2.2.20)', () => {
        const negations = (member: string) => negationsOf(parsed(inPart(member)), 'assert constraint');
        expect(negations('assert constraint {not a}')).toEqual([undefined]);
        expect(negations('assert constraint n = not a;')).toEqual([undefined]);
        expect(negations('assert constraint {false}')).toEqual([undefined]);
        expect(negations('assert constraint n {assert not c;}')).toEqual([undefined, true]);
        expect(negations('assert not constraint n {assert c;}')).toEqual([true, undefined]);
        expect(negationsOf(parsed(inPart('satisfy safe {assert not c;}')), 'satisfy requirement')).toEqual([undefined]);
    });

    it('takes no name spelled like the keyword for the keyword (KerML 8.2.2.3)', () => {
        const members = `constraint 'not'; requirement 'not satisfy' : Safety;
        assert 'not';
        assert not 'not';
        assert constraint 'assert not' : Limit;
        satisfy 'not satisfy';
        not satisfy 'not satisfy';`;
        const elements = parsed(inPart(members));
        expect(negationsOf(elements, 'assert constraint')).toEqual([undefined, true, undefined]);
        expect(negationsOf(elements, 'satisfy requirement')).toEqual([undefined, true]);

        const invariants = parsed("package Demo { class C { feature a; inv 'false' {a} inv false 'true' {a} inv true 'inv false' {a} } }", kermlUri);
        expect(negationsOf(invariants, 'inv')).toEqual([undefined, true, undefined]);
    });

    it('takes no word of a note or comment for the keyword, and reads the keyword next to one (KerML 8.2.2.2)', () => {
        const elements = parsed(inPart(`assert // not
            c;
        assert // asserted
            not // negated
            c;
        assert constraint n { /* assert not c; */ a }
        satisfy // not
            safe;
        not // negated
            satisfy safe;`));
        expect(negationsOf(elements, 'assert constraint')).toEqual([undefined, true, undefined]);
        expect(negationsOf(elements, 'satisfy requirement')).toEqual([undefined, true]);

        const invariants = parsed(`package Demo { class C { feature a;
            inv // false
                i1 {a}
            inv // negated
                false i2 {a}
        } }`, kermlUri);
        expect(negationsOf(invariants, 'inv')).toEqual([undefined, true]);
    });

    it('tells a usage from the invariant in the body expression of its value, also in SysML (KerML 8.2.5.7.4)', () => {
        const negations = (member: string) => {
            const elements = parsed(inPart(member));
            return { owner: negationsOf(elements, 'assert constraint'), inline: negationsOf(elements, 'inv') };
        };
        expect(negations('assert constraint n = { inv false i {true} true };')).toEqual({ owner: [undefined], inline: [true] });
        expect(negations('assert not constraint n = { inv i {true} true };')).toEqual({ owner: [true], inline: [undefined] });
    });

    it('marks a KerML invariant declared with `false`, not one declared with `true` or neither (KerML 8.2.5.7.4)', () => {
        const elements = parsed(`package Demo {
    class C {
        feature a;
        inv i1 {a}
        inv true i2 {a}
        inv false i3 {a}
        inv false {a}
        inv {false}
        inv i6 {not a}
    }
}`, kermlUri);
        expect(negationsOf(elements, 'inv')).toEqual([undefined, undefined, true, true, undefined, undefined]);
    });

    it('changes only the attribute when an edit adds or removes `not`', () => {
        const dm = new DocumentManager();
        const edited = (version: number, keywords: string) => {
            dm.parse(TextDocument.create(sysmlUri, 'sysml', version, inPart(`${keywords} constraint n : Limit;`)));
            return elementsOf(dm, sysmlUri, version).find(e => e.name === 'n')!;
        };
        const before = edited(1, 'assert');
        const negated = edited(2, 'assert not');
        const after = edited(3, 'assert');
        expect(before.attributes).not.toHaveProperty('isNegated');
        expect(negated.attributes).toEqual({ ...before.attributes, isNegated: true });
        expect(after.attributes).toEqual(before.attributes);
        for (const field of ['type', 'name', 'displayName', 'symbolId'] as const) {
            expect(negated[field], field).toBe(before[field]);
        }
    });

    it('gives the negation of the current text after a document is closed and opened again at the same version', () => {
        const dm = new DocumentManager();
        const opened = (keywords: string) => {
            dm.parse(TextDocument.create(sysmlUri, 'sysml', 1, inPart(`${keywords} constraint n : Limit;`)));
            return negationsOf(elementsOf(dm, sysmlUri), 'assert constraint');
        };
        expect(opened('assert')).toEqual([undefined]);
        dm.remove(sysmlUri);
        expect(opened('assert not')).toEqual([true]);
        dm.remove(sysmlUri);
        expect(opened('assert')).toEqual([undefined]);
    });
});
