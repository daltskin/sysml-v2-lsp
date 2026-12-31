import { describe, expect, it } from 'vitest';
import { SymbolKind } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { KerMLParser } from '../../server/src/generated/KerMLParser.js';
import { KERML_GRAMMAR } from '../../server/src/language/grammarBinding.js';
import { KERML_LANGUAGE, SYSML_LANGUAGE } from '../../server/src/language/languages.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { toSysMLSymbolKind } from '../../server/src/providers/symbolKindMapping.js';
import {
    displayName, isDefinition, isKerMLClassifier, isKerMLFeature, isUsage, KerMLElementKind, getKind, kindLanguage, SysMLElementKind, toMetaclassName,
} from '../../server/src/symbols/sysmlElements.js';

/** The symbols of `text` opened as `uri`, as kind, qualified name and owned specializations. */
function symbolsOf(uri: string, text: string, languageId = uri.endsWith('.kerml') ? 'kerml' : 'sysml') {
    const dm = new DocumentManager();
    dm.parse(TextDocument.create(uri, languageId, 1, text));
    return dm.getSymbolTable(uri)!.getSymbolsForUri(uri).map(s => ({
        kind: s.kind,
        language: s.language,
        name: s.qualifiedName ?? s.name,
        specializations: (s.ownedSpecializations ?? []).map(o => `${o.kind}:${o.target}`),
        multiplicity: s.multiplicity,
    }));
}

describe('element kinds by defining language', () => {
    it('gives every kind a keyword and metaclass, its language the table that declares it', () => {
        for (const kind of Object.values(KerMLElementKind)) expect(kindLanguage(kind), kind.keyword).toBe('kerml');
        for (const kind of Object.values(SysMLElementKind)) expect(kindLanguage(kind), kind.keyword).toBe('sysml');
        for (const kind of [...Object.values(KerMLElementKind), ...Object.values(SysMLElementKind)] as (SysMLElementKind | KerMLElementKind)[]) {
            expect(kind.keyword.length, kind.metaclass).toBeGreaterThan(0);
            expect(kind.metaclass.length, kind.keyword).toBeGreaterThan(0);
            // Made a string, a kind is its keyword.
            expect(String(kind)).toBe(kind.keyword);
            expect(Object.isFrozen(kind)).toBe(true);
        }
    });

    it('keeps kinds apart across the languages by identity, though keywords can be the same', () => {
        const kinds: (SysMLElementKind | KerMLElementKind)[] = [...Object.values(KerMLElementKind), ...Object.values(SysMLElementKind)];
        expect(new Set(kinds).size).toBe(kinds.length);
        // KerML's Flow and SysML's FlowUsage are both written `flow` (KerML 8.3.4.9, SysML 8.3.15).
        expect(getKind(KerMLElementKind.Flow)).toBe('flow');
        expect(getKind(SysMLElementKind.FlowUsage)).toBe('flow');
        expect<SysMLElementKind | KerMLElementKind>(KerMLElementKind.Flow).not.toBe(SysMLElementKind.FlowUsage);
        expect(getKind(KerMLElementKind.SuccessionFlow)).toBe(getKind(SysMLElementKind.SuccessionFlowUsage));
        expect(toMetaclassName(KerMLElementKind.Flow)).toBe('Flow');
        expect(toMetaclassName(SysMLElementKind.FlowUsage)).toBe('FlowUsage');
        // KerML's Succession (KerML 8.2.5.5.3) and SysML's SuccessionAsUsage (SysML 8.3.13.6) are both written `succession`.
        expect(getKind(KerMLElementKind.Succession)).toBe(getKind(SysMLElementKind.SuccessionAsUsage));
        expect<SysMLElementKind | KerMLElementKind>(KerMLElementKind.Succession).not.toBe(SysMLElementKind.SuccessionAsUsage);
        expect(toMetaclassName(SysMLElementKind.SuccessionAsUsage)).toBe('SuccessionAsUsage');
        // KerML's MetadataFeature (KerML 8.3.4.12.3) and SysML's MetadataUsage (SysML 8.3.27.3) are both written `metadata`.
        expect(getKind(KerMLElementKind.MetadataFeature)).toBe(getKind(SysMLElementKind.MetadataUsage));
        expect<SysMLElementKind | KerMLElementKind>(KerMLElementKind.MetadataFeature).not.toBe(SysMLElementKind.MetadataUsage);
        expect(toMetaclassName(SysMLElementKind.MetadataUsage)).toBe('MetadataUsage');
        // Within one language, each keyword names one kind; only these keywords occur in both.
        for (const language of ['kerml', 'sysml']) {
            const keywords = kinds.filter(k => kindLanguage(k) === language).map(k => k.keyword);
            expect(new Set(keywords).size, language).toBe(keywords.length);
        }
        const shared = kinds.filter(k => kindLanguage(k) === 'kerml' && kinds.some(o => kindLanguage(o) === 'sysml' && o.keyword === k.keyword));
        expect(shared).toEqual([KerMLElementKind.BindingConnector, KerMLElementKind.Succession, KerMLElementKind.Flow, KerMLElementKind.SuccessionFlow, KerMLElementKind.MetadataFeature]);
    });

    it('keeps SysML definitions and usages apart from KerML classifiers and features', () => {
        expect(isDefinition(SysMLElementKind.PartDef)).toBe(true);
        expect(isUsage(SysMLElementKind.PartUsage)).toBe(true);
        expect(isDefinition(KerMLElementKind.Classifier)).toBe(false);
        expect(isUsage(KerMLElementKind.Feature)).toBe(false);
        expect(isUsage(KerMLElementKind.Package)).toBe(false);
        expect(isKerMLClassifier(KerMLElementKind.Class)).toBe(true);
        expect(isKerMLFeature(KerMLElementKind.Connector)).toBe(true);
        expect(isKerMLClassifier(SysMLElementKind.PartDef)).toBe(false);
        expect(isKerMLFeature(SysMLElementKind.PartUsage)).toBe(false);
    });

    it('lets each language definition give only its own kinds', () => {
        for (let index = 0; index < KerMLParser.ruleNames.length; index++) {
            const kind = KERML_LANGUAGE.kindOf(index);
            expect(kind === undefined || kindLanguage(kind) === 'kerml', KerMLParser.ruleNames[index]).toBe(true);
        }
        expect(() => KERML_LANGUAGE.extend('sysml', KERML_GRAMMAR, { kerml: [[KerMLParser.RULE_classifier, KerMLElementKind.Classifier]] }))
            .toThrow(/sysml definition gives the kerml kind 'classifier'/);
        // SysML gives KerML's productions their KerML kinds, except the ones it redefines.
        expect(SYSML_LANGUAGE.kindOf(SYSML_LANGUAGE.grammar.kermlRule(KerMLParser.RULE_classifier))).toBe(KerMLElementKind.Classifier);
        expect(SYSML_LANGUAGE.kindOf(SYSML_LANGUAGE.grammar.kermlRule(KerMLParser.RULE_featureTyping))).toBeUndefined();
        expect(KERML_LANGUAGE.kindOf(KerMLParser.RULE_featureTyping)).toBe(KerMLElementKind.FeatureTyping);
    });
});

describe('element kinds of KerML\'s declarations (KerML 8.2, 8.3)', () => {
    it('reads a type\'s and a classifier\'s specializations from their own parts, never a conjugation as a typing (KerML 8.2.4.1.1, 8.2.4.2)', () => {
        const symbols = symbolsOf('file:///m/c.kerml', 'package K { class A; type T :> A; type T2 specializes A, T; classifier D ~ A; type T3 conjugates A; class B ~ A; feature f ~ A; }\n');
        const specializations = (name: string) => symbols.find(s => s.name === name)!.specializations;
        expect(specializations('K::T')).toEqual(['specializes:A']);
        expect(specializations('K::T2')).toEqual(['specializes:A', 'specializes:T']);
        for (const name of ['K::D', 'K::T3', 'K::B', 'K::f']) expect(specializations(name), name).toEqual([]);
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///m/c.kerml', 'kerml', 1, 'package K { class A; classifier D ~ A; feature f ~ A; feature g : A; }\n'));
        type Element = { name: string; attributes: Record<string, unknown>; children: Element[] };
        const flat = (elements: Element[]): Element[] => elements.flatMap(e => [e, ...flat(e.children)]);
        const partTypes = flat(new SysMLModelProvider(dm).getModel('file:///m/c.kerml', 1, ['elements']).elements as Element[])
            .map(e => [e.name, e.attributes.partType]);
        expect(partTypes).toEqual([['K', undefined], ['A', undefined], ['D', undefined], ['f', undefined], ['g', 'A']]);
    });

    it('keeps an anonymous type and an anonymous textual representation, whose identification is optional (KerML 8.2.4.1.1, 8.2.3.3.3, SysML 8.2.2.4)', () => {
        const kerml = symbolsOf('file:///m/a.kerml', 'package K { class A { feature f; } type :> A { feature g; } class R { rep language "alf" /* x */ language "ocl" /* y */ rep r language "c" /* z */ } }\n');
        expect(kerml.map(s => [s.kind.keyword, s.name])).toEqual([
            ['package', 'K'], ['class', 'K::A'], ['feature', 'K::A::f'], ['type', ''], ['feature', 'g'],
            ['class', 'K::R'], ['rep', ''], ['rep', ''], ['rep', 'K::R::r'],
        ]);
        const sysml = symbolsOf('file:///m/a.sysml', 'package S { part def D { rep language "alf" /* x */ language "ocl" /* y */ } }\n');
        expect(sysml.map(s => s.kind.keyword)).toEqual(['package', 'part def', 'rep', 'rep']);
    });

    it('reads nothing of a textual representation from its body, which is text in another language (SysML 8.2.2.4.3, KerML 8.2.3.3.3)', () => {
        // The body holds notation for each property a declaration can have: a typing, a
        // specialization, a redefinition, a value, a multiplicity and metadata.
        const body = '/* x : float; :> Base; :>> y; = 3; [1..*] #Meta; doc /* d *\u002f */';
        type Element = { type: string; name: string; attributes: Record<string, unknown>; children: Element[]; relationships: unknown[] };
        const flat = (elements: Element[]): Element[] => elements.flatMap(e => [e, ...flat(e.children)]);
        const cases = [
            ['file:///m/r.sysml', `package S { attribute def Base; part def D { rep r language "py" ${body} language "alf" ${body} attribute a : Base; } }\n`],
            ['file:///m/r.kerml', `package K { class Base; class D { rep r language "py" ${body} language "alf" ${body} feature a : Base; } }\n`],
        ];
        for (const [uri, text] of cases) {
            const dm = new DocumentManager();
            dm.parse(TextDocument.create(uri, uri.endsWith('.kerml') ? 'kerml' : 'sysml', 1, text));
            const elements = flat(new SysMLModelProvider(dm).getModel(uri, 1, ['elements']).elements as Element[]);
            const reps = elements.filter(e => e.type === 'rep');
            expect(reps.map(e => e.name), uri).toEqual(['r', '']);
            for (const rep of reps) {
                const { isAnonymous: _, ...declared } = rep.attributes;
                expect(declared, uri).toEqual({});
                expect(rep.relationships, uri).toEqual([]);
            }
            const symbols = dm.getSymbolTable(uri)!.getSymbolsForUri(uri).filter(sym => sym.kind === KerMLElementKind.TextualRepresentation);
            expect(symbols, uri).toHaveLength(2);
            for (const sym of symbols) {
                expect([sym.typeNames, sym.specializationNames, sym.redefinedFeatureTargets, sym.featureValue, sym.multiplicity, sym.documentation, sym.metadataAnnotations, sym.ownedSpecializations], uri)
                    .toEqual([[], [], undefined, undefined, undefined, undefined, undefined, undefined]);
            }
            // The member after the textual representations keeps its own type, its owner none from them.
            expect(elements.find(e => e.name === 'a')?.attributes.partType, uri).toBe('Base');
            expect(elements.find(e => e.name === 'D')?.attributes.partType, uri).toBeUndefined();
        }
    });

    it('names an anonymous textual representation by its declaration up to its body, so a body edit keeps its ID (KerML 8.2.3.3.3)', () => {
        type Element = { type: string; displayName: string; symbolId: string; children: Element[] };
        const flat = (elements: Element[]): Element[] => elements.flatMap(e => [e, ...flat(e.children)]);
        const reps = (body: string) => {
            const dm = new DocumentManager();
            const uri = 'file:///m/rep.sysml';
            dm.parse(TextDocument.create(uri, 'sysml', 1, `package P { part def R { language "c" ${body} rep language "ocl" /* self */ rep <s> language "a" /* q */ } }\n`));
            return flat(new SysMLModelProvider(dm).getModel(uri, 1, ['elements']).elements as Element[]).filter(e => e.type === 'rep');
        };
        const before = reps('/* x : float; */');
        const after = reps('/* y\n z */');
        expect(before.map(e => e.displayName)).toEqual(['language "c"', 'rep language "ocl"', '<s>']);
        expect(after.map(e => e.symbolId)).toEqual(before.map(e => e.symbolId));
    });

    it('gives a textual representation the symbol kind of the other annotating elements, comment and doc', async () => {
        const { DocumentSymbolProvider } = await import('../../server/src/providers/documentSymbolProvider.js');
        const dm = new DocumentManager();
        const uri = 'file:///m/kind.sysml';
        dm.parse(TextDocument.create(uri, 'sysml', 1, 'package P { rep r language "c" /* x */ language "d" /* y */ }\n'));
        const [pkg] = new DocumentSymbolProvider(dm).provideDocumentSymbols({ textDocument: { uri } });
        expect(pkg.children?.map(s => s.kind)).toEqual([SymbolKind.String, SymbolKind.String]);
    });

    it('labels an anonymous KerML classifier or type by its own specialization part (KerML 8.2.4.2, 8.2.4.1.1)', () => {
        type Element = { name: string; displayName: string; children: Element[] };
        const dm = new DocumentManager();
        const uri = 'file:///m/anon.kerml';
        dm.parse(TextDocument.create(uri, 'kerml', 1, 'package K { class C; class :> C; classifier specializes C; type :> C; feature : C; class D :> C { class :> D; } }\n'));
        const flat = (elements: Element[]): Element[] => elements.flatMap(e => [e, ...flat(e.children)]);
        expect(flat(new SysMLModelProvider(dm).getModel(uri, 1, ['elements']).elements as Element[]).filter(e => e.name === '').map(e => e.displayName))
            .toEqual([':> C', 'specializes C', ':> C', ': C', ':> D']);
    });

    it('writes qualified names in `resolvedTypes` and element lookup as the document\'s language escapes them (KerML 8.3.2.1.2)', async () => {
        const { ElementLookupProvider } = await import('../../server/src/model/elementLookupProvider.js');
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///m/e.kerml', 'kerml', 1, "package K { class X; class part :> X; class 'member' :> X; package action { class 'type' :> X; } }\n"));
        dm.parse(TextDocument.create('file:///m/e.sysml', 'sysml', 1, "package S { part def X; part def 'part' :> X; part def member :> X; }\n"));
        const keys = (uri: string) => Object.keys(new SysMLModelProvider(dm).getModel(uri, 1, ['resolvedTypes']).resolvedTypes ?? {});
        expect(keys('file:///m/e.kerml')).toEqual(['K::part', "K::'member'", "K::action::'type'"]);
        expect(keys('file:///m/e.sysml')).toEqual(['S::X', "S::'part'", 'S::member']);
        const lookup = new ElementLookupProvider(dm).elementLookup({ queries: [{ name: 'part' }, { name: 'type' }] });
        const qualifiedNames = Object.values(lookup.results).flat().map(r => r.qualifiedName).sort();
        expect(qualifiedNames).toEqual(["K::action::'type'", 'K::part', "S::'part'"]);
    });

    it('writes a KerML target\'s names as KerML does: a word only SysML reserves is a name (KerML 8.3.2.1.2)', () => {
        const kerml = symbolsOf('file:///m/q.kerml', "package K { class part; class action; class X :> part, action; feature f : K::part; class 'class'; class Y :> 'class'; }\n");
        expect(kerml.find(s => s.name === 'K::X')!.specializations).toEqual(['specializes:part', 'specializes:action']);
        expect(kerml.find(s => s.name === 'K::f')!.specializations).toEqual(['typing:K::part']);
        expect(kerml.find(s => s.name === 'K::Y')!.specializations).toEqual(["specializes:'class'"]);
        // SysML quotes its own keywords.
        const sysml = symbolsOf('file:///m/q.sysml', "package S { part def 'part'; part def X :> 'part'; }\n");
        expect(sysml.find(s => s.name === 'S::X')!.specializations).toEqual(["specializes:'part'"]);
    });

    it('gives each declaration of the Requirement example an element of its KerML kind', () => {
        const symbols = symbolsOf('file:///m/k.kerml', `package K {
    classifier C;
    class Cl :> C;
    struct S specializes Cl, C;
    behavior lowB;
    function f { in x : C; return r : C; }
    feature g : C [1..*];
    feature h : C subsets g;
    feature k redefines g;
}
`);
        expect(symbols.map(s => [s.kind, s.name])).toEqual([
            [KerMLElementKind.Package, 'K'],
            [KerMLElementKind.Classifier, 'K::C'],
            [KerMLElementKind.Class, 'K::Cl'],
            [KerMLElementKind.Structure, 'K::S'],
            [KerMLElementKind.Behavior, 'K::lowB'],
            [KerMLElementKind.Function, 'K::f'],
            [KerMLElementKind.Feature, 'K::f::x'],
            [KerMLElementKind.Feature, 'K::f::r'],
            [KerMLElementKind.Feature, 'K::g'],
            [KerMLElementKind.Feature, 'K::h'],
            [KerMLElementKind.Feature, 'K::k'],
        ]);
        const by = (name: string) => symbols.find(s => s.name === name)!;
        expect(by('K::Cl').specializations).toEqual(['specializes:C']);
        expect(by('K::S').specializations).toEqual(['specializes:Cl', 'specializes:C']);
        expect(by('K::g').specializations).toEqual(['typing:C']);
        expect(by('K::g').multiplicity).toBe('1..*');
        expect(by('K::h').specializations).toEqual(['typing:C', 'subsetting:g']);
        expect(by('K::k').specializations).toEqual(['redefinition:g']);
    });

    it('never gives a SysML kind in a .kerml document, and names an element with a word only SysML reserves', () => {
        const symbols = symbolsOf('file:///m/n.kerml', 'package P { classifier C; feature part : C; classifier entry; feature action; }\n');
        expect(symbols.every(s => s.language === 'kerml' && kindLanguage(s.kind) === 'kerml')).toBe(true);
        expect(symbols.map(s => s.name)).toEqual(['P', 'P::C', 'P::part', 'P::entry', 'P::action']);
    });

    it.each([
        ['namespace', 'namespace N { classifier A; }', KerMLElementKind.Namespace],
        ['succession flow', 'feature a { out feature x; } feature b { in feature y; } succession flow f from a.x to b.y;', KerMLElementKind.SuccessionFlow],
        ['flow', 'feature a { out feature x; } feature b { in feature y; } flow f from a.x to b.y;', KerMLElementKind.Flow],
        ['specialization', 'classifier A; classifier B; specialization S subtype A specializes B;', KerMLElementKind.Specialization],
        ['conjugation', 'classifier A; classifier B; conjugation c conjugate A conjugates B;', KerMLElementKind.Conjugation],
        ['disjoining', 'classifier A; classifier B; disjoining d disjoint A from B;', KerMLElementKind.Disjoining],
        ['subclassification', 'classifier A; classifier B; specialization s subclassifier A specializes B;', KerMLElementKind.Subclassification],
        ['feature typing', 'classifier A; feature f; specialization t typing f typed by A;', KerMLElementKind.FeatureTyping],
        ['feature inverting', 'feature f; feature g; inverting i inverse f of g;', KerMLElementKind.FeatureInverting],
        ['type featuring', 'classifier A; feature f; featuring tf of f by A;', KerMLElementKind.TypeFeaturing],
        ['textual representation', 'classifier A { rep r language "ocl" /* self.x > 0 */ }', KerMLElementKind.TextualRepresentation],
        ['anonymous specialization', 'classifier A; classifier B; specialization subtype A specializes B;', KerMLElementKind.Specialization],
    ])('gives a %s its KerML kind', (_name, body, kind) => {
        expect(symbolsOf('file:///m/rare.kerml', `package P { ${body} }\n`).map(s => s.kind)).toContain(kind);
    });
});

describe('case definitions and case usages (SysML 7.22, 8.2.2.22)', () => {
    type ModelElement = {
        name: string; type: string; symbolId: string; children: ModelElement[];
        attributes: Record<string, unknown>; relationships: { type: string; targetId?: string }[];
    };
    const uri = 'file:///m/cases.sysml';

    function parsed(text: string) {
        const dm = new DocumentManager();
        const doc = TextDocument.create(uri, 'sysml', 1, text);
        dm.parse(doc);
        expect(dm.get(uri)!.errors.map(error => error.message)).toEqual([]);
        return { dm, doc };
    }

    function elementsOf(text: string): ModelElement[] {
        const flat = (elements: ModelElement[]): ModelElement[] => elements.flatMap(e => [e, ...flat(e.children)]);
        return flat(new SysMLModelProvider(parsed(text).dm).getModel(uri, 1, ['elements']).elements as ModelElement[]);
    }

    /** Each diagnostic of `text` with one of `codes`, as `code line:covered text`, sorted. */
    async function diagnosticsOf(text: string, codes: string[]): Promise<string[]> {
        const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');
        const { dm, doc } = parsed(text);
        return new SemanticValidator(dm).validate(uri)
            .filter(d => codes.includes(String(d.code)))
            .map(d => `${d.code} ${d.range.start.line}:${doc.getText(d.range)}`)
            .sort();
    }

    const text = `package Demo {
    part def S;
    part def P;
    case def CD {
        doc /* A case. */
        subject s : S;
        actor a : P;
    }
    case def CD2 :> CD;
    case c1 : CD;
    case c2 : CD2 { subject s2 : S; }
    analysis def AD;
    analysis a1 : AD;
}`;

    it('gives a case definition and a case usage symbols of their own kinds, owning their members', () => {
        const symbols = symbolsOf(uri, text);
        const kindOf = (name: string) => symbols.find(s => s.name === name)?.kind;
        expect(kindOf('Demo::CD')).toBe(SysMLElementKind.CaseDef);
        expect(kindOf('Demo::CD2')).toBe(SysMLElementKind.CaseDef);
        expect(kindOf('Demo::c1')).toBe(SysMLElementKind.CaseUsage);
        expect(kindOf('Demo::c2')).toBe(SysMLElementKind.CaseUsage);
        expect(kindOf('Demo::CD::s')).toBe(SysMLElementKind.SubjectUsage);
        expect(kindOf('Demo::CD::a')).toBe(SysMLElementKind.ActorUsage);
        expect(kindOf('Demo::c2::s2')).toBe(SysMLElementKind.SubjectUsage);
        expect(symbols.map(s => s.name)).not.toContain('Demo::s');
        expect(symbols.find(s => s.name === 'Demo::CD2')?.specializations).toEqual(['specializes:CD']);
        expect(toMetaclassName(SysMLElementKind.CaseDef)).toBe('CaseDefinition');
        expect(toMetaclassName(SysMLElementKind.CaseUsage)).toBe('CaseUsage');
        expect(isDefinition(SysMLElementKind.CaseDef)).toBe(true);
        expect(isUsage(SysMLElementKind.CaseUsage)).toBe(true);
    });

    it('reports cases in `sysml/model` with their typing, specialization, members and documentation', () => {
        const elements = elementsOf(text);
        const byName = (name: string) => elements.find(e => e.name === name)!;
        const cd = byName('CD');
        expect(cd.type).toBe('case def');
        expect(cd.attributes['documentation']).toBe('A case.');
        expect(cd.children.map(c => `${c.type} ${c.name}`)).toEqual(['subject s', 'actor a']);
        expect(byName('CD2').relationships.map(r => `${r.type} ${r.targetId}`)).toEqual([`specializes ${cd.symbolId}`]);
        const c1 = byName('c1');
        expect(c1.type).toBe('case');
        expect(c1.relationships.map(r => `${r.type} ${r.targetId}`)).toEqual([`typing ${cd.symbolId}`]);
        expect(byName('c2').children.map(c => c.name)).toEqual(['s2']);
        expect(byName('Demo').children.map(c => c.name)).toEqual(['S', 'P', 'CD', 'CD2', 'c1', 'c2', 'AD', 'a1']);
    });

    it('gives cases the document symbol kind of calculations, as a case is one (SysML 7.22.2)', () => {
        expect(toSysMLSymbolKind(SysMLElementKind.CaseDef)).toBe(SymbolKind.Function);
        expect(toSysMLSymbolKind(SysMLElementKind.CaseUsage)).toBe(SymbolKind.Function);
    });

    it('reports an unknown type of a case usage, and two case definitions of one name', async () => {
        expect(await diagnosticsOf(`package Demo {
    case c : Unknown;
    case def D;
    case def D;
}`, ['unresolved-type', 'ambiguous-namespace-name'])).toEqual([
            'ambiguous-namespace-name 2:D',
            'ambiguous-namespace-name 3:D',
            'unresolved-type 1:c',
        ]);
    });

    it('keeps the kinds of the other cases', () => {
        const symbols = symbolsOf(uri, `package Demo {
    analysis def AD;
    analysis a : AD;
    verification def VD;
    verification v : VD;
    use case def UD;
    use case u : UD;
}`);
        expect(symbols.map(s => `${s.name} ${s.kind}`)).toEqual([
            'Demo package',
            'Demo::AD analysis case def',
            'Demo::a analysis case',
            'Demo::VD verification def',
            'Demo::v verification',
            'Demo::UD use case def',
            'Demo::u use case',
        ]);
    });
});

describe('the language of elements and relationships', () => {
    type ModelElement = { name: string; type: string; symbolId: string; children: ModelElement[]; relationships: { type: string; target: string; targetId?: string }[] };
    const elementsOf = (dm: DocumentManager, uri: string): ModelElement[] => {
        const flat = (elements: ModelElement[]): ModelElement[] => elements.flatMap(e => [e, ...flat(e.children)]);
        return flat(new SysMLModelProvider(dm).getModel(uri, 1, ['elements']).elements as ModelElement[]);
    };

    it('gives a dependency an element in KerML only, and a metadata usage its own kind in each language, as SysML reports no dependency', () => {
        const text = 'package P { classifier A; classifier B; metaclass M; dependency d from A to B; classifier C { @M; } }\n';
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///d/k.kerml', 'kerml', 1, text));
        dm.parse(TextDocument.create('file:///d/s.sysml', 'sysml', 1, 'package P { part def A; part def B; metadata def M; dependency d from A to B; part def C { @M; } }\n'));
        expect(elementsOf(dm, 'file:///d/k.kerml').map(e => e.type)).toEqual(['package', 'classifier', 'classifier', 'metaclass', 'dependency', 'classifier', 'metadata']);
        expect(elementsOf(dm, 'file:///d/s.sysml').map(e => e.type)).toEqual(['package', 'part def', 'part def', 'metadata def', 'part def', 'metadata']);
    });

    it('reports each relationship with the language defining it', () => {
        const dm = new DocumentManager();
        dm.parse(TextDocument.create('file:///r/k.kerml', 'kerml', 1, 'package K { classifier A; classifier B :> A; feature f : A; feature g subsets f; }\n'));
        dm.parse(TextDocument.create('file:///r/s.sysml', 'sysml', 1, `package S {
    port def P;
    requirement def R;
    part def D { port p : P; port q : ~P; }
    part d : D { part a { out item x; } part b { in item y; } flow of P from a.x to b.y; }
    satisfy R by d;
}
`));
        type Relationship = { type: string; language: string; target: string };
        type Element = { name: string; children: Element[]; relationships: Relationship[] };
        const flat = (elements: Element[]): Element[] => elements.flatMap(e => [e, ...flat(e.children)]);
        const relationshipsOf = (uri: string) => {
            const model = new SysMLModelProvider(dm).getModel(uri, 1, ['elements', 'relationships']);
            return [...flat(model.elements as Element[]).flatMap(e => e.relationships), ...(model.relationships as Relationship[])]
                .map(r => [r.type, r.target, r.language]);
        };
        // KerML's specializations, in either language (KerML 8.3.3).
        expect(relationshipsOf('file:///r/k.kerml')).toEqual(expect.arrayContaining([['specializes', 'A', 'kerml'], ['typing', 'A', 'kerml'], ['subsetting', 'f', 'kerml']]));
        const sysml = relationshipsOf('file:///r/s.sysml');
        expect(sysml).toContainEqual(['typing', 'P', 'kerml']);
        // A conjugated port typing is SysML's own (SysML 8.3.12.3), as are its usages' relationships.
        expect(sysml).toContainEqual(['typing', "P::'~P'", 'sysml']);
        expect(sysml).toContainEqual(['flow', 'b.y', 'sysml']);
        expect(sysml).toContainEqual(['satisfy', 'R', 'sysml']);
        expect(sysml.every(([, , language]) => language === 'kerml' || language === 'sysml')).toBe(true);
    });

    it('gives each symbol the language defining its kind, not its document\'s', () => {
        const symbols = symbolsOf('file:///m/s.sysml', 'package P { part def D; part p : D { flow f from a to b; } }\n');
        expect(symbols.map(s => [s.name, s.kind, s.language])).toEqual([
            ['P', KerMLElementKind.Package, 'kerml'],
            ['P::D', SysMLElementKind.PartDef, 'sysml'],
            ['P::p', SysMLElementKind.PartUsage, 'sysml'],
            ['P::p::f', SysMLElementKind.FlowUsage, 'sysml'],
        ]);
        for (const symbol of symbols) expect(symbol.language).toBe(kindLanguage(symbol.kind));
    });
});

describe('rendering usages (SysML 7.26.4, 8.2.2.26)', () => {
    type ModelElement = {
        name: string; type: string; symbolId: string; children: ModelElement[];
        attributes: Record<string, unknown>; relationships: { type: string; targetId?: string }[];
    };
    const uri = 'file:///m/renderings.sysml';

    function parsed(text: string) {
        const dm = new DocumentManager();
        const doc = TextDocument.create(uri, 'sysml', 1, text);
        dm.parse(doc);
        expect(dm.get(uri)!.errors.map(error => error.message)).toEqual([]);
        return { dm, doc };
    }

    function elementsOf(text: string): ModelElement[] {
        const flat = (elements: ModelElement[]): ModelElement[] => elements.flatMap(e => [e, ...flat(e.children)]);
        return flat(new SysMLModelProvider(parsed(text).dm).getModel(uri, 1, ['elements']).elements as ModelElement[]);
    }

    const text = `package Rn {
    rendering def RD;
    rendering r1;
    rendering r2 : RD {
        doc /* A rendering. */
        attribute w;
    }
    part def Vd {
        rendering r3;
    }
    rendering r4 :> r2;
    metadata def M;
    view def V {
        render rendering r5 : RD;
    }
    view v1 {
        render r2;
    }
    view v2 : V {
        render #M r6 : RD;
    }
    view v3 {
        render r2 { attribute h; }
    }
}`;

    it('gives a rendering usage a symbol of its own kind, owning its members', () => {
        const symbols = symbolsOf(uri, text);
        const kindOf = (name: string) => symbols.find(s => s.name === name)?.kind;
        expect(kindOf('Rn::RD')).toBe(SysMLElementKind.RenderingDef);
        for (const name of ['Rn::r1', 'Rn::r2', 'Rn::Vd::r3', 'Rn::r4']) expect(kindOf(name), name).toBe(SysMLElementKind.RenderingUsage);
        expect(kindOf('Rn::r2::w')).toBe(SysMLElementKind.AttributeUsage);
        expect(symbols.map(s => s.name)).not.toContain('Rn::w');
        expect(symbols.find(s => s.name === 'Rn::r2')?.specializations).toEqual(['typing:RD']);
        expect(symbols.find(s => s.name === 'Rn::r4')?.specializations).toEqual(['subsetting:r2']);
        expect(toMetaclassName(SysMLElementKind.RenderingUsage)).toBe('RenderingUsage');
        expect(isUsage(SysMLElementKind.RenderingUsage)).toBe(true);
    });

    it('gives a view\'s `render` member a rendering usage, declared or subsetting the rendering it names', () => {
        const symbols = symbolsOf(uri, text);
        expect(symbols.find(s => s.name === 'Rn::V::r5')).toMatchObject({ kind: SysMLElementKind.RenderingUsage, specializations: ['typing:RD'] });
        expect(symbols.find(s => s.name === 'Rn::v2::r6')).toMatchObject({ kind: SysMLElementKind.RenderingUsage, specializations: ['typing:RD'] });
        // `render r2;` is an anonymous rendering usage whose reference subsetting
        // names the rendering (8.3.26.10 `referencedRendering`).
        const anonymous = symbols.filter(s => s.kind === SysMLElementKind.RenderingUsage && s.name === '');
        expect(anonymous.map(s => s.specializations)).toEqual([['referenceSubsetting:r2'], ['referenceSubsetting:r2']]);
    });

    it('reports rendering usages in `sysml/model` with their typing, specialization, members, documentation and owner', () => {
        const elements = elementsOf(text);
        const byName = (name: string) => elements.find(e => e.name === name)!;
        const r2 = byName('r2');
        expect(r2.type).toBe('rendering');
        expect(r2.attributes['documentation']).toBe('A rendering.');
        expect(r2.children.map(c => `${c.type} ${c.name}`)).toEqual(['attribute w']);
        expect(r2.relationships.map(r => `${r.type} ${r.targetId}`)).toEqual([`typing ${byName('RD').symbolId}`]);
        expect(byName('r4').relationships.map(r => `${r.type} ${r.targetId}`)).toEqual([`subsetting ${r2.symbolId}`]);
        expect(byName('Vd').children.map(c => `${c.type} ${c.name}`)).toEqual(['rendering r3']);
        expect(byName('V').children.map(c => `${c.type} ${c.name}`)).toEqual(['rendering r5']);
        expect(byName('v2').children.map(c => `${c.type} ${c.name}`)).toEqual(['rendering r6']);
        const [rendered] = byName('v1').children;
        expect(rendered.type).toBe('rendering');
        expect(rendered.relationships.map(r => `${r.type} ${r.targetId}`)).toEqual([`referenceSubsetting ${r2.symbolId}`]);
        expect(byName('v3').children[0].children.map(c => `${c.type} ${c.name}`)).toEqual(['attribute h']);
        expect(byName('Rn').children.map(c => c.name)).toEqual(['RD', 'r1', 'r2', 'Vd', 'r4', 'M', 'V', 'v1', 'v2', 'v3']);
    });

    it('gives a view the rendering of its `render` member: the one it names, as written, or the one it declares (8.3.26.10)', () => {
        const views = `package Rn {
    rendering def RD;
    rendering r1;
    rendering 'my r';
    metadata def M;
    view def V1 { render rendering r5 : RD; }
    view def V2 { render #M r6 : RD; }
    view def V3 { render rendering 'r 7' : RD; }
    view def V4 { render rendering : RD; }
    view def V5 { render 'my r'; }
    view def V6 { render Rn :: r1 { attribute h; } }
    view def V8 { render rendering <s8> : RD; }
    view def V9 { render Rn :: 'my r'; }
    view v7 : V1;
}`;
        const dm = new DocumentManager();
        dm.parse(TextDocument.create(uri, 'sysml', 1, views));
        const symbols = dm.getSymbolTable(uri)!.getSymbolsForUri(uri);
        expect(symbols.filter(s => s.kind === SysMLElementKind.RenderingUsage).length).toBe(10);
        expect(Object.fromEntries(symbols
            .filter(s => s.kind === SysMLElementKind.ViewDef || s.kind === SysMLElementKind.ViewUsage)
            .map(s => [s.name, s.viewRendering]))).toEqual({
            V1: 'r5',
            V2: 'r6',
            V3: "'r 7'",
            V4: '',
            V5: "'my r'",
            V6: 'Rn::r1',
            v7: 'r5',
            V8: 's8',
            V9: "Rn::'my r'",
        });
    });

    it('keeps a view that declares an unnamed rendering from inheriting its definition\'s (7.26.2)', () => {
        const text = `package Rn {
    rendering def RD;
    rendering a1;
    metadata def M;
    view def VA { render a1; }
    view def VB :> VA { render rendering : RD; }
    view def VC :> VA { render #M : RD; }
    view def VD :> VB;
    view def VE :> VA { render rendering : RD; render a1; }
    view def VF :> VA;
    view w : VB;
    view x : VA;
}`;
        const dm = parsed(text).dm;
        const symbols = dm.getSymbolTable(uri)!.getSymbolsForUri(uri);
        const viewRendering = (name: string) => symbols.find(s => s.name === name)?.viewRendering || undefined;
        expect(['VA', 'VB', 'VC', 'VD', 'VE', 'VF', 'w', 'x'].map(viewRendering))
            .toEqual(['a1', undefined, undefined, undefined, undefined, 'a1', undefined, 'a1']);
        const views = elementsOf(text);
        expect(views.filter(e => e.type.startsWith('view')).map(e => `${e.name} ${e.attributes['viewRendering'] ?? '-'}`))
            .toEqual(['VA a1', 'VB -', 'VC -', 'VD -', 'VE -', 'VF a1', 'w -', 'x a1']);
    });

    it('labels the anonymous rendering usage of a `render` member by its declaration, as written', () => {
        const { dm } = parsed(`package Rn {
    rendering def RD;
    rendering r;
    rendering 'my r';
    metadata def M;
    view a { render r; }
    view b { render r [0..*]; }
    view c { render r : RD; }
    view d { render r { attribute h; } }
    view e { render Rn::r [1] : RD; }
    view f { render 'my r'; }
    view g { render rendering : RD; }
    view h { render #M : RD [2]; }
}`);
        const anonymous = dm.getSymbolTable(uri)!.getSymbolsForUri(uri)
            .filter(s => s.kind === SysMLElementKind.RenderingUsage && s.name === '');
        expect(anonymous.map(displayName)).toEqual(['r', 'r [0..*]', 'r : RD', 'r', 'Rn::r [1] : RD', "'my r'", ': RD', ': RD [2]']);
    });

    it('keeps the label of the other anonymous shorthands, such as a framed concern with a multiplicity', () => {
        const { dm } = parsed(`package Rn {
    concern def Cn;
    requirement def Rq;
    requirement r1 : Rq {
        frame c [1];
    }
}`);
        const labels = dm.getSymbolTable(uri)!.getSymbolsForUri(uri)
            .filter(s => s.name === '' && s.kind.keyword !== 'rendering').map(displayName);
        // Not read as the reference's shorthand: unchanged by the rendering fix.
        expect(labels).toEqual(['[1]']);
    });

    it('gives rendering usages the document symbol kind of rendering definitions', () => {
        expect(toSysMLSymbolKind(SysMLElementKind.RenderingUsage)).toBe(toSysMLSymbolKind(SysMLElementKind.RenderingDef));
        expect(toSysMLSymbolKind(SysMLElementKind.RenderingUsage)).toBe(SymbolKind.Namespace);
    });

    it('reads the rendering a `render` member names as written, never as a type (8.3.26.10)', async () => {
        const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');
        const { dm, doc } = parsed(`package Q {
    rendering Asr;
    rendering lower;
    rendering 'Quoted R';
    rendering def RD;
}
package T {
    view def V1 { render Q::Asr; }
    view def V2 { render Q::Asr { attribute k; } }
    view def V3 { render Q::lower; }
    view def V4 { render Q::'Quoted R'; }
    view def V5 { render Q::Asr : Q::RD; }
    view def V6 { render Asr; }
}`);
        const anonymous = dm.getSymbolTable(uri)!.getSymbolsForUri(uri)
            .filter(s => s.kind === SysMLElementKind.RenderingUsage && s.name === '');
        // The qualified reference is a relationship, not a type: no `partType`, no type name read from its text.
        expect(anonymous.map(s => s.typeNames)).toEqual([[], [], [], [], ['Q::RD'], []]);
        expect(new SemanticValidator(dm).validate(uri)
            .filter(d => d.code === 'unresolved-type')
            .map(d => `${d.code} ${d.range.start.line}:${doc.getText(d.range)}`)).toEqual([]);
    });

    it('reports an unknown type of a rendering usage', async () => {
        const { SemanticValidator } = await import('../../server/src/providers/semanticValidator.js');
        const { dm, doc } = parsed(`package Rn {
    rendering r : Unknown;
}`);
        expect(new SemanticValidator(dm).validate(uri)
            .filter(d => d.code === 'unresolved-type')
            .map(d => `${d.code} ${d.range.start.line}:${doc.getText(d.range)}`)).toEqual(['unresolved-type 1:r']);
    });
});

describe('kinds sharing a metaclass (SysML 7.22.2, 7.24.2)', () => {
    it('gives every kind of one metaclass the same generals, so the kind kept for the metaclass decides no conformance', () => {
        const kinds: Array<SysMLElementKind | KerMLElementKind> = [...Object.values(SysMLElementKind), ...Object.values(KerMLElementKind)];
        const byMetaclass = new Map<string, Array<SysMLElementKind | KerMLElementKind>>();
        for (const kind of kinds) byMetaclass.set(kind.metaclass, [...(byMetaclass.get(kind.metaclass) ?? []), kind]);
        for (const [metaclass, group] of byMetaclass) {
            for (const kind of group) {
                expect(kind.generals, `${kind.keyword} (${metaclass})`).toEqual(group[0].generals);
            }
        }
    });
});
