
import { AbstractParseTreeVisitor } from "antlr4ng";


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
 * This interface defines a complete generic visitor for a parse tree produced
 * by `KerMLParser`.
 *
 * @param <Result> The return type of the visit operation. Use `void` for
 * operations with no return type.
 */
export class KerMLParserVisitor<Result> extends AbstractParseTreeVisitor<Result> {
    /**
     * Visit a parse tree produced by `KerMLParser.ownedExpression`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedExpression?: (ctx: OwnedExpressionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.primaryExpression`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitPrimaryExpression?: (ctx: PrimaryExpressionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.typeReference`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitTypeReference?: (ctx: TypeReferenceContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.sequenceExpressionList`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitSequenceExpressionList?: (ctx: SequenceExpressionListContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.baseExpression`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitBaseExpression?: (ctx: BaseExpressionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.nullExpression`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNullExpression?: (ctx: NullExpressionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureReferenceExpression`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureReferenceExpression?: (ctx: FeatureReferenceExpressionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.constructorExpression`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitConstructorExpression?: (ctx: ConstructorExpressionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.bodyExpression`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitBodyExpression?: (ctx: BodyExpressionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.argumentList`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitArgumentList?: (ctx: ArgumentListContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.positionalArgumentList`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitPositionalArgumentList?: (ctx: PositionalArgumentListContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.namedArgumentList`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNamedArgumentList?: (ctx: NamedArgumentListContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.namedArgument`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNamedArgument?: (ctx: NamedArgumentContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.literalExpression`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitLiteralExpression?: (ctx: LiteralExpressionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.literalBoolean`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitLiteralBoolean?: (ctx: LiteralBooleanContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.literalString`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitLiteralString?: (ctx: LiteralStringContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.literalInteger`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitLiteralInteger?: (ctx: LiteralIntegerContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.literalReal`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitLiteralReal?: (ctx: LiteralRealContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.literalInfinity`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitLiteralInfinity?: (ctx: LiteralInfinityContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.name`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitName?: (ctx: NameContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.identification`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitIdentification?: (ctx: IdentificationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.relationshipBody`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitRelationshipBody?: (ctx: RelationshipBodyContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.relationshipOwnedElement`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitRelationshipOwnedElement?: (ctx: RelationshipOwnedElementContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedRelatedElement`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedRelatedElement?: (ctx: OwnedRelatedElementContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.dependency`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitDependency?: (ctx: DependencyContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.annotation`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitAnnotation?: (ctx: AnnotationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedAnnotation`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedAnnotation?: (ctx: OwnedAnnotationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.annotatingElement`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitAnnotatingElement?: (ctx: AnnotatingElementContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.comment`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitComment?: (ctx: CommentContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.documentation`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitDocumentation?: (ctx: DocumentationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.textualRepresentation`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitTextualRepresentation?: (ctx: TextualRepresentationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.rootNamespace`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitRootNamespace?: (ctx: RootNamespaceContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.namespace`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNamespace?: (ctx: NamespaceContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.namespaceDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNamespaceDeclaration?: (ctx: NamespaceDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.namespaceBody`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNamespaceBody?: (ctx: NamespaceBodyContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.namespaceBodyElement`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNamespaceBodyElement?: (ctx: NamespaceBodyElementContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.memberPrefix`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMemberPrefix?: (ctx: MemberPrefixContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.visibilityIndicator`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitVisibilityIndicator?: (ctx: VisibilityIndicatorContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.namespaceMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNamespaceMember?: (ctx: NamespaceMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.nonFeatureMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNonFeatureMember?: (ctx: NonFeatureMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.namespaceFeatureMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNamespaceFeatureMember?: (ctx: NamespaceFeatureMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.aliasMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitAliasMember?: (ctx: AliasMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.qualifiedName`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitQualifiedName?: (ctx: QualifiedNameContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.importRule`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitImportRule?: (ctx: ImportRuleContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.importDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitImportDeclaration?: (ctx: ImportDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.membershipImport`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMembershipImport?: (ctx: MembershipImportContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.namespaceImport`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNamespaceImport?: (ctx: NamespaceImportContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.filterPackage`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFilterPackage?: (ctx: FilterPackageContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.filterPackageMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFilterPackageMember?: (ctx: FilterPackageMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.memberElement`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMemberElement?: (ctx: MemberElementContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.nonFeatureElement`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNonFeatureElement?: (ctx: NonFeatureElementContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureElement`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureElement?: (ctx: FeatureElementContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.type`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitType?: (ctx: TypeContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.typePrefix`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitTypePrefix?: (ctx: TypePrefixContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.typeDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitTypeDeclaration?: (ctx: TypeDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.specializationPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitSpecializationPart?: (ctx: SpecializationPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.conjugationPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitConjugationPart?: (ctx: ConjugationPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.typeRelationshipPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitTypeRelationshipPart?: (ctx: TypeRelationshipPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.disjoiningPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitDisjoiningPart?: (ctx: DisjoiningPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.unioningPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitUnioningPart?: (ctx: UnioningPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.intersectingPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitIntersectingPart?: (ctx: IntersectingPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.differencingPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitDifferencingPart?: (ctx: DifferencingPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.typeBody`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitTypeBody?: (ctx: TypeBodyContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.typeBodyElement`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitTypeBodyElement?: (ctx: TypeBodyElementContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.specialization`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitSpecialization?: (ctx: SpecializationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedSpecialization`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedSpecialization?: (ctx: OwnedSpecializationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.specificType`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitSpecificType?: (ctx: SpecificTypeContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.generalType`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitGeneralType?: (ctx: GeneralTypeContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.conjugation`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitConjugation?: (ctx: ConjugationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedConjugation`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedConjugation?: (ctx: OwnedConjugationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.disjoining`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitDisjoining?: (ctx: DisjoiningContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedDisjoining`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedDisjoining?: (ctx: OwnedDisjoiningContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.unioning`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitUnioning?: (ctx: UnioningContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.intersecting`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitIntersecting?: (ctx: IntersectingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.differencing`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitDifferencing?: (ctx: DifferencingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureMember?: (ctx: FeatureMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.typeFeatureMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitTypeFeatureMember?: (ctx: TypeFeatureMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedFeatureMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedFeatureMember?: (ctx: OwnedFeatureMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.classifier`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitClassifier?: (ctx: ClassifierContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.classifierDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitClassifierDeclaration?: (ctx: ClassifierDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.superclassingPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitSuperclassingPart?: (ctx: SuperclassingPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.subclassification`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitSubclassification?: (ctx: SubclassificationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedSubclassification`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedSubclassification?: (ctx: OwnedSubclassificationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.feature`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeature?: (ctx: FeatureContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.endFeaturePrefix`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitEndFeaturePrefix?: (ctx: EndFeaturePrefixContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.basicFeaturePrefix`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitBasicFeaturePrefix?: (ctx: BasicFeaturePrefixContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featurePrefix`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeaturePrefix?: (ctx: FeaturePrefixContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedCrossFeatureMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedCrossFeatureMember?: (ctx: OwnedCrossFeatureMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedCrossFeature`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedCrossFeature?: (ctx: OwnedCrossFeatureContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureDirection`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureDirection?: (ctx: FeatureDirectionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureDeclaration?: (ctx: FeatureDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureIdentification`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureIdentification?: (ctx: FeatureIdentificationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureRelationshipPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureRelationshipPart?: (ctx: FeatureRelationshipPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.chainingPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitChainingPart?: (ctx: ChainingPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.invertingPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitInvertingPart?: (ctx: InvertingPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.typeFeaturingPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitTypeFeaturingPart?: (ctx: TypeFeaturingPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureSpecializationPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureSpecializationPart?: (ctx: FeatureSpecializationPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.multiplicityPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMultiplicityPart?: (ctx: MultiplicityPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureSpecialization`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureSpecialization?: (ctx: FeatureSpecializationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.typings`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitTypings?: (ctx: TypingsContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.typedBy`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitTypedBy?: (ctx: TypedByContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.subsettings`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitSubsettings?: (ctx: SubsettingsContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.subsets`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitSubsets?: (ctx: SubsetsContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.references`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitReferences?: (ctx: ReferencesContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.crosses`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitCrosses?: (ctx: CrossesContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.redefinitions`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitRedefinitions?: (ctx: RedefinitionsContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.redefines`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitRedefines?: (ctx: RedefinesContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureTyping`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureTyping?: (ctx: FeatureTypingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedFeatureTyping`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedFeatureTyping?: (ctx: OwnedFeatureTypingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.subsetting`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitSubsetting?: (ctx: SubsettingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedSubsetting`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedSubsetting?: (ctx: OwnedSubsettingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedReferenceSubsetting`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedReferenceSubsetting?: (ctx: OwnedReferenceSubsettingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedCrossSubsetting`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedCrossSubsetting?: (ctx: OwnedCrossSubsettingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.redefinition`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitRedefinition?: (ctx: RedefinitionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedRedefinition`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedRedefinition?: (ctx: OwnedRedefinitionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureChain`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureChain?: (ctx: FeatureChainContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedFeatureChaining`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedFeatureChaining?: (ctx: OwnedFeatureChainingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureInverting`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureInverting?: (ctx: FeatureInvertingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedFeatureInverting`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedFeatureInverting?: (ctx: OwnedFeatureInvertingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.typeFeaturing`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitTypeFeaturing?: (ctx: TypeFeaturingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedTypeFeaturing`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedTypeFeaturing?: (ctx: OwnedTypeFeaturingContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.dataType`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitDataType?: (ctx: DataTypeContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.class`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitClass?: (ctx: ClassContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.structure`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitStructure?: (ctx: StructureContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.association`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitAssociation?: (ctx: AssociationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.associationStructure`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitAssociationStructure?: (ctx: AssociationStructureContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.connector`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitConnector?: (ctx: ConnectorContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.connectorDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitConnectorDeclaration?: (ctx: ConnectorDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.binaryConnectorDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitBinaryConnectorDeclaration?: (ctx: BinaryConnectorDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.naryConnectorDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNaryConnectorDeclaration?: (ctx: NaryConnectorDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.connectorEndMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitConnectorEndMember?: (ctx: ConnectorEndMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.connectorEnd`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitConnectorEnd?: (ctx: ConnectorEndContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedCrossMultiplicityMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedCrossMultiplicityMember?: (ctx: OwnedCrossMultiplicityMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedCrossMultiplicity`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedCrossMultiplicity?: (ctx: OwnedCrossMultiplicityContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.bindingConnector`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitBindingConnector?: (ctx: BindingConnectorContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.bindingConnectorDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitBindingConnectorDeclaration?: (ctx: BindingConnectorDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.succession`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitSuccession?: (ctx: SuccessionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.successionDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitSuccessionDeclaration?: (ctx: SuccessionDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.behavior`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitBehavior?: (ctx: BehaviorContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.step`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitStep?: (ctx: StepContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.function`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFunction?: (ctx: FunctionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.functionBody`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFunctionBody?: (ctx: FunctionBodyContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.functionBodyPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFunctionBodyPart?: (ctx: FunctionBodyPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.returnFeatureMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitReturnFeatureMember?: (ctx: ReturnFeatureMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.resultExpressionMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitResultExpressionMember?: (ctx: ResultExpressionMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.expression`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitExpression?: (ctx: ExpressionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.predicate`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitPredicate?: (ctx: PredicateContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.booleanExpression`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitBooleanExpression?: (ctx: BooleanExpressionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.invariant`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitInvariant?: (ctx: InvariantContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureChainMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureChainMember?: (ctx: FeatureChainMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedFeatureChainMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedFeatureChainMember?: (ctx: OwnedFeatureChainMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureReferenceMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureReferenceMember?: (ctx: FeatureReferenceMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureReference`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureReference?: (ctx: FeatureReferenceContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.interaction`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitInteraction?: (ctx: InteractionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.flow`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFlow?: (ctx: FlowContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.successionFlow`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitSuccessionFlow?: (ctx: SuccessionFlowContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.flowDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFlowDeclaration?: (ctx: FlowDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.payloadFeatureMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitPayloadFeatureMember?: (ctx: PayloadFeatureMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.payloadFeature`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitPayloadFeature?: (ctx: PayloadFeatureContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.payloadFeatureSpecializationPart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitPayloadFeatureSpecializationPart?: (ctx: PayloadFeatureSpecializationPartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.flowEndMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFlowEndMember?: (ctx: FlowEndMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.flowEnd`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFlowEnd?: (ctx: FlowEndContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.flowFeatureMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFlowFeatureMember?: (ctx: FlowFeatureMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.flowFeature`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFlowFeature?: (ctx: FlowFeatureContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.flowFeatureRedefinition`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFlowFeatureRedefinition?: (ctx: FlowFeatureRedefinitionContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.valuePart`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitValuePart?: (ctx: ValuePartContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.featureValue`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFeatureValue?: (ctx: FeatureValueContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.multiplicity`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMultiplicity?: (ctx: MultiplicityContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.multiplicitySubset`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMultiplicitySubset?: (ctx: MultiplicitySubsetContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.multiplicityRange`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMultiplicityRange?: (ctx: MultiplicityRangeContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedMultiplicity`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedMultiplicity?: (ctx: OwnedMultiplicityContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.ownedMultiplicityRange`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitOwnedMultiplicityRange?: (ctx: OwnedMultiplicityRangeContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.multiplicityBounds`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMultiplicityBounds?: (ctx: MultiplicityBoundsContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.multiplicityExpressionMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMultiplicityExpressionMember?: (ctx: MultiplicityExpressionMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.metaclass`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMetaclass?: (ctx: MetaclassContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.prefixMetadataAnnotation`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitPrefixMetadataAnnotation?: (ctx: PrefixMetadataAnnotationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.prefixMetadataMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitPrefixMetadataMember?: (ctx: PrefixMetadataMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.prefixMetadataFeature`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitPrefixMetadataFeature?: (ctx: PrefixMetadataFeatureContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.metadataFeature`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMetadataFeature?: (ctx: MetadataFeatureContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.metadataFeatureDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMetadataFeatureDeclaration?: (ctx: MetadataFeatureDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.metadataBody`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMetadataBody?: (ctx: MetadataBodyContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.metadataBodyElement`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMetadataBodyElement?: (ctx: MetadataBodyElementContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.metadataBodyFeatureMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMetadataBodyFeatureMember?: (ctx: MetadataBodyFeatureMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.metadataBodyFeature`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitMetadataBodyFeature?: (ctx: MetadataBodyFeatureContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.package`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitPackage?: (ctx: PackageContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.libraryPackage`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitLibraryPackage?: (ctx: LibraryPackageContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.packageDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitPackageDeclaration?: (ctx: PackageDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.packageBody`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitPackageBody?: (ctx: PackageBodyContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.elementFilterMember`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitElementFilterMember?: (ctx: ElementFilterMemberContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.filterPackageImportDeclaration`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitFilterPackageImportDeclaration?: (ctx: FilterPackageImportDeclarationContext) => Result;
    /**
     * Visit a parse tree produced by `KerMLParser.namespaceImportDirect`.
     * @param ctx the parse tree
     * @return the visitor result
     */
    visitNamespaceImportDirect?: (ctx: NamespaceImportDirectContext) => Result;
}

