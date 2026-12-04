
import { ErrorNode, ParseTreeListener, ParserRuleContext, TerminalNode } from "antlr4ng";


import { OwnedExpressionContext } from "./KerMLParser.js";
import { PrimaryExpressionContext } from "./KerMLParser.js";
import { TypeReferenceContext } from "./KerMLParser.js";
import { SequenceExpressionListContext } from "./KerMLParser.js";
import { BaseExpressionContext } from "./KerMLParser.js";
import { NullExpressionContext } from "./KerMLParser.js";
import { FeatureReferenceExpressionContext } from "./KerMLParser.js";
import { ConstructorExpressionContext } from "./KerMLParser.js";
import { BodyExpressionContext } from "./KerMLParser.js";
import { ArgumentListContext } from "./KerMLParser.js";
import { PositionalArgumentListContext } from "./KerMLParser.js";
import { NamedArgumentListContext } from "./KerMLParser.js";
import { NamedArgumentContext } from "./KerMLParser.js";
import { LiteralExpressionContext } from "./KerMLParser.js";
import { LiteralBooleanContext } from "./KerMLParser.js";
import { LiteralStringContext } from "./KerMLParser.js";
import { LiteralIntegerContext } from "./KerMLParser.js";
import { LiteralRealContext } from "./KerMLParser.js";
import { LiteralInfinityContext } from "./KerMLParser.js";
import { NameContext } from "./KerMLParser.js";
import { IdentificationContext } from "./KerMLParser.js";
import { RelationshipBodyContext } from "./KerMLParser.js";
import { RelationshipOwnedElementContext } from "./KerMLParser.js";
import { OwnedRelatedElementContext } from "./KerMLParser.js";
import { DependencyContext } from "./KerMLParser.js";
import { AnnotationContext } from "./KerMLParser.js";
import { OwnedAnnotationContext } from "./KerMLParser.js";
import { AnnotatingElementContext } from "./KerMLParser.js";
import { CommentContext } from "./KerMLParser.js";
import { DocumentationContext } from "./KerMLParser.js";
import { TextualRepresentationContext } from "./KerMLParser.js";
import { RootNamespaceContext } from "./KerMLParser.js";
import { NamespaceContext } from "./KerMLParser.js";
import { NamespaceDeclarationContext } from "./KerMLParser.js";
import { NamespaceBodyContext } from "./KerMLParser.js";
import { NamespaceBodyElementContext } from "./KerMLParser.js";
import { MemberPrefixContext } from "./KerMLParser.js";
import { VisibilityIndicatorContext } from "./KerMLParser.js";
import { NamespaceMemberContext } from "./KerMLParser.js";
import { NonFeatureMemberContext } from "./KerMLParser.js";
import { NamespaceFeatureMemberContext } from "./KerMLParser.js";
import { AliasMemberContext } from "./KerMLParser.js";
import { QualifiedNameContext } from "./KerMLParser.js";
import { ImportRuleContext } from "./KerMLParser.js";
import { ImportDeclarationContext } from "./KerMLParser.js";
import { MembershipImportContext } from "./KerMLParser.js";
import { NamespaceImportContext } from "./KerMLParser.js";
import { FilterPackageContext } from "./KerMLParser.js";
import { FilterPackageMemberContext } from "./KerMLParser.js";
import { MemberElementContext } from "./KerMLParser.js";
import { NonFeatureElementContext } from "./KerMLParser.js";
import { FeatureElementContext } from "./KerMLParser.js";
import { TypeContext } from "./KerMLParser.js";
import { TypePrefixContext } from "./KerMLParser.js";
import { TypeDeclarationContext } from "./KerMLParser.js";
import { SpecializationPartContext } from "./KerMLParser.js";
import { ConjugationPartContext } from "./KerMLParser.js";
import { TypeRelationshipPartContext } from "./KerMLParser.js";
import { DisjoiningPartContext } from "./KerMLParser.js";
import { UnioningPartContext } from "./KerMLParser.js";
import { IntersectingPartContext } from "./KerMLParser.js";
import { DifferencingPartContext } from "./KerMLParser.js";
import { TypeBodyContext } from "./KerMLParser.js";
import { TypeBodyElementContext } from "./KerMLParser.js";
import { SpecializationContext } from "./KerMLParser.js";
import { OwnedSpecializationContext } from "./KerMLParser.js";
import { SpecificTypeContext } from "./KerMLParser.js";
import { GeneralTypeContext } from "./KerMLParser.js";
import { ConjugationContext } from "./KerMLParser.js";
import { OwnedConjugationContext } from "./KerMLParser.js";
import { DisjoiningContext } from "./KerMLParser.js";
import { OwnedDisjoiningContext } from "./KerMLParser.js";
import { UnioningContext } from "./KerMLParser.js";
import { IntersectingContext } from "./KerMLParser.js";
import { DifferencingContext } from "./KerMLParser.js";
import { FeatureMemberContext } from "./KerMLParser.js";
import { TypeFeatureMemberContext } from "./KerMLParser.js";
import { OwnedFeatureMemberContext } from "./KerMLParser.js";
import { ClassifierContext } from "./KerMLParser.js";
import { ClassifierDeclarationContext } from "./KerMLParser.js";
import { SuperclassingPartContext } from "./KerMLParser.js";
import { SubclassificationContext } from "./KerMLParser.js";
import { OwnedSubclassificationContext } from "./KerMLParser.js";
import { FeatureContext } from "./KerMLParser.js";
import { EndFeaturePrefixContext } from "./KerMLParser.js";
import { BasicFeaturePrefixContext } from "./KerMLParser.js";
import { FeaturePrefixContext } from "./KerMLParser.js";
import { OwnedCrossFeatureMemberContext } from "./KerMLParser.js";
import { OwnedCrossFeatureContext } from "./KerMLParser.js";
import { FeatureDirectionContext } from "./KerMLParser.js";
import { FeatureDeclarationContext } from "./KerMLParser.js";
import { FeatureIdentificationContext } from "./KerMLParser.js";
import { FeatureRelationshipPartContext } from "./KerMLParser.js";
import { ChainingPartContext } from "./KerMLParser.js";
import { InvertingPartContext } from "./KerMLParser.js";
import { TypeFeaturingPartContext } from "./KerMLParser.js";
import { FeatureSpecializationPartContext } from "./KerMLParser.js";
import { MultiplicityPartContext } from "./KerMLParser.js";
import { FeatureSpecializationContext } from "./KerMLParser.js";
import { TypingsContext } from "./KerMLParser.js";
import { TypedByContext } from "./KerMLParser.js";
import { SubsettingsContext } from "./KerMLParser.js";
import { SubsetsContext } from "./KerMLParser.js";
import { ReferencesContext } from "./KerMLParser.js";
import { CrossesContext } from "./KerMLParser.js";
import { RedefinitionsContext } from "./KerMLParser.js";
import { RedefinesContext } from "./KerMLParser.js";
import { FeatureTypingContext } from "./KerMLParser.js";
import { OwnedFeatureTypingContext } from "./KerMLParser.js";
import { SubsettingContext } from "./KerMLParser.js";
import { OwnedSubsettingContext } from "./KerMLParser.js";
import { OwnedReferenceSubsettingContext } from "./KerMLParser.js";
import { OwnedCrossSubsettingContext } from "./KerMLParser.js";
import { RedefinitionContext } from "./KerMLParser.js";
import { OwnedRedefinitionContext } from "./KerMLParser.js";
import { FeatureChainContext } from "./KerMLParser.js";
import { OwnedFeatureChainingContext } from "./KerMLParser.js";
import { FeatureInvertingContext } from "./KerMLParser.js";
import { OwnedFeatureInvertingContext } from "./KerMLParser.js";
import { TypeFeaturingContext } from "./KerMLParser.js";
import { OwnedTypeFeaturingContext } from "./KerMLParser.js";
import { DataTypeContext } from "./KerMLParser.js";
import { ClassContext } from "./KerMLParser.js";
import { StructureContext } from "./KerMLParser.js";
import { AssociationContext } from "./KerMLParser.js";
import { AssociationStructureContext } from "./KerMLParser.js";
import { ConnectorContext } from "./KerMLParser.js";
import { ConnectorDeclarationContext } from "./KerMLParser.js";
import { BinaryConnectorDeclarationContext } from "./KerMLParser.js";
import { NaryConnectorDeclarationContext } from "./KerMLParser.js";
import { ConnectorEndMemberContext } from "./KerMLParser.js";
import { ConnectorEndContext } from "./KerMLParser.js";
import { OwnedCrossMultiplicityMemberContext } from "./KerMLParser.js";
import { OwnedCrossMultiplicityContext } from "./KerMLParser.js";
import { BindingConnectorContext } from "./KerMLParser.js";
import { BindingConnectorDeclarationContext } from "./KerMLParser.js";
import { SuccessionContext } from "./KerMLParser.js";
import { SuccessionDeclarationContext } from "./KerMLParser.js";
import { BehaviorContext } from "./KerMLParser.js";
import { StepContext } from "./KerMLParser.js";
import { FunctionContext } from "./KerMLParser.js";
import { FunctionBodyContext } from "./KerMLParser.js";
import { FunctionBodyPartContext } from "./KerMLParser.js";
import { ReturnFeatureMemberContext } from "./KerMLParser.js";
import { ResultExpressionMemberContext } from "./KerMLParser.js";
import { ExpressionContext } from "./KerMLParser.js";
import { PredicateContext } from "./KerMLParser.js";
import { BooleanExpressionContext } from "./KerMLParser.js";
import { InvariantContext } from "./KerMLParser.js";
import { FeatureChainMemberContext } from "./KerMLParser.js";
import { OwnedFeatureChainMemberContext } from "./KerMLParser.js";
import { FeatureReferenceMemberContext } from "./KerMLParser.js";
import { FeatureReferenceContext } from "./KerMLParser.js";
import { InteractionContext } from "./KerMLParser.js";
import { FlowContext } from "./KerMLParser.js";
import { SuccessionFlowContext } from "./KerMLParser.js";
import { FlowDeclarationContext } from "./KerMLParser.js";
import { PayloadFeatureMemberContext } from "./KerMLParser.js";
import { PayloadFeatureContext } from "./KerMLParser.js";
import { PayloadFeatureSpecializationPartContext } from "./KerMLParser.js";
import { FlowEndMemberContext } from "./KerMLParser.js";
import { FlowEndContext } from "./KerMLParser.js";
import { FlowFeatureMemberContext } from "./KerMLParser.js";
import { FlowFeatureContext } from "./KerMLParser.js";
import { FlowFeatureRedefinitionContext } from "./KerMLParser.js";
import { ValuePartContext } from "./KerMLParser.js";
import { FeatureValueContext } from "./KerMLParser.js";
import { MultiplicityContext } from "./KerMLParser.js";
import { MultiplicitySubsetContext } from "./KerMLParser.js";
import { MultiplicityRangeContext } from "./KerMLParser.js";
import { OwnedMultiplicityContext } from "./KerMLParser.js";
import { OwnedMultiplicityRangeContext } from "./KerMLParser.js";
import { MultiplicityBoundsContext } from "./KerMLParser.js";
import { MultiplicityExpressionMemberContext } from "./KerMLParser.js";
import { MetaclassContext } from "./KerMLParser.js";
import { PrefixMetadataAnnotationContext } from "./KerMLParser.js";
import { PrefixMetadataMemberContext } from "./KerMLParser.js";
import { PrefixMetadataFeatureContext } from "./KerMLParser.js";
import { MetadataFeatureContext } from "./KerMLParser.js";
import { MetadataFeatureDeclarationContext } from "./KerMLParser.js";
import { MetadataBodyContext } from "./KerMLParser.js";
import { MetadataBodyElementContext } from "./KerMLParser.js";
import { MetadataBodyFeatureMemberContext } from "./KerMLParser.js";
import { MetadataBodyFeatureContext } from "./KerMLParser.js";
import { PackageContext } from "./KerMLParser.js";
import { LibraryPackageContext } from "./KerMLParser.js";
import { PackageDeclarationContext } from "./KerMLParser.js";
import { PackageBodyContext } from "./KerMLParser.js";
import { ElementFilterMemberContext } from "./KerMLParser.js";
import { FilterPackageImportDeclarationContext } from "./KerMLParser.js";
import { NamespaceImportDirectContext } from "./KerMLParser.js";


/**
 * This interface defines a complete listener for a parse tree produced by
 * `KerMLParser`.
 */
export class KerMLParserListener implements ParseTreeListener {
    /**
     * Enter a parse tree produced by `KerMLParser.ownedExpression`.
     * @param ctx the parse tree
     */
    enterOwnedExpression?: (ctx: OwnedExpressionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedExpression`.
     * @param ctx the parse tree
     */
    exitOwnedExpression?: (ctx: OwnedExpressionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.primaryExpression`.
     * @param ctx the parse tree
     */
    enterPrimaryExpression?: (ctx: PrimaryExpressionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.primaryExpression`.
     * @param ctx the parse tree
     */
    exitPrimaryExpression?: (ctx: PrimaryExpressionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.typeReference`.
     * @param ctx the parse tree
     */
    enterTypeReference?: (ctx: TypeReferenceContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.typeReference`.
     * @param ctx the parse tree
     */
    exitTypeReference?: (ctx: TypeReferenceContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.sequenceExpressionList`.
     * @param ctx the parse tree
     */
    enterSequenceExpressionList?: (ctx: SequenceExpressionListContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.sequenceExpressionList`.
     * @param ctx the parse tree
     */
    exitSequenceExpressionList?: (ctx: SequenceExpressionListContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.baseExpression`.
     * @param ctx the parse tree
     */
    enterBaseExpression?: (ctx: BaseExpressionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.baseExpression`.
     * @param ctx the parse tree
     */
    exitBaseExpression?: (ctx: BaseExpressionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.nullExpression`.
     * @param ctx the parse tree
     */
    enterNullExpression?: (ctx: NullExpressionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.nullExpression`.
     * @param ctx the parse tree
     */
    exitNullExpression?: (ctx: NullExpressionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureReferenceExpression`.
     * @param ctx the parse tree
     */
    enterFeatureReferenceExpression?: (ctx: FeatureReferenceExpressionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureReferenceExpression`.
     * @param ctx the parse tree
     */
    exitFeatureReferenceExpression?: (ctx: FeatureReferenceExpressionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.constructorExpression`.
     * @param ctx the parse tree
     */
    enterConstructorExpression?: (ctx: ConstructorExpressionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.constructorExpression`.
     * @param ctx the parse tree
     */
    exitConstructorExpression?: (ctx: ConstructorExpressionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.bodyExpression`.
     * @param ctx the parse tree
     */
    enterBodyExpression?: (ctx: BodyExpressionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.bodyExpression`.
     * @param ctx the parse tree
     */
    exitBodyExpression?: (ctx: BodyExpressionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.argumentList`.
     * @param ctx the parse tree
     */
    enterArgumentList?: (ctx: ArgumentListContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.argumentList`.
     * @param ctx the parse tree
     */
    exitArgumentList?: (ctx: ArgumentListContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.positionalArgumentList`.
     * @param ctx the parse tree
     */
    enterPositionalArgumentList?: (ctx: PositionalArgumentListContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.positionalArgumentList`.
     * @param ctx the parse tree
     */
    exitPositionalArgumentList?: (ctx: PositionalArgumentListContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.namedArgumentList`.
     * @param ctx the parse tree
     */
    enterNamedArgumentList?: (ctx: NamedArgumentListContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.namedArgumentList`.
     * @param ctx the parse tree
     */
    exitNamedArgumentList?: (ctx: NamedArgumentListContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.namedArgument`.
     * @param ctx the parse tree
     */
    enterNamedArgument?: (ctx: NamedArgumentContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.namedArgument`.
     * @param ctx the parse tree
     */
    exitNamedArgument?: (ctx: NamedArgumentContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.literalExpression`.
     * @param ctx the parse tree
     */
    enterLiteralExpression?: (ctx: LiteralExpressionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.literalExpression`.
     * @param ctx the parse tree
     */
    exitLiteralExpression?: (ctx: LiteralExpressionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.literalBoolean`.
     * @param ctx the parse tree
     */
    enterLiteralBoolean?: (ctx: LiteralBooleanContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.literalBoolean`.
     * @param ctx the parse tree
     */
    exitLiteralBoolean?: (ctx: LiteralBooleanContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.literalString`.
     * @param ctx the parse tree
     */
    enterLiteralString?: (ctx: LiteralStringContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.literalString`.
     * @param ctx the parse tree
     */
    exitLiteralString?: (ctx: LiteralStringContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.literalInteger`.
     * @param ctx the parse tree
     */
    enterLiteralInteger?: (ctx: LiteralIntegerContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.literalInteger`.
     * @param ctx the parse tree
     */
    exitLiteralInteger?: (ctx: LiteralIntegerContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.literalReal`.
     * @param ctx the parse tree
     */
    enterLiteralReal?: (ctx: LiteralRealContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.literalReal`.
     * @param ctx the parse tree
     */
    exitLiteralReal?: (ctx: LiteralRealContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.literalInfinity`.
     * @param ctx the parse tree
     */
    enterLiteralInfinity?: (ctx: LiteralInfinityContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.literalInfinity`.
     * @param ctx the parse tree
     */
    exitLiteralInfinity?: (ctx: LiteralInfinityContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.name`.
     * @param ctx the parse tree
     */
    enterName?: (ctx: NameContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.name`.
     * @param ctx the parse tree
     */
    exitName?: (ctx: NameContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.identification`.
     * @param ctx the parse tree
     */
    enterIdentification?: (ctx: IdentificationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.identification`.
     * @param ctx the parse tree
     */
    exitIdentification?: (ctx: IdentificationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.relationshipBody`.
     * @param ctx the parse tree
     */
    enterRelationshipBody?: (ctx: RelationshipBodyContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.relationshipBody`.
     * @param ctx the parse tree
     */
    exitRelationshipBody?: (ctx: RelationshipBodyContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.relationshipOwnedElement`.
     * @param ctx the parse tree
     */
    enterRelationshipOwnedElement?: (ctx: RelationshipOwnedElementContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.relationshipOwnedElement`.
     * @param ctx the parse tree
     */
    exitRelationshipOwnedElement?: (ctx: RelationshipOwnedElementContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedRelatedElement`.
     * @param ctx the parse tree
     */
    enterOwnedRelatedElement?: (ctx: OwnedRelatedElementContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedRelatedElement`.
     * @param ctx the parse tree
     */
    exitOwnedRelatedElement?: (ctx: OwnedRelatedElementContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.dependency`.
     * @param ctx the parse tree
     */
    enterDependency?: (ctx: DependencyContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.dependency`.
     * @param ctx the parse tree
     */
    exitDependency?: (ctx: DependencyContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.annotation`.
     * @param ctx the parse tree
     */
    enterAnnotation?: (ctx: AnnotationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.annotation`.
     * @param ctx the parse tree
     */
    exitAnnotation?: (ctx: AnnotationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedAnnotation`.
     * @param ctx the parse tree
     */
    enterOwnedAnnotation?: (ctx: OwnedAnnotationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedAnnotation`.
     * @param ctx the parse tree
     */
    exitOwnedAnnotation?: (ctx: OwnedAnnotationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.annotatingElement`.
     * @param ctx the parse tree
     */
    enterAnnotatingElement?: (ctx: AnnotatingElementContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.annotatingElement`.
     * @param ctx the parse tree
     */
    exitAnnotatingElement?: (ctx: AnnotatingElementContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.comment`.
     * @param ctx the parse tree
     */
    enterComment?: (ctx: CommentContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.comment`.
     * @param ctx the parse tree
     */
    exitComment?: (ctx: CommentContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.documentation`.
     * @param ctx the parse tree
     */
    enterDocumentation?: (ctx: DocumentationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.documentation`.
     * @param ctx the parse tree
     */
    exitDocumentation?: (ctx: DocumentationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.textualRepresentation`.
     * @param ctx the parse tree
     */
    enterTextualRepresentation?: (ctx: TextualRepresentationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.textualRepresentation`.
     * @param ctx the parse tree
     */
    exitTextualRepresentation?: (ctx: TextualRepresentationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.rootNamespace`.
     * @param ctx the parse tree
     */
    enterRootNamespace?: (ctx: RootNamespaceContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.rootNamespace`.
     * @param ctx the parse tree
     */
    exitRootNamespace?: (ctx: RootNamespaceContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.namespace`.
     * @param ctx the parse tree
     */
    enterNamespace?: (ctx: NamespaceContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.namespace`.
     * @param ctx the parse tree
     */
    exitNamespace?: (ctx: NamespaceContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.namespaceDeclaration`.
     * @param ctx the parse tree
     */
    enterNamespaceDeclaration?: (ctx: NamespaceDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.namespaceDeclaration`.
     * @param ctx the parse tree
     */
    exitNamespaceDeclaration?: (ctx: NamespaceDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.namespaceBody`.
     * @param ctx the parse tree
     */
    enterNamespaceBody?: (ctx: NamespaceBodyContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.namespaceBody`.
     * @param ctx the parse tree
     */
    exitNamespaceBody?: (ctx: NamespaceBodyContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.namespaceBodyElement`.
     * @param ctx the parse tree
     */
    enterNamespaceBodyElement?: (ctx: NamespaceBodyElementContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.namespaceBodyElement`.
     * @param ctx the parse tree
     */
    exitNamespaceBodyElement?: (ctx: NamespaceBodyElementContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.memberPrefix`.
     * @param ctx the parse tree
     */
    enterMemberPrefix?: (ctx: MemberPrefixContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.memberPrefix`.
     * @param ctx the parse tree
     */
    exitMemberPrefix?: (ctx: MemberPrefixContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.visibilityIndicator`.
     * @param ctx the parse tree
     */
    enterVisibilityIndicator?: (ctx: VisibilityIndicatorContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.visibilityIndicator`.
     * @param ctx the parse tree
     */
    exitVisibilityIndicator?: (ctx: VisibilityIndicatorContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.namespaceMember`.
     * @param ctx the parse tree
     */
    enterNamespaceMember?: (ctx: NamespaceMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.namespaceMember`.
     * @param ctx the parse tree
     */
    exitNamespaceMember?: (ctx: NamespaceMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.nonFeatureMember`.
     * @param ctx the parse tree
     */
    enterNonFeatureMember?: (ctx: NonFeatureMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.nonFeatureMember`.
     * @param ctx the parse tree
     */
    exitNonFeatureMember?: (ctx: NonFeatureMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.namespaceFeatureMember`.
     * @param ctx the parse tree
     */
    enterNamespaceFeatureMember?: (ctx: NamespaceFeatureMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.namespaceFeatureMember`.
     * @param ctx the parse tree
     */
    exitNamespaceFeatureMember?: (ctx: NamespaceFeatureMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.aliasMember`.
     * @param ctx the parse tree
     */
    enterAliasMember?: (ctx: AliasMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.aliasMember`.
     * @param ctx the parse tree
     */
    exitAliasMember?: (ctx: AliasMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.qualifiedName`.
     * @param ctx the parse tree
     */
    enterQualifiedName?: (ctx: QualifiedNameContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.qualifiedName`.
     * @param ctx the parse tree
     */
    exitQualifiedName?: (ctx: QualifiedNameContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.importRule`.
     * @param ctx the parse tree
     */
    enterImportRule?: (ctx: ImportRuleContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.importRule`.
     * @param ctx the parse tree
     */
    exitImportRule?: (ctx: ImportRuleContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.importDeclaration`.
     * @param ctx the parse tree
     */
    enterImportDeclaration?: (ctx: ImportDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.importDeclaration`.
     * @param ctx the parse tree
     */
    exitImportDeclaration?: (ctx: ImportDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.membershipImport`.
     * @param ctx the parse tree
     */
    enterMembershipImport?: (ctx: MembershipImportContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.membershipImport`.
     * @param ctx the parse tree
     */
    exitMembershipImport?: (ctx: MembershipImportContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.namespaceImport`.
     * @param ctx the parse tree
     */
    enterNamespaceImport?: (ctx: NamespaceImportContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.namespaceImport`.
     * @param ctx the parse tree
     */
    exitNamespaceImport?: (ctx: NamespaceImportContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.filterPackage`.
     * @param ctx the parse tree
     */
    enterFilterPackage?: (ctx: FilterPackageContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.filterPackage`.
     * @param ctx the parse tree
     */
    exitFilterPackage?: (ctx: FilterPackageContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.filterPackageMember`.
     * @param ctx the parse tree
     */
    enterFilterPackageMember?: (ctx: FilterPackageMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.filterPackageMember`.
     * @param ctx the parse tree
     */
    exitFilterPackageMember?: (ctx: FilterPackageMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.memberElement`.
     * @param ctx the parse tree
     */
    enterMemberElement?: (ctx: MemberElementContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.memberElement`.
     * @param ctx the parse tree
     */
    exitMemberElement?: (ctx: MemberElementContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.nonFeatureElement`.
     * @param ctx the parse tree
     */
    enterNonFeatureElement?: (ctx: NonFeatureElementContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.nonFeatureElement`.
     * @param ctx the parse tree
     */
    exitNonFeatureElement?: (ctx: NonFeatureElementContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureElement`.
     * @param ctx the parse tree
     */
    enterFeatureElement?: (ctx: FeatureElementContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureElement`.
     * @param ctx the parse tree
     */
    exitFeatureElement?: (ctx: FeatureElementContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.type`.
     * @param ctx the parse tree
     */
    enterType?: (ctx: TypeContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.type`.
     * @param ctx the parse tree
     */
    exitType?: (ctx: TypeContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.typePrefix`.
     * @param ctx the parse tree
     */
    enterTypePrefix?: (ctx: TypePrefixContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.typePrefix`.
     * @param ctx the parse tree
     */
    exitTypePrefix?: (ctx: TypePrefixContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.typeDeclaration`.
     * @param ctx the parse tree
     */
    enterTypeDeclaration?: (ctx: TypeDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.typeDeclaration`.
     * @param ctx the parse tree
     */
    exitTypeDeclaration?: (ctx: TypeDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.specializationPart`.
     * @param ctx the parse tree
     */
    enterSpecializationPart?: (ctx: SpecializationPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.specializationPart`.
     * @param ctx the parse tree
     */
    exitSpecializationPart?: (ctx: SpecializationPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.conjugationPart`.
     * @param ctx the parse tree
     */
    enterConjugationPart?: (ctx: ConjugationPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.conjugationPart`.
     * @param ctx the parse tree
     */
    exitConjugationPart?: (ctx: ConjugationPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.typeRelationshipPart`.
     * @param ctx the parse tree
     */
    enterTypeRelationshipPart?: (ctx: TypeRelationshipPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.typeRelationshipPart`.
     * @param ctx the parse tree
     */
    exitTypeRelationshipPart?: (ctx: TypeRelationshipPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.disjoiningPart`.
     * @param ctx the parse tree
     */
    enterDisjoiningPart?: (ctx: DisjoiningPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.disjoiningPart`.
     * @param ctx the parse tree
     */
    exitDisjoiningPart?: (ctx: DisjoiningPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.unioningPart`.
     * @param ctx the parse tree
     */
    enterUnioningPart?: (ctx: UnioningPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.unioningPart`.
     * @param ctx the parse tree
     */
    exitUnioningPart?: (ctx: UnioningPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.intersectingPart`.
     * @param ctx the parse tree
     */
    enterIntersectingPart?: (ctx: IntersectingPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.intersectingPart`.
     * @param ctx the parse tree
     */
    exitIntersectingPart?: (ctx: IntersectingPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.differencingPart`.
     * @param ctx the parse tree
     */
    enterDifferencingPart?: (ctx: DifferencingPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.differencingPart`.
     * @param ctx the parse tree
     */
    exitDifferencingPart?: (ctx: DifferencingPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.typeBody`.
     * @param ctx the parse tree
     */
    enterTypeBody?: (ctx: TypeBodyContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.typeBody`.
     * @param ctx the parse tree
     */
    exitTypeBody?: (ctx: TypeBodyContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.typeBodyElement`.
     * @param ctx the parse tree
     */
    enterTypeBodyElement?: (ctx: TypeBodyElementContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.typeBodyElement`.
     * @param ctx the parse tree
     */
    exitTypeBodyElement?: (ctx: TypeBodyElementContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.specialization`.
     * @param ctx the parse tree
     */
    enterSpecialization?: (ctx: SpecializationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.specialization`.
     * @param ctx the parse tree
     */
    exitSpecialization?: (ctx: SpecializationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedSpecialization`.
     * @param ctx the parse tree
     */
    enterOwnedSpecialization?: (ctx: OwnedSpecializationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedSpecialization`.
     * @param ctx the parse tree
     */
    exitOwnedSpecialization?: (ctx: OwnedSpecializationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.specificType`.
     * @param ctx the parse tree
     */
    enterSpecificType?: (ctx: SpecificTypeContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.specificType`.
     * @param ctx the parse tree
     */
    exitSpecificType?: (ctx: SpecificTypeContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.generalType`.
     * @param ctx the parse tree
     */
    enterGeneralType?: (ctx: GeneralTypeContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.generalType`.
     * @param ctx the parse tree
     */
    exitGeneralType?: (ctx: GeneralTypeContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.conjugation`.
     * @param ctx the parse tree
     */
    enterConjugation?: (ctx: ConjugationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.conjugation`.
     * @param ctx the parse tree
     */
    exitConjugation?: (ctx: ConjugationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedConjugation`.
     * @param ctx the parse tree
     */
    enterOwnedConjugation?: (ctx: OwnedConjugationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedConjugation`.
     * @param ctx the parse tree
     */
    exitOwnedConjugation?: (ctx: OwnedConjugationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.disjoining`.
     * @param ctx the parse tree
     */
    enterDisjoining?: (ctx: DisjoiningContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.disjoining`.
     * @param ctx the parse tree
     */
    exitDisjoining?: (ctx: DisjoiningContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedDisjoining`.
     * @param ctx the parse tree
     */
    enterOwnedDisjoining?: (ctx: OwnedDisjoiningContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedDisjoining`.
     * @param ctx the parse tree
     */
    exitOwnedDisjoining?: (ctx: OwnedDisjoiningContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.unioning`.
     * @param ctx the parse tree
     */
    enterUnioning?: (ctx: UnioningContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.unioning`.
     * @param ctx the parse tree
     */
    exitUnioning?: (ctx: UnioningContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.intersecting`.
     * @param ctx the parse tree
     */
    enterIntersecting?: (ctx: IntersectingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.intersecting`.
     * @param ctx the parse tree
     */
    exitIntersecting?: (ctx: IntersectingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.differencing`.
     * @param ctx the parse tree
     */
    enterDifferencing?: (ctx: DifferencingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.differencing`.
     * @param ctx the parse tree
     */
    exitDifferencing?: (ctx: DifferencingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureMember`.
     * @param ctx the parse tree
     */
    enterFeatureMember?: (ctx: FeatureMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureMember`.
     * @param ctx the parse tree
     */
    exitFeatureMember?: (ctx: FeatureMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.typeFeatureMember`.
     * @param ctx the parse tree
     */
    enterTypeFeatureMember?: (ctx: TypeFeatureMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.typeFeatureMember`.
     * @param ctx the parse tree
     */
    exitTypeFeatureMember?: (ctx: TypeFeatureMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedFeatureMember`.
     * @param ctx the parse tree
     */
    enterOwnedFeatureMember?: (ctx: OwnedFeatureMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedFeatureMember`.
     * @param ctx the parse tree
     */
    exitOwnedFeatureMember?: (ctx: OwnedFeatureMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.classifier`.
     * @param ctx the parse tree
     */
    enterClassifier?: (ctx: ClassifierContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.classifier`.
     * @param ctx the parse tree
     */
    exitClassifier?: (ctx: ClassifierContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.classifierDeclaration`.
     * @param ctx the parse tree
     */
    enterClassifierDeclaration?: (ctx: ClassifierDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.classifierDeclaration`.
     * @param ctx the parse tree
     */
    exitClassifierDeclaration?: (ctx: ClassifierDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.superclassingPart`.
     * @param ctx the parse tree
     */
    enterSuperclassingPart?: (ctx: SuperclassingPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.superclassingPart`.
     * @param ctx the parse tree
     */
    exitSuperclassingPart?: (ctx: SuperclassingPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.subclassification`.
     * @param ctx the parse tree
     */
    enterSubclassification?: (ctx: SubclassificationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.subclassification`.
     * @param ctx the parse tree
     */
    exitSubclassification?: (ctx: SubclassificationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedSubclassification`.
     * @param ctx the parse tree
     */
    enterOwnedSubclassification?: (ctx: OwnedSubclassificationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedSubclassification`.
     * @param ctx the parse tree
     */
    exitOwnedSubclassification?: (ctx: OwnedSubclassificationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.feature`.
     * @param ctx the parse tree
     */
    enterFeature?: (ctx: FeatureContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.feature`.
     * @param ctx the parse tree
     */
    exitFeature?: (ctx: FeatureContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.endFeaturePrefix`.
     * @param ctx the parse tree
     */
    enterEndFeaturePrefix?: (ctx: EndFeaturePrefixContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.endFeaturePrefix`.
     * @param ctx the parse tree
     */
    exitEndFeaturePrefix?: (ctx: EndFeaturePrefixContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.basicFeaturePrefix`.
     * @param ctx the parse tree
     */
    enterBasicFeaturePrefix?: (ctx: BasicFeaturePrefixContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.basicFeaturePrefix`.
     * @param ctx the parse tree
     */
    exitBasicFeaturePrefix?: (ctx: BasicFeaturePrefixContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featurePrefix`.
     * @param ctx the parse tree
     */
    enterFeaturePrefix?: (ctx: FeaturePrefixContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featurePrefix`.
     * @param ctx the parse tree
     */
    exitFeaturePrefix?: (ctx: FeaturePrefixContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedCrossFeatureMember`.
     * @param ctx the parse tree
     */
    enterOwnedCrossFeatureMember?: (ctx: OwnedCrossFeatureMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedCrossFeatureMember`.
     * @param ctx the parse tree
     */
    exitOwnedCrossFeatureMember?: (ctx: OwnedCrossFeatureMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedCrossFeature`.
     * @param ctx the parse tree
     */
    enterOwnedCrossFeature?: (ctx: OwnedCrossFeatureContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedCrossFeature`.
     * @param ctx the parse tree
     */
    exitOwnedCrossFeature?: (ctx: OwnedCrossFeatureContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureDirection`.
     * @param ctx the parse tree
     */
    enterFeatureDirection?: (ctx: FeatureDirectionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureDirection`.
     * @param ctx the parse tree
     */
    exitFeatureDirection?: (ctx: FeatureDirectionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureDeclaration`.
     * @param ctx the parse tree
     */
    enterFeatureDeclaration?: (ctx: FeatureDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureDeclaration`.
     * @param ctx the parse tree
     */
    exitFeatureDeclaration?: (ctx: FeatureDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureIdentification`.
     * @param ctx the parse tree
     */
    enterFeatureIdentification?: (ctx: FeatureIdentificationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureIdentification`.
     * @param ctx the parse tree
     */
    exitFeatureIdentification?: (ctx: FeatureIdentificationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureRelationshipPart`.
     * @param ctx the parse tree
     */
    enterFeatureRelationshipPart?: (ctx: FeatureRelationshipPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureRelationshipPart`.
     * @param ctx the parse tree
     */
    exitFeatureRelationshipPart?: (ctx: FeatureRelationshipPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.chainingPart`.
     * @param ctx the parse tree
     */
    enterChainingPart?: (ctx: ChainingPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.chainingPart`.
     * @param ctx the parse tree
     */
    exitChainingPart?: (ctx: ChainingPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.invertingPart`.
     * @param ctx the parse tree
     */
    enterInvertingPart?: (ctx: InvertingPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.invertingPart`.
     * @param ctx the parse tree
     */
    exitInvertingPart?: (ctx: InvertingPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.typeFeaturingPart`.
     * @param ctx the parse tree
     */
    enterTypeFeaturingPart?: (ctx: TypeFeaturingPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.typeFeaturingPart`.
     * @param ctx the parse tree
     */
    exitTypeFeaturingPart?: (ctx: TypeFeaturingPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureSpecializationPart`.
     * @param ctx the parse tree
     */
    enterFeatureSpecializationPart?: (ctx: FeatureSpecializationPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureSpecializationPart`.
     * @param ctx the parse tree
     */
    exitFeatureSpecializationPart?: (ctx: FeatureSpecializationPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.multiplicityPart`.
     * @param ctx the parse tree
     */
    enterMultiplicityPart?: (ctx: MultiplicityPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.multiplicityPart`.
     * @param ctx the parse tree
     */
    exitMultiplicityPart?: (ctx: MultiplicityPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureSpecialization`.
     * @param ctx the parse tree
     */
    enterFeatureSpecialization?: (ctx: FeatureSpecializationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureSpecialization`.
     * @param ctx the parse tree
     */
    exitFeatureSpecialization?: (ctx: FeatureSpecializationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.typings`.
     * @param ctx the parse tree
     */
    enterTypings?: (ctx: TypingsContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.typings`.
     * @param ctx the parse tree
     */
    exitTypings?: (ctx: TypingsContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.typedBy`.
     * @param ctx the parse tree
     */
    enterTypedBy?: (ctx: TypedByContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.typedBy`.
     * @param ctx the parse tree
     */
    exitTypedBy?: (ctx: TypedByContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.subsettings`.
     * @param ctx the parse tree
     */
    enterSubsettings?: (ctx: SubsettingsContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.subsettings`.
     * @param ctx the parse tree
     */
    exitSubsettings?: (ctx: SubsettingsContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.subsets`.
     * @param ctx the parse tree
     */
    enterSubsets?: (ctx: SubsetsContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.subsets`.
     * @param ctx the parse tree
     */
    exitSubsets?: (ctx: SubsetsContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.references`.
     * @param ctx the parse tree
     */
    enterReferences?: (ctx: ReferencesContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.references`.
     * @param ctx the parse tree
     */
    exitReferences?: (ctx: ReferencesContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.crosses`.
     * @param ctx the parse tree
     */
    enterCrosses?: (ctx: CrossesContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.crosses`.
     * @param ctx the parse tree
     */
    exitCrosses?: (ctx: CrossesContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.redefinitions`.
     * @param ctx the parse tree
     */
    enterRedefinitions?: (ctx: RedefinitionsContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.redefinitions`.
     * @param ctx the parse tree
     */
    exitRedefinitions?: (ctx: RedefinitionsContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.redefines`.
     * @param ctx the parse tree
     */
    enterRedefines?: (ctx: RedefinesContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.redefines`.
     * @param ctx the parse tree
     */
    exitRedefines?: (ctx: RedefinesContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureTyping`.
     * @param ctx the parse tree
     */
    enterFeatureTyping?: (ctx: FeatureTypingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureTyping`.
     * @param ctx the parse tree
     */
    exitFeatureTyping?: (ctx: FeatureTypingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedFeatureTyping`.
     * @param ctx the parse tree
     */
    enterOwnedFeatureTyping?: (ctx: OwnedFeatureTypingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedFeatureTyping`.
     * @param ctx the parse tree
     */
    exitOwnedFeatureTyping?: (ctx: OwnedFeatureTypingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.subsetting`.
     * @param ctx the parse tree
     */
    enterSubsetting?: (ctx: SubsettingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.subsetting`.
     * @param ctx the parse tree
     */
    exitSubsetting?: (ctx: SubsettingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedSubsetting`.
     * @param ctx the parse tree
     */
    enterOwnedSubsetting?: (ctx: OwnedSubsettingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedSubsetting`.
     * @param ctx the parse tree
     */
    exitOwnedSubsetting?: (ctx: OwnedSubsettingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedReferenceSubsetting`.
     * @param ctx the parse tree
     */
    enterOwnedReferenceSubsetting?: (ctx: OwnedReferenceSubsettingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedReferenceSubsetting`.
     * @param ctx the parse tree
     */
    exitOwnedReferenceSubsetting?: (ctx: OwnedReferenceSubsettingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedCrossSubsetting`.
     * @param ctx the parse tree
     */
    enterOwnedCrossSubsetting?: (ctx: OwnedCrossSubsettingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedCrossSubsetting`.
     * @param ctx the parse tree
     */
    exitOwnedCrossSubsetting?: (ctx: OwnedCrossSubsettingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.redefinition`.
     * @param ctx the parse tree
     */
    enterRedefinition?: (ctx: RedefinitionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.redefinition`.
     * @param ctx the parse tree
     */
    exitRedefinition?: (ctx: RedefinitionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedRedefinition`.
     * @param ctx the parse tree
     */
    enterOwnedRedefinition?: (ctx: OwnedRedefinitionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedRedefinition`.
     * @param ctx the parse tree
     */
    exitOwnedRedefinition?: (ctx: OwnedRedefinitionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureChain`.
     * @param ctx the parse tree
     */
    enterFeatureChain?: (ctx: FeatureChainContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureChain`.
     * @param ctx the parse tree
     */
    exitFeatureChain?: (ctx: FeatureChainContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedFeatureChaining`.
     * @param ctx the parse tree
     */
    enterOwnedFeatureChaining?: (ctx: OwnedFeatureChainingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedFeatureChaining`.
     * @param ctx the parse tree
     */
    exitOwnedFeatureChaining?: (ctx: OwnedFeatureChainingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureInverting`.
     * @param ctx the parse tree
     */
    enterFeatureInverting?: (ctx: FeatureInvertingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureInverting`.
     * @param ctx the parse tree
     */
    exitFeatureInverting?: (ctx: FeatureInvertingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedFeatureInverting`.
     * @param ctx the parse tree
     */
    enterOwnedFeatureInverting?: (ctx: OwnedFeatureInvertingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedFeatureInverting`.
     * @param ctx the parse tree
     */
    exitOwnedFeatureInverting?: (ctx: OwnedFeatureInvertingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.typeFeaturing`.
     * @param ctx the parse tree
     */
    enterTypeFeaturing?: (ctx: TypeFeaturingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.typeFeaturing`.
     * @param ctx the parse tree
     */
    exitTypeFeaturing?: (ctx: TypeFeaturingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedTypeFeaturing`.
     * @param ctx the parse tree
     */
    enterOwnedTypeFeaturing?: (ctx: OwnedTypeFeaturingContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedTypeFeaturing`.
     * @param ctx the parse tree
     */
    exitOwnedTypeFeaturing?: (ctx: OwnedTypeFeaturingContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.dataType`.
     * @param ctx the parse tree
     */
    enterDataType?: (ctx: DataTypeContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.dataType`.
     * @param ctx the parse tree
     */
    exitDataType?: (ctx: DataTypeContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.class`.
     * @param ctx the parse tree
     */
    enterClass?: (ctx: ClassContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.class`.
     * @param ctx the parse tree
     */
    exitClass?: (ctx: ClassContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.structure`.
     * @param ctx the parse tree
     */
    enterStructure?: (ctx: StructureContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.structure`.
     * @param ctx the parse tree
     */
    exitStructure?: (ctx: StructureContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.association`.
     * @param ctx the parse tree
     */
    enterAssociation?: (ctx: AssociationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.association`.
     * @param ctx the parse tree
     */
    exitAssociation?: (ctx: AssociationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.associationStructure`.
     * @param ctx the parse tree
     */
    enterAssociationStructure?: (ctx: AssociationStructureContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.associationStructure`.
     * @param ctx the parse tree
     */
    exitAssociationStructure?: (ctx: AssociationStructureContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.connector`.
     * @param ctx the parse tree
     */
    enterConnector?: (ctx: ConnectorContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.connector`.
     * @param ctx the parse tree
     */
    exitConnector?: (ctx: ConnectorContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.connectorDeclaration`.
     * @param ctx the parse tree
     */
    enterConnectorDeclaration?: (ctx: ConnectorDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.connectorDeclaration`.
     * @param ctx the parse tree
     */
    exitConnectorDeclaration?: (ctx: ConnectorDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.binaryConnectorDeclaration`.
     * @param ctx the parse tree
     */
    enterBinaryConnectorDeclaration?: (ctx: BinaryConnectorDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.binaryConnectorDeclaration`.
     * @param ctx the parse tree
     */
    exitBinaryConnectorDeclaration?: (ctx: BinaryConnectorDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.naryConnectorDeclaration`.
     * @param ctx the parse tree
     */
    enterNaryConnectorDeclaration?: (ctx: NaryConnectorDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.naryConnectorDeclaration`.
     * @param ctx the parse tree
     */
    exitNaryConnectorDeclaration?: (ctx: NaryConnectorDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.connectorEndMember`.
     * @param ctx the parse tree
     */
    enterConnectorEndMember?: (ctx: ConnectorEndMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.connectorEndMember`.
     * @param ctx the parse tree
     */
    exitConnectorEndMember?: (ctx: ConnectorEndMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.connectorEnd`.
     * @param ctx the parse tree
     */
    enterConnectorEnd?: (ctx: ConnectorEndContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.connectorEnd`.
     * @param ctx the parse tree
     */
    exitConnectorEnd?: (ctx: ConnectorEndContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedCrossMultiplicityMember`.
     * @param ctx the parse tree
     */
    enterOwnedCrossMultiplicityMember?: (ctx: OwnedCrossMultiplicityMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedCrossMultiplicityMember`.
     * @param ctx the parse tree
     */
    exitOwnedCrossMultiplicityMember?: (ctx: OwnedCrossMultiplicityMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedCrossMultiplicity`.
     * @param ctx the parse tree
     */
    enterOwnedCrossMultiplicity?: (ctx: OwnedCrossMultiplicityContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedCrossMultiplicity`.
     * @param ctx the parse tree
     */
    exitOwnedCrossMultiplicity?: (ctx: OwnedCrossMultiplicityContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.bindingConnector`.
     * @param ctx the parse tree
     */
    enterBindingConnector?: (ctx: BindingConnectorContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.bindingConnector`.
     * @param ctx the parse tree
     */
    exitBindingConnector?: (ctx: BindingConnectorContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.bindingConnectorDeclaration`.
     * @param ctx the parse tree
     */
    enterBindingConnectorDeclaration?: (ctx: BindingConnectorDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.bindingConnectorDeclaration`.
     * @param ctx the parse tree
     */
    exitBindingConnectorDeclaration?: (ctx: BindingConnectorDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.succession`.
     * @param ctx the parse tree
     */
    enterSuccession?: (ctx: SuccessionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.succession`.
     * @param ctx the parse tree
     */
    exitSuccession?: (ctx: SuccessionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.successionDeclaration`.
     * @param ctx the parse tree
     */
    enterSuccessionDeclaration?: (ctx: SuccessionDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.successionDeclaration`.
     * @param ctx the parse tree
     */
    exitSuccessionDeclaration?: (ctx: SuccessionDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.behavior`.
     * @param ctx the parse tree
     */
    enterBehavior?: (ctx: BehaviorContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.behavior`.
     * @param ctx the parse tree
     */
    exitBehavior?: (ctx: BehaviorContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.step`.
     * @param ctx the parse tree
     */
    enterStep?: (ctx: StepContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.step`.
     * @param ctx the parse tree
     */
    exitStep?: (ctx: StepContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.function`.
     * @param ctx the parse tree
     */
    enterFunction?: (ctx: FunctionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.function`.
     * @param ctx the parse tree
     */
    exitFunction?: (ctx: FunctionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.functionBody`.
     * @param ctx the parse tree
     */
    enterFunctionBody?: (ctx: FunctionBodyContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.functionBody`.
     * @param ctx the parse tree
     */
    exitFunctionBody?: (ctx: FunctionBodyContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.functionBodyPart`.
     * @param ctx the parse tree
     */
    enterFunctionBodyPart?: (ctx: FunctionBodyPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.functionBodyPart`.
     * @param ctx the parse tree
     */
    exitFunctionBodyPart?: (ctx: FunctionBodyPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.returnFeatureMember`.
     * @param ctx the parse tree
     */
    enterReturnFeatureMember?: (ctx: ReturnFeatureMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.returnFeatureMember`.
     * @param ctx the parse tree
     */
    exitReturnFeatureMember?: (ctx: ReturnFeatureMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.resultExpressionMember`.
     * @param ctx the parse tree
     */
    enterResultExpressionMember?: (ctx: ResultExpressionMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.resultExpressionMember`.
     * @param ctx the parse tree
     */
    exitResultExpressionMember?: (ctx: ResultExpressionMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.expression`.
     * @param ctx the parse tree
     */
    enterExpression?: (ctx: ExpressionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.expression`.
     * @param ctx the parse tree
     */
    exitExpression?: (ctx: ExpressionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.predicate`.
     * @param ctx the parse tree
     */
    enterPredicate?: (ctx: PredicateContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.predicate`.
     * @param ctx the parse tree
     */
    exitPredicate?: (ctx: PredicateContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.booleanExpression`.
     * @param ctx the parse tree
     */
    enterBooleanExpression?: (ctx: BooleanExpressionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.booleanExpression`.
     * @param ctx the parse tree
     */
    exitBooleanExpression?: (ctx: BooleanExpressionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.invariant`.
     * @param ctx the parse tree
     */
    enterInvariant?: (ctx: InvariantContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.invariant`.
     * @param ctx the parse tree
     */
    exitInvariant?: (ctx: InvariantContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureChainMember`.
     * @param ctx the parse tree
     */
    enterFeatureChainMember?: (ctx: FeatureChainMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureChainMember`.
     * @param ctx the parse tree
     */
    exitFeatureChainMember?: (ctx: FeatureChainMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedFeatureChainMember`.
     * @param ctx the parse tree
     */
    enterOwnedFeatureChainMember?: (ctx: OwnedFeatureChainMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedFeatureChainMember`.
     * @param ctx the parse tree
     */
    exitOwnedFeatureChainMember?: (ctx: OwnedFeatureChainMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureReferenceMember`.
     * @param ctx the parse tree
     */
    enterFeatureReferenceMember?: (ctx: FeatureReferenceMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureReferenceMember`.
     * @param ctx the parse tree
     */
    exitFeatureReferenceMember?: (ctx: FeatureReferenceMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureReference`.
     * @param ctx the parse tree
     */
    enterFeatureReference?: (ctx: FeatureReferenceContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureReference`.
     * @param ctx the parse tree
     */
    exitFeatureReference?: (ctx: FeatureReferenceContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.interaction`.
     * @param ctx the parse tree
     */
    enterInteraction?: (ctx: InteractionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.interaction`.
     * @param ctx the parse tree
     */
    exitInteraction?: (ctx: InteractionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.flow`.
     * @param ctx the parse tree
     */
    enterFlow?: (ctx: FlowContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.flow`.
     * @param ctx the parse tree
     */
    exitFlow?: (ctx: FlowContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.successionFlow`.
     * @param ctx the parse tree
     */
    enterSuccessionFlow?: (ctx: SuccessionFlowContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.successionFlow`.
     * @param ctx the parse tree
     */
    exitSuccessionFlow?: (ctx: SuccessionFlowContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.flowDeclaration`.
     * @param ctx the parse tree
     */
    enterFlowDeclaration?: (ctx: FlowDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.flowDeclaration`.
     * @param ctx the parse tree
     */
    exitFlowDeclaration?: (ctx: FlowDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.payloadFeatureMember`.
     * @param ctx the parse tree
     */
    enterPayloadFeatureMember?: (ctx: PayloadFeatureMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.payloadFeatureMember`.
     * @param ctx the parse tree
     */
    exitPayloadFeatureMember?: (ctx: PayloadFeatureMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.payloadFeature`.
     * @param ctx the parse tree
     */
    enterPayloadFeature?: (ctx: PayloadFeatureContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.payloadFeature`.
     * @param ctx the parse tree
     */
    exitPayloadFeature?: (ctx: PayloadFeatureContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.payloadFeatureSpecializationPart`.
     * @param ctx the parse tree
     */
    enterPayloadFeatureSpecializationPart?: (ctx: PayloadFeatureSpecializationPartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.payloadFeatureSpecializationPart`.
     * @param ctx the parse tree
     */
    exitPayloadFeatureSpecializationPart?: (ctx: PayloadFeatureSpecializationPartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.flowEndMember`.
     * @param ctx the parse tree
     */
    enterFlowEndMember?: (ctx: FlowEndMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.flowEndMember`.
     * @param ctx the parse tree
     */
    exitFlowEndMember?: (ctx: FlowEndMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.flowEnd`.
     * @param ctx the parse tree
     */
    enterFlowEnd?: (ctx: FlowEndContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.flowEnd`.
     * @param ctx the parse tree
     */
    exitFlowEnd?: (ctx: FlowEndContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.flowFeatureMember`.
     * @param ctx the parse tree
     */
    enterFlowFeatureMember?: (ctx: FlowFeatureMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.flowFeatureMember`.
     * @param ctx the parse tree
     */
    exitFlowFeatureMember?: (ctx: FlowFeatureMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.flowFeature`.
     * @param ctx the parse tree
     */
    enterFlowFeature?: (ctx: FlowFeatureContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.flowFeature`.
     * @param ctx the parse tree
     */
    exitFlowFeature?: (ctx: FlowFeatureContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.flowFeatureRedefinition`.
     * @param ctx the parse tree
     */
    enterFlowFeatureRedefinition?: (ctx: FlowFeatureRedefinitionContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.flowFeatureRedefinition`.
     * @param ctx the parse tree
     */
    exitFlowFeatureRedefinition?: (ctx: FlowFeatureRedefinitionContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.valuePart`.
     * @param ctx the parse tree
     */
    enterValuePart?: (ctx: ValuePartContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.valuePart`.
     * @param ctx the parse tree
     */
    exitValuePart?: (ctx: ValuePartContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.featureValue`.
     * @param ctx the parse tree
     */
    enterFeatureValue?: (ctx: FeatureValueContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.featureValue`.
     * @param ctx the parse tree
     */
    exitFeatureValue?: (ctx: FeatureValueContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.multiplicity`.
     * @param ctx the parse tree
     */
    enterMultiplicity?: (ctx: MultiplicityContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.multiplicity`.
     * @param ctx the parse tree
     */
    exitMultiplicity?: (ctx: MultiplicityContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.multiplicitySubset`.
     * @param ctx the parse tree
     */
    enterMultiplicitySubset?: (ctx: MultiplicitySubsetContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.multiplicitySubset`.
     * @param ctx the parse tree
     */
    exitMultiplicitySubset?: (ctx: MultiplicitySubsetContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.multiplicityRange`.
     * @param ctx the parse tree
     */
    enterMultiplicityRange?: (ctx: MultiplicityRangeContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.multiplicityRange`.
     * @param ctx the parse tree
     */
    exitMultiplicityRange?: (ctx: MultiplicityRangeContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedMultiplicity`.
     * @param ctx the parse tree
     */
    enterOwnedMultiplicity?: (ctx: OwnedMultiplicityContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedMultiplicity`.
     * @param ctx the parse tree
     */
    exitOwnedMultiplicity?: (ctx: OwnedMultiplicityContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.ownedMultiplicityRange`.
     * @param ctx the parse tree
     */
    enterOwnedMultiplicityRange?: (ctx: OwnedMultiplicityRangeContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.ownedMultiplicityRange`.
     * @param ctx the parse tree
     */
    exitOwnedMultiplicityRange?: (ctx: OwnedMultiplicityRangeContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.multiplicityBounds`.
     * @param ctx the parse tree
     */
    enterMultiplicityBounds?: (ctx: MultiplicityBoundsContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.multiplicityBounds`.
     * @param ctx the parse tree
     */
    exitMultiplicityBounds?: (ctx: MultiplicityBoundsContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.multiplicityExpressionMember`.
     * @param ctx the parse tree
     */
    enterMultiplicityExpressionMember?: (ctx: MultiplicityExpressionMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.multiplicityExpressionMember`.
     * @param ctx the parse tree
     */
    exitMultiplicityExpressionMember?: (ctx: MultiplicityExpressionMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.metaclass`.
     * @param ctx the parse tree
     */
    enterMetaclass?: (ctx: MetaclassContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.metaclass`.
     * @param ctx the parse tree
     */
    exitMetaclass?: (ctx: MetaclassContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.prefixMetadataAnnotation`.
     * @param ctx the parse tree
     */
    enterPrefixMetadataAnnotation?: (ctx: PrefixMetadataAnnotationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.prefixMetadataAnnotation`.
     * @param ctx the parse tree
     */
    exitPrefixMetadataAnnotation?: (ctx: PrefixMetadataAnnotationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.prefixMetadataMember`.
     * @param ctx the parse tree
     */
    enterPrefixMetadataMember?: (ctx: PrefixMetadataMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.prefixMetadataMember`.
     * @param ctx the parse tree
     */
    exitPrefixMetadataMember?: (ctx: PrefixMetadataMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.prefixMetadataFeature`.
     * @param ctx the parse tree
     */
    enterPrefixMetadataFeature?: (ctx: PrefixMetadataFeatureContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.prefixMetadataFeature`.
     * @param ctx the parse tree
     */
    exitPrefixMetadataFeature?: (ctx: PrefixMetadataFeatureContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.metadataFeature`.
     * @param ctx the parse tree
     */
    enterMetadataFeature?: (ctx: MetadataFeatureContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.metadataFeature`.
     * @param ctx the parse tree
     */
    exitMetadataFeature?: (ctx: MetadataFeatureContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.metadataFeatureDeclaration`.
     * @param ctx the parse tree
     */
    enterMetadataFeatureDeclaration?: (ctx: MetadataFeatureDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.metadataFeatureDeclaration`.
     * @param ctx the parse tree
     */
    exitMetadataFeatureDeclaration?: (ctx: MetadataFeatureDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.metadataBody`.
     * @param ctx the parse tree
     */
    enterMetadataBody?: (ctx: MetadataBodyContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.metadataBody`.
     * @param ctx the parse tree
     */
    exitMetadataBody?: (ctx: MetadataBodyContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.metadataBodyElement`.
     * @param ctx the parse tree
     */
    enterMetadataBodyElement?: (ctx: MetadataBodyElementContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.metadataBodyElement`.
     * @param ctx the parse tree
     */
    exitMetadataBodyElement?: (ctx: MetadataBodyElementContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.metadataBodyFeatureMember`.
     * @param ctx the parse tree
     */
    enterMetadataBodyFeatureMember?: (ctx: MetadataBodyFeatureMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.metadataBodyFeatureMember`.
     * @param ctx the parse tree
     */
    exitMetadataBodyFeatureMember?: (ctx: MetadataBodyFeatureMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.metadataBodyFeature`.
     * @param ctx the parse tree
     */
    enterMetadataBodyFeature?: (ctx: MetadataBodyFeatureContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.metadataBodyFeature`.
     * @param ctx the parse tree
     */
    exitMetadataBodyFeature?: (ctx: MetadataBodyFeatureContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.package`.
     * @param ctx the parse tree
     */
    enterPackage?: (ctx: PackageContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.package`.
     * @param ctx the parse tree
     */
    exitPackage?: (ctx: PackageContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.libraryPackage`.
     * @param ctx the parse tree
     */
    enterLibraryPackage?: (ctx: LibraryPackageContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.libraryPackage`.
     * @param ctx the parse tree
     */
    exitLibraryPackage?: (ctx: LibraryPackageContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.packageDeclaration`.
     * @param ctx the parse tree
     */
    enterPackageDeclaration?: (ctx: PackageDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.packageDeclaration`.
     * @param ctx the parse tree
     */
    exitPackageDeclaration?: (ctx: PackageDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.packageBody`.
     * @param ctx the parse tree
     */
    enterPackageBody?: (ctx: PackageBodyContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.packageBody`.
     * @param ctx the parse tree
     */
    exitPackageBody?: (ctx: PackageBodyContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.elementFilterMember`.
     * @param ctx the parse tree
     */
    enterElementFilterMember?: (ctx: ElementFilterMemberContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.elementFilterMember`.
     * @param ctx the parse tree
     */
    exitElementFilterMember?: (ctx: ElementFilterMemberContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.filterPackageImportDeclaration`.
     * @param ctx the parse tree
     */
    enterFilterPackageImportDeclaration?: (ctx: FilterPackageImportDeclarationContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.filterPackageImportDeclaration`.
     * @param ctx the parse tree
     */
    exitFilterPackageImportDeclaration?: (ctx: FilterPackageImportDeclarationContext) => void;
    /**
     * Enter a parse tree produced by `KerMLParser.namespaceImportDirect`.
     * @param ctx the parse tree
     */
    enterNamespaceImportDirect?: (ctx: NamespaceImportDirectContext) => void;
    /**
     * Exit a parse tree produced by `KerMLParser.namespaceImportDirect`.
     * @param ctx the parse tree
     */
    exitNamespaceImportDirect?: (ctx: NamespaceImportDirectContext) => void;

    visitTerminal(node: TerminalNode): void {}
    visitErrorNode(node: ErrorNode): void {}
    enterEveryRule(node: ParserRuleContext): void {}
    exitEveryRule(node: ParserRuleContext): void {}
}

