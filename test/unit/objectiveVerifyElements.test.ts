import { afterEach, describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { DiagnosticsProvider } from '../../server/src/providers/diagnosticsProvider.js';
import { SemanticValidator } from '../../server/src/providers/semanticValidator.js';
import { displayName, SysMLElementKind, SysMLSymbol } from '../../server/src/symbols/sysmlElements.js';
import { setFolderProjectIds, setProjectId } from '../../server/src/utils/uuid.js';

const uri = 'test://objective-verify.sysml';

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

const EXAMPLE = `package P {
    part def Vehicle { attribute mass : Real; }
    requirement def Q { attribute m : Real; }
    requirement vehicleMassRequirement { subject vehicle : Vehicle; }
    verification def VC;
    verification vc : VC {
        subject s : Vehicle;
        objective vehicleMassVerificationObjective {
            verify vehicleMassRequirement;
        }
    }
    verification def VC2;
    verification vc2 : VC2 {
        subject s2 : Vehicle;
        objective {
            verify requirement q : Q;
        }
    }
}`;

describe('objective and verify requirement usages (SysML 7.22.1, 7.22.2, 7.24.2)', () => {
    it('gives a named objective its own element, owned by its verification case (SysML 7.22.2)', () => {
        const { symbols, ownerOf } = symbolsOf(EXAMPLE);
        const objective = named(symbols, 'vehicleMassVerificationObjective');
        expect(objective.kind).toBe(SysMLElementKind.ObjectiveRequirementUsage);
        expect(objective.kind.keyword).toBe('objective');
        expect(ownerOf(objective)?.name).toBe('vc');
    });

    it('gives an anonymous objective and an objective with a body their own elements (SysML 7.22.2)', () => {
        const { symbols } = symbolsOf(EXAMPLE);
        const objectives = symbols.filter(s => s.kind === SysMLElementKind.ObjectiveRequirementUsage);
        expect(objectives.map(o => o.name).sort()).toEqual(['', 'vehicleMassVerificationObjective']);
    });

    it('gives a named verify requirement usage an element owned by its objective (SysML 7.24.2)', () => {
        const { symbols, ownerOf } = symbolsOf(`package P {
    requirement def Q;
    verification def VC;
    verification vc : VC {
        objective {
            verify requirement q : Q;
        }
    }
}`);
        const verify = named(symbols, 'q');
        expect(verify.kind).toBe(SysMLElementKind.VerifyRequirementUsage);
        expect(verify.kind.keyword).toBe('verify requirement');
        expect(ownerOf(verify)?.kind).toBe(SysMLElementKind.ObjectiveRequirementUsage);
    });

    it('gives the shorthand verify its own element, owned by its objective (SysML 7.24.2)', () => {
        const { symbols, ownerOf } = symbolsOf(EXAMPLE);
        const shorthand = symbols.find(s => s.kind === SysMLElementKind.VerifyRequirementUsage && s.name === '');
        expect(shorthand).toBeDefined();
        expect(ownerOf(shorthand!)?.name).toBe('vehicleMassVerificationObjective');
    });

    it('gives the objective and the verify usage of a case usage their own elements (SysML 7.22.2, 7.24.2)', () => {
        const { symbols } = symbolsOf(`package P {
    requirement def Q;
    verification def VC;
    verification vc1 : VC {
        objective {
            verify requirement q : Q;
        }
    }
}`);
        expect(symbols.some(s => s.kind === SysMLElementKind.ObjectiveRequirementUsage)).toBe(true);
        expect(named(symbols, 'q').kind).toBe(SysMLElementKind.VerifyRequirementUsage);
    });

    it('keeps the members of a verify usage with a body as members of that usage, not of the objective (SysML 7.24.2)', () => {
        const { symbols, ownerOf } = symbolsOf(`package P {
    requirement def Q;
    verification def VC;
    verification vc : VC {
        objective {
            verify requirement q : Q { attribute inner : Real; }
        }
    }
}`);
        expect(ownerOf(named(symbols, 'inner'))?.name).toBe('q');
    });

    it('keeps the members of a shorthand verify usage with a body as members of that usage (SysML 8.2.2.24, 7.24.2)', () => {
        const { symbols, ownerOf } = symbolsOf(`package P {
    requirement def Q;
    requirement r : Q;
    verification def VC {
        objective {
            verify r { attribute inner : Real; }
        }
    }
}`);
        const verify = ownerOf(named(symbols, 'inner'));
        expect(verify?.kind).toBe(SysMLElementKind.VerifyRequirementUsage);
        expect(ownerOf(verify!)?.kind).toBe(SysMLElementKind.ObjectiveRequirementUsage);
    });

    it('keeps a constraint in the body of a verify usage as a member of that usage (SysML 8.2.2.24, 7.24.2)', () => {
        const { symbols, ownerOf } = symbolsOf(`package P {
    requirement def Q;
    verification def VC {
        objective {
            verify requirement c : Q { require constraint { 1 <= 2 } }
        }
    }
}`);
        const constraint = symbols.find(s => s.kind === SysMLElementKind.RequirementConstraintUsage);
        expect(constraint).toBeDefined();
        expect(ownerOf(constraint!)?.kind).toBe(SysMLElementKind.VerifyRequirementUsage);
        expect(ownerOf(constraint!)?.name).toBe('c');
    });

    it('keeps a requirement usage outside an objective a requirement usage (SysML 7.21.1)', () => {
        const { symbols } = symbolsOf(`package P {
    requirement def Q;
    requirement r : Q;
}`);
        expect(named(symbols, 'r').kind).toBe(SysMLElementKind.RequirementUsage);
    });
});

describe('verify relationships of a verify requirement usage (SysML 7.24.2)', () => {
    function verifies(text: string) {
        return verifiesAndElements(text).verified;
    }

    function verifiesAndElements(text: string) {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        const model = new SysMLModelProvider(dm).getModel(uri, 1, ['relationships', 'elements']);
        const symbols = dm.getSymbolTable(uri)!.getSymbolsForUri(uri);
        const idOf = (name: string) => {
            const found = symbols.filter(s => s.name === name);
            expect(found, name).toHaveLength(1);
            return found[0].symbolId;
        };
        return { verified: (model.relationships ?? []).filter(r => r.type === 'verify'), idOf };
    }

    it('sources a verify from the verification case its objective is in, and targets the requirement by ID', () => {
        const verified = verifies(EXAMPLE);
        expect(verified).toContainEqual(expect.objectContaining({
            source: 'vc', sourceId: expect.any(String), target: 'vehicleMassRequirement', targetId: expect.any(String),
        }));
    });

    it('targets the owned usage of a typed verify without a reference, not its definition, by ID (SysML 8.3.21.7)', () => {
        const { verified, idOf } = verifiesAndElements(`package P {
    requirement def Q;
    verification def VC2;
    verification vc2 : VC2 {
        objective {
            verify requirement q : Q;
        }
    }
}`);
        expect(verified).toEqual([expect.objectContaining({ source: 'vc2', target: 'q', targetId: idOf('q') })]);
        expect(verified[0].targetId).not.toBe(idOf('Q'));
    });

    it('targets the requirement a typed verify references, not its typing, by ID (SysML 8.3.21.7, 8.3.24.2)', () => {
        const { verified, idOf } = verifiesAndElements(`package P {
    requirement def Q;
    requirement r : Q;
    verification def VC {
        objective { verify requirement vr : Q references r; }
    }
}`);
        expect(verified).toEqual([expect.objectContaining({ source: 'VC', target: 'r', targetId: idOf('r') })]);
        expect(verified[0].targetId).not.toBe(idOf('Q'));
    });

    it('targets the usage itself for a verify with no type or reference, whatever its subsetting, redefinition or `:>` (SysML 8.3.21.7)', () => {
        const { verified, idOf } = verifiesAndElements(`package P {
    requirement def Q;
    requirement r : Q;
    verification def VC {
        objective {
            verify requirement c;
            verify requirement d subsets r;
            verify requirement e :> r;
        }
    }
}`);
        expect(verified).toHaveLength(3);
        expect(verified).toEqual(expect.arrayContaining([
            expect.objectContaining({ source: 'VC', target: 'c', targetId: idOf('c') }),
            expect.objectContaining({ source: 'VC', target: 'd', targetId: idOf('d') }),
            expect.objectContaining({ source: 'VC', target: 'e', targetId: idOf('e') }),
        ]));
    });

    it('still targets the requirement of the shorthand `verify r;` by ID', () => {
        const { verified, idOf } = verifiesAndElements(`package P {
    requirement r;
    verification def VC { objective { verify r; } }
}`);
        expect(verified).toEqual([expect.objectContaining({ target: 'r', targetId: idOf('r') })]);
    });

    it('reads the verify usage before the `by` clause of a `verify X by Y` form, which the grammar does not accept, with its case as source (SysML 7.24.2)', () => {
        expect(verifies(`package P {
    requirement def Q;
    requirement q : Q;
    verification def VC;
    verification vc : VC {
        objective { verify q by vc; }
    }
}`)).toEqual([expect.objectContaining({ source: 'vc', target: 'q', targetId: expect.any(String) })]);
    });

    it('reports each verify once, and none for a text that is not a verify usage', () => {
        const verified = verifies(`package P {
    requirement def Q;
    // verify Q;
    verification def VC;
    verification vc : VC {
        objective {
            verify Q;
        }
    }
}`);
        expect(verified).toHaveLength(1);
    });
});

describe('unverified requirements with a verify usage (SysML 7.24.2)', () => {
    function unverifiedNames(documents: { uri: string; text: string }[], target: string): string[] {
        const dm = new DocumentManager();
        for (const d of documents) dm.parse(TextDocument.create(d.uri, 'sysml', 1, d.text));
        return new SemanticValidator(dm).validate(target)
            .filter(d => d.code === 'unverified-requirement')
            .map(d => d.data?.name as string);
    }

    it('does not warn for a requirement verified by an objective of a case', () => {
        expect(unverifiedNames([{ uri, text: `package P {
    requirement def Q;
    requirement vehicleSpec : Q;
    verification def VC;
    verification vc : VC {
        objective {
            verify vehicleSpec;
        }
    }
}` }], uri)).toEqual([]);
    });

    it('does not warn for the requirement a typed verify references (SysML 8.3.24.2)', () => {
        expect(unverifiedNames([{ uri, text: `package P {
    requirement def Q;
    requirement r : Q;
    verification def VC {
        objective { verify requirement vr : Q references r; }
    }
}` }], uri)).toEqual([]);
    });

    it('still warns for a requirement no verify usage verifies', () => {
        expect(unverifiedNames([{ uri, text: `package P {
    requirement def Q;
    requirement vehicleSpec : Q;
    requirement otherSpec : Q;
    verification def VC;
    verification vc : VC {
        objective {
            verify vehicleSpec;
        }
    }
}` }], uri)).toEqual(['otherSpec']);
    });

    it('finds a requirement verified in another document by the element it resolves to, not its name', () => {
        const requirements = { uri: 'file:///requirements.sysml', text: `package Requirements {
    requirement engineSpec;
}` };
        const verification = { uri: 'file:///verification.sysml', text: `package Verification {
    verification def EngineTest;
    verification engineTest : EngineTest {
        objective {
            verify Requirements::engineSpec;
        }
    }
}` };
        expect(unverifiedNames([requirements, verification], requirements.uri)).toEqual([]);
    });
});

describe('subject binding of an objective and of a verify usage (SysML 7.24.2)', () => {
    function bindings(text: string) {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        const model = new SysMLModelProvider(dm).getModel(uri, 1, ['relationships', 'elements']);
        return (model.relationships ?? []).filter(r => r.type === 'binding');
    }

    it('binds a named objective and its verify usage to the subject of their verification case', () => {
        const bound = bindings(`package P {
    part def Vehicle;
    requirement vehicleSpec { subject v : Vehicle; }
    verification def VC;
    verification vc : VC {
        subject s : Vehicle;
        objective vehicleMassVerificationObjective {
            verify vehicleSpec;
        }
    }
}`);
        expect(bound).toEqual([
            expect.objectContaining({ source: 'vehicleMassVerificationObjective', target: 's', targetId: expect.any(String) }),
            expect.objectContaining({ source: '', sourceId: expect.any(String), target: 's', targetId: expect.any(String) }),
        ]);
    });

    it('binds the subject a case usage inherits from its definition (SysML 7.24.2, 7.22.2)', () => {
        const bound = bindings(`package P {
    part def Vehicle;
    requirement q;
    verification def VC { subject s : Vehicle; }
    verification vc : VC {
        objective { verify q; }
    }
}`);
        const definitionSubject = bindings(`package P {
    part def Vehicle;
    verification def VC { subject s : Vehicle; }
}`);
        expect(definitionSubject).toEqual([]);
        expect(bound).toEqual([
            expect.objectContaining({ target: 's', targetId: expect.any(String) }),
            expect.objectContaining({ target: 's', targetId: expect.any(String) }),
        ]);
        expect(bound[0].targetId).toBe(bound[1].targetId);
    });

    it('binds the subject a case inherits from a definition it specializes, the first declared one in specialization order (SysML 7.24.2, 7.22.2)', () => {
        const bound = bindings(`package P {
    part def Vehicle;
    requirement q;
    verification def Base { subject baseSubject : Vehicle; }
    verification def Middle :> Base;
    verification def Specific :> Base { subject specificSubject : Vehicle; }
    verification fromBase : Middle { objective { verify q; } }
    verification fromNearest : Specific { objective { verify q; } }
}`);
        expect(bound.map(b => b.target).sort()).toEqual(['baseSubject', 'baseSubject', 'specificSubject', 'specificSubject']);
    });

    it('binds the subject a case usage inherits by subsetting another case usage (SysML 7.24.2, 7.22.2)', () => {
        const bound = bindings(`package P {
    part def Vehicle;
    requirement q;
    verification def VC { subject s : Vehicle; }
    verification baseUse : VC;
    verification subUse :> baseUse { objective { verify q; } }
}`);
        expect(bound.map(b => b.target)).toEqual(['s', 's']);
    });

    it('binds nothing, and ends, for case definitions that specialize each other (SysML 7.24.2)', () => {
        expect(bindings(`package P {
    requirement q;
    verification def A :> B;
    verification def B :> A;
    verification vc : A { objective { verify q; } }
}`)).toEqual([]);
    });

    it('stops at the elements of a library package: a subject a library case declares is not bound (SysML 7.24.2)', () => {
        const bound = bindings(`standard library package Lib {
    part def V;
    verification def LibCase { subject libSubject : V; }
}
package P {
    requirement q;
    verification def Direct :> Lib::LibCase { objective { verify q; } }
    verification def Mine :> Lib::LibCase { subject mine : Lib::V; }
    verification viaMine : Mine { objective { verify q; } }
}`);
        expect(bound.map(b => b.target)).toEqual(['mine', 'mine']);
    });

    describe('a definition name that two imported packages share', () => {
        const definitions = `package A { part def V; verification def VC { subject sa : V; } }
package B { part def V; verification def VC { subject sb : V; } }`;

        it('binds no subject through the ambiguous name, and the subject of the one a single import or a qualified name picks (SysML 7.24.2, 7.22.2)', () => {
            const subjectsOf = (usage: string, imports: string) => bindings(`${definitions}
package U { ${imports} requirement q; ${usage} }`).map(b => b.target);
            const both = 'private import A::*; private import B::*;';
            expect(subjectsOf('verification vc : VC { objective { verify q; } }', both)).toEqual([]);
            expect(subjectsOf('verification vc : VC { objective { verify q; } }', 'private import A::*;')).toEqual(['sa', 'sa']);
            expect(subjectsOf('verification vc : B::VC { objective { verify q; } }', both)).toEqual(['sb', 'sb']);
        });

        it('binds no subject through a type with an ambiguous specialization, though its other specializations are clear (SysML 7.24.2, 7.22.2)', () => {
            const bound = bindings(`${definitions}
package U {
    private import A::*;
    private import B::*;
    requirement q;
    verification def Own :> VC, A::VC;
    verification vc : Own { objective { verify q; } }
}`);
            expect(bound).toEqual([]);
        });
    });

    it('binds the subject a case usage inherits through definitions in other documents (SysML 7.24.2, 7.22.2)', () => {
        const documents = [
            { uri: 'file:///base.sysml', text: 'package Base { part def V; verification def VC { subject s : V; } }' },
            { uri: 'file:///derived.sysml', text: 'package Derived { verification def VC2 :> Base::VC; }' },
            { uri: 'file:///uses.sysml', text: 'package Uses { requirement r; verification vc : Derived::VC2 { objective o { verify r; } } }' },
        ];
        const dm = new DocumentManager();
        for (const d of documents) dm.parse(TextDocument.create(d.uri, 'sysml', 1, d.text));
        const subjectId = dm.getSymbolTable(documents[0].uri)!.getSymbolsForUri(documents[0].uri).find(s => s.name === 's')!.symbolId;
        const bound = (new SysMLModelProvider(dm).getModel(documents[2].uri, 1, ['relationships']).relationships ?? []).filter(r => r.type === 'binding');
        expect(bound).toEqual([
            expect.objectContaining({ source: 'o', target: 's', targetId: subjectId }),
            expect.objectContaining({ target: 's', targetId: subjectId }),
        ]);
    });

    it('binds nothing for a case that declares no subject', () => {
        expect(bindings(`package P {
    requirement def Q;
    verification def NoSubject;
    verification noSubject : NoSubject {
        objective { verify requirement q : Q; }
    }
}`)).toEqual([]);
    });

    it('binds a verify usage that declares its own subject to that subject, not to the case subject (SysML 7.24.2)', () => {
        const bound = bindings(`package P {
    part def V;
    part def W;
    requirement r1 { subject v : V; }
    verification def VC;
    verification vc : VC {
        subject s : V;
        objective { verify r1 { subject own : W; } }
    }
}`);
        expect(bound).toHaveLength(2);
        expect(bound.map(b => b.target).sort()).toEqual(['own', 's']);
    });

    it('binds an objective that declares its own subject to that subject, and its verify usage to it too (SysML 7.22.2, 7.24.2)', () => {
        const bound = bindings(`package P {
    part def V;
    requirement r1 { subject v : V; }
    verification def VC;
    verification vc : VC {
        subject s : V;
        objective o {
            subject x : V;
            verify r1;
        }
    }
}`);
        expect(bound).toHaveLength(2);
        expect(bound.map(b => b.target)).toEqual(['x', 'x']);
    });

    it('binds a verify usage that declares its own subject even where the case declares no subject (SysML 7.24.2)', () => {
        const bound = bindings(`package P {
    part def V;
    part def W;
    requirement r1 { subject v : V; }
    verification def NoSubject;
    verification noSubject : NoSubject {
        objective { verify r1 { subject own : W; } }
    }
}`);
        expect(bound).toHaveLength(1);
        expect(bound[0]).toEqual(expect.objectContaining({ target: 'own', targetId: expect.any(String) }));
    });
});

describe('placement of a verify requirement usage (SysML 8.3.21.9, 8.4.20.1)', () => {
    function placementDiagnostics(text: string) {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        return new SemanticValidator(dm).validate(uri).filter(d => d.code === 'verify-outside-objective');
    }

    it('reports a verify usage in a requirement body as an error', () => {
        const diags = placementDiagnostics(`package P {
    requirement def Q;
    requirement q : Q;
    requirement r : Q {
        verify q;
    }
}`);
        expect(diags).toHaveLength(1);
        expect(diags[0].severity).toBe(1);
    });

    it('reports a verify usage in the objective of a case definition, which is not a verification case (SysML 7.22, 8.4.20.1)', () => {
        const diags = placementDiagnostics(`package P {
    requirement def Q;
    case def CD {
        objective {
            verify requirement x : Q;
        }
    }
}`);
        expect(diags).toHaveLength(1);
        expect(diags[0].severity).toBe(1);
    });

    it('reports a verify usage in the objective of a case usage, which is not a verification case (SysML 7.22, 8.4.20.1)', () => {
        const diags = placementDiagnostics(`package P {
    requirement def Q;
    case def CD;
    case c : CD {
        objective {
            verify requirement x : Q;
        }
    }
}`);
        expect(diags).toHaveLength(1);
        expect(diags[0].severity).toBe(1);
    });

    it('reports a verify usage in an objective of an analysis case', () => {
        expect(placementDiagnostics(`package P {
    requirement def Q;
    analysis def AD;
    analysis a : AD {
        objective { verify requirement x : Q; }
    }
}`)).toHaveLength(1);
    });

    it('reports a verify placed directly in a verification case body, not in its objective (SysML 8.2.2.22, 8.2.2.24)', () => {
        const text = `package P {
    requirement def Q;
    requirement q : Q;
    verification def VC;
    verification vc : VC {
        verify q;
    }
}`;
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        const diags = new DiagnosticsProvider(dm).getDiagnostics(uri).filter(d => d.code === 'verify-outside-objective');
        expect(diags).toHaveLength(1);
        expect(diags[0].message).toBe('A requirement verification must be in the objective of a verification case (SysML 8.3.21.9, 8.4.20.1)');
        expect(diags[0].range.start.line).toBe(5);
    });

    it('reports a `by` clause of a verify usage with its own message, as the grammar has no such clause (SysML 8.2.2.24)', () => {
        const text = `package P {
    requirement def Q;
    requirement q : Q;
    verification def VC;
    verification vc : VC {
        objective {
            verify q by vc;
        }
    }
}`;
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        const diags = new DiagnosticsProvider(dm).getDiagnostics(uri).filter(d => d.code === 'invalid-verify-by-clause');
        expect(diags).toHaveLength(1);
        expect(diags[0].message).toBe("A verify usage has no 'by' clause (SysML 8.2.2.24): write 'verify X;' in the objective of the verification case");
        expect(diags[0].range.start.line).toBe(6);
    });

    it('reports no diagnostic for a verify usage in a named or an anonymous objective of a verification case', () => {
        expect(placementDiagnostics(`package P {
    requirement def Q;
    requirement q : Q;
    verification def VC;
    verification vc : VC {
        objective named { verify q; }
        objective { verify requirement x : Q; }
    }
}`)).toEqual([]);
    });
});

describe('verified requirement IDs of the symbol table after a projectId change (SysML 7.24.2)', () => {
    afterEach(() => {
        setProjectId(undefined);
        setFolderProjectIds([]);
    });

    it('follows the element IDs of the requirement across a projectId change, without a text change', () => {
        const fileUri = 'file:///review-workspace/verify.sysml';
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(fileUri, 'sysml', 1, `package P {
    requirement def Q;
    requirement q : Q;
    verification def VC;
    verification vc : VC {
        objective { verify q; }
    }
}`));
        const requirementId = () => dm.getWorkspaceSymbolTable().getAllSymbols().find(s => s.name === 'q')!.symbolId;
        const before = requirementId();
        expect(dm.getWorkspaceSymbolTable().verifiedRequirementIds().has(before)).toBe(true);

        setFolderProjectIds([{ folderUri: 'file:///review-workspace', projectId: '01234567-89ab-4cde-8f01-23456789abcd' }]);
        dm.invalidateSymbols([fileUri]);
        const after = requirementId();
        expect(after).not.toBe(before);
        expect(dm.getWorkspaceSymbolTable().verifiedRequirementIds().has(after)).toBe(true);
        expect(dm.getWorkspaceSymbolTable().verifiedRequirementIds().has(before)).toBe(false);
        expect(new SemanticValidator(dm).validate(fileUri).filter(d => d.code === 'unverified-requirement')).toEqual([]);
    });
});

describe('verify usages outside a verification case objective (SysML 8.3.24.2, 7.24.2)', () => {
    const PLACEMENT_CASES = [
        ['a requirement body', `package P {
    requirement def Q;
    requirement req1 : Q;
    requirement req2 : Q {
        verify req1;
    }
}`],
        ['an objective of an analysis case', `package P {
    requirement def Q;
    requirement req1 : Q;
    analysis def AD;
    analysis a : AD {
        objective { verify req1; }
    }
}`],
        ['an objective of a case definition', `package P {
    requirement def Q;
    requirement req1 : Q;
    case def CD;
    case c : CD {
        objective { verify req1; }
    }
}`],
    ] as const;

    function unverifiedNamesOf(text: string, dm = new DocumentManager()): string[] {
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        return new SemanticValidator(dm).validate(uri)
            .filter(d => d.code === 'unverified-requirement')
            .map(d => d.data?.name as string);
    }

    function verifyRelationshipsOf(text: string) {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        const model = new SysMLModelProvider(dm).getModel(uri, 1, ['relationships', 'elements']);
        return (model.relationships ?? []).filter(r => r.type === 'verify');
    }

    it.each(PLACEMENT_CASES)('does not count a verify usage in %s as verifying its requirement', (_, text) => {
        expect(unverifiedNamesOf(text)).toContain('req1');
    });

    it.each(PLACEMENT_CASES)('gives no verify relationship for a verify usage in %s', (_, text) => {
        expect(verifyRelationshipsOf(text)).toEqual([]);
    });

    it('verifies for a verification case nested in a requirement body (SysML 7.24.2)', () => {
        const verified = verifyRelationshipsOf(`package P {
    requirement def Q;
    requirement q : Q;
    verification def VC;
    requirement host {
        verification v : VC {
            objective { verify q; }
        }
    }
}`);
        expect(verified).toContainEqual(expect.objectContaining({
            source: 'v', sourceId: expect.any(String), target: 'q', targetId: expect.any(String),
        }));
        expect(unverifiedNamesOf(`package P {
    requirement def Q;
    requirement q : Q;
    verification def VC;
    requirement host {
        verification v : VC {
            objective { verify q; }
        }
    }
}`)).not.toContain('q');
    });

    it('keeps the verified requirements across open, close and reopen with one document manager', () => {
        const verified = `package P {
    requirement def Q;
    requirement req1 : Q;
    verification def VC;
    verification vc : VC {
        objective { verify req1; }
    }
}`;
        const invalid = PLACEMENT_CASES[0][1];
        const fresh = unverifiedNamesOf(verified);
        const dm = new DocumentManager();
        expect(unverifiedNamesOf(verified, dm)).toEqual(fresh);
        expect(unverifiedNamesOf(invalid, dm)).toContain('req1');
        dm.remove(uri);
        expect(unverifiedNamesOf(invalid, dm)).toContain('req1');
        dm.remove(uri);
        expect(unverifiedNamesOf(verified, dm)).toEqual(fresh);
    });
});

describe('display names of verify usages (SysML 7.24.2, 8.2.2.24)', () => {
    function verifyNamesOf(text: string): string[] {
        const { symbols } = symbolsOf(text);
        return symbols.filter(s => s.kind === SysMLElementKind.VerifyRequirementUsage).map(s => displayName(s));
    }

    it('shows the requirement of a quoted anonymous verify usage unquoted', () => {
        expect(verifyNamesOf(`package P {
    requirement def Q;
    requirement 'my req' : Q;
    verification def VC;
    verification vc : VC {
        objective 'my objective' { verify 'my req'; }
    }
}`)).toEqual(['my req']);
    });

    it('shows the requirement of a verify usage with a recovered `by` clause, without that clause', () => {
        expect(verifyNamesOf(`package P {
    requirement def Q;
    requirement req1 : Q;
    part def Vehicle;
    verification def VC;
    verification vc : VC {
        objective { verify req1 by Vehicle; }
    }
}`)).toEqual(['req1']);
    });
});

describe('a verify whose requirement is not defined (SysML 7.24.2)', () => {
    function unresolvedRequirementMessages(text: string): string[] {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        return new SemanticValidator(dm).validate(uri)
            .filter(d => d.code === 'unresolved-requirement')
            .map(d => d.message);
    }

    it('reports a shorthand verify of a requirement that is not defined', () => {
        const messages = unresolvedRequirementMessages(`package P {
    verification def VC;
    verification vc : VC {
        objective { verify Nosuch; }
    }
}`);
        expect(messages).toHaveLength(1);
        expect(messages[0]).toContain("'Nosuch'");
    });

    it('does not report a shorthand verify of a requirement that is defined', () => {
        expect(unresolvedRequirementMessages(`package P {
    requirement q;
    verification def VC;
    verification vc : VC {
        objective { verify q; }
    }
}`)).toEqual([]);
    });

    it('leaves a typed verify with an undefined typing to the type check, which reports it once', () => {
        const text = `package P {
    verification def VC;
    verification vc : VC {
        objective { verify requirement r : Nosuch; }
    }
}`;
        expect(unresolvedRequirementMessages(text)).toEqual([]);
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, text));
        const typeErrors = new SemanticValidator(dm).validate(uri).filter(d => d.code === 'unresolved-type');
        expect(typeErrors).toHaveLength(1);
    });
});
