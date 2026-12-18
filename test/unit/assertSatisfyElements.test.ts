import { afterEach, describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { SemanticValidator } from '../../server/src/providers/semanticValidator.js';
import { SysMLElementKind, SysMLSymbol } from '../../server/src/symbols/sysmlElements.js';
import { setFolderProjectIds, setProjectId } from '../../server/src/utils/uuid.js';

const uri = 'test://assert-satisfy.sysml';

/** The symbols of `text`, and the owner of each, by its `symbolId`. */
function symbolsOf(text: string) {
    const dm = new DocumentManager();
    dm.parse(TextDocument.create(uri, 'sysml', 1, text));
    const symbols = dm.getSymbolTable(uri)!.getSymbolsForUri(uri);
    const byId = new Map(symbols.map(s => [s.symbolId, s] as const));
    const ownerOf = (s: SysMLSymbol) => (s.parentId ? byId.get(s.parentId) : undefined);
    return { symbols, ownerOf };
}

/** The symbol named `name`, which must be unique in the document. */
function named(symbols: SysMLSymbol[], name: string): SysMLSymbol {
    const found = symbols.filter(s => s.name === name);
    expect(found, name).toHaveLength(1);
    return found[0];
}

const EXAMPLE = `package Demo {
    constraint def CoD;
    requirement def RD {
        require constraint rc : CoD;
    }
    viewpoint viewpoint1;
    part p {
        requirement r : RD;
        assert constraint ac : CoD;
        satisfy requirement sr : RD by p;
    }
    view def ViewDef1 {
        satisfy viewpoint1;
    }
}`;

describe('assert, assumed, required and satisfy requirement usages (SysML 7.20.3, 7.21.2, 7.21.4)', () => {
    it('gives a named assert constraint, a required constraint and a satisfy requirement usage each an element of its own kind (SysML 8.2.2.20, 8.2.2.21.1)', () => {
        const { symbols } = symbolsOf(EXAMPLE);
        expect(named(symbols, 'ac').kind).toBe(SysMLElementKind.AssertConstraintUsage);
        expect(named(symbols, 'rc').kind).toBe(SysMLElementKind.RequirementConstraintUsage);
        expect(named(symbols, 'sr').kind).toBe(SysMLElementKind.SatisfyRequirementUsage);
        // A requirement usage is still its own kind.
        expect(named(symbols, 'r').kind).toBe(SysMLElementKind.RequirementUsage);
    });

    it('owns a redefinition in an assert constraint\'s body by that assert constraint, not by the part around it (SysML 7.20.3)', () => {
        const { symbols, ownerOf } = symbolsOf(`package N {
    attribute def Mass;
    part testObject {
        attribute computedMass : Mass;
        assert not negativeMass { :>> mass = computedMass; }
    }
}`);
        const mass = symbols.find(s => s.name === 'mass');
        expect(mass).toBeDefined();
        expect(ownerOf(mass!)?.kind).toBe(SysMLElementKind.AssertConstraintUsage);
        expect(ownerOf(mass!)?.name).toBe('');
    });

    it('gives an assumed and a required constraint of a requirement definition the requirement as owner, with their body members (SysML 7.21.2)', () => {
        const { symbols, ownerOf } = symbolsOf(`package N {
    attribute def Mass;
    requirement def MaximumMass {
        attribute mass : Mass;
        attribute massRequired : Mass;
        attribute massActual : Mass;
        assume massIsPositive { :>> mass = massRequired; }
        require massLimit { :>> mass = massActual; }
    }
}`);
        const requirement = named(symbols, 'MaximumMass');
        const constraints = symbols.filter(s => s.kind === SysMLElementKind.RequirementConstraintUsage);
        expect(constraints).toHaveLength(2);
        for (const constraint of constraints) expect(ownerOf(constraint)?.symbolId).toBe(requirement.symbolId);
        // Each `mass` redefinition belongs to its own constraint, so the two are not members of the requirement.
        const masses = symbols.filter(s => s.name === 'mass');
        expect(masses.map(s => ownerOf(s)?.kind)).toEqual([
            SysMLElementKind.RequirementDef,
            SysMLElementKind.RequirementConstraintUsage,
            SysMLElementKind.RequirementConstraintUsage,
        ]);
    });

    it('tells an assumption (`assume`) from a requirement (`require`) in the model, named or shorthand (SysML 8.3.21.6, 8.3.21.7)', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, `package K {
    attribute def Mass;
    constraint def CoD;
    requirement def MaximumMass {
        attribute mass : Mass;
        assume massIsPositive { :>> mass = mass; }
        require massLimit : CoD;
        assume c2;
        require c3 : CoD;
    }
}`));
        const model = new SysMLModelProvider(dm).getModel(uri, 1);
        const kinds: string[] = [];
        const walk = (elements: any[]) => {
            for (const e of elements ?? []) {
                if (e.attributes?.requirementKind) kinds.push(e.attributes.requirementKind);
                walk(e.children);
            }
        };
        walk(model.elements ?? []);
        expect(kinds).toEqual(['assumption', 'requirement', 'assumption', 'requirement']);
    });

    it('gives the shorthand assumed and required constraints an element too, owned by the requirement (SysML 8.2.2.21.2)', () => {
        const { symbols, ownerOf } = symbolsOf(`package N {
    constraint def CoD2;
    requirement def Other {
        assume c2;
        require c3 : CoD2;
    }
}`);
        const other = named(symbols, 'Other');
        const constraints = symbols.filter(s => s.kind === SysMLElementKind.RequirementConstraintUsage);
        expect(constraints).toHaveLength(2);
        for (const constraint of constraints) expect(ownerOf(constraint)?.symbolId).toBe(other.symbolId);
    });

    it('keeps the body of a satisfy with a `by` clause (bind members) as members of the satisfy, not of its owner (SysML 7.21.4, 7.6.6)', () => {
        const { symbols, ownerOf } = symbolsOf(`package B {
    requirement def R11 { attribute x1; }
    part part1 { attribute a; }
    requirement requirement11 : R11;
    part q {
        attribute a2;
        satisfy requirement11 by part1 { bind 'requirement11-1'.x1 = a; }
    }
}`);
        const q = named(symbols, 'q');
        // The owner's own members are its attribute and the satisfy, and nothing from the bind.
        const children = symbols.filter(s => s.parentId === q.symbolId).map(s => s.kind);
        expect(children.sort()).toEqual([SysMLElementKind.AttributeUsage, SysMLElementKind.SatisfyRequirementUsage].sort());
        expect(symbols.filter(s => s.name === 'x1').map(s => ownerOf(s)?.name)).toEqual(['R11']);
    });

    it('gives the shorthand satisfy in a view definition an element, a child of that view definition (SysML 7.26.2, 8.2.3.26)', () => {
        const { symbols, ownerOf } = symbolsOf(EXAMPLE);
        const view = named(symbols, 'ViewDef1');
        const satisfies = symbols.filter(s => s.kind === SysMLElementKind.SatisfyRequirementUsage && s.name === '');
        expect(satisfies).toHaveLength(1);
        expect(ownerOf(satisfies[0])?.symbolId).toBe(view.symbolId);
    });
});

describe('satisfy relationships of a satisfy requirement usage (SysML 7.21.4, 8.2.2.20)', () => {
    function satisfyRelationships(text: string) {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        const model = new SysMLModelProvider(dm).getModel(uri, 1);
        return (model.relationships ?? []).filter(r => r.type === 'satisfy');
    }

    it('sources a named satisfy by its `by` subject and targets its typed requirement, not the usage itself', () => {
        const satisfies = satisfyRelationships(EXAMPLE);
        expect(satisfies).toContainEqual(expect.objectContaining({ source: 'p', target: 'RD' }));
        expect(satisfies.some(r => r.target === 'sr')).toBe(false);
    });

    it('satisfies the requirement a named satisfy references when it has no typing (SysML 7.21.4, 8.4.5.3)', () => {
        const satisfies = satisfyRelationships(`package 'Satisfy Requirement longhand' {
    requirement requirement1;
    part part1 {
        satisfy requirement requirement2 references requirement1 {
        }
    }
}`);
        expect(satisfies).toEqual([expect.objectContaining({ source: 'part1', target: 'requirement1', targetId: expect.any(String) })]);
    });

    it('gives the element a `by` subject names as the source ID, not only its name (SysML 7.21.4)', () => {
        const satisfies = satisfyRelationships(`package P {
    part vehicle1;
    requirement def RD;
    part p {
        satisfy requirement sr : RD by vehicle1;
    }
}`);
        expect(satisfies).toEqual([expect.objectContaining({ source: 'vehicle1', sourceId: expect.any(String), target: 'RD' })]);
    });

    it('gives a `by` subject that is a feature chain the ID of the feature it ends in (SysML 7.21.4, 7.6.1)', () => {
        const text = `package P {
    part def Vehicle { part engine; }
    part vehicle : Vehicle;
    requirement def RD;
    part p {
        satisfy requirement sr : RD by vehicle.engine;
    }
}`;
        const satisfies = satisfyRelationships(text);
        const engine = named(symbolsOf(text).symbols.filter(s => s.kind === SysMLElementKind.PartUsage), 'engine');
        expect(satisfies).toEqual([expect.objectContaining({ source: 'vehicle.engine', sourceId: engine.symbolId, target: 'RD' })]);
    });

    it('gives a feature chain whose first segment is an own member of the satisfy usage\'s owner the ID of the member it ends in (SysML 7.21.4, 7.6.1)', () => {
        const text = `package P {
    requirement def RD;
    part vehicle {
        part engine;
        satisfy requirement sr : RD by vehicle.engine;
    }
}`;
        const satisfies = satisfyRelationships(text);
        const engine = named(symbolsOf(text).symbols.filter(s => s.kind === SysMLElementKind.PartUsage), 'engine');
        expect(satisfies).toEqual([expect.objectContaining({ source: 'vehicle.engine', sourceId: engine.symbolId, target: 'RD' })]);
    });

    it('gives a feature chain qualified by a package in another document the ID of the member it ends in (SysML 7.21.4, 7.6.1)', () => {
        const engineUri = 'test://engine-a.sysml';
        const requirementUri = 'test://engine-b.sysml';
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(engineUri, 'sysml', 1, `package A {
    part def Engine;
    part vehicle { part engine : Engine; }
}`));
        dm.parse(TextDocument.create(requirementUri, 'sysml', 1, `package B {
    requirement def RD;
    part p {
        satisfy requirement sr : RD by A::vehicle.engine;
    }
}`));
        const engine = named(dm.getSymbolTable(engineUri)!.getSymbolsForUri(engineUri), 'engine');
        const model = new SysMLModelProvider(dm).getModel(requirementUri, 1);
        const satisfies = (model.relationships ?? []).filter(r => r.type === 'satisfy');
        expect(satisfies).toEqual([expect.objectContaining({ source: 'A::vehicle.engine', sourceId: engine.symbolId, target: 'RD' })]);
    });

    it('gives a `by` subject whose quoted name holds a dot the ID of that element, not of two segments (SysML 7.6.1)', () => {
        const text = `package P {
    requirement def RD;
    part 'my.part';
    part p {
        satisfy requirement sr : RD by 'my.part';
    }
}`;
        const satisfies = satisfyRelationships(text);
        const part = named(symbolsOf(text).symbols.filter(s => s.kind === SysMLElementKind.PartUsage), 'my.part');
        expect(satisfies).toEqual([expect.objectContaining({ sourceId: part.symbolId, target: 'RD' })]);
    });

    it('reads the typing of a named satisfy from its typing, also when the typing is qualified (SysML 7.21.4)', () => {
        const satisfies = satisfyRelationships(`package P {
    requirement def RD;
    part p {
        satisfy requirement sr : P::RD by p;
    }
}`);
        expect(satisfies).toEqual([expect.objectContaining({ target: 'P::RD' })]);
    });

    it('gives a negated satisfy, in both `not satisfy` and `assert not satisfy`, no satisfy relationship (SysML 7.21.4, 7.20.3)', () => {
        const satisfies = satisfyRelationships(`package P {
    part vehicle1;
    requirement def RD;
    part p {
        not satisfy RD by vehicle1;
        assert not satisfy RD by vehicle1;
    }
}`);
        expect(satisfies).toEqual([]);
    });

    it('reports each satisfy requirement usage once, sourced once (SysML 7.21.4)', () => {
        const satisfies = satisfyRelationships(EXAMPLE);
        expect(satisfies).toHaveLength(2);
        expect(satisfies.every(r => r.source)).toBe(true);
    });

    it('sources a satisfy without a `by` clause by its owner, and a shorthand satisfy with one by its subject (SysML 7.21.4)', () => {
        const satisfies = satisfyRelationships(`package S {
    requirement def RD;
    part p {
        satisfy requirement sr : RD;
        satisfy RD2 by p;
    }
}`);
        expect(satisfies).toContainEqual(expect.objectContaining({ source: 'p', target: 'RD' }));
        expect(satisfies).toContainEqual(expect.objectContaining({ source: 'p', target: 'RD2' }));
    });

    it('sources a shorthand satisfy in a view definition by that view definition (SysML 7.26.2)', () => {
        const satisfies = satisfyRelationships(EXAMPLE);
        expect(satisfies).toContainEqual(expect.objectContaining({ source: 'ViewDef1', target: 'viewpoint1' }));
    });
});

describe('shorthand references of assert, assumed/required and satisfy usages (SysML 7.20.3, 7.21.2, 7.21.4, 8.2.2.21.2)', () => {
    const SHORTHANDS = `package Pkg {
    requirement def RD;
    constraint def C;
    viewpoint vp;
}
package User {
    import Pkg::*;
    requirement def R2 { assume C; require C; }
    part p {
        assert not C;
        satisfy Pkg::RD;
        satisfy Pkg::RD by p;
        satisfy RD by p;
    }
    view def V { satisfy Pkg::vp; }
}`;

    function usagesOf(text: string) {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        return dm.getSymbolTable(uri)!.getSymbolsForUri(uri);
    }

    it('reports the reference of an assert, assumed or required shorthand as its reference subsetting (SysML 7.20.3, 7.21.2)', () => {
        const usages = usagesOf(SHORTHANDS).filter(s => s.kind === SysMLElementKind.AssertConstraintUsage || s.kind === SysMLElementKind.RequirementConstraintUsage);
        expect(usages.length).toBe(3);
        for (const usage of usages) {
            expect(usage.ownedSpecializations?.map(o => `${o.kind}:${o.target}`)).toEqual([`referenceSubsetting:${usage.ownedSpecializations?.[0].target}`]);
        }
        expect(usages.map(u => u.ownedSpecializations?.[0].target)).toEqual(['C', 'C', 'C']);
    });

    it('reports the reference of a satisfy shorthand, with or without `by`, and in a view definition, as its reference subsetting (SysML 7.21.4, 7.26.2)', () => {
        const satisfies = usagesOf(SHORTHANDS).filter(s => s.kind === SysMLElementKind.SatisfyRequirementUsage);
        expect(satisfies.map(s => s.ownedSpecializations?.map(o => `${o.kind}:${o.target}`))).toEqual([
            ['referenceSubsetting:Pkg::RD'],
            ['referenceSubsetting:Pkg::RD'],
            ['referenceSubsetting:RD'],
            ['referenceSubsetting:Pkg::vp'],
        ]);
    });

    it('takes no type name of a shorthand from its `by` clause or its text, so a qualified name is not mangled (SysML 7.21.4)', () => {
        const satisfies = usagesOf(SHORTHANDS).filter(s => s.kind === SysMLElementKind.SatisfyRequirementUsage);
        for (const satisfy of satisfies) expect(satisfy.typeNames).toEqual([]);
    });

    it('gives the satisfied requirement of a qualified shorthand satisfy its target ID (references by ID)', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, SHORTHANDS));
        const model = new SysMLModelProvider(dm).getModel(uri, 1);
        const rd = (model.relationships ?? []).filter(r => r.type === 'satisfy' && r.target === 'Pkg::RD');
        expect(rd.length).toBe(2);
        for (const r of rd) expect(r.targetId).toBeDefined();
    });
});


describe('satisfy of a subrequirement by its qualified name (SysML 7.21.1, 7.21.2, 7.21.4)', () => {
    it('sources a satisfy of a subrequirement named by a qualified name from the part that satisfies it, once', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, `package Demo {
    part def Vehicle;
    requirement def RD2;
    requirement def Group {
        subject vehicle : Vehicle;
        requirement braking : RD2;
    }
    part vehicle4 : Vehicle {
        satisfy Group::braking;
    }
}`));
        const model = new SysMLModelProvider(dm).getModel(uri, 1);
        const satisfies = (model.relationships ?? []).filter(r => r.type === 'satisfy');
        expect(satisfies).toHaveLength(1);
        expect(satisfies[0].source).toBe('vehicle4');
    });
});

describe('unsatisfied requirements from the document and the static path (SysML 7.21.4)', () => {
    const UNSATISFIED = /is not satisfied by any element/;

    /** The unsatisfied-requirement messages of the document `uri`, from the document's own model (the document path). */
    function documentPathUnsatisfied(text: string): string[] {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        return new SemanticValidator(dm).validate(uri).filter(d => UNSATISFIED.test(d.message)).map(d => d.message);
    }

    /** The same messages, from the parsed symbols of `text` and the text itself (the static path, used by the MCP tools). */
    function staticPathUnsatisfied(text: string): string[] {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        const symbols = dm.getWorkspaceSymbolTable().getAllSymbols();
        const names = new Set(symbols.map(symbol => symbol.name));
        return SemanticValidator.validateSymbols(symbols, names, { text, uri, symbolTable: dm.getWorkspaceSymbolTable() })
            .filter(d => UNSATISFIED.test(d.message))
            .map(d => d.message);
    }

    it('satisfies the typing of a named satisfy, not its `references` clause, whichever is written first (SysML 7.21.4), on both paths', () => {
        const text = `package P {
    requirement def RD;
    part p;
    part vehicle {
        requirement rq : RD;
        satisfy requirement sr references rq : RD by p;
    }
}`;
        const messages = documentPathUnsatisfied(text);
        expect(messages).toEqual(["Requirement 'rq' is not satisfied by any element"]);
        expect(staticPathUnsatisfied(text)).toEqual(messages);
    });

    it('reports a requirement whose satisfy names no satisfying feature, because its `by` subject names no element, on both paths (SysML 7.21.4)', () => {
        const text = `package P {
    requirement def RD;
    part vehicle {
        requirement rq : RD;
        assert satisfy rq by nowhere.x;
    }
}`;
        const messages = documentPathUnsatisfied(text);
        expect(messages).toHaveLength(1);
        expect(messages[0]).toContain("'rq'");
        expect(staticPathUnsatisfied(text)).toEqual(messages);
    });

    it('does not report a requirement that a satisfy names by a `by` subject which names an element, on both paths (SysML 7.21.4)', () => {
        const text = `package P {
    requirement def RD;
    part vehicle {
        part engine;
        requirement rq : RD;
        assert satisfy rq by vehicle.engine;
    }
}`;
        expect(documentPathUnsatisfied(text)).toEqual([]);
        expect(staticPathUnsatisfied(text)).toEqual([]);
    });

    it('reports a requirement that no satisfy names, on both paths', () => {
        const text = `package P {
    requirement r;
}`;
        expect(documentPathUnsatisfied(text)).toEqual(["Requirement 'r' is not satisfied by any element"]);
        expect(staticPathUnsatisfied(text)).toEqual(["Requirement 'r' is not satisfied by any element"]);
    });

    it('does not report a requirement that a satisfy names by its name or its qualified name, on both paths', () => {
        const text = `package P {
    requirement r;
    requirement q;
    part p {
        satisfy r by p;
        satisfy P::q by p;
    }
}`;
        expect(documentPathUnsatisfied(text)).toEqual([]);
        expect(staticPathUnsatisfied(text)).toEqual([]);
    });

    it('reports a requirement that only a negated satisfy names, on both paths', () => {
        const text = `package P {
    requirement r;
    part p {
        not satisfy r by p;
    }
}`;
        expect(documentPathUnsatisfied(text)).toEqual(["Requirement 'r' is not satisfied by any element"]);
        expect(staticPathUnsatisfied(text)).toEqual(["Requirement 'r' is not satisfied by any element"]);
    });

    it('does not report a quoted requirement name containing ::, named shorthand or qualified, on both paths', () => {
        const shorthand = `package P {
    requirement 'a::b';
    requirement c;
    part p {
        satisfy 'a::b' by p;
    }
}`;
        const qualified = `package P {
    requirement 'a::b';
    requirement c;
    part p {
        satisfy P::'a::b' by p;
    }
}`;
        // Control: `c` is not satisfied and is reported; the quoted requirement is satisfied and is not.
        for (const text of [shorthand, qualified]) {
            expect(documentPathUnsatisfied(text)).toEqual(["Requirement 'c' is not satisfied by any element"]);
            expect(staticPathUnsatisfied(text)).toEqual(["Requirement 'c' is not satisfied by any element"]);
        }
    });

    it('reports a requirement inside a satisfy block as well as one outside it, on both paths (SysML 7.21.1, 7.21.4)', () => {
        const text = `package P {
    requirement outer;
    requirement def RD;
    part p {
        satisfy requirement sr : RD by p {
            requirement inner;
        }
    }
}`;
        // `outer` is outside the satisfy block and `inner` is inside it; neither is satisfied, so both are reported.
        const expected = [
            "Requirement 'inner' is not satisfied by any element",
            "Requirement 'outer' is not satisfied by any element",
        ];
        expect(documentPathUnsatisfied(text).sort()).toEqual(expected);
        expect(staticPathUnsatisfied(text).sort()).toEqual(expected);
    });

    it('takes a satisfy block range from its own document only, so a requirement at the same lines in another document is reported', () => {
        const satisfyDoc = `package A {
    requirement def RD;
    part p {
        satisfy RD by p {
        }
    }
}`;
        const otherUri = 'test://block-ranges-other.sysml';
        const otherDoc = `package B {
    part def Q;
    part q : Q;
    requirement r;
}`;
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, satisfyDoc));
        dm.parse(TextDocument.create(otherUri, 'sysml', 1, otherDoc));
        const messages = new SemanticValidator(dm).validate(otherUri).filter(d => UNSATISFIED.test(d.message)).map(d => d.message);
        // `r` is on line 3 of the other document, inside the satisfy block's lines of the first document only.
        expect(messages).toEqual(["Requirement 'r' is not satisfied by any element"]);
    });

    it('reports a sub-requirement nested in a requirement usage that nothing satisfies, on both paths (SysML 7.21.1)', () => {
        const text = `package Demo {
    requirement def RD;
    requirement def RE;
    requirement req : RD {
        requirement sub : RE;
    }
    part v;
    satisfy req by v;
}`;
        // `req` is satisfied; its sub-requirement needs its own satisfy.
        expect(documentPathUnsatisfied(text)).toEqual(["Requirement 'sub' is not satisfied by any element"]);
        expect(staticPathUnsatisfied(text)).toEqual(["Requirement 'sub' is not satisfied by any element"]);
    });

    it('does not report a requirement that a satisfy in another document names, on both paths (SysML 7.21.4)', () => {
        const requirementText = `package Demo {
    requirement def RD;
    requirement req1 : RD;
    requirement req2 : RD;
}`;
        const satisfyingText = `package Other {
    part v;
    satisfy Demo::req1 by v;
}`;
        const satisfyingUri = 'test://satisfy-in-other-document.sysml';
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, requirementText));
        dm.parse(TextDocument.create(satisfyingUri, 'sysml', 1, satisfyingText));
        // Control: `req2` is satisfied by nothing and is reported; `req1` is satisfied in the other document.
        const expected = ["Requirement 'req2' is not satisfied by any element"];
        expect(new SemanticValidator(dm).validate(uri).filter(d => UNSATISFIED.test(d.message)).map(d => d.message)).toEqual(expected);
        const symbols = dm.getWorkspaceSymbolTable().getAllSymbols();
        const names = new Set(symbols.map(symbol => symbol.name));
        const staticMessages = SemanticValidator.validateSymbols(symbols, names, { text: requirementText, uri, symbolTable: dm.getWorkspaceSymbolTable() })
            .filter(d => UNSATISFIED.test(d.message))
            .map(d => d.message);
        expect(staticMessages).toEqual(expected);
    });

    it('warns on a satisfy requirement usage declared without assert, and not on one declared with it, on both paths (SysML 8.2.2.21.2)', () => {
        const text = `package P {
    requirement r;
    part p {
        satisfy r by p;
        assert satisfy r by p;
    }
}`;
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        const symbols = dm.getWorkspaceSymbolTable().getAllSymbols();
        const names = new Set(symbols.map(symbol => symbol.name));
        const withoutAssert = (diagnostics: Array<{ code?: unknown; range: { start: { line: number } } }>) =>
            diagnostics.filter(d => d.code === 'satisfy-without-assert').map(d => d.range.start.line);
        // Line 3 (0-based) is the bare `satisfy`; line 4 declares `assert` and is not reported.
        expect(withoutAssert(new SemanticValidator(dm).validate(uri))).toEqual([3]);
        expect(withoutAssert(SemanticValidator.validateSymbols(symbols, names, { text, uri, symbolTable: dm.getWorkspaceSymbolTable() }))).toEqual([3]);
    });

    it('a satisfy by a feature chain satisfies the nested requirement it ends in, on both paths (SysML 7.21.4, 7.6.1)', () => {
        const text = `package S2 {
    requirement def RD { doc /* d */ }
    requirement def Parent { doc /* d */ }
    part p {
        requirement top : Parent { doc /* d */ requirement child : RD; requirement sibling : RD; }
        satisfy top by p;
        satisfy top.child by p;
    }
}`;
        // `child` is satisfied through its chain; its sibling is not, and is reported.
        const expected = ["Requirement 'sibling' is not satisfied by any element"];
        expect(documentPathUnsatisfied(text)).toEqual(expected);
        expect(staticPathUnsatisfied(text)).toEqual(expected);
    });

    it('resolves three-segment, shorthand and quoted feature chains to their element, on both paths (SysML 7.6.1)', () => {
        const text = `package S3 {
    requirement def RD { doc /* d */ }
    requirement def Parent { doc /* d */ }
    part p {
        requirement top : Parent { doc /* d */ requirement mid : Parent { doc /* d */ requirement leaf : RD; } }
        requirement 'r.x' : RD;
        satisfy top by p;
        satisfy top.mid by p;
        satisfy top.mid.leaf by p;
        satisfy p.'r.x';
    }
}`;
        // `top`, `mid`, `leaf` and the quoted `r.x` are each satisfied through their chain.
        expect(documentPathUnsatisfied(text)).toEqual([]);
        expect(staticPathUnsatisfied(text)).toEqual([]);
    });

    it('a negated feature chain satisfies nothing, on both paths (SysML 7.21.4)', () => {
        const text = `package S4 {
    requirement def RD { doc /* d */ }
    requirement def Parent { doc /* d */ }
    part p {
        requirement top : Parent { doc /* d */ requirement child : RD; }
        satisfy top by p;
        assert not satisfy top.child by p;
    }
}`;
        const expected = ["Requirement 'child' is not satisfied by any element"];
        expect(documentPathUnsatisfied(text)).toEqual(expected);
        expect(staticPathUnsatisfied(text)).toEqual(expected);
    });

    it('a satisfy of a same-named requirement in another package does not satisfy this one, on both paths (SysML 7.5, 7.21.4)', () => {
        const text = `package C {
    requirement def RD { doc /* d */ }
    requirement r : RD;
}
package A {
    requirement def RD { doc /* d */ }
    requirement r : RD;
    part p;
    satisfy C::r by p;
}`;
        // `C::r` is satisfied; `A::r` is not, and is the one reported.
        const expected = ["Requirement 'r' is not satisfied by any element"];
        expect(documentPathUnsatisfied(text)).toEqual(expected);
        expect(staticPathUnsatisfied(text)).toEqual(expected);
    });
});

describe('satisfied requirements after a projectId change (SysML 7.21.4)', () => {
    afterEach(() => {
        setProjectId(undefined);
        setFolderProjectIds([]);
    });

    it('keeps a requirement satisfied on the same validator after its symbols are rebuilt with a new projectId, without a text change', () => {
        const fileUri = 'file:///review-workspace/model.sysml';
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(fileUri, 'sysml', 1, 'package P { requirement r; part p { assert satisfy r by p; } }'));
        const validator = new SemanticValidator(dm);
        const unsatisfied = () => validator.validate(fileUri).filter(d => /is not satisfied by any element/.test(d.message)).map(d => d.message);
        expect(unsatisfied()).toEqual([]);

        setFolderProjectIds([{ folderUri: 'file:///review-workspace', projectId: '01234567-89ab-4cde-8f01-23456789abcd' }]);
        dm.invalidateSymbols([fileUri]);
        expect(unsatisfied()).toEqual([]);
    });
});

describe('a satisfy whose requirement is not defined (SysML 7.21.4)', () => {
    function unresolvedRequirementMessages(text: string): string[] {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        return new SemanticValidator(dm).validate(uri)
            .filter(d => d.code === 'unresolved-requirement')
            .map(d => d.message);
    }

    it('reports a shorthand satisfy of a requirement that is not defined', () => {
        const messages = unresolvedRequirementMessages('package P { part p { assert satisfy Nosuch by p; } }');
        expect(messages).toHaveLength(1);
        expect(messages[0]).toContain("'Nosuch'");
    });

    it('does not report a shorthand satisfy of a requirement that is defined', () => {
        expect(unresolvedRequirementMessages('package P { requirement r; part p { assert satisfy r by p; } }')).toEqual([]);
    });

    it('leaves a typed satisfy with an undefined typing to the type check, which reports it once', () => {
        const text = 'package P { part p; assert satisfy requirement sr : Nosuch by p; }';
        expect(unresolvedRequirementMessages(text)).toEqual([]);
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        expect(new SemanticValidator(dm).validate(uri).filter(d => d.code === 'unresolved-type')).toHaveLength(1);
    });
});
