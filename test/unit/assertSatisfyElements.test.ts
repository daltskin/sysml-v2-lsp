import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { SysMLElementKind, SysMLSymbol } from '../../server/src/symbols/sysmlElements.js';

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
        const rd = model.relationships.filter(r => r.type === 'satisfy' && r.target === 'Pkg::RD');
        expect(rd.length).toBe(2);
        for (const r of rd) expect(r.targetId).toBeDefined();
    });
});

