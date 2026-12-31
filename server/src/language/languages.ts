import { KerMLParser } from '../generated/KerMLParser.js';
import { SysMLv2Parser } from '../generated/SysMLv2Parser.js';
import { KerMLElementKind, getKind, kindLanguage, SysMLElementKind } from '../symbols/sysmlElements.js';
import { GrammarBinding, KERML_GRAMMAR, RuleEntries, RuleMap, SYSML_GRAMMAR } from './grammarBinding.js';

/**
 * The element kind each declaration rule gives, the rule written as its
 * defining language's parser names it; `null` where a language overrides a
 * base language's rule to give no element.
 */
type RuleKinds = RuleEntries<KerMLElementKind | SysMLElementKind | null>;

/**
 * A language's semantics of its productions, by rule name, read through its
 * grammar's binding: the element kind each declaration production gives.
 * A language built on another (SysML on KerML) extends that one's
 * definition: it adds its own productions and overrides those it redefines.
 */
export class LanguageDefinition {
    private readonly kinds: RuleMap<KerMLElementKind | SysMLElementKind | null>;
    private keywordList: readonly string[] | undefined;
    private keywordLookup: ReadonlySet<string> | undefined;
    private reserved: ReadonlySet<string> | undefined;

    private constructor(
        readonly id: 'kerml' | 'sysml',
        readonly grammar: GrammarBinding,
        private readonly ruleKinds: RuleKinds,
    ) {
        this.kinds = new RuleMap(ruleKinds);
    }

    /** Rejects a kind of another language among a language's own kinds: each language gives only kinds its abstract syntax defines. */
    private static checkOwnKinds(id: 'kerml' | 'sysml', ruleKinds: RuleKinds): void {
        for (const [, kind] of [...ruleKinds.kerml ?? [], ...ruleKinds.sysml ?? []]) {
            if (kind !== null && kindLanguage(kind) !== id) {
                throw new Error(`The ${id} definition gives the ${kindLanguage(kind)} kind '${getKind(kind)}'`);
            }
        }
    }

    /** A base language, of the productions in `ruleKinds`. */
    static base(id: 'kerml' | 'sysml', grammar: GrammarBinding, ruleKinds: RuleKinds): LanguageDefinition {
        LanguageDefinition.checkOwnKinds(id, ruleKinds);
        return new LanguageDefinition(id, grammar, ruleKinds);
    }

    /** A language built on this one: its productions' kinds added to, or overriding, this one's. */
    extend(id: 'kerml' | 'sysml', grammar: GrammarBinding, ruleKinds: RuleKinds): LanguageDefinition {
        LanguageDefinition.checkOwnKinds(id, ruleKinds);
        const merge = (base: RuleKinds[keyof RuleKinds], own: RuleKinds[keyof RuleKinds]) => [...new Map([...base ?? [], ...own ?? []])];
        return new LanguageDefinition(id, grammar, {
            kerml: merge(this.ruleKinds.kerml, ruleKinds.kerml),
            sysml: merge(this.ruleKinds.sysml, ruleKinds.sysml),
        });
    }

    /** The element kind a rule of this language's grammar gives, if it declares an element. */
    kindOf(ruleIndex: number): KerMLElementKind | SysMLElementKind | undefined {
        return this.kinds.in(this.grammar).get(ruleIndex) ?? undefined;
    }

    /** Whether a rule of this language's grammar declares an element. */
    declaresElement(ruleIndex: number): boolean {
        return this.kindOf(ruleIndex) !== undefined;
    }

    /** The keywords of this language's lexer, alphabetically. */
    get keywords(): readonly string[] {
        this.keywordList ??= this.grammar.literalNames
            .filter((name): name is string => name != null)
            .map(name => name.replace(/^'|'$/g, ''))
            .filter(name => /^[a-z]+$/.test(name))
            .sort();
        return this.keywordList;
    }

    /** The keywords of this language's lexer, for lookup. */
    get keywordSet(): ReadonlySet<string> {
        this.keywordLookup ??= new Set(this.keywords);
        return this.keywordLookup;
    }

    /**
     * The reserved keywords, which can't be basic names: as the grammar
     * defines them, every lexer keyword its `name` rule doesn't accept as a
     * name, its unreserved keywords being names.
     */
    get reservedKeywords(): ReadonlySet<string> {
        if (!this.reserved) {
            const atn = this.grammar.atn;
            const nameTokens = atn.nextTokens(atn.ruleToStartState[this.grammar.kermlRule(KerMLParser.RULE_name)]!);
            this.reserved = new Set(this.keywords.filter(
                keyword => !nameTokens.contains(this.grammar.literalNames.indexOf(`'${keyword}'`)),
            ));
        }
        return this.reserved;
    }
}

/** The KerML productions that give elements (KerML 8.2), and their kinds (KerML 8.3). */
const KERML_RULE_KINDS: RuleKinds = {
    kerml: [
        // Namespaces (8.2.3.4, 8.2.5.2)
        [KerMLParser.RULE_package, KerMLElementKind.Package],                       // 184
        [KerMLParser.RULE_libraryPackage, KerMLElementKind.Package],                // 185
        [KerMLParser.RULE_namespace, KerMLElementKind.Namespace],                   // 32
        [KerMLParser.RULE_aliasMember, KerMLElementKind.Alias],                     // 41
        [KerMLParser.RULE_textualRepresentation, KerMLElementKind.TextualRepresentation], // 30
        [KerMLParser.RULE_dependency, KerMLElementKind.Dependency],                 // 24
        // Types and classifiers (8.2.4.1, 8.2.4.2, 8.2.5)
        [KerMLParser.RULE_type, KerMLElementKind.Type],                             // 52
        [KerMLParser.RULE_classifier, KerMLElementKind.Classifier],                 // 78
        [KerMLParser.RULE_class, KerMLElementKind.Class],                           // 122
        [KerMLParser.RULE_dataType, KerMLElementKind.DataType],                     // 121
        [KerMLParser.RULE_structure, KerMLElementKind.Structure],                   // 123
        [KerMLParser.RULE_association, KerMLElementKind.Association],               // 124
        [KerMLParser.RULE_associationStructure, KerMLElementKind.AssociationStructure], // 125
        [KerMLParser.RULE_behavior, KerMLElementKind.Behavior],                     // 138
        [KerMLParser.RULE_function, KerMLElementKind.Function],                     // 140
        [KerMLParser.RULE_predicate, KerMLElementKind.Predicate],                   // 146
        [KerMLParser.RULE_interaction, KerMLElementKind.Interaction],               // 153
        [KerMLParser.RULE_metaclass, KerMLElementKind.Metaclass],                   // 174
        // Features (8.2.4.3, 8.2.5)
        [KerMLParser.RULE_feature, KerMLElementKind.Feature],                       // 83
        [KerMLParser.RULE_step, KerMLElementKind.Step],                             // 139
        [KerMLParser.RULE_expression, KerMLElementKind.Expression],                 // 145
        [KerMLParser.RULE_booleanExpression, KerMLElementKind.BooleanExpression],   // 147
        [KerMLParser.RULE_invariant, KerMLElementKind.Invariant],                   // 148
        [KerMLParser.RULE_connector, KerMLElementKind.Connector],                   // 126
        [KerMLParser.RULE_bindingConnector, KerMLElementKind.BindingConnector],     // 134
        [KerMLParser.RULE_succession, KerMLElementKind.Succession],                 // 136
        [KerMLParser.RULE_flow, KerMLElementKind.Flow],                             // 154
        [KerMLParser.RULE_successionFlow, KerMLElementKind.SuccessionFlow],         // 155
        [KerMLParser.RULE_payloadFeature, KerMLElementKind.PayloadFeature],         // 158
        [KerMLParser.RULE_multiplicity, KerMLElementKind.Multiplicity],             // 167
        [KerMLParser.RULE_metadataFeature, KerMLElementKind.MetadataFeature],       // 178
        // Relationships declared on their own (8.2.4.2, 8.2.4.3)
        [KerMLParser.RULE_specialization, KerMLElementKind.Specialization],         // 64
        [KerMLParser.RULE_conjugation, KerMLElementKind.Conjugation],               // 68
        [KerMLParser.RULE_disjoining, KerMLElementKind.Disjoining],                 // 70
        [KerMLParser.RULE_subclassification, KerMLElementKind.Subclassification],   // 81
        [KerMLParser.RULE_featureTyping, KerMLElementKind.FeatureTyping],           // 107
        [KerMLParser.RULE_subsetting, KerMLElementKind.Subsetting],                 // 109
        [KerMLParser.RULE_redefinition, KerMLElementKind.Redefinition],             // 113
        [KerMLParser.RULE_featureInverting, KerMLElementKind.FeatureInverting],     // 117
        [KerMLParser.RULE_typeFeaturing, KerMLElementKind.TypeFeaturing],           // 119
    ],
};

/** The SysML productions that give elements (SysML 8.2), and their kinds. */
const SYSML_RULE_KINDS: RuleKinds = {
    kerml: [
        // SysML's FeatureTyping production also covers the typings written in a
        // declaration (8.2.2.6.5 `OwnedFeatureTyping`, `ConjugatedPortTyping`),
        // which are part of their feature's declaration, not elements.
        [KerMLParser.RULE_featureTyping, null],                                     // 107
        // In SysML this production declares a Dependency (8.2.2.3), which is not reported as an
        // element of a SysML document.
        [KerMLParser.RULE_dependency, null],                                        // 24
        // In SysML this production declares a MetadataUsage (SysML 7.27.2, 8.2.2.27).
        [KerMLParser.RULE_metadataFeature, SysMLElementKind.MetadataUsage],         // 178
    ],
    sysml: [
        [SysMLv2Parser.RULE_partDefinition, SysMLElementKind.PartDef],              // 237
        [SysMLv2Parser.RULE_attributeDefinition, SysMLElementKind.AttributeDef],    // 214
        [SysMLv2Parser.RULE_portDefinition, SysMLElementKind.PortDef],              // 239
        [SysMLv2Parser.RULE_connectionDefinition, SysMLElementKind.ConnectionDef],  // 244
        [SysMLv2Parser.RULE_interfaceDefinition, SysMLElementKind.InterfaceDef],    // 251
        [SysMLv2Parser.RULE_actionDefinition, SysMLElementKind.ActionDef],          // 278
        [SysMLv2Parser.RULE_stateDefinition, SysMLElementKind.StateDef],            // 334
        [SysMLv2Parser.RULE_requirementDefinition, SysMLElementKind.RequirementDef], // 375
        [SysMLv2Parser.RULE_concernDefinition, SysMLElementKind.ConcernDef],        // 395
        [SysMLv2Parser.RULE_concernUsage, SysMLElementKind.ConcernUsage],           // 396
        [SysMLv2Parser.RULE_framedConcernUsage, SysMLElementKind.ConcernUsage],     // 384
        [SysMLv2Parser.RULE_constraintDefinition, SysMLElementKind.ConstraintDef],  // 371
        [SysMLv2Parser.RULE_itemDefinition, SysMLElementKind.ItemDef],              // 235
        [SysMLv2Parser.RULE_allocationDefinition, SysMLElementKind.AllocationDef],  // 266
        [SysMLv2Parser.RULE_useCaseDefinition, SysMLElementKind.UseCaseDef],        // 409
        [SysMLv2Parser.RULE_enumerationDefinition, SysMLElementKind.EnumDef],       // 216
        [SysMLv2Parser.RULE_enumeratedValue, SysMLElementKind.EnumUsage],           // 219
        [SysMLv2Parser.RULE_enumerationUsage, SysMLElementKind.EnumUsage],          // 220
        [SysMLv2Parser.RULE_calculationDefinition, SysMLElementKind.CalcDef],       // 365
        [SysMLv2Parser.RULE_calculationUsage, SysMLElementKind.CalcUsage],          // 366
        [SysMLv2Parser.RULE_viewDefinition, SysMLElementKind.ViewDef],              // 412
        [SysMLv2Parser.RULE_viewpointDefinition, SysMLElementKind.ViewpointDef],    // 423
        [SysMLv2Parser.RULE_metadataDefinition, SysMLElementKind.MetadataDef],      // 427
        // A feature in a metadata body is a reference usage (SysML 8.2.2.27 MetadataBodyUsage).
        [SysMLv2Parser.RULE_metadataBodyUsage, SysMLElementKind.RefUsage],          // 430
        [SysMLv2Parser.RULE_partUsage, SysMLElementKind.PartUsage],                 // 238
        [SysMLv2Parser.RULE_attributeUsage, SysMLElementKind.AttributeUsage],       // 215
        [SysMLv2Parser.RULE_portUsage, SysMLElementKind.PortUsage],                 // 242
        [SysMLv2Parser.RULE_connectionUsage, SysMLElementKind.ConnectionUsage],     // 245
        [SysMLv2Parser.RULE_bindingConnectorAsUsage, SysMLElementKind.BindingConnectorAsUsage], // 249
        [SysMLv2Parser.RULE_flowDefinition, SysMLElementKind.FlowDef],              // 269
        [SysMLv2Parser.RULE_message, SysMLElementKind.FlowUsage],                   // 270
        [SysMLv2Parser.RULE_flowUsage, SysMLElementKind.FlowUsage],                 // 274
        [SysMLv2Parser.RULE_successionFlowUsage, SysMLElementKind.SuccessionFlowUsage], // 275
        // A succession usage (SysML 8.2.2.13.3 SuccessionAsUsage), whose two ends are its `first` and `then` members.
        [SysMLv2Parser.RULE_successionAsUsage, SysMLElementKind.SuccessionAsUsage],  // 250
        // A succession shorthand in an action body (`then a2;`, `if g then a2;`, `else a2;`, SysML 7.17.4, 7.17.5).
        [SysMLv2Parser.RULE_actionTargetSuccession, SysMLElementKind.SuccessionAsUsage], // 329
        // The same shorthand after a state's entry action (`then s;`, `if g then s;`, SysML 7.18.2, 8.2.2.18.1).
        [SysMLv2Parser.RULE_entryTransitionMember, SysMLElementKind.SuccessionAsUsage], // 340
        // A long conditional succession in an action body (`first a if g then b;`, SysML 7.17.5).
        [SysMLv2Parser.RULE_guardedSuccession, SysMLElementKind.SuccessionAsUsage],  // 333
        [SysMLv2Parser.RULE_actionUsage, SysMLElementKind.ActionUsage],             // 287
        [SysMLv2Parser.RULE_mergeNode, SysMLElementKind.MergeNode],                 // 296
        [SysMLv2Parser.RULE_decisionNode, SysMLElementKind.DecisionNode],           // 297
        [SysMLv2Parser.RULE_joinNode, SysMLElementKind.JoinNode],                   // 298
        [SysMLv2Parser.RULE_forkNode, SysMLElementKind.ForkNode],                   // 299
        // The other action nodes (SysML 8.2.2.17.4 to 8.2.2.17.7).
        [SysMLv2Parser.RULE_sendNode, SysMLElementKind.SendActionUsage],            // 308
        [SysMLv2Parser.RULE_acceptNode, SysMLElementKind.AcceptActionUsage],        // 300
        [SysMLv2Parser.RULE_assignmentNode, SysMLElementKind.AssignmentActionUsage], // 315
        [SysMLv2Parser.RULE_terminateNode, SysMLElementKind.TerminateActionUsage],  // 320
        [SysMLv2Parser.RULE_ifNode, SysMLElementKind.IfActionUsage],                // 321
        [SysMLv2Parser.RULE_whileLoopNode, SysMLElementKind.WhileLoopActionUsage],  // 326
        [SysMLv2Parser.RULE_forLoopNode, SysMLElementKind.ForLoopActionUsage],      // 327
        // A state's `entry`, `do` or `exit` action written as one of them (SysML 8.2.2.18.1).
        [SysMLv2Parser.RULE_stateSendActionUsage, SysMLElementKind.SendActionUsage], // 344
        [SysMLv2Parser.RULE_stateAcceptActionUsage, SysMLElementKind.AcceptActionUsage], // 343
        [SysMLv2Parser.RULE_stateAssignmentActionUsage, SysMLElementKind.AssignmentActionUsage], // 345
        [SysMLv2Parser.RULE_stateUsage, SysMLElementKind.StateUsage],               // 348
        [SysMLv2Parser.RULE_requirementUsage, SysMLElementKind.RequirementUsage],   // 389
        [SysMLv2Parser.RULE_constraintUsage, SysMLElementKind.ConstraintUsage],     // 372
        [SysMLv2Parser.RULE_assertConstraintUsage, SysMLElementKind.AssertConstraintUsage], // 373
        [SysMLv2Parser.RULE_requirementConstraintUsage, SysMLElementKind.RequirementConstraintUsage], // 382
        [SysMLv2Parser.RULE_satisfyRequirementUsage, SysMLElementKind.SatisfyRequirementUsage], // 390
        [SysMLv2Parser.RULE_objectiveRequirementUsage, SysMLElementKind.ObjectiveRequirementUsage], // 402
        [SysMLv2Parser.RULE_requirementVerificationUsage, SysMLElementKind.VerifyRequirementUsage], // 408
        [SysMLv2Parser.RULE_itemUsage, SysMLElementKind.ItemUsage],                 // 236
        [SysMLv2Parser.RULE_allocationUsage, SysMLElementKind.AllocationUsage],     // 267
        [SysMLv2Parser.RULE_useCaseUsage, SysMLElementKind.UseCaseUsage],           // 410
        [SysMLv2Parser.RULE_includeUseCaseUsage, SysMLElementKind.IncludeUseCaseUsage], // 411
        [SysMLv2Parser.RULE_actorUsage, SysMLElementKind.ActorUsage],               // 386
        [SysMLv2Parser.RULE_subjectUsage, SysMLElementKind.SubjectUsage],           // 379
        [SysMLv2Parser.RULE_stakeholderUsage, SysMLElementKind.StakeholderUsage],   // 388
        [SysMLv2Parser.RULE_referenceUsage, SysMLElementKind.RefUsage],             // 206
        // A usage without a kind keyword (`x : A;`, `in p : A;`, `:>> x = 1;`) is a
        // reference usage, `ref` being optional (7.6.4, 8.2.2.6.3 DefaultReferenceUsage).
        [SysMLv2Parser.RULE_defaultReferenceUsage, SysMLElementKind.RefUsage],      // 205
        // A variant naming a separately declared usage (`variant part1;`) is a
        // reference usage too (7.6.7, 8.2.2.6.3 VariantReference).
        [SysMLv2Parser.RULE_variantReference, SysMLElementKind.RefUsage],           // 207
        [SysMLv2Parser.RULE_interfaceUsage, SysMLElementKind.InterfaceUsage],       // 259
        [SysMLv2Parser.RULE_performActionUsage, SysMLElementKind.PerformActionUsage], // 289
        // A state's `entry`/`do`/`exit` action (`exit action a : A;`, `exit a;`): the
        // StatePerformActionUsage production, a PerformActionUsage without `perform`.
        [SysMLv2Parser.RULE_statePerformActionUsage, SysMLElementKind.PerformActionUsage], // 342
        [SysMLv2Parser.RULE_exhibitStateUsage, SysMLElementKind.ExhibitStateUsage], // 350
        [SysMLv2Parser.RULE_transitionUsage, SysMLElementKind.TransitionUsage],     // 351
        [SysMLv2Parser.RULE_occurrenceDefinition, SysMLElementKind.OccurrenceDef],  // 222
        [SysMLv2Parser.RULE_occurrenceUsage, SysMLElementKind.OccurrenceUsage],     // 226
        // `individual def D;`, `individual u;`: `individual` in place of the kind keyword is
        // `individual occurrence` (7.9.4), an OccurrenceDefinition or OccurrenceUsage with
        // `isIndividual` (8.2.2.9.1 IndividualDefinition, 8.2.2.9.2 IndividualUsage).
        [SysMLv2Parser.RULE_individualDefinition, SysMLElementKind.OccurrenceDef],  // 223
        [SysMLv2Parser.RULE_individualUsage, SysMLElementKind.OccurrenceUsage],     // 227
        // `timeslice` or `snapshot` in place of the kind keyword is `timeslice occurrence` or
        // `snapshot occurrence` (7.9.3): a PortionUsage (8.2.2.9), an OccurrenceUsage with `isPortion`.
        [SysMLv2Parser.RULE_portionUsage, SysMLElementKind.OccurrenceUsage],        // 228
        // `event occurrence e;`, `event a.b;` (7.9.5, 8.2.2.9.2 EventOccurrenceUsage). The
        // short form is not named after the event it references: unlike a perform action
        // usage (8.3.17.14), an EventOccurrenceUsage keeps the default naming feature (8.3.9.2).
        [SysMLv2Parser.RULE_eventOccurrenceUsage, SysMLElementKind.EventOccurrenceUsage], // 230
        [SysMLv2Parser.RULE_renderingDefinition, SysMLElementKind.RenderingDef],    // 425
        [SysMLv2Parser.RULE_renderingUsage, SysMLElementKind.RenderingUsage],        // 426
        // A view's `render` member owns a rendering usage, either declared or subsetting
        // the rendering it names: the ViewRenderingUsage production (8.2.2.26) produces a RenderingUsage.
        [SysMLv2Parser.RULE_viewRenderingUsage, SysMLElementKind.RenderingUsage],    // 416
        [SysMLv2Parser.RULE_viewUsage, SysMLElementKind.ViewUsage],                 // 417
        [SysMLv2Parser.RULE_viewpointUsage, SysMLElementKind.ViewpointUsage],       // 424
        [SysMLv2Parser.RULE_caseDefinition, SysMLElementKind.CaseDef],              // 397
        [SysMLv2Parser.RULE_caseUsage, SysMLElementKind.CaseUsage],                 // 398
        [SysMLv2Parser.RULE_verificationCaseDefinition, SysMLElementKind.VerificationCaseDef], // 405
        [SysMLv2Parser.RULE_verificationCaseUsage, SysMLElementKind.VerificationCaseUsage], // 406
        [SysMLv2Parser.RULE_analysisCaseDefinition, SysMLElementKind.AnalysisCaseDef], // 403
        [SysMLv2Parser.RULE_analysisCaseUsage, SysMLElementKind.AnalysisCaseUsage], // 404
    ],
};

/** KerML (formal-26-03-01), parsed with the KerML grammar. */
export const KERML_LANGUAGE = LanguageDefinition.base('kerml', KERML_GRAMMAR, KERML_RULE_KINDS);

/** SysML (formal-26-03-02), built on KerML (SysML 8.2.2.1.2), parsed with the SysML grammar. */
export const SYSML_LANGUAGE = KERML_LANGUAGE.extend('sysml', SYSML_GRAMMAR, SYSML_RULE_KINDS);

/**
 * The language of a document. The language its client gives, `languageId`,
 * decides when it names one, `kerml` or `sysml`. Without one, or with any
 * other value, the file extension decides: `.kerml` for KerML, any other for
 * SysML. A document read from disk has no `languageId`, so its extension
 * decides.
 */
export function languageOf(uri: string, languageId?: string): LanguageDefinition {
    if (languageId === 'kerml') return KERML_LANGUAGE;
    if (languageId === 'sysml') return SYSML_LANGUAGE;
    const path = uri.split(/[?#]/, 1)[0];
    return path.endsWith('.kerml') ? KERML_LANGUAGE : SYSML_LANGUAGE;
}
