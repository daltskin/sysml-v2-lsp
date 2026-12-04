
import * as antlr from "antlr4ng";
import { Token } from "antlr4ng";

import { KerMLParserListener } from "./KerMLParserListener.js";
import { KerMLParserVisitor } from "./KerMLParserVisitor.js";

// for running tests with parameters, TODO: discuss strategy for typed parameters in CI
// eslint-disable-next-line no-unused-vars
type int = number;


export class KerMLParser extends antlr.Parser {
    public static readonly ABOUT = 1;
    public static readonly ABSTRACT = 2;
    public static readonly ALIAS = 3;
    public static readonly ALL = 4;
    public static readonly AND = 5;
    public static readonly AS = 6;
    public static readonly ASSOC = 7;
    public static readonly BEHAVIOR = 8;
    public static readonly BINDING = 9;
    public static readonly BOOL = 10;
    public static readonly BY = 11;
    public static readonly CHAINS = 12;
    public static readonly CLASS = 13;
    public static readonly CLASSIFIER = 14;
    public static readonly COMMENT = 15;
    public static readonly COMPOSITE = 16;
    public static readonly CONJUGATE = 17;
    public static readonly CONJUGATES = 18;
    public static readonly CONJUGATION = 19;
    public static readonly CONNECTOR = 20;
    public static readonly CONST = 21;
    public static readonly CROSSES = 22;
    public static readonly DATATYPE = 23;
    public static readonly DEFAULT = 24;
    public static readonly DEPENDENCY = 25;
    public static readonly DERIVED = 26;
    public static readonly DIFFERENCES = 27;
    public static readonly DISJOINING = 28;
    public static readonly DISJOINT = 29;
    public static readonly DOC = 30;
    public static readonly ELSE = 31;
    public static readonly END = 32;
    public static readonly EXPR = 33;
    public static readonly FALSE = 34;
    public static readonly FEATURE = 35;
    public static readonly FEATURED = 36;
    public static readonly FEATURING = 37;
    public static readonly FILTER = 38;
    public static readonly FIRST = 39;
    public static readonly FLOW = 40;
    public static readonly FOR = 41;
    public static readonly FROM = 42;
    public static readonly FUNCTION = 43;
    public static readonly HASTYPE = 44;
    public static readonly IF = 45;
    public static readonly IMPLIES = 46;
    public static readonly IMPORT = 47;
    public static readonly IN = 48;
    public static readonly INOUT = 49;
    public static readonly INTERACTION = 50;
    public static readonly INTERSECTS = 51;
    public static readonly INV = 52;
    public static readonly INVERSE = 53;
    public static readonly INVERTING = 54;
    public static readonly ISTYPE = 55;
    public static readonly LANGUAGE = 56;
    public static readonly LIBRARY = 57;
    public static readonly LOCALE = 58;
    public static readonly MEMBER = 59;
    public static readonly META = 60;
    public static readonly METACLASS = 61;
    public static readonly METADATA = 62;
    public static readonly MULTIPLICITY = 63;
    public static readonly NAMESPACE = 64;
    public static readonly NEW = 65;
    public static readonly NONUNIQUE = 66;
    public static readonly NOT = 67;
    public static readonly NULL = 68;
    public static readonly OF = 69;
    public static readonly OR = 70;
    public static readonly ORDERED = 71;
    public static readonly OUT = 72;
    public static readonly PACKAGE = 73;
    public static readonly PORTION = 74;
    public static readonly PREDICATE = 75;
    public static readonly PRIVATE = 76;
    public static readonly PROTECTED = 77;
    public static readonly PUBLIC = 78;
    public static readonly REDEFINES = 79;
    public static readonly REDEFINITION = 80;
    public static readonly REFERENCES = 81;
    public static readonly REP = 82;
    public static readonly RETURN = 83;
    public static readonly SPECIALIZATION = 84;
    public static readonly SPECIALIZES = 85;
    public static readonly STANDARD = 86;
    public static readonly STEP = 87;
    public static readonly STRUCT = 88;
    public static readonly SUBCLASSIFIER = 89;
    public static readonly SUBSET = 90;
    public static readonly SUBSETS = 91;
    public static readonly SUBTYPE = 92;
    public static readonly SUCCESSION = 93;
    public static readonly THEN = 94;
    public static readonly TO = 95;
    public static readonly TRUE = 96;
    public static readonly TYPE = 97;
    public static readonly TYPED = 98;
    public static readonly TYPING = 99;
    public static readonly UNIONS = 100;
    public static readonly VAR = 101;
    public static readonly XOR = 102;
    public static readonly BANG_EQ_EQ = 103;
    public static readonly COLON_COLON_GT = 104;
    public static readonly COLON_GT_GT = 105;
    public static readonly EQ_EQ_EQ = 106;
    public static readonly BANG_EQ = 107;
    public static readonly STAR_STAR = 108;
    public static readonly ARROW = 109;
    public static readonly DOT_DOT = 110;
    public static readonly DOT_QUESTION = 111;
    public static readonly COLON_COLON = 112;
    public static readonly COLON_EQ = 113;
    public static readonly COLON_GT = 114;
    public static readonly LE = 115;
    public static readonly EQ_EQ = 116;
    public static readonly FAT_ARROW = 117;
    public static readonly GE = 118;
    public static readonly QUESTION_QUESTION = 119;
    public static readonly AT_AT = 120;
    public static readonly HASH = 121;
    public static readonly DOLLAR = 122;
    public static readonly PERCENT = 123;
    public static readonly AMP = 124;
    public static readonly LPAREN = 125;
    public static readonly RPAREN = 126;
    public static readonly STAR = 127;
    public static readonly PLUS = 128;
    public static readonly COMMA = 129;
    public static readonly MINUS = 130;
    public static readonly DOT = 131;
    public static readonly SLASH = 132;
    public static readonly COLON = 133;
    public static readonly SEMI = 134;
    public static readonly LT = 135;
    public static readonly EQ = 136;
    public static readonly GT = 137;
    public static readonly QUESTION = 138;
    public static readonly AT_SIGN = 139;
    public static readonly LBRACK = 140;
    public static readonly RBRACK = 141;
    public static readonly CARET = 142;
    public static readonly LBRACE = 143;
    public static readonly PIPE = 144;
    public static readonly RBRACE = 145;
    public static readonly TILDE = 146;
    public static readonly IDENTIFIER = 147;
    public static readonly STRING = 148;
    public static readonly DOUBLE_STRING = 149;
    public static readonly INTEGER = 150;
    public static readonly REAL = 151;
    public static readonly REGULAR_COMMENT = 152;
    public static readonly SINGLE_LINE_NOTE = 153;
    public static readonly BARE_LINE_COMMENT = 154;
    public static readonly WS = 155;
    public static readonly RULE_ownedExpression = 0;
    public static readonly RULE_primaryExpression = 1;
    public static readonly RULE_typeReference = 2;
    public static readonly RULE_sequenceExpressionList = 3;
    public static readonly RULE_baseExpression = 4;
    public static readonly RULE_nullExpression = 5;
    public static readonly RULE_featureReferenceExpression = 6;
    public static readonly RULE_constructorExpression = 7;
    public static readonly RULE_bodyExpression = 8;
    public static readonly RULE_argumentList = 9;
    public static readonly RULE_positionalArgumentList = 10;
    public static readonly RULE_namedArgumentList = 11;
    public static readonly RULE_namedArgument = 12;
    public static readonly RULE_literalExpression = 13;
    public static readonly RULE_literalBoolean = 14;
    public static readonly RULE_literalString = 15;
    public static readonly RULE_literalInteger = 16;
    public static readonly RULE_literalReal = 17;
    public static readonly RULE_literalInfinity = 18;
    public static readonly RULE_name = 19;
    public static readonly RULE_identification = 20;
    public static readonly RULE_relationshipBody = 21;
    public static readonly RULE_relationshipOwnedElement = 22;
    public static readonly RULE_ownedRelatedElement = 23;
    public static readonly RULE_dependency = 24;
    public static readonly RULE_annotation = 25;
    public static readonly RULE_ownedAnnotation = 26;
    public static readonly RULE_annotatingElement = 27;
    public static readonly RULE_comment = 28;
    public static readonly RULE_documentation = 29;
    public static readonly RULE_textualRepresentation = 30;
    public static readonly RULE_rootNamespace = 31;
    public static readonly RULE_namespace = 32;
    public static readonly RULE_namespaceDeclaration = 33;
    public static readonly RULE_namespaceBody = 34;
    public static readonly RULE_namespaceBodyElement = 35;
    public static readonly RULE_memberPrefix = 36;
    public static readonly RULE_visibilityIndicator = 37;
    public static readonly RULE_namespaceMember = 38;
    public static readonly RULE_nonFeatureMember = 39;
    public static readonly RULE_namespaceFeatureMember = 40;
    public static readonly RULE_aliasMember = 41;
    public static readonly RULE_qualifiedName = 42;
    public static readonly RULE_importRule = 43;
    public static readonly RULE_importDeclaration = 44;
    public static readonly RULE_membershipImport = 45;
    public static readonly RULE_namespaceImport = 46;
    public static readonly RULE_filterPackage = 47;
    public static readonly RULE_filterPackageMember = 48;
    public static readonly RULE_memberElement = 49;
    public static readonly RULE_nonFeatureElement = 50;
    public static readonly RULE_featureElement = 51;
    public static readonly RULE_type = 52;
    public static readonly RULE_typePrefix = 53;
    public static readonly RULE_typeDeclaration = 54;
    public static readonly RULE_specializationPart = 55;
    public static readonly RULE_conjugationPart = 56;
    public static readonly RULE_typeRelationshipPart = 57;
    public static readonly RULE_disjoiningPart = 58;
    public static readonly RULE_unioningPart = 59;
    public static readonly RULE_intersectingPart = 60;
    public static readonly RULE_differencingPart = 61;
    public static readonly RULE_typeBody = 62;
    public static readonly RULE_typeBodyElement = 63;
    public static readonly RULE_specialization = 64;
    public static readonly RULE_ownedSpecialization = 65;
    public static readonly RULE_specificType = 66;
    public static readonly RULE_generalType = 67;
    public static readonly RULE_conjugation = 68;
    public static readonly RULE_ownedConjugation = 69;
    public static readonly RULE_disjoining = 70;
    public static readonly RULE_ownedDisjoining = 71;
    public static readonly RULE_unioning = 72;
    public static readonly RULE_intersecting = 73;
    public static readonly RULE_differencing = 74;
    public static readonly RULE_featureMember = 75;
    public static readonly RULE_typeFeatureMember = 76;
    public static readonly RULE_ownedFeatureMember = 77;
    public static readonly RULE_classifier = 78;
    public static readonly RULE_classifierDeclaration = 79;
    public static readonly RULE_superclassingPart = 80;
    public static readonly RULE_subclassification = 81;
    public static readonly RULE_ownedSubclassification = 82;
    public static readonly RULE_feature = 83;
    public static readonly RULE_endFeaturePrefix = 84;
    public static readonly RULE_basicFeaturePrefix = 85;
    public static readonly RULE_featurePrefix = 86;
    public static readonly RULE_ownedCrossFeatureMember = 87;
    public static readonly RULE_ownedCrossFeature = 88;
    public static readonly RULE_featureDirection = 89;
    public static readonly RULE_featureDeclaration = 90;
    public static readonly RULE_featureIdentification = 91;
    public static readonly RULE_featureRelationshipPart = 92;
    public static readonly RULE_chainingPart = 93;
    public static readonly RULE_invertingPart = 94;
    public static readonly RULE_typeFeaturingPart = 95;
    public static readonly RULE_featureSpecializationPart = 96;
    public static readonly RULE_multiplicityPart = 97;
    public static readonly RULE_featureSpecialization = 98;
    public static readonly RULE_typings = 99;
    public static readonly RULE_typedBy = 100;
    public static readonly RULE_subsettings = 101;
    public static readonly RULE_subsets = 102;
    public static readonly RULE_references = 103;
    public static readonly RULE_crosses = 104;
    public static readonly RULE_redefinitions = 105;
    public static readonly RULE_redefines = 106;
    public static readonly RULE_featureTyping = 107;
    public static readonly RULE_ownedFeatureTyping = 108;
    public static readonly RULE_subsetting = 109;
    public static readonly RULE_ownedSubsetting = 110;
    public static readonly RULE_ownedReferenceSubsetting = 111;
    public static readonly RULE_ownedCrossSubsetting = 112;
    public static readonly RULE_redefinition = 113;
    public static readonly RULE_ownedRedefinition = 114;
    public static readonly RULE_featureChain = 115;
    public static readonly RULE_ownedFeatureChaining = 116;
    public static readonly RULE_featureInverting = 117;
    public static readonly RULE_ownedFeatureInverting = 118;
    public static readonly RULE_typeFeaturing = 119;
    public static readonly RULE_ownedTypeFeaturing = 120;
    public static readonly RULE_dataType = 121;
    public static readonly RULE_class = 122;
    public static readonly RULE_structure = 123;
    public static readonly RULE_association = 124;
    public static readonly RULE_associationStructure = 125;
    public static readonly RULE_connector = 126;
    public static readonly RULE_connectorDeclaration = 127;
    public static readonly RULE_binaryConnectorDeclaration = 128;
    public static readonly RULE_naryConnectorDeclaration = 129;
    public static readonly RULE_connectorEndMember = 130;
    public static readonly RULE_connectorEnd = 131;
    public static readonly RULE_ownedCrossMultiplicityMember = 132;
    public static readonly RULE_ownedCrossMultiplicity = 133;
    public static readonly RULE_bindingConnector = 134;
    public static readonly RULE_bindingConnectorDeclaration = 135;
    public static readonly RULE_succession = 136;
    public static readonly RULE_successionDeclaration = 137;
    public static readonly RULE_behavior = 138;
    public static readonly RULE_step = 139;
    public static readonly RULE_function = 140;
    public static readonly RULE_functionBody = 141;
    public static readonly RULE_functionBodyPart = 142;
    public static readonly RULE_returnFeatureMember = 143;
    public static readonly RULE_resultExpressionMember = 144;
    public static readonly RULE_expression = 145;
    public static readonly RULE_predicate = 146;
    public static readonly RULE_booleanExpression = 147;
    public static readonly RULE_invariant = 148;
    public static readonly RULE_featureChainMember = 149;
    public static readonly RULE_ownedFeatureChainMember = 150;
    public static readonly RULE_featureReferenceMember = 151;
    public static readonly RULE_featureReference = 152;
    public static readonly RULE_interaction = 153;
    public static readonly RULE_flow = 154;
    public static readonly RULE_successionFlow = 155;
    public static readonly RULE_flowDeclaration = 156;
    public static readonly RULE_payloadFeatureMember = 157;
    public static readonly RULE_payloadFeature = 158;
    public static readonly RULE_payloadFeatureSpecializationPart = 159;
    public static readonly RULE_flowEndMember = 160;
    public static readonly RULE_flowEnd = 161;
    public static readonly RULE_flowFeatureMember = 162;
    public static readonly RULE_flowFeature = 163;
    public static readonly RULE_flowFeatureRedefinition = 164;
    public static readonly RULE_valuePart = 165;
    public static readonly RULE_featureValue = 166;
    public static readonly RULE_multiplicity = 167;
    public static readonly RULE_multiplicitySubset = 168;
    public static readonly RULE_multiplicityRange = 169;
    public static readonly RULE_ownedMultiplicity = 170;
    public static readonly RULE_ownedMultiplicityRange = 171;
    public static readonly RULE_multiplicityBounds = 172;
    public static readonly RULE_multiplicityExpressionMember = 173;
    public static readonly RULE_metaclass = 174;
    public static readonly RULE_prefixMetadataAnnotation = 175;
    public static readonly RULE_prefixMetadataMember = 176;
    public static readonly RULE_prefixMetadataFeature = 177;
    public static readonly RULE_metadataFeature = 178;
    public static readonly RULE_metadataFeatureDeclaration = 179;
    public static readonly RULE_metadataBody = 180;
    public static readonly RULE_metadataBodyElement = 181;
    public static readonly RULE_metadataBodyFeatureMember = 182;
    public static readonly RULE_metadataBodyFeature = 183;
    public static readonly RULE_package = 184;
    public static readonly RULE_libraryPackage = 185;
    public static readonly RULE_packageDeclaration = 186;
    public static readonly RULE_packageBody = 187;
    public static readonly RULE_elementFilterMember = 188;
    public static readonly RULE_filterPackageImportDeclaration = 189;
    public static readonly RULE_namespaceImportDirect = 190;

    public static readonly literalNames = [
        null, "'about'", "'abstract'", "'alias'", "'all'", "'and'", "'as'", 
        "'assoc'", "'behavior'", "'binding'", "'bool'", "'by'", "'chains'", 
        "'class'", "'classifier'", "'comment'", "'composite'", "'conjugate'", 
        "'conjugates'", "'conjugation'", "'connector'", "'const'", "'crosses'", 
        "'datatype'", "'default'", "'dependency'", "'derived'", "'differences'", 
        "'disjoining'", "'disjoint'", "'doc'", "'else'", "'end'", "'expr'", 
        "'false'", "'feature'", "'featured'", "'featuring'", "'filter'", 
        "'first'", "'flow'", "'for'", "'from'", "'function'", "'hastype'", 
        "'if'", "'implies'", "'import'", "'in'", "'inout'", "'interaction'", 
        "'intersects'", "'inv'", "'inverse'", "'inverting'", "'istype'", 
        "'language'", "'library'", "'locale'", "'member'", "'meta'", "'metaclass'", 
        "'metadata'", "'multiplicity'", "'namespace'", "'new'", "'nonunique'", 
        "'not'", "'null'", "'of'", "'or'", "'ordered'", "'out'", "'package'", 
        "'portion'", "'predicate'", "'private'", "'protected'", "'public'", 
        "'redefines'", "'redefinition'", "'references'", "'rep'", "'return'", 
        "'specialization'", "'specializes'", "'standard'", "'step'", "'struct'", 
        "'subclassifier'", "'subset'", "'subsets'", "'subtype'", "'succession'", 
        "'then'", "'to'", "'true'", "'type'", "'typed'", "'typing'", "'unions'", 
        "'var'", "'xor'", "'!=='", "'::>'", "':>>'", "'==='", "'!='", "'**'", 
        "'->'", "'..'", "'.?'", "'::'", "':='", "':>'", "'<='", "'=='", 
        "'=>'", "'>='", "'??'", "'@@'", "'#'", "'$'", "'%'", "'&'", "'('", 
        "')'", "'*'", "'+'", "','", "'-'", "'.'", "'/'", "':'", "';'", "'<'", 
        "'='", "'>'", "'?'", "'@'", "'['", "']'", "'^'", "'{'", "'|'", "'}'", 
        "'~'", null, null, null, null, null, null, null, "'//'"
    ];

    public static readonly symbolicNames = [
        null, "ABOUT", "ABSTRACT", "ALIAS", "ALL", "AND", "AS", "ASSOC", 
        "BEHAVIOR", "BINDING", "BOOL", "BY", "CHAINS", "CLASS", "CLASSIFIER", 
        "COMMENT", "COMPOSITE", "CONJUGATE", "CONJUGATES", "CONJUGATION", 
        "CONNECTOR", "CONST", "CROSSES", "DATATYPE", "DEFAULT", "DEPENDENCY", 
        "DERIVED", "DIFFERENCES", "DISJOINING", "DISJOINT", "DOC", "ELSE", 
        "END", "EXPR", "FALSE", "FEATURE", "FEATURED", "FEATURING", "FILTER", 
        "FIRST", "FLOW", "FOR", "FROM", "FUNCTION", "HASTYPE", "IF", "IMPLIES", 
        "IMPORT", "IN", "INOUT", "INTERACTION", "INTERSECTS", "INV", "INVERSE", 
        "INVERTING", "ISTYPE", "LANGUAGE", "LIBRARY", "LOCALE", "MEMBER", 
        "META", "METACLASS", "METADATA", "MULTIPLICITY", "NAMESPACE", "NEW", 
        "NONUNIQUE", "NOT", "NULL", "OF", "OR", "ORDERED", "OUT", "PACKAGE", 
        "PORTION", "PREDICATE", "PRIVATE", "PROTECTED", "PUBLIC", "REDEFINES", 
        "REDEFINITION", "REFERENCES", "REP", "RETURN", "SPECIALIZATION", 
        "SPECIALIZES", "STANDARD", "STEP", "STRUCT", "SUBCLASSIFIER", "SUBSET", 
        "SUBSETS", "SUBTYPE", "SUCCESSION", "THEN", "TO", "TRUE", "TYPE", 
        "TYPED", "TYPING", "UNIONS", "VAR", "XOR", "BANG_EQ_EQ", "COLON_COLON_GT", 
        "COLON_GT_GT", "EQ_EQ_EQ", "BANG_EQ", "STAR_STAR", "ARROW", "DOT_DOT", 
        "DOT_QUESTION", "COLON_COLON", "COLON_EQ", "COLON_GT", "LE", "EQ_EQ", 
        "FAT_ARROW", "GE", "QUESTION_QUESTION", "AT_AT", "HASH", "DOLLAR", 
        "PERCENT", "AMP", "LPAREN", "RPAREN", "STAR", "PLUS", "COMMA", "MINUS", 
        "DOT", "SLASH", "COLON", "SEMI", "LT", "EQ", "GT", "QUESTION", "AT_SIGN", 
        "LBRACK", "RBRACK", "CARET", "LBRACE", "PIPE", "RBRACE", "TILDE", 
        "IDENTIFIER", "STRING", "DOUBLE_STRING", "INTEGER", "REAL", "REGULAR_COMMENT", 
        "SINGLE_LINE_NOTE", "BARE_LINE_COMMENT", "WS"
    ];
    public static readonly ruleNames = [
        "ownedExpression", "primaryExpression", "typeReference", "sequenceExpressionList", 
        "baseExpression", "nullExpression", "featureReferenceExpression", 
        "constructorExpression", "bodyExpression", "argumentList", "positionalArgumentList", 
        "namedArgumentList", "namedArgument", "literalExpression", "literalBoolean", 
        "literalString", "literalInteger", "literalReal", "literalInfinity", 
        "name", "identification", "relationshipBody", "relationshipOwnedElement", 
        "ownedRelatedElement", "dependency", "annotation", "ownedAnnotation", 
        "annotatingElement", "comment", "documentation", "textualRepresentation", 
        "rootNamespace", "namespace", "namespaceDeclaration", "namespaceBody", 
        "namespaceBodyElement", "memberPrefix", "visibilityIndicator", "namespaceMember", 
        "nonFeatureMember", "namespaceFeatureMember", "aliasMember", "qualifiedName", 
        "importRule", "importDeclaration", "membershipImport", "namespaceImport", 
        "filterPackage", "filterPackageMember", "memberElement", "nonFeatureElement", 
        "featureElement", "type", "typePrefix", "typeDeclaration", "specializationPart", 
        "conjugationPart", "typeRelationshipPart", "disjoiningPart", "unioningPart", 
        "intersectingPart", "differencingPart", "typeBody", "typeBodyElement", 
        "specialization", "ownedSpecialization", "specificType", "generalType", 
        "conjugation", "ownedConjugation", "disjoining", "ownedDisjoining", 
        "unioning", "intersecting", "differencing", "featureMember", "typeFeatureMember", 
        "ownedFeatureMember", "classifier", "classifierDeclaration", "superclassingPart", 
        "subclassification", "ownedSubclassification", "feature", "endFeaturePrefix", 
        "basicFeaturePrefix", "featurePrefix", "ownedCrossFeatureMember", 
        "ownedCrossFeature", "featureDirection", "featureDeclaration", "featureIdentification", 
        "featureRelationshipPart", "chainingPart", "invertingPart", "typeFeaturingPart", 
        "featureSpecializationPart", "multiplicityPart", "featureSpecialization", 
        "typings", "typedBy", "subsettings", "subsets", "references", "crosses", 
        "redefinitions", "redefines", "featureTyping", "ownedFeatureTyping", 
        "subsetting", "ownedSubsetting", "ownedReferenceSubsetting", "ownedCrossSubsetting", 
        "redefinition", "ownedRedefinition", "featureChain", "ownedFeatureChaining", 
        "featureInverting", "ownedFeatureInverting", "typeFeaturing", "ownedTypeFeaturing", 
        "dataType", "class", "structure", "association", "associationStructure", 
        "connector", "connectorDeclaration", "binaryConnectorDeclaration", 
        "naryConnectorDeclaration", "connectorEndMember", "connectorEnd", 
        "ownedCrossMultiplicityMember", "ownedCrossMultiplicity", "bindingConnector", 
        "bindingConnectorDeclaration", "succession", "successionDeclaration", 
        "behavior", "step", "function", "functionBody", "functionBodyPart", 
        "returnFeatureMember", "resultExpressionMember", "expression", "predicate", 
        "booleanExpression", "invariant", "featureChainMember", "ownedFeatureChainMember", 
        "featureReferenceMember", "featureReference", "interaction", "flow", 
        "successionFlow", "flowDeclaration", "payloadFeatureMember", "payloadFeature", 
        "payloadFeatureSpecializationPart", "flowEndMember", "flowEnd", 
        "flowFeatureMember", "flowFeature", "flowFeatureRedefinition", "valuePart", 
        "featureValue", "multiplicity", "multiplicitySubset", "multiplicityRange", 
        "ownedMultiplicity", "ownedMultiplicityRange", "multiplicityBounds", 
        "multiplicityExpressionMember", "metaclass", "prefixMetadataAnnotation", 
        "prefixMetadataMember", "prefixMetadataFeature", "metadataFeature", 
        "metadataFeatureDeclaration", "metadataBody", "metadataBodyElement", 
        "metadataBodyFeatureMember", "metadataBodyFeature", "package", "libraryPackage", 
        "packageDeclaration", "packageBody", "elementFilterMember", "filterPackageImportDeclaration", 
        "namespaceImportDirect",
    ];

    public get grammarFileName(): string { return "KerMLParser.g4"; }
    public get literalNames(): (string | null)[] { return KerMLParser.literalNames; }
    public get symbolicNames(): (string | null)[] { return KerMLParser.symbolicNames; }
    public get ruleNames(): string[] { return KerMLParser.ruleNames; }
    public get serializedATN(): number[] { return KerMLParser._serializedATN; }

    protected createFailedPredicateException(predicate?: string, message?: string): antlr.FailedPredicateException {
        return new antlr.FailedPredicateException(this, predicate, message);
    }

    public constructor(input: antlr.TokenStream) {
        super(input);
        this.interpreter = new antlr.ParserATNSimulator(this, KerMLParser._ATN, KerMLParser.decisionsToDFA, new antlr.PredictionContextCache());
    }

    public ownedExpression(): OwnedExpressionContext;
    public ownedExpression(_p: number): OwnedExpressionContext;
    public ownedExpression(_p?: number): OwnedExpressionContext {
        if (_p === undefined) {
            _p = 0;
        }

        let parentContext = this.context;
        let parentState = this.state;
        let localContext = new OwnedExpressionContext(this.context, parentState);
        let previousContext = localContext;
        let _startState = 0;
        this.enterRecursionRule(localContext, 0, KerMLParser.RULE_ownedExpression, _p);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 397;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.AS:
            case KerMLParser.HASTYPE:
            case KerMLParser.ISTYPE:
            case KerMLParser.AT_SIGN:
                {
                this.state = 383;
                _la = this.tokenStream.LA(1);
                if(!(_la === 6 || _la === 44 || _la === 55 || _la === 139)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 384;
                this.typeReference();
                }
                break;
            case KerMLParser.ALL:
                {
                this.state = 385;
                this.match(KerMLParser.ALL);
                this.state = 386;
                this.typeReference();
                }
                break;
            case KerMLParser.NOT:
            case KerMLParser.PLUS:
            case KerMLParser.MINUS:
            case KerMLParser.TILDE:
                {
                this.state = 387;
                _la = this.tokenStream.LA(1);
                if(!(_la === 67 || ((((_la - 128)) & ~0x1F) === 0 && ((1 << (_la - 128)) & 262149) !== 0))) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 388;
                this.ownedExpression(16);
                }
                break;
            case KerMLParser.FALSE:
            case KerMLParser.NEW:
            case KerMLParser.NULL:
            case KerMLParser.TRUE:
            case KerMLParser.DOLLAR:
            case KerMLParser.LPAREN:
            case KerMLParser.STAR:
            case KerMLParser.LBRACE:
            case KerMLParser.IDENTIFIER:
            case KerMLParser.STRING:
            case KerMLParser.DOUBLE_STRING:
            case KerMLParser.INTEGER:
            case KerMLParser.REAL:
            case KerMLParser.REGULAR_COMMENT:
                {
                this.state = 389;
                this.primaryExpression();
                }
                break;
            case KerMLParser.IF:
                {
                this.state = 390;
                this.match(KerMLParser.IF);
                this.state = 391;
                this.ownedExpression(0);
                this.state = 392;
                this.match(KerMLParser.QUESTION);
                this.state = 393;
                this.ownedExpression(0);
                this.state = 394;
                this.match(KerMLParser.ELSE);
                this.state = 395;
                this.ownedExpression(1);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.context!.stop = this.tokenStream.LT(-1);
            this.state = 440;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 2, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    if (this.parseListeners != null) {
                        this.triggerExitRuleEvent();
                    }
                    previousContext = localContext;
                    {
                    this.state = 438;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 1, this.context) ) {
                    case 1:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 399;
                        if (!(this.precpred(this.context, 15))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 15)");
                        }
                        this.state = 400;
                        _la = this.tokenStream.LA(1);
                        if(!(_la === 108 || _la === 142)) {
                        this.errorHandler.recoverInline(this);
                        }
                        else {
                            this.errorHandler.reportMatch(this);
                            this.consume();
                        }
                        this.state = 401;
                        this.ownedExpression(15);
                        }
                        break;
                    case 2:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 402;
                        if (!(this.precpred(this.context, 14))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 14)");
                        }
                        this.state = 403;
                        _la = this.tokenStream.LA(1);
                        if(!(((((_la - 123)) & ~0x1F) === 0 && ((1 << (_la - 123)) & 529) !== 0))) {
                        this.errorHandler.recoverInline(this);
                        }
                        else {
                            this.errorHandler.reportMatch(this);
                            this.consume();
                        }
                        this.state = 404;
                        this.ownedExpression(15);
                        }
                        break;
                    case 3:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 405;
                        if (!(this.precpred(this.context, 13))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 13)");
                        }
                        this.state = 406;
                        _la = this.tokenStream.LA(1);
                        if(!(_la === 128 || _la === 130)) {
                        this.errorHandler.recoverInline(this);
                        }
                        else {
                            this.errorHandler.reportMatch(this);
                            this.consume();
                        }
                        this.state = 407;
                        this.ownedExpression(14);
                        }
                        break;
                    case 4:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 408;
                        if (!(this.precpred(this.context, 12))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 12)");
                        }
                        this.state = 409;
                        this.match(KerMLParser.DOT_DOT);
                        this.state = 410;
                        this.ownedExpression(13);
                        }
                        break;
                    case 5:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 411;
                        if (!(this.precpred(this.context, 11))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 11)");
                        }
                        this.state = 412;
                        _la = this.tokenStream.LA(1);
                        if(!(((((_la - 115)) & ~0x1F) === 0 && ((1 << (_la - 115)) & 5242889) !== 0))) {
                        this.errorHandler.recoverInline(this);
                        }
                        else {
                            this.errorHandler.reportMatch(this);
                            this.consume();
                        }
                        this.state = 413;
                        this.ownedExpression(12);
                        }
                        break;
                    case 6:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 414;
                        if (!(this.precpred(this.context, 8))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 8)");
                        }
                        this.state = 415;
                        _la = this.tokenStream.LA(1);
                        if(!(((((_la - 103)) & ~0x1F) === 0 && ((1 << (_la - 103)) & 8217) !== 0))) {
                        this.errorHandler.recoverInline(this);
                        }
                        else {
                            this.errorHandler.reportMatch(this);
                            this.consume();
                        }
                        this.state = 416;
                        this.ownedExpression(9);
                        }
                        break;
                    case 7:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 417;
                        if (!(this.precpred(this.context, 7))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 7)");
                        }
                        this.state = 418;
                        _la = this.tokenStream.LA(1);
                        if(!(_la === 5 || _la === 124)) {
                        this.errorHandler.recoverInline(this);
                        }
                        else {
                            this.errorHandler.reportMatch(this);
                            this.consume();
                        }
                        this.state = 419;
                        this.ownedExpression(8);
                        }
                        break;
                    case 8:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 420;
                        if (!(this.precpred(this.context, 6))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 6)");
                        }
                        this.state = 421;
                        this.match(KerMLParser.XOR);
                        this.state = 422;
                        this.ownedExpression(7);
                        }
                        break;
                    case 9:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 423;
                        if (!(this.precpred(this.context, 5))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 5)");
                        }
                        this.state = 424;
                        _la = this.tokenStream.LA(1);
                        if(!(_la === 70 || _la === 144)) {
                        this.errorHandler.recoverInline(this);
                        }
                        else {
                            this.errorHandler.reportMatch(this);
                            this.consume();
                        }
                        this.state = 425;
                        this.ownedExpression(6);
                        }
                        break;
                    case 10:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 426;
                        if (!(this.precpred(this.context, 4))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 4)");
                        }
                        this.state = 427;
                        this.match(KerMLParser.IMPLIES);
                        this.state = 428;
                        this.ownedExpression(5);
                        }
                        break;
                    case 11:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 429;
                        if (!(this.precpred(this.context, 3))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 3)");
                        }
                        this.state = 430;
                        this.match(KerMLParser.QUESTION_QUESTION);
                        this.state = 431;
                        this.ownedExpression(4);
                        }
                        break;
                    case 12:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 432;
                        if (!(this.precpred(this.context, 10))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 10)");
                        }
                        this.state = 433;
                        _la = this.tokenStream.LA(1);
                        if(!(_la === 44 || _la === 55 || _la === 139)) {
                        this.errorHandler.recoverInline(this);
                        }
                        else {
                            this.errorHandler.reportMatch(this);
                            this.consume();
                        }
                        this.state = 434;
                        this.typeReference();
                        }
                        break;
                    case 13:
                        {
                        localContext = new OwnedExpressionContext(parentContext, parentState);
                        this.pushNewRecursionContext(localContext, _startState, KerMLParser.RULE_ownedExpression);
                        this.state = 435;
                        if (!(this.precpred(this.context, 9))) {
                            throw this.createFailedPredicateException("this.precpred(this.context, 9)");
                        }
                        this.state = 436;
                        this.match(KerMLParser.AS);
                        this.state = 437;
                        this.typeReference();
                        }
                        break;
                    }
                    }
                }
                this.state = 442;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 2, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.unrollRecursionContexts(parentContext);
        }
        return localContext;
    }
    public primaryExpression(): PrimaryExpressionContext {
        let localContext = new PrimaryExpressionContext(this.context, this.state);
        this.enterRule(localContext, 2, KerMLParser.RULE_primaryExpression);
        let _la: number;
        try {
            let alternative: number;
            this.state = 483;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 8, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 443;
                this.qualifiedName();
                this.state = 444;
                _la = this.tokenStream.LA(1);
                if(!(_la === 60 || _la === 120)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 445;
                this.typeReference();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 447;
                this.baseExpression();
                this.state = 450;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 3, this.context) ) {
                case 1:
                    {
                    this.state = 448;
                    this.match(KerMLParser.DOT);
                    this.state = 449;
                    this.featureChainMember();
                    }
                    break;
                }
                this.state = 480;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 7, this.context);
                while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                    if (alternative === 1) {
                        {
                        {
                        this.state = 472;
                        this.errorHandler.sync(this);
                        switch (this.tokenStream.LA(1)) {
                        case KerMLParser.LBRACK:
                            {
                            this.state = 452;
                            this.match(KerMLParser.LBRACK);
                            this.state = 453;
                            this.sequenceExpressionList();
                            this.state = 454;
                            this.match(KerMLParser.RBRACK);
                            }
                            break;
                        case KerMLParser.HASH:
                            {
                            this.state = 456;
                            this.match(KerMLParser.HASH);
                            this.state = 457;
                            this.match(KerMLParser.LPAREN);
                            this.state = 458;
                            this.sequenceExpressionList();
                            this.state = 459;
                            this.match(KerMLParser.RPAREN);
                            }
                            break;
                        case KerMLParser.ARROW:
                            {
                            this.state = 461;
                            this.match(KerMLParser.ARROW);
                            this.state = 462;
                            this.featureChainMember();
                            this.state = 466;
                            this.errorHandler.sync(this);
                            switch (this.tokenStream.LA(1)) {
                            case KerMLParser.LBRACE:
                                {
                                this.state = 463;
                                this.bodyExpression();
                                }
                                break;
                            case KerMLParser.DOLLAR:
                            case KerMLParser.IDENTIFIER:
                            case KerMLParser.STRING:
                                {
                                this.state = 464;
                                this.qualifiedName();
                                }
                                break;
                            case KerMLParser.LPAREN:
                                {
                                this.state = 465;
                                this.argumentList();
                                }
                                break;
                            default:
                                throw new antlr.NoViableAltException(this);
                            }
                            }
                            break;
                        case KerMLParser.DOT:
                            {
                            this.state = 468;
                            this.match(KerMLParser.DOT);
                            this.state = 469;
                            this.bodyExpression();
                            }
                            break;
                        case KerMLParser.DOT_QUESTION:
                            {
                            this.state = 470;
                            this.match(KerMLParser.DOT_QUESTION);
                            this.state = 471;
                            this.bodyExpression();
                            }
                            break;
                        default:
                            throw new antlr.NoViableAltException(this);
                        }
                        this.state = 476;
                        this.errorHandler.sync(this);
                        switch (this.interpreter.adaptivePredict(this.tokenStream, 6, this.context) ) {
                        case 1:
                            {
                            this.state = 474;
                            this.match(KerMLParser.DOT);
                            this.state = 475;
                            this.featureChainMember();
                            }
                            break;
                        }
                        }
                        }
                    }
                    this.state = 482;
                    this.errorHandler.sync(this);
                    alternative = this.interpreter.adaptivePredict(this.tokenStream, 7, this.context);
                }
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeReference(): TypeReferenceContext {
        let localContext = new TypeReferenceContext(this.context, this.state);
        this.enterRule(localContext, 4, KerMLParser.RULE_typeReference);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 485;
            this.qualifiedName();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public sequenceExpressionList(): SequenceExpressionListContext {
        let localContext = new SequenceExpressionListContext(this.context, this.state);
        this.enterRule(localContext, 6, KerMLParser.RULE_sequenceExpressionList);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 487;
            this.ownedExpression(0);
            this.state = 492;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 9, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 488;
                    this.match(KerMLParser.COMMA);
                    this.state = 489;
                    this.ownedExpression(0);
                    }
                    }
                }
                this.state = 494;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 9, this.context);
            }
            this.state = 496;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 129) {
                {
                this.state = 495;
                this.match(KerMLParser.COMMA);
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public baseExpression(): BaseExpressionContext {
        let localContext = new BaseExpressionContext(this.context, this.state);
        this.enterRule(localContext, 8, KerMLParser.RULE_baseExpression);
        let _la: number;
        try {
            this.state = 526;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 14, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 498;
                this.nullExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 499;
                this.match(KerMLParser.REGULAR_COMMENT);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 500;
                this.literalExpression();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 501;
                this.qualifiedName();
                this.state = 502;
                this.match(KerMLParser.DOT);
                this.state = 503;
                this.qualifiedName();
                this.state = 508;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 131) {
                    {
                    {
                    this.state = 504;
                    this.match(KerMLParser.DOT);
                    this.state = 505;
                    this.qualifiedName();
                    }
                    }
                    this.state = 510;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 511;
                this.argumentList();
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 513;
                this.qualifiedName();
                this.state = 517;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 12, this.context) ) {
                case 1:
                    {
                    this.state = 514;
                    this.argumentList();
                    }
                    break;
                case 2:
                    {
                    this.state = 515;
                    this.match(KerMLParser.DOT);
                    this.state = 516;
                    this.match(KerMLParser.METADATA);
                    }
                    break;
                }
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 519;
                this.constructorExpression();
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 520;
                this.bodyExpression();
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 521;
                this.match(KerMLParser.LPAREN);
                this.state = 523;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 4 || _la === 6 || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 2149583873) !== 0) || ((((_la - 67)) & ~0x1F) === 0 && ((1 << (_la - 67)) & 536870915) !== 0) || ((((_la - 122)) & ~0x1F) === 0 && ((1 << (_la - 122)) & 2132935017) !== 0)) {
                    {
                    this.state = 522;
                    this.sequenceExpressionList();
                    }
                }

                this.state = 525;
                this.match(KerMLParser.RPAREN);
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public nullExpression(): NullExpressionContext {
        let localContext = new NullExpressionContext(this.context, this.state);
        this.enterRule(localContext, 10, KerMLParser.RULE_nullExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 528;
            this.match(KerMLParser.NULL);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureReferenceExpression(): FeatureReferenceExpressionContext {
        let localContext = new FeatureReferenceExpressionContext(this.context, this.state);
        this.enterRule(localContext, 12, KerMLParser.RULE_featureReferenceExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 530;
            this.qualifiedName();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public constructorExpression(): ConstructorExpressionContext {
        let localContext = new ConstructorExpressionContext(this.context, this.state);
        this.enterRule(localContext, 14, KerMLParser.RULE_constructorExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 532;
            this.match(KerMLParser.NEW);
            this.state = 533;
            this.featureChainMember();
            this.state = 534;
            this.argumentList();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public bodyExpression(): BodyExpressionContext {
        let localContext = new BodyExpressionContext(this.context, this.state);
        this.enterRule(localContext, 16, KerMLParser.RULE_bodyExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 536;
            this.match(KerMLParser.LBRACE);
            this.state = 537;
            this.functionBodyPart();
            this.state = 538;
            this.match(KerMLParser.RBRACE);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public argumentList(): ArgumentListContext {
        let localContext = new ArgumentListContext(this.context, this.state);
        this.enterRule(localContext, 18, KerMLParser.RULE_argumentList);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 540;
            this.match(KerMLParser.LPAREN);
            this.state = 543;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 15, this.context) ) {
            case 1:
                {
                this.state = 541;
                this.positionalArgumentList();
                }
                break;
            case 2:
                {
                this.state = 542;
                this.namedArgumentList();
                }
                break;
            }
            this.state = 545;
            this.match(KerMLParser.RPAREN);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public positionalArgumentList(): PositionalArgumentListContext {
        let localContext = new PositionalArgumentListContext(this.context, this.state);
        this.enterRule(localContext, 20, KerMLParser.RULE_positionalArgumentList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 547;
            this.ownedExpression(0);
            this.state = 552;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 548;
                this.match(KerMLParser.COMMA);
                this.state = 549;
                this.ownedExpression(0);
                }
                }
                this.state = 554;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public namedArgumentList(): NamedArgumentListContext {
        let localContext = new NamedArgumentListContext(this.context, this.state);
        this.enterRule(localContext, 22, KerMLParser.RULE_namedArgumentList);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 555;
            this.namedArgument();
            this.state = 560;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 556;
                this.match(KerMLParser.COMMA);
                this.state = 557;
                this.namedArgument();
                }
                }
                this.state = 562;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public namedArgument(): NamedArgumentContext {
        let localContext = new NamedArgumentContext(this.context, this.state);
        this.enterRule(localContext, 24, KerMLParser.RULE_namedArgument);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 563;
            this.qualifiedName();
            this.state = 564;
            this.match(KerMLParser.EQ);
            this.state = 565;
            this.ownedExpression(0);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public literalExpression(): LiteralExpressionContext {
        let localContext = new LiteralExpressionContext(this.context, this.state);
        this.enterRule(localContext, 26, KerMLParser.RULE_literalExpression);
        try {
            this.state = 572;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.FALSE:
            case KerMLParser.TRUE:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 567;
                this.literalBoolean();
                }
                break;
            case KerMLParser.DOUBLE_STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 568;
                this.literalString();
                }
                break;
            case KerMLParser.INTEGER:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 569;
                this.literalInteger();
                }
                break;
            case KerMLParser.REAL:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 570;
                this.literalReal();
                }
                break;
            case KerMLParser.STAR:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 571;
                this.literalInfinity();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public literalBoolean(): LiteralBooleanContext {
        let localContext = new LiteralBooleanContext(this.context, this.state);
        this.enterRule(localContext, 28, KerMLParser.RULE_literalBoolean);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 574;
            _la = this.tokenStream.LA(1);
            if(!(_la === 34 || _la === 96)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public literalString(): LiteralStringContext {
        let localContext = new LiteralStringContext(this.context, this.state);
        this.enterRule(localContext, 30, KerMLParser.RULE_literalString);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 576;
            this.match(KerMLParser.DOUBLE_STRING);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public literalInteger(): LiteralIntegerContext {
        let localContext = new LiteralIntegerContext(this.context, this.state);
        this.enterRule(localContext, 32, KerMLParser.RULE_literalInteger);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 578;
            this.match(KerMLParser.INTEGER);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public literalReal(): LiteralRealContext {
        let localContext = new LiteralRealContext(this.context, this.state);
        this.enterRule(localContext, 34, KerMLParser.RULE_literalReal);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 580;
            this.match(KerMLParser.REAL);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public literalInfinity(): LiteralInfinityContext {
        let localContext = new LiteralInfinityContext(this.context, this.state);
        this.enterRule(localContext, 36, KerMLParser.RULE_literalInfinity);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 582;
            this.match(KerMLParser.STAR);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public name(): NameContext {
        let localContext = new NameContext(this.context, this.state);
        this.enterRule(localContext, 38, KerMLParser.RULE_name);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 584;
            _la = this.tokenStream.LA(1);
            if(!(_la === 147 || _la === 148)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public identification(): IdentificationContext {
        let localContext = new IdentificationContext(this.context, this.state);
        this.enterRule(localContext, 40, KerMLParser.RULE_identification);
        try {
            this.state = 596;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 19, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 586;
                this.match(KerMLParser.LT);
                this.state = 587;
                this.name();
                this.state = 588;
                this.match(KerMLParser.GT);
                this.state = 589;
                this.name();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 591;
                this.match(KerMLParser.LT);
                this.state = 592;
                this.name();
                this.state = 593;
                this.match(KerMLParser.GT);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 595;
                this.name();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public relationshipBody(): RelationshipBodyContext {
        let localContext = new RelationshipBodyContext(this.context, this.state);
        this.enterRule(localContext, 42, KerMLParser.RULE_relationshipBody);
        let _la: number;
        try {
            this.state = 607;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.SEMI:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 598;
                this.match(KerMLParser.SEMI);
                }
                break;
            case KerMLParser.LBRACE:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 599;
                this.match(KerMLParser.LBRACE);
                this.state = 603;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 1996482452) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 3883338027) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 1071091589) !== 0) || ((((_la - 97)) & ~0x1F) === 0 && ((1 << (_la - 97)) & 17957271) !== 0) || ((((_la - 133)) & ~0x1F) === 0 && ((1 << (_la - 133)) & 581829) !== 0)) {
                    {
                    {
                    this.state = 600;
                    this.relationshipOwnedElement();
                    }
                    }
                    this.state = 605;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 606;
                this.match(KerMLParser.RBRACE);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public relationshipOwnedElement(): RelationshipOwnedElementContext {
        let localContext = new RelationshipOwnedElementContext(this.context, this.state);
        this.enterRule(localContext, 44, KerMLParser.RULE_relationshipOwnedElement);
        try {
            this.state = 611;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 22, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 609;
                this.ownedRelatedElement();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 610;
                this.ownedAnnotation();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedRelatedElement(): OwnedRelatedElementContext {
        let localContext = new OwnedRelatedElementContext(this.context, this.state);
        this.enterRule(localContext, 46, KerMLParser.RULE_ownedRelatedElement);
        try {
            this.state = 615;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 23, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 613;
                this.nonFeatureElement();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 614;
                this.featureElement();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public dependency(): DependencyContext {
        let localContext = new DependencyContext(this.context, this.state);
        this.enterRule(localContext, 48, KerMLParser.RULE_dependency);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 620;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 121) {
                {
                {
                this.state = 617;
                this.prefixMetadataAnnotation();
                }
                }
                this.state = 622;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 623;
            this.match(KerMLParser.DEPENDENCY);
            this.state = 628;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 26, this.context) ) {
            case 1:
                {
                this.state = 625;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 624;
                    this.identification();
                    }
                }

                this.state = 627;
                this.match(KerMLParser.FROM);
                }
                break;
            }
            this.state = 630;
            this.qualifiedName();
            this.state = 635;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 631;
                this.match(KerMLParser.COMMA);
                this.state = 632;
                this.qualifiedName();
                }
                }
                this.state = 637;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 638;
            this.match(KerMLParser.TO);
            this.state = 639;
            this.qualifiedName();
            this.state = 644;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 640;
                this.match(KerMLParser.COMMA);
                this.state = 641;
                this.qualifiedName();
                }
                }
                this.state = 646;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 647;
            this.relationshipBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public annotation(): AnnotationContext {
        let localContext = new AnnotationContext(this.context, this.state);
        this.enterRule(localContext, 50, KerMLParser.RULE_annotation);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 649;
            this.qualifiedName();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedAnnotation(): OwnedAnnotationContext {
        let localContext = new OwnedAnnotationContext(this.context, this.state);
        this.enterRule(localContext, 52, KerMLParser.RULE_ownedAnnotation);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 651;
            this.annotatingElement();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public annotatingElement(): AnnotatingElementContext {
        let localContext = new AnnotatingElementContext(this.context, this.state);
        this.enterRule(localContext, 54, KerMLParser.RULE_annotatingElement);
        try {
            this.state = 657;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.COMMENT:
            case KerMLParser.LOCALE:
            case KerMLParser.REGULAR_COMMENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 653;
                this.comment();
                }
                break;
            case KerMLParser.DOC:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 654;
                this.documentation();
                }
                break;
            case KerMLParser.LANGUAGE:
            case KerMLParser.REP:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 655;
                this.textualRepresentation();
                }
                break;
            case KerMLParser.METADATA:
            case KerMLParser.HASH:
            case KerMLParser.AT_SIGN:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 656;
                this.metadataFeature();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public comment(): CommentContext {
        let localContext = new CommentContext(this.context, this.state);
        this.enterRule(localContext, 56, KerMLParser.RULE_comment);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 674;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 15) {
                {
                this.state = 659;
                this.match(KerMLParser.COMMENT);
                this.state = 661;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 660;
                    this.identification();
                    }
                }

                this.state = 672;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 663;
                    this.match(KerMLParser.ABOUT);
                    this.state = 664;
                    this.annotation();
                    this.state = 669;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    while (_la === 129) {
                        {
                        {
                        this.state = 665;
                        this.match(KerMLParser.COMMA);
                        this.state = 666;
                        this.annotation();
                        }
                        }
                        this.state = 671;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                    }
                    }
                }

                }
            }

            this.state = 678;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 58) {
                {
                this.state = 676;
                this.match(KerMLParser.LOCALE);
                this.state = 677;
                this.match(KerMLParser.DOUBLE_STRING);
                }
            }

            this.state = 680;
            this.match(KerMLParser.REGULAR_COMMENT);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public documentation(): DocumentationContext {
        let localContext = new DocumentationContext(this.context, this.state);
        this.enterRule(localContext, 58, KerMLParser.RULE_documentation);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 682;
            this.match(KerMLParser.DOC);
            this.state = 684;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                {
                this.state = 683;
                this.identification();
                }
            }

            this.state = 688;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 58) {
                {
                this.state = 686;
                this.match(KerMLParser.LOCALE);
                this.state = 687;
                this.match(KerMLParser.DOUBLE_STRING);
                }
            }

            this.state = 690;
            this.match(KerMLParser.REGULAR_COMMENT);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public textualRepresentation(): TextualRepresentationContext {
        let localContext = new TextualRepresentationContext(this.context, this.state);
        this.enterRule(localContext, 60, KerMLParser.RULE_textualRepresentation);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 696;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 82) {
                {
                this.state = 692;
                this.match(KerMLParser.REP);
                this.state = 694;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 693;
                    this.identification();
                    }
                }

                }
            }

            this.state = 698;
            this.match(KerMLParser.LANGUAGE);
            this.state = 699;
            this.match(KerMLParser.DOUBLE_STRING);
            this.state = 700;
            this.match(KerMLParser.REGULAR_COMMENT);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public rootNamespace(): RootNamespaceContext {
        let localContext = new RootNamespaceContext(this.context, this.state);
        this.enterRule(localContext, 62, KerMLParser.RULE_rootNamespace);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 705;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 1996482460) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 3883338027) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 1071120261) !== 0) || ((((_la - 97)) & ~0x1F) === 0 && ((1 << (_la - 97)) & 17957271) !== 0) || ((((_la - 133)) & ~0x1F) === 0 && ((1 << (_la - 133)) & 581829) !== 0)) {
                {
                {
                this.state = 702;
                this.namespaceBodyElement();
                }
                }
                this.state = 707;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 708;
            this.match(KerMLParser.EOF);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public namespace(): NamespaceContext {
        let localContext = new NamespaceContext(this.context, this.state);
        this.enterRule(localContext, 64, KerMLParser.RULE_namespace);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 713;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 121) {
                {
                {
                this.state = 710;
                this.prefixMetadataMember();
                }
                }
                this.state = 715;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 716;
            this.namespaceDeclaration();
            this.state = 717;
            this.namespaceBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public namespaceDeclaration(): NamespaceDeclarationContext {
        let localContext = new NamespaceDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 66, KerMLParser.RULE_namespaceDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 719;
            this.match(KerMLParser.NAMESPACE);
            this.state = 721;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                {
                this.state = 720;
                this.identification();
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public namespaceBody(): NamespaceBodyContext {
        let localContext = new NamespaceBodyContext(this.context, this.state);
        this.enterRule(localContext, 68, KerMLParser.RULE_namespaceBody);
        let _la: number;
        try {
            this.state = 732;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.SEMI:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 723;
                this.match(KerMLParser.SEMI);
                }
                break;
            case KerMLParser.LBRACE:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 724;
                this.match(KerMLParser.LBRACE);
                this.state = 728;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 1996482460) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 3883338027) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 1071120261) !== 0) || ((((_la - 97)) & ~0x1F) === 0 && ((1 << (_la - 97)) & 17957271) !== 0) || ((((_la - 133)) & ~0x1F) === 0 && ((1 << (_la - 133)) & 581829) !== 0)) {
                    {
                    {
                    this.state = 725;
                    this.namespaceBodyElement();
                    }
                    }
                    this.state = 730;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 731;
                this.match(KerMLParser.RBRACE);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public namespaceBodyElement(): NamespaceBodyElementContext {
        let localContext = new NamespaceBodyElementContext(this.context, this.state);
        this.enterRule(localContext, 70, KerMLParser.RULE_namespaceBodyElement);
        try {
            this.state = 737;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 44, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 734;
                this.namespaceMember();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 735;
                this.aliasMember();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 736;
                this.importRule();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public memberPrefix(): MemberPrefixContext {
        let localContext = new MemberPrefixContext(this.context, this.state);
        this.enterRule(localContext, 72, KerMLParser.RULE_memberPrefix);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 740;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 76)) & ~0x1F) === 0 && ((1 << (_la - 76)) & 7) !== 0)) {
                {
                this.state = 739;
                this.visibilityIndicator();
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public visibilityIndicator(): VisibilityIndicatorContext {
        let localContext = new VisibilityIndicatorContext(this.context, this.state);
        this.enterRule(localContext, 74, KerMLParser.RULE_visibilityIndicator);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 742;
            _la = this.tokenStream.LA(1);
            if(!(((((_la - 76)) & ~0x1F) === 0 && ((1 << (_la - 76)) & 7) !== 0))) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public namespaceMember(): NamespaceMemberContext {
        let localContext = new NamespaceMemberContext(this.context, this.state);
        this.enterRule(localContext, 76, KerMLParser.RULE_namespaceMember);
        try {
            this.state = 746;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 46, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 744;
                this.nonFeatureMember();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 745;
                this.namespaceFeatureMember();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public nonFeatureMember(): NonFeatureMemberContext {
        let localContext = new NonFeatureMemberContext(this.context, this.state);
        this.enterRule(localContext, 78, KerMLParser.RULE_nonFeatureMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 748;
            this.memberPrefix();
            this.state = 749;
            this.memberElement();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public namespaceFeatureMember(): NamespaceFeatureMemberContext {
        let localContext = new NamespaceFeatureMemberContext(this.context, this.state);
        this.enterRule(localContext, 80, KerMLParser.RULE_namespaceFeatureMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 751;
            this.memberPrefix();
            this.state = 752;
            this.featureElement();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public aliasMember(): AliasMemberContext {
        let localContext = new AliasMemberContext(this.context, this.state);
        this.enterRule(localContext, 82, KerMLParser.RULE_aliasMember);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 754;
            this.memberPrefix();
            this.state = 755;
            this.match(KerMLParser.ALIAS);
            this.state = 760;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 135) {
                {
                this.state = 756;
                this.match(KerMLParser.LT);
                this.state = 757;
                this.name();
                this.state = 758;
                this.match(KerMLParser.GT);
                }
            }

            this.state = 763;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 147 || _la === 148) {
                {
                this.state = 762;
                this.name();
                }
            }

            this.state = 765;
            this.match(KerMLParser.FOR);
            this.state = 766;
            this.qualifiedName();
            this.state = 767;
            this.relationshipBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public qualifiedName(): QualifiedNameContext {
        let localContext = new QualifiedNameContext(this.context, this.state);
        this.enterRule(localContext, 84, KerMLParser.RULE_qualifiedName);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 771;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 122) {
                {
                this.state = 769;
                this.match(KerMLParser.DOLLAR);
                this.state = 770;
                this.match(KerMLParser.COLON_COLON);
                }
            }

            this.state = 778;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 50, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 773;
                    this.name();
                    this.state = 774;
                    this.match(KerMLParser.COLON_COLON);
                    }
                    }
                }
                this.state = 780;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 50, this.context);
            }
            this.state = 781;
            this.name();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public importRule(): ImportRuleContext {
        let localContext = new ImportRuleContext(this.context, this.state);
        this.enterRule(localContext, 86, KerMLParser.RULE_importRule);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 783;
            this.visibilityIndicator();
            this.state = 784;
            this.match(KerMLParser.IMPORT);
            this.state = 786;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 4) {
                {
                this.state = 785;
                this.match(KerMLParser.ALL);
                }
            }

            this.state = 788;
            this.importDeclaration();
            this.state = 789;
            this.relationshipBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public importDeclaration(): ImportDeclarationContext {
        let localContext = new ImportDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 88, KerMLParser.RULE_importDeclaration);
        try {
            this.state = 793;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 52, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 791;
                this.membershipImport();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 792;
                this.namespaceImport();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public membershipImport(): MembershipImportContext {
        let localContext = new MembershipImportContext(this.context, this.state);
        this.enterRule(localContext, 90, KerMLParser.RULE_membershipImport);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 795;
            this.qualifiedName();
            this.state = 798;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 112) {
                {
                this.state = 796;
                this.match(KerMLParser.COLON_COLON);
                this.state = 797;
                this.match(KerMLParser.STAR_STAR);
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public namespaceImport(): NamespaceImportContext {
        let localContext = new NamespaceImportContext(this.context, this.state);
        this.enterRule(localContext, 92, KerMLParser.RULE_namespaceImport);
        let _la: number;
        try {
            this.state = 808;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 55, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 800;
                this.qualifiedName();
                this.state = 801;
                this.match(KerMLParser.COLON_COLON);
                this.state = 802;
                this.match(KerMLParser.STAR);
                this.state = 805;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 112) {
                    {
                    this.state = 803;
                    this.match(KerMLParser.COLON_COLON);
                    this.state = 804;
                    this.match(KerMLParser.STAR_STAR);
                    }
                }

                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 807;
                this.filterPackage();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public filterPackage(): FilterPackageContext {
        let localContext = new FilterPackageContext(this.context, this.state);
        this.enterRule(localContext, 94, KerMLParser.RULE_filterPackage);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 810;
            this.filterPackageImportDeclaration();
            this.state = 812;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 811;
                this.filterPackageMember();
                }
                }
                this.state = 814;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 140);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public filterPackageMember(): FilterPackageMemberContext {
        let localContext = new FilterPackageMemberContext(this.context, this.state);
        this.enterRule(localContext, 96, KerMLParser.RULE_filterPackageMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 816;
            this.match(KerMLParser.LBRACK);
            this.state = 817;
            this.ownedExpression(0);
            this.state = 818;
            this.match(KerMLParser.RBRACK);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public memberElement(): MemberElementContext {
        let localContext = new MemberElementContext(this.context, this.state);
        this.enterRule(localContext, 98, KerMLParser.RULE_memberElement);
        try {
            this.state = 822;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 57, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 820;
                this.annotatingElement();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 821;
                this.nonFeatureElement();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public nonFeatureElement(): NonFeatureElementContext {
        let localContext = new NonFeatureElementContext(this.context, this.state);
        this.enterRule(localContext, 100, KerMLParser.RULE_nonFeatureElement);
        try {
            this.state = 850;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 58, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 824;
                this.dependency();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 825;
                this.namespace();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 826;
                this.type_();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 827;
                this.classifier();
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 828;
                this.dataType();
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 829;
                this.class_();
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 830;
                this.structure();
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 831;
                this.metaclass();
                }
                break;
            case 9:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 832;
                this.association();
                }
                break;
            case 10:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 833;
                this.associationStructure();
                }
                break;
            case 11:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 834;
                this.interaction();
                }
                break;
            case 12:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 835;
                this.behavior();
                }
                break;
            case 13:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 836;
                this.function_();
                }
                break;
            case 14:
                this.enterOuterAlt(localContext, 14);
                {
                this.state = 837;
                this.predicate();
                }
                break;
            case 15:
                this.enterOuterAlt(localContext, 15);
                {
                this.state = 838;
                this.multiplicity();
                }
                break;
            case 16:
                this.enterOuterAlt(localContext, 16);
                {
                this.state = 839;
                this.package_();
                }
                break;
            case 17:
                this.enterOuterAlt(localContext, 17);
                {
                this.state = 840;
                this.libraryPackage();
                }
                break;
            case 18:
                this.enterOuterAlt(localContext, 18);
                {
                this.state = 841;
                this.specialization();
                }
                break;
            case 19:
                this.enterOuterAlt(localContext, 19);
                {
                this.state = 842;
                this.conjugation();
                }
                break;
            case 20:
                this.enterOuterAlt(localContext, 20);
                {
                this.state = 843;
                this.subclassification();
                }
                break;
            case 21:
                this.enterOuterAlt(localContext, 21);
                {
                this.state = 844;
                this.disjoining();
                }
                break;
            case 22:
                this.enterOuterAlt(localContext, 22);
                {
                this.state = 845;
                this.featureInverting();
                }
                break;
            case 23:
                this.enterOuterAlt(localContext, 23);
                {
                this.state = 846;
                this.featureTyping();
                }
                break;
            case 24:
                this.enterOuterAlt(localContext, 24);
                {
                this.state = 847;
                this.subsetting();
                }
                break;
            case 25:
                this.enterOuterAlt(localContext, 25);
                {
                this.state = 848;
                this.redefinition();
                }
                break;
            case 26:
                this.enterOuterAlt(localContext, 26);
                {
                this.state = 849;
                this.typeFeaturing();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureElement(): FeatureElementContext {
        let localContext = new FeatureElementContext(this.context, this.state);
        this.enterRule(localContext, 102, KerMLParser.RULE_featureElement);
        try {
            this.state = 862;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 59, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 852;
                this.feature();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 853;
                this.step();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 854;
                this.expression();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 855;
                this.booleanExpression();
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 856;
                this.invariant();
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 857;
                this.connector();
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 858;
                this.bindingConnector();
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 859;
                this.succession();
                }
                break;
            case 9:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 860;
                this.flow();
                }
                break;
            case 10:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 861;
                this.successionFlow();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public type_(): TypeContext {
        let localContext = new TypeContext(this.context, this.state);
        this.enterRule(localContext, 104, KerMLParser.RULE_type);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 864;
            this.typePrefix();
            this.state = 865;
            this.match(KerMLParser.TYPE);
            this.state = 866;
            this.typeDeclaration();
            this.state = 867;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typePrefix(): TypePrefixContext {
        let localContext = new TypePrefixContext(this.context, this.state);
        this.enterRule(localContext, 106, KerMLParser.RULE_typePrefix);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 870;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 2) {
                {
                this.state = 869;
                this.match(KerMLParser.ABSTRACT);
                }
            }

            this.state = 875;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 121) {
                {
                {
                this.state = 872;
                this.prefixMetadataMember();
                }
                }
                this.state = 877;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeDeclaration(): TypeDeclarationContext {
        let localContext = new TypeDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 108, KerMLParser.RULE_typeDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 879;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 4) {
                {
                this.state = 878;
                this.match(KerMLParser.ALL);
                }
            }

            this.state = 882;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                {
                this.state = 881;
                this.identification();
                }
            }

            this.state = 885;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 140) {
                {
                this.state = 884;
                this.ownedMultiplicity();
                }
            }

            this.state = 889;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                this.state = 889;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case KerMLParser.SPECIALIZES:
                case KerMLParser.COLON_GT:
                    {
                    this.state = 887;
                    this.specializationPart();
                    }
                    break;
                case KerMLParser.CONJUGATES:
                case KerMLParser.TILDE:
                    {
                    this.state = 888;
                    this.conjugationPart();
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                this.state = 891;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 18 || _la === 85 || _la === 114 || _la === 146);
            this.state = 896;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (((((_la - 27)) & ~0x1F) === 0 && ((1 << (_la - 27)) & 16777221) !== 0) || _la === 100) {
                {
                {
                this.state = 893;
                this.typeRelationshipPart();
                }
                }
                this.state = 898;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public specializationPart(): SpecializationPartContext {
        let localContext = new SpecializationPartContext(this.context, this.state);
        this.enterRule(localContext, 110, KerMLParser.RULE_specializationPart);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 899;
            _la = this.tokenStream.LA(1);
            if(!(_la === 85 || _la === 114)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 900;
            this.ownedSpecialization();
            this.state = 905;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 901;
                this.match(KerMLParser.COMMA);
                this.state = 902;
                this.ownedSpecialization();
                }
                }
                this.state = 907;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public conjugationPart(): ConjugationPartContext {
        let localContext = new ConjugationPartContext(this.context, this.state);
        this.enterRule(localContext, 112, KerMLParser.RULE_conjugationPart);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 908;
            _la = this.tokenStream.LA(1);
            if(!(_la === 18 || _la === 146)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 909;
            this.ownedConjugation();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeRelationshipPart(): TypeRelationshipPartContext {
        let localContext = new TypeRelationshipPartContext(this.context, this.state);
        this.enterRule(localContext, 114, KerMLParser.RULE_typeRelationshipPart);
        try {
            this.state = 915;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.DISJOINT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 911;
                this.disjoiningPart();
                }
                break;
            case KerMLParser.UNIONS:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 912;
                this.unioningPart();
                }
                break;
            case KerMLParser.INTERSECTS:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 913;
                this.intersectingPart();
                }
                break;
            case KerMLParser.DIFFERENCES:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 914;
                this.differencingPart();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public disjoiningPart(): DisjoiningPartContext {
        let localContext = new DisjoiningPartContext(this.context, this.state);
        this.enterRule(localContext, 116, KerMLParser.RULE_disjoiningPart);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 917;
            this.match(KerMLParser.DISJOINT);
            this.state = 918;
            this.match(KerMLParser.FROM);
            this.state = 919;
            this.ownedDisjoining();
            this.state = 924;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 920;
                this.match(KerMLParser.COMMA);
                this.state = 921;
                this.ownedDisjoining();
                }
                }
                this.state = 926;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public unioningPart(): UnioningPartContext {
        let localContext = new UnioningPartContext(this.context, this.state);
        this.enterRule(localContext, 118, KerMLParser.RULE_unioningPart);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 927;
            this.match(KerMLParser.UNIONS);
            this.state = 928;
            this.unioning();
            this.state = 933;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 929;
                this.match(KerMLParser.COMMA);
                this.state = 930;
                this.unioning();
                }
                }
                this.state = 935;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public intersectingPart(): IntersectingPartContext {
        let localContext = new IntersectingPartContext(this.context, this.state);
        this.enterRule(localContext, 120, KerMLParser.RULE_intersectingPart);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 936;
            this.match(KerMLParser.INTERSECTS);
            this.state = 937;
            this.intersecting();
            this.state = 942;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 938;
                this.match(KerMLParser.COMMA);
                this.state = 939;
                this.intersecting();
                }
                }
                this.state = 944;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public differencingPart(): DifferencingPartContext {
        let localContext = new DifferencingPartContext(this.context, this.state);
        this.enterRule(localContext, 122, KerMLParser.RULE_differencingPart);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 945;
            this.match(KerMLParser.DIFFERENCES);
            this.state = 946;
            this.differencing();
            this.state = 951;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 947;
                this.match(KerMLParser.COMMA);
                this.state = 948;
                this.differencing();
                }
                }
                this.state = 953;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeBody(): TypeBodyContext {
        let localContext = new TypeBodyContext(this.context, this.state);
        this.enterRule(localContext, 124, KerMLParser.RULE_typeBody);
        let _la: number;
        try {
            this.state = 963;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.SEMI:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 954;
                this.match(KerMLParser.SEMI);
                }
                break;
            case KerMLParser.LBRACE:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 955;
                this.match(KerMLParser.LBRACE);
                this.state = 959;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 1996482460) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 4017555755) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 1071120261) !== 0) || ((((_la - 97)) & ~0x1F) === 0 && ((1 << (_la - 97)) & 17957271) !== 0) || ((((_la - 133)) & ~0x1F) === 0 && ((1 << (_la - 133)) & 581829) !== 0)) {
                    {
                    {
                    this.state = 956;
                    this.typeBodyElement();
                    }
                    }
                    this.state = 961;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 962;
                this.match(KerMLParser.RBRACE);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeBodyElement(): TypeBodyElementContext {
        let localContext = new TypeBodyElementContext(this.context, this.state);
        this.enterRule(localContext, 126, KerMLParser.RULE_typeBodyElement);
        try {
            this.state = 969;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 76, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 965;
                this.nonFeatureMember();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 966;
                this.featureMember();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 967;
                this.aliasMember();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 968;
                this.importRule();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public specialization(): SpecializationContext {
        let localContext = new SpecializationContext(this.context, this.state);
        this.enterRule(localContext, 128, KerMLParser.RULE_specialization);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 975;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 84) {
                {
                this.state = 971;
                this.match(KerMLParser.SPECIALIZATION);
                this.state = 973;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 972;
                    this.identification();
                    }
                }

                }
            }

            this.state = 977;
            this.match(KerMLParser.SUBTYPE);
            this.state = 978;
            this.specificType();
            this.state = 979;
            _la = this.tokenStream.LA(1);
            if(!(_la === 85 || _la === 114)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 980;
            this.generalType();
            this.state = 981;
            this.relationshipBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedSpecialization(): OwnedSpecializationContext {
        let localContext = new OwnedSpecializationContext(this.context, this.state);
        this.enterRule(localContext, 130, KerMLParser.RULE_ownedSpecialization);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 983;
            this.generalType();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public specificType(): SpecificTypeContext {
        let localContext = new SpecificTypeContext(this.context, this.state);
        this.enterRule(localContext, 132, KerMLParser.RULE_specificType);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 985;
            this.qualifiedName();
            this.state = 990;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 986;
                this.match(KerMLParser.DOT);
                this.state = 987;
                this.qualifiedName();
                }
                }
                this.state = 992;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public generalType(): GeneralTypeContext {
        let localContext = new GeneralTypeContext(this.context, this.state);
        this.enterRule(localContext, 134, KerMLParser.RULE_generalType);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 993;
            this.qualifiedName();
            this.state = 998;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 80, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 994;
                    this.match(KerMLParser.DOT);
                    this.state = 995;
                    this.qualifiedName();
                    }
                    }
                }
                this.state = 1000;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 80, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public conjugation(): ConjugationContext {
        let localContext = new ConjugationContext(this.context, this.state);
        this.enterRule(localContext, 136, KerMLParser.RULE_conjugation);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1005;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 19) {
                {
                this.state = 1001;
                this.match(KerMLParser.CONJUGATION);
                this.state = 1003;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 1002;
                    this.identification();
                    }
                }

                }
            }

            this.state = 1007;
            this.match(KerMLParser.CONJUGATE);
            this.state = 1008;
            this.qualifiedName();
            this.state = 1013;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1009;
                this.match(KerMLParser.DOT);
                this.state = 1010;
                this.qualifiedName();
                }
                }
                this.state = 1015;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 1016;
            _la = this.tokenStream.LA(1);
            if(!(_la === 18 || _la === 146)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 1017;
            this.qualifiedName();
            this.state = 1022;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1018;
                this.match(KerMLParser.DOT);
                this.state = 1019;
                this.qualifiedName();
                }
                }
                this.state = 1024;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 1025;
            this.relationshipBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedConjugation(): OwnedConjugationContext {
        let localContext = new OwnedConjugationContext(this.context, this.state);
        this.enterRule(localContext, 138, KerMLParser.RULE_ownedConjugation);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1027;
            this.qualifiedName();
            this.state = 1032;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1028;
                this.match(KerMLParser.DOT);
                this.state = 1029;
                this.qualifiedName();
                }
                }
                this.state = 1034;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public disjoining(): DisjoiningContext {
        let localContext = new DisjoiningContext(this.context, this.state);
        this.enterRule(localContext, 140, KerMLParser.RULE_disjoining);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1039;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 28) {
                {
                this.state = 1035;
                this.match(KerMLParser.DISJOINING);
                this.state = 1037;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 1036;
                    this.identification();
                    }
                }

                }
            }

            this.state = 1041;
            this.match(KerMLParser.DISJOINT);
            this.state = 1042;
            this.qualifiedName();
            this.state = 1047;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1043;
                this.match(KerMLParser.DOT);
                this.state = 1044;
                this.qualifiedName();
                }
                }
                this.state = 1049;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 1050;
            this.match(KerMLParser.FROM);
            this.state = 1051;
            this.qualifiedName();
            this.state = 1056;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1052;
                this.match(KerMLParser.DOT);
                this.state = 1053;
                this.qualifiedName();
                }
                }
                this.state = 1058;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 1059;
            this.relationshipBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedDisjoining(): OwnedDisjoiningContext {
        let localContext = new OwnedDisjoiningContext(this.context, this.state);
        this.enterRule(localContext, 142, KerMLParser.RULE_ownedDisjoining);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1061;
            this.qualifiedName();
            this.state = 1066;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1062;
                this.match(KerMLParser.DOT);
                this.state = 1063;
                this.qualifiedName();
                }
                }
                this.state = 1068;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public unioning(): UnioningContext {
        let localContext = new UnioningContext(this.context, this.state);
        this.enterRule(localContext, 144, KerMLParser.RULE_unioning);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1069;
            this.qualifiedName();
            this.state = 1074;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1070;
                this.match(KerMLParser.DOT);
                this.state = 1071;
                this.qualifiedName();
                }
                }
                this.state = 1076;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public intersecting(): IntersectingContext {
        let localContext = new IntersectingContext(this.context, this.state);
        this.enterRule(localContext, 146, KerMLParser.RULE_intersecting);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1077;
            this.qualifiedName();
            this.state = 1082;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1078;
                this.match(KerMLParser.DOT);
                this.state = 1079;
                this.qualifiedName();
                }
                }
                this.state = 1084;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public differencing(): DifferencingContext {
        let localContext = new DifferencingContext(this.context, this.state);
        this.enterRule(localContext, 148, KerMLParser.RULE_differencing);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1085;
            this.qualifiedName();
            this.state = 1090;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1086;
                this.match(KerMLParser.DOT);
                this.state = 1087;
                this.qualifiedName();
                }
                }
                this.state = 1092;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureMember(): FeatureMemberContext {
        let localContext = new FeatureMemberContext(this.context, this.state);
        this.enterRule(localContext, 150, KerMLParser.RULE_featureMember);
        try {
            this.state = 1095;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 94, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1093;
                this.typeFeatureMember();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1094;
                this.ownedFeatureMember();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeFeatureMember(): TypeFeatureMemberContext {
        let localContext = new TypeFeatureMemberContext(this.context, this.state);
        this.enterRule(localContext, 152, KerMLParser.RULE_typeFeatureMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1097;
            this.memberPrefix();
            this.state = 1098;
            this.match(KerMLParser.MEMBER);
            this.state = 1099;
            this.featureElement();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedFeatureMember(): OwnedFeatureMemberContext {
        let localContext = new OwnedFeatureMemberContext(this.context, this.state);
        this.enterRule(localContext, 154, KerMLParser.RULE_ownedFeatureMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1101;
            this.memberPrefix();
            this.state = 1102;
            this.featureElement();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public classifier(): ClassifierContext {
        let localContext = new ClassifierContext(this.context, this.state);
        this.enterRule(localContext, 156, KerMLParser.RULE_classifier);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1104;
            this.typePrefix();
            this.state = 1105;
            this.match(KerMLParser.CLASSIFIER);
            this.state = 1106;
            this.classifierDeclaration();
            this.state = 1107;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public classifierDeclaration(): ClassifierDeclarationContext {
        let localContext = new ClassifierDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 158, KerMLParser.RULE_classifierDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1110;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 4) {
                {
                this.state = 1109;
                this.match(KerMLParser.ALL);
                }
            }

            this.state = 1113;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                {
                this.state = 1112;
                this.identification();
                }
            }

            this.state = 1116;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 140) {
                {
                this.state = 1115;
                this.ownedMultiplicity();
                }
            }

            this.state = 1120;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.SPECIALIZES:
            case KerMLParser.COLON_GT:
                {
                this.state = 1118;
                this.superclassingPart();
                }
                break;
            case KerMLParser.CONJUGATES:
            case KerMLParser.TILDE:
                {
                this.state = 1119;
                this.conjugationPart();
                }
                break;
            case KerMLParser.DIFFERENCES:
            case KerMLParser.DISJOINT:
            case KerMLParser.INTERSECTS:
            case KerMLParser.UNIONS:
            case KerMLParser.SEMI:
            case KerMLParser.LBRACE:
                break;
            default:
                break;
            }
            this.state = 1125;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (((((_la - 27)) & ~0x1F) === 0 && ((1 << (_la - 27)) & 16777221) !== 0) || _la === 100) {
                {
                {
                this.state = 1122;
                this.typeRelationshipPart();
                }
                }
                this.state = 1127;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public superclassingPart(): SuperclassingPartContext {
        let localContext = new SuperclassingPartContext(this.context, this.state);
        this.enterRule(localContext, 160, KerMLParser.RULE_superclassingPart);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1128;
            _la = this.tokenStream.LA(1);
            if(!(_la === 85 || _la === 114)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 1129;
            this.ownedSubclassification();
            this.state = 1134;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 1130;
                this.match(KerMLParser.COMMA);
                this.state = 1131;
                this.ownedSubclassification();
                }
                }
                this.state = 1136;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public subclassification(): SubclassificationContext {
        let localContext = new SubclassificationContext(this.context, this.state);
        this.enterRule(localContext, 162, KerMLParser.RULE_subclassification);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1141;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 84) {
                {
                this.state = 1137;
                this.match(KerMLParser.SPECIALIZATION);
                this.state = 1139;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 1138;
                    this.identification();
                    }
                }

                }
            }

            this.state = 1143;
            this.match(KerMLParser.SUBCLASSIFIER);
            this.state = 1144;
            this.qualifiedName();
            this.state = 1145;
            _la = this.tokenStream.LA(1);
            if(!(_la === 85 || _la === 114)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 1146;
            this.qualifiedName();
            this.state = 1147;
            this.relationshipBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedSubclassification(): OwnedSubclassificationContext {
        let localContext = new OwnedSubclassificationContext(this.context, this.state);
        this.enterRule(localContext, 164, KerMLParser.RULE_ownedSubclassification);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1149;
            this.qualifiedName();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public feature(): FeatureContext {
        let localContext = new FeatureContext(this.context, this.state);
        this.enterRule(localContext, 166, KerMLParser.RULE_feature);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1165;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 106, this.context) ) {
            case 1:
                {
                this.state = 1151;
                this.featurePrefix();
                this.state = 1154;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case KerMLParser.FEATURE:
                    {
                    this.state = 1152;
                    this.match(KerMLParser.FEATURE);
                    }
                    break;
                case KerMLParser.HASH:
                    {
                    this.state = 1153;
                    this.prefixMetadataMember();
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                this.state = 1157;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4456464) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 33595425) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 590017) !== 0) || ((((_la - 133)) & ~0x1F) === 0 && ((1 << (_la - 133)) & 57477) !== 0)) {
                    {
                    this.state = 1156;
                    this.featureDeclaration();
                    }
                }

                }
                break;
            case 2:
                {
                this.state = 1161;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 105, this.context) ) {
                case 1:
                    {
                    this.state = 1159;
                    this.endFeaturePrefix();
                    }
                    break;
                case 2:
                    {
                    this.state = 1160;
                    this.basicFeaturePrefix();
                    }
                    break;
                }
                this.state = 1163;
                this.featureDeclaration();
                }
                break;
            }
            this.state = 1168;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 24 || _la === 113 || _la === 136) {
                {
                this.state = 1167;
                this.valuePart();
                }
            }

            this.state = 1170;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public endFeaturePrefix(): EndFeaturePrefixContext {
        let localContext = new EndFeaturePrefixContext(this.context, this.state);
        this.enterRule(localContext, 168, KerMLParser.RULE_endFeaturePrefix);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1173;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 21) {
                {
                this.state = 1172;
                this.match(KerMLParser.CONST);
                }
            }

            this.state = 1175;
            this.match(KerMLParser.END);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public basicFeaturePrefix(): BasicFeaturePrefixContext {
        let localContext = new BasicFeaturePrefixContext(this.context, this.state);
        this.enterRule(localContext, 170, KerMLParser.RULE_basicFeaturePrefix);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1178;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 48)) & ~0x1F) === 0 && ((1 << (_la - 48)) & 16777219) !== 0)) {
                {
                this.state = 1177;
                this.featureDirection();
                }
            }

            this.state = 1181;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 26) {
                {
                this.state = 1180;
                this.match(KerMLParser.DERIVED);
                }
            }

            this.state = 1184;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 2) {
                {
                this.state = 1183;
                this.match(KerMLParser.ABSTRACT);
                }
            }

            this.state = 1187;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 16 || _la === 74) {
                {
                this.state = 1186;
                _la = this.tokenStream.LA(1);
                if(!(_la === 16 || _la === 74)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                }
            }

            this.state = 1190;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 21 || _la === 101) {
                {
                this.state = 1189;
                _la = this.tokenStream.LA(1);
                if(!(_la === 21 || _la === 101)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featurePrefix(): FeaturePrefixContext {
        let localContext = new FeaturePrefixContext(this.context, this.state);
        this.enterRule(localContext, 172, KerMLParser.RULE_featurePrefix);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1197;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 115, this.context) ) {
            case 1:
                {
                this.state = 1192;
                this.endFeaturePrefix();
                this.state = 1194;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 73728020) !== 0) || ((((_la - 48)) & ~0x1F) === 0 && ((1 << (_la - 48)) & 2240020483) !== 0) || ((((_la - 81)) & ~0x1F) === 0 && ((1 << (_la - 81)) & 26346497) !== 0) || ((((_la - 114)) & ~0x1F) === 0 && ((1 << (_la - 114)) & 69730313) !== 0) || ((((_la - 146)) & ~0x1F) === 0 && ((1 << (_la - 146)) & 7) !== 0)) {
                    {
                    this.state = 1193;
                    this.ownedCrossFeatureMember();
                    }
                }

                }
                break;
            case 2:
                {
                this.state = 1196;
                this.basicFeaturePrefix();
                }
                break;
            }
            this.state = 1202;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 116, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 1199;
                    this.prefixMetadataMember();
                    }
                    }
                }
                this.state = 1204;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 116, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedCrossFeatureMember(): OwnedCrossFeatureMemberContext {
        let localContext = new OwnedCrossFeatureMemberContext(this.context, this.state);
        this.enterRule(localContext, 174, KerMLParser.RULE_ownedCrossFeatureMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1205;
            this.ownedCrossFeature();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedCrossFeature(): OwnedCrossFeatureContext {
        let localContext = new OwnedCrossFeatureContext(this.context, this.state);
        this.enterRule(localContext, 176, KerMLParser.RULE_ownedCrossFeature);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1207;
            this.basicFeaturePrefix();
            this.state = 1208;
            this.featureDeclaration();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureDirection(): FeatureDirectionContext {
        let localContext = new FeatureDirectionContext(this.context, this.state);
        this.enterRule(localContext, 178, KerMLParser.RULE_featureDirection);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1210;
            _la = this.tokenStream.LA(1);
            if(!(((((_la - 48)) & ~0x1F) === 0 && ((1 << (_la - 48)) & 16777219) !== 0))) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureDeclaration(): FeatureDeclarationContext {
        let localContext = new FeatureDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 180, KerMLParser.RULE_featureDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1213;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 4) {
                {
                this.state = 1212;
                this.match(KerMLParser.ALL);
                }
            }

            this.state = 1222;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.LT:
            case KerMLParser.IDENTIFIER:
            case KerMLParser.STRING:
                {
                this.state = 1215;
                this.featureIdentification();
                this.state = 1218;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case KerMLParser.CROSSES:
                case KerMLParser.NONUNIQUE:
                case KerMLParser.ORDERED:
                case KerMLParser.REDEFINES:
                case KerMLParser.REFERENCES:
                case KerMLParser.SUBSETS:
                case KerMLParser.TYPED:
                case KerMLParser.COLON_COLON_GT:
                case KerMLParser.COLON_GT_GT:
                case KerMLParser.COLON_GT:
                case KerMLParser.FAT_ARROW:
                case KerMLParser.COLON:
                case KerMLParser.LBRACK:
                    {
                    this.state = 1216;
                    this.featureSpecializationPart();
                    }
                    break;
                case KerMLParser.CONJUGATES:
                case KerMLParser.TILDE:
                    {
                    this.state = 1217;
                    this.conjugationPart();
                    }
                    break;
                case KerMLParser.BINDING:
                case KerMLParser.BOOL:
                case KerMLParser.CHAINS:
                case KerMLParser.CONNECTOR:
                case KerMLParser.DEFAULT:
                case KerMLParser.DIFFERENCES:
                case KerMLParser.DISJOINT:
                case KerMLParser.EXPR:
                case KerMLParser.FEATURE:
                case KerMLParser.FEATURED:
                case KerMLParser.FIRST:
                case KerMLParser.FLOW:
                case KerMLParser.FROM:
                case KerMLParser.INTERSECTS:
                case KerMLParser.INV:
                case KerMLParser.INVERSE:
                case KerMLParser.OF:
                case KerMLParser.STEP:
                case KerMLParser.SUCCESSION:
                case KerMLParser.UNIONS:
                case KerMLParser.COLON_EQ:
                case KerMLParser.HASH:
                case KerMLParser.LPAREN:
                case KerMLParser.SEMI:
                case KerMLParser.EQ:
                case KerMLParser.LBRACE:
                    break;
                default:
                    break;
                }
                }
                break;
            case KerMLParser.CROSSES:
            case KerMLParser.NONUNIQUE:
            case KerMLParser.ORDERED:
            case KerMLParser.REDEFINES:
            case KerMLParser.REFERENCES:
            case KerMLParser.SUBSETS:
            case KerMLParser.TYPED:
            case KerMLParser.COLON_COLON_GT:
            case KerMLParser.COLON_GT_GT:
            case KerMLParser.COLON_GT:
            case KerMLParser.FAT_ARROW:
            case KerMLParser.COLON:
            case KerMLParser.LBRACK:
                {
                this.state = 1220;
                this.featureSpecializationPart();
                }
                break;
            case KerMLParser.CONJUGATES:
            case KerMLParser.TILDE:
                {
                this.state = 1221;
                this.conjugationPart();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 1227;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 671092736) !== 0) || ((((_la - 36)) & ~0x1F) === 0 && ((1 << (_la - 36)) & 163841) !== 0) || _la === 100) {
                {
                {
                this.state = 1224;
                this.featureRelationshipPart();
                }
                }
                this.state = 1229;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureIdentification(): FeatureIdentificationContext {
        let localContext = new FeatureIdentificationContext(this.context, this.state);
        this.enterRule(localContext, 182, KerMLParser.RULE_featureIdentification);
        let _la: number;
        try {
            this.state = 1237;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.LT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1230;
                this.match(KerMLParser.LT);
                this.state = 1231;
                this.name();
                this.state = 1232;
                this.match(KerMLParser.GT);
                this.state = 1234;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 147 || _la === 148) {
                    {
                    this.state = 1233;
                    this.name();
                    }
                }

                }
                break;
            case KerMLParser.IDENTIFIER:
            case KerMLParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1236;
                this.name();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureRelationshipPart(): FeatureRelationshipPartContext {
        let localContext = new FeatureRelationshipPartContext(this.context, this.state);
        this.enterRule(localContext, 184, KerMLParser.RULE_featureRelationshipPart);
        try {
            this.state = 1243;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.DIFFERENCES:
            case KerMLParser.DISJOINT:
            case KerMLParser.INTERSECTS:
            case KerMLParser.UNIONS:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1239;
                this.typeRelationshipPart();
                }
                break;
            case KerMLParser.CHAINS:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1240;
                this.chainingPart();
                }
                break;
            case KerMLParser.INVERSE:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1241;
                this.invertingPart();
                }
                break;
            case KerMLParser.FEATURED:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1242;
                this.typeFeaturingPart();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public chainingPart(): ChainingPartContext {
        let localContext = new ChainingPartContext(this.context, this.state);
        this.enterRule(localContext, 186, KerMLParser.RULE_chainingPart);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1245;
            this.match(KerMLParser.CHAINS);
            this.state = 1246;
            this.qualifiedName();
            this.state = 1251;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1247;
                this.match(KerMLParser.DOT);
                this.state = 1248;
                this.qualifiedName();
                }
                }
                this.state = 1253;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public invertingPart(): InvertingPartContext {
        let localContext = new InvertingPartContext(this.context, this.state);
        this.enterRule(localContext, 188, KerMLParser.RULE_invertingPart);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1254;
            this.match(KerMLParser.INVERSE);
            this.state = 1255;
            this.match(KerMLParser.OF);
            this.state = 1256;
            this.ownedFeatureInverting();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeFeaturingPart(): TypeFeaturingPartContext {
        let localContext = new TypeFeaturingPartContext(this.context, this.state);
        this.enterRule(localContext, 190, KerMLParser.RULE_typeFeaturingPart);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1258;
            this.match(KerMLParser.FEATURED);
            this.state = 1259;
            this.match(KerMLParser.BY);
            this.state = 1260;
            this.ownedTypeFeaturing();
            this.state = 1265;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 1261;
                this.match(KerMLParser.COMMA);
                this.state = 1262;
                this.ownedTypeFeaturing();
                }
                }
                this.state = 1267;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureSpecializationPart(): FeatureSpecializationPartContext {
        let localContext = new FeatureSpecializationPartContext(this.context, this.state);
        this.enterRule(localContext, 192, KerMLParser.RULE_featureSpecializationPart);
        let _la: number;
        try {
            let alternative: number;
            this.state = 1289;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.CROSSES:
            case KerMLParser.REDEFINES:
            case KerMLParser.REFERENCES:
            case KerMLParser.SUBSETS:
            case KerMLParser.TYPED:
            case KerMLParser.COLON_COLON_GT:
            case KerMLParser.COLON_GT_GT:
            case KerMLParser.COLON_GT:
            case KerMLParser.FAT_ARROW:
            case KerMLParser.COLON:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1269;
                this.errorHandler.sync(this);
                alternative = 1;
                do {
                    switch (alternative) {
                    case 1:
                        {
                        {
                        this.state = 1268;
                        this.featureSpecialization();
                        }
                        }
                        break;
                    default:
                        throw new antlr.NoViableAltException(this);
                    }
                    this.state = 1271;
                    this.errorHandler.sync(this);
                    alternative = this.interpreter.adaptivePredict(this.tokenStream, 126, this.context);
                } while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER);
                this.state = 1274;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 66 || _la === 71 || _la === 140) {
                    {
                    this.state = 1273;
                    this.multiplicityPart();
                    }
                }

                this.state = 1279;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 22 || ((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 101191685) !== 0) || ((((_la - 114)) & ~0x1F) === 0 && ((1 << (_la - 114)) & 524297) !== 0)) {
                    {
                    {
                    this.state = 1276;
                    this.featureSpecialization();
                    }
                    }
                    this.state = 1281;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
                break;
            case KerMLParser.NONUNIQUE:
            case KerMLParser.ORDERED:
            case KerMLParser.LBRACK:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1282;
                this.multiplicityPart();
                this.state = 1286;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 22 || ((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 101191685) !== 0) || ((((_la - 114)) & ~0x1F) === 0 && ((1 << (_la - 114)) & 524297) !== 0)) {
                    {
                    {
                    this.state = 1283;
                    this.featureSpecialization();
                    }
                    }
                    this.state = 1288;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public multiplicityPart(): MultiplicityPartContext {
        let localContext = new MultiplicityPartContext(this.context, this.state);
        this.enterRule(localContext, 194, KerMLParser.RULE_multiplicityPart);
        let _la: number;
        try {
            this.state = 1312;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.LBRACK:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1291;
                this.ownedMultiplicity();
                this.state = 1300;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case KerMLParser.ORDERED:
                    {
                    this.state = 1292;
                    this.match(KerMLParser.ORDERED);
                    this.state = 1294;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 66) {
                        {
                        this.state = 1293;
                        this.match(KerMLParser.NONUNIQUE);
                        }
                    }

                    }
                    break;
                case KerMLParser.NONUNIQUE:
                    {
                    this.state = 1296;
                    this.match(KerMLParser.NONUNIQUE);
                    this.state = 1298;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 71) {
                        {
                        this.state = 1297;
                        this.match(KerMLParser.ORDERED);
                        }
                    }

                    }
                    break;
                case KerMLParser.BINDING:
                case KerMLParser.BOOL:
                case KerMLParser.CHAINS:
                case KerMLParser.CONNECTOR:
                case KerMLParser.CROSSES:
                case KerMLParser.DEFAULT:
                case KerMLParser.DIFFERENCES:
                case KerMLParser.DISJOINT:
                case KerMLParser.EXPR:
                case KerMLParser.FEATURE:
                case KerMLParser.FEATURED:
                case KerMLParser.FIRST:
                case KerMLParser.FLOW:
                case KerMLParser.FROM:
                case KerMLParser.INTERSECTS:
                case KerMLParser.INV:
                case KerMLParser.INVERSE:
                case KerMLParser.OF:
                case KerMLParser.REDEFINES:
                case KerMLParser.REFERENCES:
                case KerMLParser.STEP:
                case KerMLParser.SUBSETS:
                case KerMLParser.SUCCESSION:
                case KerMLParser.TYPED:
                case KerMLParser.UNIONS:
                case KerMLParser.COLON_COLON_GT:
                case KerMLParser.COLON_GT_GT:
                case KerMLParser.COLON_EQ:
                case KerMLParser.COLON_GT:
                case KerMLParser.FAT_ARROW:
                case KerMLParser.HASH:
                case KerMLParser.LPAREN:
                case KerMLParser.COLON:
                case KerMLParser.SEMI:
                case KerMLParser.EQ:
                case KerMLParser.LBRACE:
                    break;
                default:
                    break;
                }
                }
                break;
            case KerMLParser.NONUNIQUE:
            case KerMLParser.ORDERED:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1310;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case KerMLParser.ORDERED:
                    {
                    this.state = 1302;
                    this.match(KerMLParser.ORDERED);
                    this.state = 1304;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 66) {
                        {
                        this.state = 1303;
                        this.match(KerMLParser.NONUNIQUE);
                        }
                    }

                    }
                    break;
                case KerMLParser.NONUNIQUE:
                    {
                    this.state = 1306;
                    this.match(KerMLParser.NONUNIQUE);
                    this.state = 1308;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 71) {
                        {
                        this.state = 1307;
                        this.match(KerMLParser.ORDERED);
                        }
                    }

                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureSpecialization(): FeatureSpecializationContext {
        let localContext = new FeatureSpecializationContext(this.context, this.state);
        this.enterRule(localContext, 196, KerMLParser.RULE_featureSpecialization);
        try {
            this.state = 1319;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.TYPED:
            case KerMLParser.COLON:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1314;
                this.typings();
                }
                break;
            case KerMLParser.SUBSETS:
            case KerMLParser.COLON_GT:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1315;
                this.subsettings();
                }
                break;
            case KerMLParser.REFERENCES:
            case KerMLParser.COLON_COLON_GT:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1316;
                this.references();
                }
                break;
            case KerMLParser.CROSSES:
            case KerMLParser.FAT_ARROW:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1317;
                this.crosses();
                }
                break;
            case KerMLParser.REDEFINES:
            case KerMLParser.COLON_GT_GT:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 1318;
                this.redefinitions();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typings(): TypingsContext {
        let localContext = new TypingsContext(this.context, this.state);
        this.enterRule(localContext, 198, KerMLParser.RULE_typings);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1321;
            this.typedBy();
            this.state = 1326;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 1322;
                this.match(KerMLParser.COMMA);
                this.state = 1323;
                this.ownedFeatureTyping();
                }
                }
                this.state = 1328;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typedBy(): TypedByContext {
        let localContext = new TypedByContext(this.context, this.state);
        this.enterRule(localContext, 200, KerMLParser.RULE_typedBy);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1332;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.COLON:
                {
                this.state = 1329;
                this.match(KerMLParser.COLON);
                }
                break;
            case KerMLParser.TYPED:
                {
                this.state = 1330;
                this.match(KerMLParser.TYPED);
                this.state = 1331;
                this.match(KerMLParser.BY);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 1334;
            this.ownedFeatureTyping();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public subsettings(): SubsettingsContext {
        let localContext = new SubsettingsContext(this.context, this.state);
        this.enterRule(localContext, 202, KerMLParser.RULE_subsettings);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1336;
            this.subsets();
            this.state = 1341;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 1337;
                this.match(KerMLParser.COMMA);
                this.state = 1338;
                this.ownedSubsetting();
                }
                }
                this.state = 1343;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public subsets(): SubsetsContext {
        let localContext = new SubsetsContext(this.context, this.state);
        this.enterRule(localContext, 204, KerMLParser.RULE_subsets);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1344;
            _la = this.tokenStream.LA(1);
            if(!(_la === 91 || _la === 114)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 1345;
            this.ownedSubsetting();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public references(): ReferencesContext {
        let localContext = new ReferencesContext(this.context, this.state);
        this.enterRule(localContext, 206, KerMLParser.RULE_references);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1347;
            _la = this.tokenStream.LA(1);
            if(!(_la === 81 || _la === 104)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 1348;
            this.ownedReferenceSubsetting();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public crosses(): CrossesContext {
        let localContext = new CrossesContext(this.context, this.state);
        this.enterRule(localContext, 208, KerMLParser.RULE_crosses);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1350;
            _la = this.tokenStream.LA(1);
            if(!(_la === 22 || _la === 117)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 1351;
            this.ownedCrossSubsetting();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public redefinitions(): RedefinitionsContext {
        let localContext = new RedefinitionsContext(this.context, this.state);
        this.enterRule(localContext, 210, KerMLParser.RULE_redefinitions);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1353;
            this.redefines();
            this.state = 1358;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 1354;
                this.match(KerMLParser.COMMA);
                this.state = 1355;
                this.ownedRedefinition();
                }
                }
                this.state = 1360;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public redefines(): RedefinesContext {
        let localContext = new RedefinesContext(this.context, this.state);
        this.enterRule(localContext, 212, KerMLParser.RULE_redefines);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1361;
            _la = this.tokenStream.LA(1);
            if(!(_la === 79 || _la === 105)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 1362;
            this.ownedRedefinition();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureTyping(): FeatureTypingContext {
        let localContext = new FeatureTypingContext(this.context, this.state);
        this.enterRule(localContext, 214, KerMLParser.RULE_featureTyping);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1368;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 84) {
                {
                this.state = 1364;
                this.match(KerMLParser.SPECIALIZATION);
                this.state = 1366;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 1365;
                    this.identification();
                    }
                }

                }
            }

            this.state = 1370;
            this.match(KerMLParser.TYPING);
            this.state = 1371;
            this.qualifiedName();
            this.state = 1375;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.COLON:
                {
                this.state = 1372;
                this.match(KerMLParser.COLON);
                }
                break;
            case KerMLParser.TYPED:
                {
                this.state = 1373;
                this.match(KerMLParser.TYPED);
                this.state = 1374;
                this.match(KerMLParser.BY);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 1377;
            this.generalType();
            this.state = 1378;
            this.relationshipBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedFeatureTyping(): OwnedFeatureTypingContext {
        let localContext = new OwnedFeatureTypingContext(this.context, this.state);
        this.enterRule(localContext, 216, KerMLParser.RULE_ownedFeatureTyping);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1380;
            this.generalType();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public subsetting(): SubsettingContext {
        let localContext = new SubsettingContext(this.context, this.state);
        this.enterRule(localContext, 218, KerMLParser.RULE_subsetting);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1386;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 84) {
                {
                this.state = 1382;
                this.match(KerMLParser.SPECIALIZATION);
                this.state = 1384;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 1383;
                    this.identification();
                    }
                }

                }
            }

            this.state = 1388;
            this.match(KerMLParser.SUBSET);
            this.state = 1389;
            this.specificType();
            this.state = 1390;
            _la = this.tokenStream.LA(1);
            if(!(_la === 91 || _la === 114)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 1391;
            this.generalType();
            this.state = 1392;
            this.relationshipBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedSubsetting(): OwnedSubsettingContext {
        let localContext = new OwnedSubsettingContext(this.context, this.state);
        this.enterRule(localContext, 220, KerMLParser.RULE_ownedSubsetting);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1394;
            this.generalType();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedReferenceSubsetting(): OwnedReferenceSubsettingContext {
        let localContext = new OwnedReferenceSubsettingContext(this.context, this.state);
        this.enterRule(localContext, 222, KerMLParser.RULE_ownedReferenceSubsetting);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1396;
            this.generalType();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedCrossSubsetting(): OwnedCrossSubsettingContext {
        let localContext = new OwnedCrossSubsettingContext(this.context, this.state);
        this.enterRule(localContext, 224, KerMLParser.RULE_ownedCrossSubsetting);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1398;
            this.generalType();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public redefinition(): RedefinitionContext {
        let localContext = new RedefinitionContext(this.context, this.state);
        this.enterRule(localContext, 226, KerMLParser.RULE_redefinition);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1404;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 84) {
                {
                this.state = 1400;
                this.match(KerMLParser.SPECIALIZATION);
                this.state = 1402;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 1401;
                    this.identification();
                    }
                }

                }
            }

            this.state = 1406;
            this.match(KerMLParser.REDEFINITION);
            this.state = 1407;
            this.specificType();
            this.state = 1408;
            _la = this.tokenStream.LA(1);
            if(!(_la === 79 || _la === 105)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 1409;
            this.generalType();
            this.state = 1410;
            this.relationshipBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedRedefinition(): OwnedRedefinitionContext {
        let localContext = new OwnedRedefinitionContext(this.context, this.state);
        this.enterRule(localContext, 228, KerMLParser.RULE_ownedRedefinition);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1412;
            this.generalType();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureChain(): FeatureChainContext {
        let localContext = new FeatureChainContext(this.context, this.state);
        this.enterRule(localContext, 230, KerMLParser.RULE_featureChain);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1414;
            this.ownedFeatureChaining();
            this.state = 1417;
            this.errorHandler.sync(this);
            alternative = 1;
            do {
                switch (alternative) {
                case 1:
                    {
                    {
                    this.state = 1415;
                    this.match(KerMLParser.DOT);
                    this.state = 1416;
                    this.ownedFeatureChaining();
                    }
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                this.state = 1419;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 150, this.context);
            } while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedFeatureChaining(): OwnedFeatureChainingContext {
        let localContext = new OwnedFeatureChainingContext(this.context, this.state);
        this.enterRule(localContext, 232, KerMLParser.RULE_ownedFeatureChaining);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1421;
            this.qualifiedName();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureInverting(): FeatureInvertingContext {
        let localContext = new FeatureInvertingContext(this.context, this.state);
        this.enterRule(localContext, 234, KerMLParser.RULE_featureInverting);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1427;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 54) {
                {
                this.state = 1423;
                this.match(KerMLParser.INVERTING);
                this.state = 1425;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 1424;
                    this.identification();
                    }
                }

                }
            }

            this.state = 1429;
            this.match(KerMLParser.INVERSE);
            this.state = 1430;
            this.qualifiedName();
            this.state = 1435;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1431;
                this.match(KerMLParser.DOT);
                this.state = 1432;
                this.qualifiedName();
                }
                }
                this.state = 1437;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 1438;
            this.match(KerMLParser.OF);
            this.state = 1439;
            this.qualifiedName();
            this.state = 1444;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1440;
                this.match(KerMLParser.DOT);
                this.state = 1441;
                this.qualifiedName();
                }
                }
                this.state = 1446;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 1447;
            this.relationshipBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedFeatureInverting(): OwnedFeatureInvertingContext {
        let localContext = new OwnedFeatureInvertingContext(this.context, this.state);
        this.enterRule(localContext, 236, KerMLParser.RULE_ownedFeatureInverting);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1449;
            this.qualifiedName();
            this.state = 1454;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 131) {
                {
                {
                this.state = 1450;
                this.match(KerMLParser.DOT);
                this.state = 1451;
                this.qualifiedName();
                }
                }
                this.state = 1456;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeFeaturing(): TypeFeaturingContext {
        let localContext = new TypeFeaturingContext(this.context, this.state);
        this.enterRule(localContext, 238, KerMLParser.RULE_typeFeaturing);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1457;
            this.match(KerMLParser.FEATURING);
            this.state = 1462;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 157, this.context) ) {
            case 1:
                {
                this.state = 1459;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 1458;
                    this.identification();
                    }
                }

                this.state = 1461;
                this.match(KerMLParser.OF);
                }
                break;
            }
            this.state = 1464;
            this.qualifiedName();
            this.state = 1465;
            this.match(KerMLParser.BY);
            this.state = 1466;
            this.qualifiedName();
            this.state = 1467;
            this.relationshipBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedTypeFeaturing(): OwnedTypeFeaturingContext {
        let localContext = new OwnedTypeFeaturingContext(this.context, this.state);
        this.enterRule(localContext, 240, KerMLParser.RULE_ownedTypeFeaturing);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1469;
            this.qualifiedName();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public dataType(): DataTypeContext {
        let localContext = new DataTypeContext(this.context, this.state);
        this.enterRule(localContext, 242, KerMLParser.RULE_dataType);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1471;
            this.typePrefix();
            this.state = 1472;
            this.match(KerMLParser.DATATYPE);
            this.state = 1473;
            this.classifierDeclaration();
            this.state = 1474;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public class_(): ClassContext {
        let localContext = new ClassContext(this.context, this.state);
        this.enterRule(localContext, 244, KerMLParser.RULE_class);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1476;
            this.typePrefix();
            this.state = 1477;
            this.match(KerMLParser.CLASS);
            this.state = 1478;
            this.classifierDeclaration();
            this.state = 1479;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public structure(): StructureContext {
        let localContext = new StructureContext(this.context, this.state);
        this.enterRule(localContext, 246, KerMLParser.RULE_structure);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1481;
            this.typePrefix();
            this.state = 1482;
            this.match(KerMLParser.STRUCT);
            this.state = 1483;
            this.classifierDeclaration();
            this.state = 1484;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public association(): AssociationContext {
        let localContext = new AssociationContext(this.context, this.state);
        this.enterRule(localContext, 248, KerMLParser.RULE_association);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1486;
            this.typePrefix();
            this.state = 1487;
            this.match(KerMLParser.ASSOC);
            this.state = 1488;
            this.classifierDeclaration();
            this.state = 1489;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public associationStructure(): AssociationStructureContext {
        let localContext = new AssociationStructureContext(this.context, this.state);
        this.enterRule(localContext, 250, KerMLParser.RULE_associationStructure);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1491;
            this.typePrefix();
            this.state = 1492;
            this.match(KerMLParser.ASSOC);
            this.state = 1493;
            this.match(KerMLParser.STRUCT);
            this.state = 1494;
            this.classifierDeclaration();
            this.state = 1495;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public connector(): ConnectorContext {
        let localContext = new ConnectorContext(this.context, this.state);
        this.enterRule(localContext, 252, KerMLParser.RULE_connector);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1497;
            this.featurePrefix();
            this.state = 1498;
            this.match(KerMLParser.CONNECTOR);
            this.state = 1506;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 160, this.context) ) {
            case 1:
                {
                this.state = 1500;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4456464) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 33595425) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 590017) !== 0) || ((((_la - 133)) & ~0x1F) === 0 && ((1 << (_la - 133)) & 57477) !== 0)) {
                    {
                    this.state = 1499;
                    this.featureDeclaration();
                    }
                }

                this.state = 1503;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 24 || _la === 113 || _la === 136) {
                    {
                    this.state = 1502;
                    this.valuePart();
                    }
                }

                }
                break;
            case 2:
                {
                this.state = 1505;
                this.connectorDeclaration();
                }
                break;
            }
            this.state = 1508;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public connectorDeclaration(): ConnectorDeclarationContext {
        let localContext = new ConnectorDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 254, KerMLParser.RULE_connectorDeclaration);
        try {
            this.state = 1512;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 161, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1510;
                this.binaryConnectorDeclaration();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1511;
                this.naryConnectorDeclaration();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public binaryConnectorDeclaration(): BinaryConnectorDeclarationContext {
        let localContext = new BinaryConnectorDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 256, KerMLParser.RULE_binaryConnectorDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1522;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 164, this.context) ) {
            case 1:
                {
                this.state = 1515;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4456464) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 33595425) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 590017) !== 0) || ((((_la - 133)) & ~0x1F) === 0 && ((1 << (_la - 133)) & 57477) !== 0)) {
                    {
                    this.state = 1514;
                    this.featureDeclaration();
                    }
                }

                this.state = 1517;
                this.match(KerMLParser.FROM);
                }
                break;
            case 2:
                {
                this.state = 1518;
                this.match(KerMLParser.ALL);
                this.state = 1520;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 42) {
                    {
                    this.state = 1519;
                    this.match(KerMLParser.FROM);
                    }
                }

                }
                break;
            }
            this.state = 1524;
            this.connectorEndMember();
            this.state = 1525;
            this.match(KerMLParser.TO);
            this.state = 1526;
            this.connectorEndMember();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public naryConnectorDeclaration(): NaryConnectorDeclarationContext {
        let localContext = new NaryConnectorDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 258, KerMLParser.RULE_naryConnectorDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1529;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4456464) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 33595425) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 590017) !== 0) || ((((_la - 133)) & ~0x1F) === 0 && ((1 << (_la - 133)) & 57477) !== 0)) {
                {
                this.state = 1528;
                this.featureDeclaration();
                }
            }

            this.state = 1531;
            this.match(KerMLParser.LPAREN);
            this.state = 1532;
            this.connectorEndMember();
            this.state = 1533;
            this.match(KerMLParser.COMMA);
            this.state = 1534;
            this.connectorEndMember();
            this.state = 1539;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 129) {
                {
                {
                this.state = 1535;
                this.match(KerMLParser.COMMA);
                this.state = 1536;
                this.connectorEndMember();
                }
                }
                this.state = 1541;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 1542;
            this.match(KerMLParser.RPAREN);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public connectorEndMember(): ConnectorEndMemberContext {
        let localContext = new ConnectorEndMemberContext(this.context, this.state);
        this.enterRule(localContext, 260, KerMLParser.RULE_connectorEndMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1544;
            this.connectorEnd();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public connectorEnd(): ConnectorEndContext {
        let localContext = new ConnectorEndContext(this.context, this.state);
        this.enterRule(localContext, 262, KerMLParser.RULE_connectorEnd);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1547;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 140) {
                {
                this.state = 1546;
                this.ownedCrossMultiplicityMember();
                }
            }

            this.state = 1552;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 168, this.context) ) {
            case 1:
                {
                this.state = 1549;
                this.name();
                this.state = 1550;
                _la = this.tokenStream.LA(1);
                if(!(_la === 81 || _la === 104)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                }
                break;
            }
            this.state = 1554;
            this.ownedReferenceSubsetting();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedCrossMultiplicityMember(): OwnedCrossMultiplicityMemberContext {
        let localContext = new OwnedCrossMultiplicityMemberContext(this.context, this.state);
        this.enterRule(localContext, 264, KerMLParser.RULE_ownedCrossMultiplicityMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1556;
            this.ownedCrossMultiplicity();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedCrossMultiplicity(): OwnedCrossMultiplicityContext {
        let localContext = new OwnedCrossMultiplicityContext(this.context, this.state);
        this.enterRule(localContext, 266, KerMLParser.RULE_ownedCrossMultiplicity);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1558;
            this.ownedMultiplicity();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public bindingConnector(): BindingConnectorContext {
        let localContext = new BindingConnectorContext(this.context, this.state);
        this.enterRule(localContext, 268, KerMLParser.RULE_bindingConnector);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1560;
            this.featurePrefix();
            this.state = 1561;
            this.match(KerMLParser.BINDING);
            this.state = 1562;
            this.bindingConnectorDeclaration();
            this.state = 1563;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public bindingConnectorDeclaration(): BindingConnectorDeclarationContext {
        let localContext = new BindingConnectorDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 270, KerMLParser.RULE_bindingConnectorDeclaration);
        let _la: number;
        try {
            this.state = 1585;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 173, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1565;
                this.featureDeclaration();
                this.state = 1571;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 69) {
                    {
                    this.state = 1566;
                    this.match(KerMLParser.OF);
                    this.state = 1567;
                    this.connectorEndMember();
                    this.state = 1568;
                    this.match(KerMLParser.EQ);
                    this.state = 1569;
                    this.connectorEndMember();
                    }
                }

                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1574;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 4) {
                    {
                    this.state = 1573;
                    this.match(KerMLParser.ALL);
                    }
                }

                this.state = 1583;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 69 || ((((_la - 122)) & ~0x1F) === 0 && ((1 << (_la - 122)) & 100925441) !== 0)) {
                    {
                    this.state = 1577;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 69) {
                        {
                        this.state = 1576;
                        this.match(KerMLParser.OF);
                        }
                    }

                    this.state = 1579;
                    this.connectorEndMember();
                    this.state = 1580;
                    this.match(KerMLParser.EQ);
                    this.state = 1581;
                    this.connectorEndMember();
                    }
                }

                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public succession(): SuccessionContext {
        let localContext = new SuccessionContext(this.context, this.state);
        this.enterRule(localContext, 272, KerMLParser.RULE_succession);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1587;
            this.featurePrefix();
            this.state = 1588;
            this.match(KerMLParser.SUCCESSION);
            this.state = 1589;
            this.successionDeclaration();
            this.state = 1590;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public successionDeclaration(): SuccessionDeclarationContext {
        let localContext = new SuccessionDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 274, KerMLParser.RULE_successionDeclaration);
        let _la: number;
        try {
            this.state = 1612;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 178, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1592;
                this.featureDeclaration();
                this.state = 1598;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 39) {
                    {
                    this.state = 1593;
                    this.match(KerMLParser.FIRST);
                    this.state = 1594;
                    this.connectorEndMember();
                    this.state = 1595;
                    this.match(KerMLParser.THEN);
                    this.state = 1596;
                    this.connectorEndMember();
                    }
                }

                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1601;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 4) {
                    {
                    this.state = 1600;
                    this.match(KerMLParser.ALL);
                    }
                }

                this.state = 1610;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 39 || ((((_la - 122)) & ~0x1F) === 0 && ((1 << (_la - 122)) & 100925441) !== 0)) {
                    {
                    this.state = 1604;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 39) {
                        {
                        this.state = 1603;
                        this.match(KerMLParser.FIRST);
                        }
                    }

                    this.state = 1606;
                    this.connectorEndMember();
                    this.state = 1607;
                    this.match(KerMLParser.THEN);
                    this.state = 1608;
                    this.connectorEndMember();
                    }
                }

                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public behavior(): BehaviorContext {
        let localContext = new BehaviorContext(this.context, this.state);
        this.enterRule(localContext, 276, KerMLParser.RULE_behavior);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1614;
            this.typePrefix();
            this.state = 1615;
            this.match(KerMLParser.BEHAVIOR);
            this.state = 1616;
            this.classifierDeclaration();
            this.state = 1617;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public step(): StepContext {
        let localContext = new StepContext(this.context, this.state);
        this.enterRule(localContext, 278, KerMLParser.RULE_step);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1619;
            this.featurePrefix();
            this.state = 1620;
            this.match(KerMLParser.STEP);
            this.state = 1621;
            this.featureDeclaration();
            this.state = 1623;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 24 || _la === 113 || _la === 136) {
                {
                this.state = 1622;
                this.valuePart();
                }
            }

            this.state = 1625;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public function_(): FunctionContext {
        let localContext = new FunctionContext(this.context, this.state);
        this.enterRule(localContext, 280, KerMLParser.RULE_function);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1627;
            this.typePrefix();
            this.state = 1628;
            this.match(KerMLParser.FUNCTION);
            this.state = 1629;
            this.classifierDeclaration();
            this.state = 1630;
            this.functionBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public functionBody(): FunctionBodyContext {
        let localContext = new FunctionBodyContext(this.context, this.state);
        this.enterRule(localContext, 282, KerMLParser.RULE_functionBody);
        try {
            this.state = 1637;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.SEMI:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1632;
                this.match(KerMLParser.SEMI);
                }
                break;
            case KerMLParser.LBRACE:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1633;
                this.match(KerMLParser.LBRACE);
                this.state = 1634;
                this.functionBodyPart();
                this.state = 1635;
                this.match(KerMLParser.RBRACE);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public functionBodyPart(): FunctionBodyPartContext {
        let localContext = new FunctionBodyPartContext(this.context, this.state);
        this.enterRule(localContext, 284, KerMLParser.RULE_functionBodyPart);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1643;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 182, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    this.state = 1641;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 181, this.context) ) {
                    case 1:
                        {
                        this.state = 1639;
                        this.typeBodyElement();
                        }
                        break;
                    case 2:
                        {
                        this.state = 1640;
                        this.returnFeatureMember();
                        }
                        break;
                    }
                    }
                }
                this.state = 1645;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 182, this.context);
            }
            this.state = 1647;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 4 || _la === 6 || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 2149583873) !== 0) || ((((_la - 67)) & ~0x1F) === 0 && ((1 << (_la - 67)) & 536874499) !== 0) || ((((_la - 122)) & ~0x1F) === 0 && ((1 << (_la - 122)) & 2132935017) !== 0)) {
                {
                this.state = 1646;
                this.resultExpressionMember();
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public returnFeatureMember(): ReturnFeatureMemberContext {
        let localContext = new ReturnFeatureMemberContext(this.context, this.state);
        this.enterRule(localContext, 286, KerMLParser.RULE_returnFeatureMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1649;
            this.memberPrefix();
            this.state = 1650;
            this.match(KerMLParser.RETURN);
            this.state = 1651;
            this.featureElement();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public resultExpressionMember(): ResultExpressionMemberContext {
        let localContext = new ResultExpressionMemberContext(this.context, this.state);
        this.enterRule(localContext, 288, KerMLParser.RULE_resultExpressionMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1653;
            this.memberPrefix();
            this.state = 1654;
            this.ownedExpression(0);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public expression(): ExpressionContext {
        let localContext = new ExpressionContext(this.context, this.state);
        this.enterRule(localContext, 290, KerMLParser.RULE_expression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1656;
            this.featurePrefix();
            this.state = 1657;
            this.match(KerMLParser.EXPR);
            this.state = 1658;
            this.featureDeclaration();
            this.state = 1660;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 24 || _la === 113 || _la === 136) {
                {
                this.state = 1659;
                this.valuePart();
                }
            }

            this.state = 1662;
            this.functionBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public predicate(): PredicateContext {
        let localContext = new PredicateContext(this.context, this.state);
        this.enterRule(localContext, 292, KerMLParser.RULE_predicate);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1664;
            this.typePrefix();
            this.state = 1665;
            this.match(KerMLParser.PREDICATE);
            this.state = 1666;
            this.classifierDeclaration();
            this.state = 1667;
            this.functionBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public booleanExpression(): BooleanExpressionContext {
        let localContext = new BooleanExpressionContext(this.context, this.state);
        this.enterRule(localContext, 294, KerMLParser.RULE_booleanExpression);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1669;
            this.featurePrefix();
            this.state = 1670;
            this.match(KerMLParser.BOOL);
            this.state = 1671;
            this.featureDeclaration();
            this.state = 1673;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 24 || _la === 113 || _la === 136) {
                {
                this.state = 1672;
                this.valuePart();
                }
            }

            this.state = 1675;
            this.functionBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public invariant(): InvariantContext {
        let localContext = new InvariantContext(this.context, this.state);
        this.enterRule(localContext, 296, KerMLParser.RULE_invariant);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1677;
            this.featurePrefix();
            this.state = 1678;
            this.match(KerMLParser.INV);
            this.state = 1680;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 34 || _la === 96) {
                {
                this.state = 1679;
                _la = this.tokenStream.LA(1);
                if(!(_la === 34 || _la === 96)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                }
            }

            this.state = 1683;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4456464) !== 0) || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 33595425) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 590017) !== 0) || ((((_la - 133)) & ~0x1F) === 0 && ((1 << (_la - 133)) & 57477) !== 0)) {
                {
                this.state = 1682;
                this.featureDeclaration();
                }
            }

            this.state = 1686;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 24 || _la === 113 || _la === 136) {
                {
                this.state = 1685;
                this.valuePart();
                }
            }

            this.state = 1688;
            this.functionBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureChainMember(): FeatureChainMemberContext {
        let localContext = new FeatureChainMemberContext(this.context, this.state);
        this.enterRule(localContext, 298, KerMLParser.RULE_featureChainMember);
        try {
            this.state = 1692;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 189, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1690;
                this.featureReferenceMember();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1691;
                this.ownedFeatureChainMember();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedFeatureChainMember(): OwnedFeatureChainMemberContext {
        let localContext = new OwnedFeatureChainMemberContext(this.context, this.state);
        this.enterRule(localContext, 300, KerMLParser.RULE_ownedFeatureChainMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1694;
            this.featureChain();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureReferenceMember(): FeatureReferenceMemberContext {
        let localContext = new FeatureReferenceMemberContext(this.context, this.state);
        this.enterRule(localContext, 302, KerMLParser.RULE_featureReferenceMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1696;
            this.featureReference();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureReference(): FeatureReferenceContext {
        let localContext = new FeatureReferenceContext(this.context, this.state);
        this.enterRule(localContext, 304, KerMLParser.RULE_featureReference);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1698;
            this.qualifiedName();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public interaction(): InteractionContext {
        let localContext = new InteractionContext(this.context, this.state);
        this.enterRule(localContext, 306, KerMLParser.RULE_interaction);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1700;
            this.typePrefix();
            this.state = 1701;
            this.match(KerMLParser.INTERACTION);
            this.state = 1702;
            this.classifierDeclaration();
            this.state = 1703;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public flow(): FlowContext {
        let localContext = new FlowContext(this.context, this.state);
        this.enterRule(localContext, 308, KerMLParser.RULE_flow);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1705;
            this.featurePrefix();
            this.state = 1706;
            this.match(KerMLParser.FLOW);
            this.state = 1707;
            this.flowDeclaration();
            this.state = 1708;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public successionFlow(): SuccessionFlowContext {
        let localContext = new SuccessionFlowContext(this.context, this.state);
        this.enterRule(localContext, 310, KerMLParser.RULE_successionFlow);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1710;
            this.featurePrefix();
            this.state = 1711;
            this.match(KerMLParser.SUCCESSION);
            this.state = 1712;
            this.match(KerMLParser.FLOW);
            this.state = 1713;
            this.flowDeclaration();
            this.state = 1714;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public flowDeclaration(): FlowDeclarationContext {
        let localContext = new FlowDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 312, KerMLParser.RULE_flowDeclaration);
        let _la: number;
        try {
            this.state = 1738;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 194, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1716;
                this.featureDeclaration();
                this.state = 1718;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 24 || _la === 113 || _la === 136) {
                    {
                    this.state = 1717;
                    this.valuePart();
                    }
                }

                this.state = 1722;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 69) {
                    {
                    this.state = 1720;
                    this.match(KerMLParser.OF);
                    this.state = 1721;
                    this.payloadFeatureMember();
                    }
                }

                this.state = 1729;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 42) {
                    {
                    this.state = 1724;
                    this.match(KerMLParser.FROM);
                    this.state = 1725;
                    this.flowEndMember();
                    this.state = 1726;
                    this.match(KerMLParser.TO);
                    this.state = 1727;
                    this.flowEndMember();
                    }
                }

                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1732;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 4) {
                    {
                    this.state = 1731;
                    this.match(KerMLParser.ALL);
                    }
                }

                this.state = 1734;
                this.flowEndMember();
                this.state = 1735;
                this.match(KerMLParser.TO);
                this.state = 1736;
                this.flowEndMember();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public payloadFeatureMember(): PayloadFeatureMemberContext {
        let localContext = new PayloadFeatureMemberContext(this.context, this.state);
        this.enterRule(localContext, 314, KerMLParser.RULE_payloadFeatureMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1740;
            this.payloadFeature();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public payloadFeature(): PayloadFeatureContext {
        let localContext = new PayloadFeatureContext(this.context, this.state);
        this.enterRule(localContext, 316, KerMLParser.RULE_payloadFeature);
        let _la: number;
        try {
            this.state = 1760;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 199, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1743;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 1742;
                    this.identification();
                    }
                }

                this.state = 1745;
                this.payloadFeatureSpecializationPart();
                this.state = 1747;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 24 || _la === 113 || _la === 136) {
                    {
                    this.state = 1746;
                    this.valuePart();
                    }
                }

                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1750;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 1749;
                    this.identification();
                    }
                }

                this.state = 1752;
                this.valuePart();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1753;
                this.ownedFeatureTyping();
                this.state = 1755;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 140) {
                    {
                    this.state = 1754;
                    this.ownedMultiplicity();
                    }
                }

                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1757;
                this.ownedMultiplicity();
                this.state = 1758;
                this.ownedFeatureTyping();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public payloadFeatureSpecializationPart(): PayloadFeatureSpecializationPartContext {
        let localContext = new PayloadFeatureSpecializationPartContext(this.context, this.state);
        this.enterRule(localContext, 318, KerMLParser.RULE_payloadFeatureSpecializationPart);
        let _la: number;
        try {
            let alternative: number;
            this.state = 1782;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.CROSSES:
            case KerMLParser.REDEFINES:
            case KerMLParser.REFERENCES:
            case KerMLParser.SUBSETS:
            case KerMLParser.TYPED:
            case KerMLParser.COLON_COLON_GT:
            case KerMLParser.COLON_GT_GT:
            case KerMLParser.COLON_GT:
            case KerMLParser.FAT_ARROW:
            case KerMLParser.COLON:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1763;
                this.errorHandler.sync(this);
                alternative = 1;
                do {
                    switch (alternative) {
                    case 1:
                        {
                        {
                        this.state = 1762;
                        this.featureSpecialization();
                        }
                        }
                        break;
                    default:
                        throw new antlr.NoViableAltException(this);
                    }
                    this.state = 1765;
                    this.errorHandler.sync(this);
                    alternative = this.interpreter.adaptivePredict(this.tokenStream, 200, this.context);
                } while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER);
                this.state = 1768;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 66 || _la === 71 || _la === 140) {
                    {
                    this.state = 1767;
                    this.multiplicityPart();
                    }
                }

                this.state = 1773;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 22 || ((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 101191685) !== 0) || ((((_la - 114)) & ~0x1F) === 0 && ((1 << (_la - 114)) & 524297) !== 0)) {
                    {
                    {
                    this.state = 1770;
                    this.featureSpecialization();
                    }
                    }
                    this.state = 1775;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
                break;
            case KerMLParser.NONUNIQUE:
            case KerMLParser.ORDERED:
            case KerMLParser.LBRACK:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1776;
                this.multiplicityPart();
                this.state = 1778;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 1777;
                    this.featureSpecialization();
                    }
                    }
                    this.state = 1780;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 22 || ((((_la - 79)) & ~0x1F) === 0 && ((1 << (_la - 79)) & 101191685) !== 0) || ((((_la - 114)) & ~0x1F) === 0 && ((1 << (_la - 114)) & 524297) !== 0));
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public flowEndMember(): FlowEndMemberContext {
        let localContext = new FlowEndMemberContext(this.context, this.state);
        this.enterRule(localContext, 320, KerMLParser.RULE_flowEndMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1784;
            this.flowEnd();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public flowEnd(): FlowEndContext {
        let localContext = new FlowEndContext(this.context, this.state);
        this.enterRule(localContext, 322, KerMLParser.RULE_flowEnd);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1789;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 205, this.context) ) {
            case 1:
                {
                this.state = 1786;
                this.ownedReferenceSubsetting();
                this.state = 1787;
                this.match(KerMLParser.DOT);
                }
                break;
            }
            this.state = 1791;
            this.flowFeatureMember();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public flowFeatureMember(): FlowFeatureMemberContext {
        let localContext = new FlowFeatureMemberContext(this.context, this.state);
        this.enterRule(localContext, 324, KerMLParser.RULE_flowFeatureMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1793;
            this.flowFeature();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public flowFeature(): FlowFeatureContext {
        let localContext = new FlowFeatureContext(this.context, this.state);
        this.enterRule(localContext, 326, KerMLParser.RULE_flowFeature);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1795;
            this.flowFeatureRedefinition();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public flowFeatureRedefinition(): FlowFeatureRedefinitionContext {
        let localContext = new FlowFeatureRedefinitionContext(this.context, this.state);
        this.enterRule(localContext, 328, KerMLParser.RULE_flowFeatureRedefinition);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1797;
            this.qualifiedName();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public valuePart(): ValuePartContext {
        let localContext = new ValuePartContext(this.context, this.state);
        this.enterRule(localContext, 330, KerMLParser.RULE_valuePart);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1799;
            this.featureValue();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public featureValue(): FeatureValueContext {
        let localContext = new FeatureValueContext(this.context, this.state);
        this.enterRule(localContext, 332, KerMLParser.RULE_featureValue);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1807;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.EQ:
                {
                this.state = 1801;
                this.match(KerMLParser.EQ);
                }
                break;
            case KerMLParser.COLON_EQ:
                {
                this.state = 1802;
                this.match(KerMLParser.COLON_EQ);
                }
                break;
            case KerMLParser.DEFAULT:
                {
                this.state = 1803;
                this.match(KerMLParser.DEFAULT);
                this.state = 1805;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 113 || _la === 136) {
                    {
                    this.state = 1804;
                    _la = this.tokenStream.LA(1);
                    if(!(_la === 113 || _la === 136)) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    }
                }

                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 1809;
            this.ownedExpression(0);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public multiplicity(): MultiplicityContext {
        let localContext = new MultiplicityContext(this.context, this.state);
        this.enterRule(localContext, 334, KerMLParser.RULE_multiplicity);
        try {
            this.state = 1813;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 208, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1811;
                this.multiplicitySubset();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1812;
                this.multiplicityRange();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public multiplicitySubset(): MultiplicitySubsetContext {
        let localContext = new MultiplicitySubsetContext(this.context, this.state);
        this.enterRule(localContext, 336, KerMLParser.RULE_multiplicitySubset);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1815;
            this.match(KerMLParser.MULTIPLICITY);
            this.state = 1817;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                {
                this.state = 1816;
                this.identification();
                }
            }

            this.state = 1819;
            this.subsets();
            this.state = 1820;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public multiplicityRange(): MultiplicityRangeContext {
        let localContext = new MultiplicityRangeContext(this.context, this.state);
        this.enterRule(localContext, 338, KerMLParser.RULE_multiplicityRange);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1822;
            this.match(KerMLParser.MULTIPLICITY);
            this.state = 1824;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                {
                this.state = 1823;
                this.identification();
                }
            }

            this.state = 1826;
            this.multiplicityBounds();
            this.state = 1827;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedMultiplicity(): OwnedMultiplicityContext {
        let localContext = new OwnedMultiplicityContext(this.context, this.state);
        this.enterRule(localContext, 340, KerMLParser.RULE_ownedMultiplicity);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1829;
            this.ownedMultiplicityRange();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public ownedMultiplicityRange(): OwnedMultiplicityRangeContext {
        let localContext = new OwnedMultiplicityRangeContext(this.context, this.state);
        this.enterRule(localContext, 342, KerMLParser.RULE_ownedMultiplicityRange);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1831;
            this.multiplicityBounds();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public multiplicityBounds(): MultiplicityBoundsContext {
        let localContext = new MultiplicityBoundsContext(this.context, this.state);
        this.enterRule(localContext, 344, KerMLParser.RULE_multiplicityBounds);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1833;
            this.match(KerMLParser.LBRACK);
            this.state = 1837;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 211, this.context) ) {
            case 1:
                {
                this.state = 1834;
                this.multiplicityExpressionMember();
                this.state = 1835;
                this.match(KerMLParser.DOT_DOT);
                }
                break;
            }
            this.state = 1839;
            this.multiplicityExpressionMember();
            this.state = 1840;
            this.match(KerMLParser.RBRACK);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public multiplicityExpressionMember(): MultiplicityExpressionMemberContext {
        let localContext = new MultiplicityExpressionMemberContext(this.context, this.state);
        this.enterRule(localContext, 346, KerMLParser.RULE_multiplicityExpressionMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1844;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.FALSE:
            case KerMLParser.TRUE:
            case KerMLParser.STAR:
            case KerMLParser.DOUBLE_STRING:
            case KerMLParser.INTEGER:
            case KerMLParser.REAL:
                {
                this.state = 1842;
                this.literalExpression();
                }
                break;
            case KerMLParser.DOLLAR:
            case KerMLParser.IDENTIFIER:
            case KerMLParser.STRING:
                {
                this.state = 1843;
                this.featureReferenceExpression();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public metaclass(): MetaclassContext {
        let localContext = new MetaclassContext(this.context, this.state);
        this.enterRule(localContext, 348, KerMLParser.RULE_metaclass);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1846;
            this.typePrefix();
            this.state = 1847;
            this.match(KerMLParser.METACLASS);
            this.state = 1848;
            this.classifierDeclaration();
            this.state = 1849;
            this.typeBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public prefixMetadataAnnotation(): PrefixMetadataAnnotationContext {
        let localContext = new PrefixMetadataAnnotationContext(this.context, this.state);
        this.enterRule(localContext, 350, KerMLParser.RULE_prefixMetadataAnnotation);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1851;
            this.match(KerMLParser.HASH);
            this.state = 1852;
            this.prefixMetadataFeature();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public prefixMetadataMember(): PrefixMetadataMemberContext {
        let localContext = new PrefixMetadataMemberContext(this.context, this.state);
        this.enterRule(localContext, 352, KerMLParser.RULE_prefixMetadataMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1854;
            this.match(KerMLParser.HASH);
            this.state = 1855;
            this.prefixMetadataFeature();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public prefixMetadataFeature(): PrefixMetadataFeatureContext {
        let localContext = new PrefixMetadataFeatureContext(this.context, this.state);
        this.enterRule(localContext, 354, KerMLParser.RULE_prefixMetadataFeature);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1857;
            this.ownedFeatureTyping();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public metadataFeature(): MetadataFeatureContext {
        let localContext = new MetadataFeatureContext(this.context, this.state);
        this.enterRule(localContext, 356, KerMLParser.RULE_metadataFeature);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1862;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 121) {
                {
                {
                this.state = 1859;
                this.prefixMetadataMember();
                }
                }
                this.state = 1864;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 1865;
            _la = this.tokenStream.LA(1);
            if(!(_la === 62 || _la === 139)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 1866;
            this.metadataFeatureDeclaration();
            this.state = 1876;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 1) {
                {
                this.state = 1867;
                this.match(KerMLParser.ABOUT);
                this.state = 1868;
                this.annotation();
                this.state = 1873;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 129) {
                    {
                    {
                    this.state = 1869;
                    this.match(KerMLParser.COMMA);
                    this.state = 1870;
                    this.annotation();
                    }
                    }
                    this.state = 1875;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 1878;
            this.metadataBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public metadataFeatureDeclaration(): MetadataFeatureDeclarationContext {
        let localContext = new MetadataFeatureDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 358, KerMLParser.RULE_metadataFeatureDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1888;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 218, this.context) ) {
            case 1:
                {
                this.state = 1881;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                    {
                    this.state = 1880;
                    this.identification();
                    }
                }

                this.state = 1886;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case KerMLParser.COLON:
                    {
                    this.state = 1883;
                    this.match(KerMLParser.COLON);
                    }
                    break;
                case KerMLParser.TYPED:
                    {
                    this.state = 1884;
                    this.match(KerMLParser.TYPED);
                    this.state = 1885;
                    this.match(KerMLParser.BY);
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                break;
            }
            this.state = 1890;
            this.ownedFeatureTyping();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public metadataBody(): MetadataBodyContext {
        let localContext = new MetadataBodyContext(this.context, this.state);
        this.enterRule(localContext, 360, KerMLParser.RULE_metadataBody);
        let _la: number;
        try {
            this.state = 1901;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.SEMI:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1892;
                this.match(KerMLParser.SEMI);
                }
                break;
            case KerMLParser.LBRACE:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1893;
                this.match(KerMLParser.LBRACE);
                this.state = 1897;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 1921704332) !== 0) || ((((_la - 35)) & ~0x1F) === 0 && ((1 << (_la - 35)) & 1022132485) !== 0) || ((((_la - 73)) & ~0x1F) === 0 && ((1 << (_la - 73)) & 84650749) !== 0) || ((((_la - 105)) & ~0x1F) === 0 && ((1 << (_la - 105)) & 196609) !== 0) || ((((_la - 139)) & ~0x1F) === 0 && ((1 << (_la - 139)) & 8961) !== 0)) {
                    {
                    {
                    this.state = 1894;
                    this.metadataBodyElement();
                    }
                    }
                    this.state = 1899;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 1900;
                this.match(KerMLParser.RBRACE);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public metadataBodyElement(): MetadataBodyElementContext {
        let localContext = new MetadataBodyElementContext(this.context, this.state);
        this.enterRule(localContext, 362, KerMLParser.RULE_metadataBodyElement);
        try {
            this.state = 1907;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 221, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1903;
                this.nonFeatureMember();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1904;
                this.metadataBodyFeatureMember();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1905;
                this.aliasMember();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1906;
                this.importRule();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public metadataBodyFeatureMember(): MetadataBodyFeatureMemberContext {
        let localContext = new MetadataBodyFeatureMemberContext(this.context, this.state);
        this.enterRule(localContext, 364, KerMLParser.RULE_metadataBodyFeatureMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1909;
            this.metadataBodyFeature();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public metadataBodyFeature(): MetadataBodyFeatureContext {
        let localContext = new MetadataBodyFeatureContext(this.context, this.state);
        this.enterRule(localContext, 366, KerMLParser.RULE_metadataBodyFeature);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1912;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 35) {
                {
                this.state = 1911;
                this.match(KerMLParser.FEATURE);
                }
            }

            this.state = 1915;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 79 || _la === 105) {
                {
                this.state = 1914;
                _la = this.tokenStream.LA(1);
                if(!(_la === 79 || _la === 105)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                }
            }

            this.state = 1917;
            this.ownedRedefinition();
            this.state = 1919;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 22 || ((((_la - 66)) & ~0x1F) === 0 && ((1 << (_la - 66)) & 33595425) !== 0) || ((((_la - 98)) & ~0x1F) === 0 && ((1 << (_la - 98)) & 590017) !== 0) || _la === 133 || _la === 140) {
                {
                this.state = 1918;
                this.featureSpecializationPart();
                }
            }

            this.state = 1922;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 24 || _la === 113 || _la === 136) {
                {
                this.state = 1921;
                this.valuePart();
                }
            }

            this.state = 1924;
            this.metadataBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public package_(): PackageContext {
        let localContext = new PackageContext(this.context, this.state);
        this.enterRule(localContext, 368, KerMLParser.RULE_package);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1929;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 121) {
                {
                {
                this.state = 1926;
                this.prefixMetadataMember();
                }
                }
                this.state = 1931;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 1932;
            this.packageDeclaration();
            this.state = 1933;
            this.packageBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public libraryPackage(): LibraryPackageContext {
        let localContext = new LibraryPackageContext(this.context, this.state);
        this.enterRule(localContext, 370, KerMLParser.RULE_libraryPackage);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1936;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 86) {
                {
                this.state = 1935;
                this.match(KerMLParser.STANDARD);
                }
            }

            this.state = 1938;
            this.match(KerMLParser.LIBRARY);
            this.state = 1942;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 121) {
                {
                {
                this.state = 1939;
                this.prefixMetadataMember();
                }
                }
                this.state = 1944;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 1945;
            this.packageDeclaration();
            this.state = 1946;
            this.packageBody();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public packageDeclaration(): PackageDeclarationContext {
        let localContext = new PackageDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 372, KerMLParser.RULE_packageDeclaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1948;
            this.match(KerMLParser.PACKAGE);
            this.state = 1950;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 135)) & ~0x1F) === 0 && ((1 << (_la - 135)) & 12289) !== 0)) {
                {
                this.state = 1949;
                this.identification();
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public packageBody(): PackageBodyContext {
        let localContext = new PackageBodyContext(this.context, this.state);
        this.enterRule(localContext, 374, KerMLParser.RULE_packageBody);
        let _la: number;
        try {
            this.state = 1962;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case KerMLParser.SEMI:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1952;
                this.match(KerMLParser.SEMI);
                }
                break;
            case KerMLParser.LBRACE:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1953;
                this.match(KerMLParser.LBRACE);
                this.state = 1958;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 1996482460) !== 0) || ((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 3883338091) !== 0) || ((((_la - 64)) & ~0x1F) === 0 && ((1 << (_la - 64)) & 1071120261) !== 0) || ((((_la - 97)) & ~0x1F) === 0 && ((1 << (_la - 97)) & 17957271) !== 0) || ((((_la - 133)) & ~0x1F) === 0 && ((1 << (_la - 133)) & 581829) !== 0)) {
                    {
                    this.state = 1956;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 230, this.context) ) {
                    case 1:
                        {
                        this.state = 1954;
                        this.namespaceBodyElement();
                        }
                        break;
                    case 2:
                        {
                        this.state = 1955;
                        this.elementFilterMember();
                        }
                        break;
                    }
                    }
                    this.state = 1960;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 1961;
                this.match(KerMLParser.RBRACE);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public elementFilterMember(): ElementFilterMemberContext {
        let localContext = new ElementFilterMemberContext(this.context, this.state);
        this.enterRule(localContext, 376, KerMLParser.RULE_elementFilterMember);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1964;
            this.memberPrefix();
            this.state = 1965;
            this.match(KerMLParser.FILTER);
            this.state = 1966;
            this.ownedExpression(0);
            this.state = 1967;
            this.match(KerMLParser.SEMI);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public filterPackageImportDeclaration(): FilterPackageImportDeclarationContext {
        let localContext = new FilterPackageImportDeclarationContext(this.context, this.state);
        this.enterRule(localContext, 378, KerMLParser.RULE_filterPackageImportDeclaration);
        try {
            this.state = 1971;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 233, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1969;
                this.membershipImport();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1970;
                this.namespaceImportDirect();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public namespaceImportDirect(): NamespaceImportDirectContext {
        let localContext = new NamespaceImportDirectContext(this.context, this.state);
        this.enterRule(localContext, 380, KerMLParser.RULE_namespaceImportDirect);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1973;
            this.qualifiedName();
            this.state = 1974;
            this.match(KerMLParser.COLON_COLON);
            this.state = 1975;
            this.match(KerMLParser.STAR);
            this.state = 1978;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 112) {
                {
                this.state = 1976;
                this.match(KerMLParser.COLON_COLON);
                this.state = 1977;
                this.match(KerMLParser.STAR_STAR);
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }

    public override sempred(localContext: antlr.ParserRuleContext | null, ruleIndex: number, predIndex: number): boolean {
        switch (ruleIndex) {
        case 0:
            return this.ownedExpression_sempred(localContext as OwnedExpressionContext, predIndex);
        }
        return true;
    }
    private ownedExpression_sempred(localContext: OwnedExpressionContext | null, predIndex: number): boolean {
        switch (predIndex) {
        case 0:
            return this.precpred(this.context, 15);
        case 1:
            return this.precpred(this.context, 14);
        case 2:
            return this.precpred(this.context, 13);
        case 3:
            return this.precpred(this.context, 12);
        case 4:
            return this.precpred(this.context, 11);
        case 5:
            return this.precpred(this.context, 8);
        case 6:
            return this.precpred(this.context, 7);
        case 7:
            return this.precpred(this.context, 6);
        case 8:
            return this.precpred(this.context, 5);
        case 9:
            return this.precpred(this.context, 4);
        case 10:
            return this.precpred(this.context, 3);
        case 11:
            return this.precpred(this.context, 10);
        case 12:
            return this.precpred(this.context, 9);
        }
        return true;
    }

    public static readonly _serializedATN: number[] = [
        4,1,155,1981,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,
        7,6,2,7,7,7,2,8,7,8,2,9,7,9,2,10,7,10,2,11,7,11,2,12,7,12,2,13,7,
        13,2,14,7,14,2,15,7,15,2,16,7,16,2,17,7,17,2,18,7,18,2,19,7,19,2,
        20,7,20,2,21,7,21,2,22,7,22,2,23,7,23,2,24,7,24,2,25,7,25,2,26,7,
        26,2,27,7,27,2,28,7,28,2,29,7,29,2,30,7,30,2,31,7,31,2,32,7,32,2,
        33,7,33,2,34,7,34,2,35,7,35,2,36,7,36,2,37,7,37,2,38,7,38,2,39,7,
        39,2,40,7,40,2,41,7,41,2,42,7,42,2,43,7,43,2,44,7,44,2,45,7,45,2,
        46,7,46,2,47,7,47,2,48,7,48,2,49,7,49,2,50,7,50,2,51,7,51,2,52,7,
        52,2,53,7,53,2,54,7,54,2,55,7,55,2,56,7,56,2,57,7,57,2,58,7,58,2,
        59,7,59,2,60,7,60,2,61,7,61,2,62,7,62,2,63,7,63,2,64,7,64,2,65,7,
        65,2,66,7,66,2,67,7,67,2,68,7,68,2,69,7,69,2,70,7,70,2,71,7,71,2,
        72,7,72,2,73,7,73,2,74,7,74,2,75,7,75,2,76,7,76,2,77,7,77,2,78,7,
        78,2,79,7,79,2,80,7,80,2,81,7,81,2,82,7,82,2,83,7,83,2,84,7,84,2,
        85,7,85,2,86,7,86,2,87,7,87,2,88,7,88,2,89,7,89,2,90,7,90,2,91,7,
        91,2,92,7,92,2,93,7,93,2,94,7,94,2,95,7,95,2,96,7,96,2,97,7,97,2,
        98,7,98,2,99,7,99,2,100,7,100,2,101,7,101,2,102,7,102,2,103,7,103,
        2,104,7,104,2,105,7,105,2,106,7,106,2,107,7,107,2,108,7,108,2,109,
        7,109,2,110,7,110,2,111,7,111,2,112,7,112,2,113,7,113,2,114,7,114,
        2,115,7,115,2,116,7,116,2,117,7,117,2,118,7,118,2,119,7,119,2,120,
        7,120,2,121,7,121,2,122,7,122,2,123,7,123,2,124,7,124,2,125,7,125,
        2,126,7,126,2,127,7,127,2,128,7,128,2,129,7,129,2,130,7,130,2,131,
        7,131,2,132,7,132,2,133,7,133,2,134,7,134,2,135,7,135,2,136,7,136,
        2,137,7,137,2,138,7,138,2,139,7,139,2,140,7,140,2,141,7,141,2,142,
        7,142,2,143,7,143,2,144,7,144,2,145,7,145,2,146,7,146,2,147,7,147,
        2,148,7,148,2,149,7,149,2,150,7,150,2,151,7,151,2,152,7,152,2,153,
        7,153,2,154,7,154,2,155,7,155,2,156,7,156,2,157,7,157,2,158,7,158,
        2,159,7,159,2,160,7,160,2,161,7,161,2,162,7,162,2,163,7,163,2,164,
        7,164,2,165,7,165,2,166,7,166,2,167,7,167,2,168,7,168,2,169,7,169,
        2,170,7,170,2,171,7,171,2,172,7,172,2,173,7,173,2,174,7,174,2,175,
        7,175,2,176,7,176,2,177,7,177,2,178,7,178,2,179,7,179,2,180,7,180,
        2,181,7,181,2,182,7,182,2,183,7,183,2,184,7,184,2,185,7,185,2,186,
        7,186,2,187,7,187,2,188,7,188,2,189,7,189,2,190,7,190,1,0,1,0,1,
        0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,3,0,398,8,0,1,
        0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,
        0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,
        0,1,0,1,0,1,0,1,0,1,0,1,0,5,0,439,8,0,10,0,12,0,442,9,0,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,3,1,451,8,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,3,1,467,8,1,1,1,1,1,1,1,1,1,3,1,473,8,1,
        1,1,1,1,3,1,477,8,1,5,1,479,8,1,10,1,12,1,482,9,1,3,1,484,8,1,1,
        2,1,2,1,3,1,3,1,3,5,3,491,8,3,10,3,12,3,494,9,3,1,3,3,3,497,8,3,
        1,4,1,4,1,4,1,4,1,4,1,4,1,4,1,4,5,4,507,8,4,10,4,12,4,510,9,4,1,
        4,1,4,1,4,1,4,1,4,1,4,3,4,518,8,4,1,4,1,4,1,4,1,4,3,4,524,8,4,1,
        4,3,4,527,8,4,1,5,1,5,1,6,1,6,1,7,1,7,1,7,1,7,1,8,1,8,1,8,1,8,1,
        9,1,9,1,9,3,9,544,8,9,1,9,1,9,1,10,1,10,1,10,5,10,551,8,10,10,10,
        12,10,554,9,10,1,11,1,11,1,11,5,11,559,8,11,10,11,12,11,562,9,11,
        1,12,1,12,1,12,1,12,1,13,1,13,1,13,1,13,1,13,3,13,573,8,13,1,14,
        1,14,1,15,1,15,1,16,1,16,1,17,1,17,1,18,1,18,1,19,1,19,1,20,1,20,
        1,20,1,20,1,20,1,20,1,20,1,20,1,20,1,20,3,20,597,8,20,1,21,1,21,
        1,21,5,21,602,8,21,10,21,12,21,605,9,21,1,21,3,21,608,8,21,1,22,
        1,22,3,22,612,8,22,1,23,1,23,3,23,616,8,23,1,24,5,24,619,8,24,10,
        24,12,24,622,9,24,1,24,1,24,3,24,626,8,24,1,24,3,24,629,8,24,1,24,
        1,24,1,24,5,24,634,8,24,10,24,12,24,637,9,24,1,24,1,24,1,24,1,24,
        5,24,643,8,24,10,24,12,24,646,9,24,1,24,1,24,1,25,1,25,1,26,1,26,
        1,27,1,27,1,27,1,27,3,27,658,8,27,1,28,1,28,3,28,662,8,28,1,28,1,
        28,1,28,1,28,5,28,668,8,28,10,28,12,28,671,9,28,3,28,673,8,28,3,
        28,675,8,28,1,28,1,28,3,28,679,8,28,1,28,1,28,1,29,1,29,3,29,685,
        8,29,1,29,1,29,3,29,689,8,29,1,29,1,29,1,30,1,30,3,30,695,8,30,3,
        30,697,8,30,1,30,1,30,1,30,1,30,1,31,5,31,704,8,31,10,31,12,31,707,
        9,31,1,31,1,31,1,32,5,32,712,8,32,10,32,12,32,715,9,32,1,32,1,32,
        1,32,1,33,1,33,3,33,722,8,33,1,34,1,34,1,34,5,34,727,8,34,10,34,
        12,34,730,9,34,1,34,3,34,733,8,34,1,35,1,35,1,35,3,35,738,8,35,1,
        36,3,36,741,8,36,1,37,1,37,1,38,1,38,3,38,747,8,38,1,39,1,39,1,39,
        1,40,1,40,1,40,1,41,1,41,1,41,1,41,1,41,1,41,3,41,761,8,41,1,41,
        3,41,764,8,41,1,41,1,41,1,41,1,41,1,42,1,42,3,42,772,8,42,1,42,1,
        42,1,42,5,42,777,8,42,10,42,12,42,780,9,42,1,42,1,42,1,43,1,43,1,
        43,3,43,787,8,43,1,43,1,43,1,43,1,44,1,44,3,44,794,8,44,1,45,1,45,
        1,45,3,45,799,8,45,1,46,1,46,1,46,1,46,1,46,3,46,806,8,46,1,46,3,
        46,809,8,46,1,47,1,47,4,47,813,8,47,11,47,12,47,814,1,48,1,48,1,
        48,1,48,1,49,1,49,3,49,823,8,49,1,50,1,50,1,50,1,50,1,50,1,50,1,
        50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,
        50,1,50,1,50,1,50,1,50,1,50,1,50,3,50,851,8,50,1,51,1,51,1,51,1,
        51,1,51,1,51,1,51,1,51,1,51,1,51,3,51,863,8,51,1,52,1,52,1,52,1,
        52,1,52,1,53,3,53,871,8,53,1,53,5,53,874,8,53,10,53,12,53,877,9,
        53,1,54,3,54,880,8,54,1,54,3,54,883,8,54,1,54,3,54,886,8,54,1,54,
        1,54,4,54,890,8,54,11,54,12,54,891,1,54,5,54,895,8,54,10,54,12,54,
        898,9,54,1,55,1,55,1,55,1,55,5,55,904,8,55,10,55,12,55,907,9,55,
        1,56,1,56,1,56,1,57,1,57,1,57,1,57,3,57,916,8,57,1,58,1,58,1,58,
        1,58,1,58,5,58,923,8,58,10,58,12,58,926,9,58,1,59,1,59,1,59,1,59,
        5,59,932,8,59,10,59,12,59,935,9,59,1,60,1,60,1,60,1,60,5,60,941,
        8,60,10,60,12,60,944,9,60,1,61,1,61,1,61,1,61,5,61,950,8,61,10,61,
        12,61,953,9,61,1,62,1,62,1,62,5,62,958,8,62,10,62,12,62,961,9,62,
        1,62,3,62,964,8,62,1,63,1,63,1,63,1,63,3,63,970,8,63,1,64,1,64,3,
        64,974,8,64,3,64,976,8,64,1,64,1,64,1,64,1,64,1,64,1,64,1,65,1,65,
        1,66,1,66,1,66,5,66,989,8,66,10,66,12,66,992,9,66,1,67,1,67,1,67,
        5,67,997,8,67,10,67,12,67,1000,9,67,1,68,1,68,3,68,1004,8,68,3,68,
        1006,8,68,1,68,1,68,1,68,1,68,5,68,1012,8,68,10,68,12,68,1015,9,
        68,1,68,1,68,1,68,1,68,5,68,1021,8,68,10,68,12,68,1024,9,68,1,68,
        1,68,1,69,1,69,1,69,5,69,1031,8,69,10,69,12,69,1034,9,69,1,70,1,
        70,3,70,1038,8,70,3,70,1040,8,70,1,70,1,70,1,70,1,70,5,70,1046,8,
        70,10,70,12,70,1049,9,70,1,70,1,70,1,70,1,70,5,70,1055,8,70,10,70,
        12,70,1058,9,70,1,70,1,70,1,71,1,71,1,71,5,71,1065,8,71,10,71,12,
        71,1068,9,71,1,72,1,72,1,72,5,72,1073,8,72,10,72,12,72,1076,9,72,
        1,73,1,73,1,73,5,73,1081,8,73,10,73,12,73,1084,9,73,1,74,1,74,1,
        74,5,74,1089,8,74,10,74,12,74,1092,9,74,1,75,1,75,3,75,1096,8,75,
        1,76,1,76,1,76,1,76,1,77,1,77,1,77,1,78,1,78,1,78,1,78,1,78,1,79,
        3,79,1111,8,79,1,79,3,79,1114,8,79,1,79,3,79,1117,8,79,1,79,1,79,
        3,79,1121,8,79,1,79,5,79,1124,8,79,10,79,12,79,1127,9,79,1,80,1,
        80,1,80,1,80,5,80,1133,8,80,10,80,12,80,1136,9,80,1,81,1,81,3,81,
        1140,8,81,3,81,1142,8,81,1,81,1,81,1,81,1,81,1,81,1,81,1,82,1,82,
        1,83,1,83,1,83,3,83,1155,8,83,1,83,3,83,1158,8,83,1,83,1,83,3,83,
        1162,8,83,1,83,1,83,3,83,1166,8,83,1,83,3,83,1169,8,83,1,83,1,83,
        1,84,3,84,1174,8,84,1,84,1,84,1,85,3,85,1179,8,85,1,85,3,85,1182,
        8,85,1,85,3,85,1185,8,85,1,85,3,85,1188,8,85,1,85,3,85,1191,8,85,
        1,86,1,86,3,86,1195,8,86,1,86,3,86,1198,8,86,1,86,5,86,1201,8,86,
        10,86,12,86,1204,9,86,1,87,1,87,1,88,1,88,1,88,1,89,1,89,1,90,3,
        90,1214,8,90,1,90,1,90,1,90,3,90,1219,8,90,1,90,1,90,3,90,1223,8,
        90,1,90,5,90,1226,8,90,10,90,12,90,1229,9,90,1,91,1,91,1,91,1,91,
        3,91,1235,8,91,1,91,3,91,1238,8,91,1,92,1,92,1,92,1,92,3,92,1244,
        8,92,1,93,1,93,1,93,1,93,5,93,1250,8,93,10,93,12,93,1253,9,93,1,
        94,1,94,1,94,1,94,1,95,1,95,1,95,1,95,1,95,5,95,1264,8,95,10,95,
        12,95,1267,9,95,1,96,4,96,1270,8,96,11,96,12,96,1271,1,96,3,96,1275,
        8,96,1,96,5,96,1278,8,96,10,96,12,96,1281,9,96,1,96,1,96,5,96,1285,
        8,96,10,96,12,96,1288,9,96,3,96,1290,8,96,1,97,1,97,1,97,3,97,1295,
        8,97,1,97,1,97,3,97,1299,8,97,3,97,1301,8,97,1,97,1,97,3,97,1305,
        8,97,1,97,1,97,3,97,1309,8,97,3,97,1311,8,97,3,97,1313,8,97,1,98,
        1,98,1,98,1,98,1,98,3,98,1320,8,98,1,99,1,99,1,99,5,99,1325,8,99,
        10,99,12,99,1328,9,99,1,100,1,100,1,100,3,100,1333,8,100,1,100,1,
        100,1,101,1,101,1,101,5,101,1340,8,101,10,101,12,101,1343,9,101,
        1,102,1,102,1,102,1,103,1,103,1,103,1,104,1,104,1,104,1,105,1,105,
        1,105,5,105,1357,8,105,10,105,12,105,1360,9,105,1,106,1,106,1,106,
        1,107,1,107,3,107,1367,8,107,3,107,1369,8,107,1,107,1,107,1,107,
        1,107,1,107,3,107,1376,8,107,1,107,1,107,1,107,1,108,1,108,1,109,
        1,109,3,109,1385,8,109,3,109,1387,8,109,1,109,1,109,1,109,1,109,
        1,109,1,109,1,110,1,110,1,111,1,111,1,112,1,112,1,113,1,113,3,113,
        1403,8,113,3,113,1405,8,113,1,113,1,113,1,113,1,113,1,113,1,113,
        1,114,1,114,1,115,1,115,1,115,4,115,1418,8,115,11,115,12,115,1419,
        1,116,1,116,1,117,1,117,3,117,1426,8,117,3,117,1428,8,117,1,117,
        1,117,1,117,1,117,5,117,1434,8,117,10,117,12,117,1437,9,117,1,117,
        1,117,1,117,1,117,5,117,1443,8,117,10,117,12,117,1446,9,117,1,117,
        1,117,1,118,1,118,1,118,5,118,1453,8,118,10,118,12,118,1456,9,118,
        1,119,1,119,3,119,1460,8,119,1,119,3,119,1463,8,119,1,119,1,119,
        1,119,1,119,1,119,1,120,1,120,1,121,1,121,1,121,1,121,1,121,1,122,
        1,122,1,122,1,122,1,122,1,123,1,123,1,123,1,123,1,123,1,124,1,124,
        1,124,1,124,1,124,1,125,1,125,1,125,1,125,1,125,1,125,1,126,1,126,
        1,126,3,126,1501,8,126,1,126,3,126,1504,8,126,1,126,3,126,1507,8,
        126,1,126,1,126,1,127,1,127,3,127,1513,8,127,1,128,3,128,1516,8,
        128,1,128,1,128,1,128,3,128,1521,8,128,3,128,1523,8,128,1,128,1,
        128,1,128,1,128,1,129,3,129,1530,8,129,1,129,1,129,1,129,1,129,1,
        129,1,129,5,129,1538,8,129,10,129,12,129,1541,9,129,1,129,1,129,
        1,130,1,130,1,131,3,131,1548,8,131,1,131,1,131,1,131,3,131,1553,
        8,131,1,131,1,131,1,132,1,132,1,133,1,133,1,134,1,134,1,134,1,134,
        1,134,1,135,1,135,1,135,1,135,1,135,1,135,3,135,1572,8,135,1,135,
        3,135,1575,8,135,1,135,3,135,1578,8,135,1,135,1,135,1,135,1,135,
        3,135,1584,8,135,3,135,1586,8,135,1,136,1,136,1,136,1,136,1,136,
        1,137,1,137,1,137,1,137,1,137,1,137,3,137,1599,8,137,1,137,3,137,
        1602,8,137,1,137,3,137,1605,8,137,1,137,1,137,1,137,1,137,3,137,
        1611,8,137,3,137,1613,8,137,1,138,1,138,1,138,1,138,1,138,1,139,
        1,139,1,139,1,139,3,139,1624,8,139,1,139,1,139,1,140,1,140,1,140,
        1,140,1,140,1,141,1,141,1,141,1,141,1,141,3,141,1638,8,141,1,142,
        1,142,5,142,1642,8,142,10,142,12,142,1645,9,142,1,142,3,142,1648,
        8,142,1,143,1,143,1,143,1,143,1,144,1,144,1,144,1,145,1,145,1,145,
        1,145,3,145,1661,8,145,1,145,1,145,1,146,1,146,1,146,1,146,1,146,
        1,147,1,147,1,147,1,147,3,147,1674,8,147,1,147,1,147,1,148,1,148,
        1,148,3,148,1681,8,148,1,148,3,148,1684,8,148,1,148,3,148,1687,8,
        148,1,148,1,148,1,149,1,149,3,149,1693,8,149,1,150,1,150,1,151,1,
        151,1,152,1,152,1,153,1,153,1,153,1,153,1,153,1,154,1,154,1,154,
        1,154,1,154,1,155,1,155,1,155,1,155,1,155,1,155,1,156,1,156,3,156,
        1719,8,156,1,156,1,156,3,156,1723,8,156,1,156,1,156,1,156,1,156,
        1,156,3,156,1730,8,156,1,156,3,156,1733,8,156,1,156,1,156,1,156,
        1,156,3,156,1739,8,156,1,157,1,157,1,158,3,158,1744,8,158,1,158,
        1,158,3,158,1748,8,158,1,158,3,158,1751,8,158,1,158,1,158,1,158,
        3,158,1756,8,158,1,158,1,158,1,158,3,158,1761,8,158,1,159,4,159,
        1764,8,159,11,159,12,159,1765,1,159,3,159,1769,8,159,1,159,5,159,
        1772,8,159,10,159,12,159,1775,9,159,1,159,1,159,4,159,1779,8,159,
        11,159,12,159,1780,3,159,1783,8,159,1,160,1,160,1,161,1,161,1,161,
        3,161,1790,8,161,1,161,1,161,1,162,1,162,1,163,1,163,1,164,1,164,
        1,165,1,165,1,166,1,166,1,166,1,166,3,166,1806,8,166,3,166,1808,
        8,166,1,166,1,166,1,167,1,167,3,167,1814,8,167,1,168,1,168,3,168,
        1818,8,168,1,168,1,168,1,168,1,169,1,169,3,169,1825,8,169,1,169,
        1,169,1,169,1,170,1,170,1,171,1,171,1,172,1,172,1,172,1,172,3,172,
        1838,8,172,1,172,1,172,1,172,1,173,1,173,3,173,1845,8,173,1,174,
        1,174,1,174,1,174,1,174,1,175,1,175,1,175,1,176,1,176,1,176,1,177,
        1,177,1,178,5,178,1861,8,178,10,178,12,178,1864,9,178,1,178,1,178,
        1,178,1,178,1,178,1,178,5,178,1872,8,178,10,178,12,178,1875,9,178,
        3,178,1877,8,178,1,178,1,178,1,179,3,179,1882,8,179,1,179,1,179,
        1,179,3,179,1887,8,179,3,179,1889,8,179,1,179,1,179,1,180,1,180,
        1,180,5,180,1896,8,180,10,180,12,180,1899,9,180,1,180,3,180,1902,
        8,180,1,181,1,181,1,181,1,181,3,181,1908,8,181,1,182,1,182,1,183,
        3,183,1913,8,183,1,183,3,183,1916,8,183,1,183,1,183,3,183,1920,8,
        183,1,183,3,183,1923,8,183,1,183,1,183,1,184,5,184,1928,8,184,10,
        184,12,184,1931,9,184,1,184,1,184,1,184,1,185,3,185,1937,8,185,1,
        185,1,185,5,185,1941,8,185,10,185,12,185,1944,9,185,1,185,1,185,
        1,185,1,186,1,186,3,186,1951,8,186,1,187,1,187,1,187,1,187,5,187,
        1957,8,187,10,187,12,187,1960,9,187,1,187,3,187,1963,8,187,1,188,
        1,188,1,188,1,188,1,188,1,189,1,189,3,189,1972,8,189,1,190,1,190,
        1,190,1,190,1,190,3,190,1979,8,190,1,190,0,1,0,191,0,2,4,6,8,10,
        12,14,16,18,20,22,24,26,28,30,32,34,36,38,40,42,44,46,48,50,52,54,
        56,58,60,62,64,66,68,70,72,74,76,78,80,82,84,86,88,90,92,94,96,98,
        100,102,104,106,108,110,112,114,116,118,120,122,124,126,128,130,
        132,134,136,138,140,142,144,146,148,150,152,154,156,158,160,162,
        164,166,168,170,172,174,176,178,180,182,184,186,188,190,192,194,
        196,198,200,202,204,206,208,210,212,214,216,218,220,222,224,226,
        228,230,232,234,236,238,240,242,244,246,248,250,252,254,256,258,
        260,262,264,266,268,270,272,274,276,278,280,282,284,286,288,290,
        292,294,296,298,300,302,304,306,308,310,312,314,316,318,320,322,
        324,326,328,330,332,334,336,338,340,342,344,346,348,350,352,354,
        356,358,360,362,364,366,368,370,372,374,376,378,380,0,25,4,0,6,6,
        44,44,55,55,139,139,4,0,67,67,128,128,130,130,146,146,2,0,108,108,
        142,142,3,0,123,123,127,127,132,132,2,0,128,128,130,130,4,0,115,
        115,118,118,135,135,137,137,3,0,103,103,106,107,116,116,2,0,5,5,
        124,124,2,0,70,70,144,144,3,0,44,44,55,55,139,139,2,0,60,60,120,
        120,2,0,34,34,96,96,1,0,147,148,1,0,76,78,2,0,85,85,114,114,2,0,
        18,18,146,146,2,0,16,16,74,74,2,0,21,21,101,101,2,0,48,49,72,72,
        2,0,91,91,114,114,2,0,81,81,104,104,2,0,22,22,117,117,2,0,79,79,
        105,105,2,0,113,113,136,136,2,0,62,62,139,139,2108,0,397,1,0,0,0,
        2,483,1,0,0,0,4,485,1,0,0,0,6,487,1,0,0,0,8,526,1,0,0,0,10,528,1,
        0,0,0,12,530,1,0,0,0,14,532,1,0,0,0,16,536,1,0,0,0,18,540,1,0,0,
        0,20,547,1,0,0,0,22,555,1,0,0,0,24,563,1,0,0,0,26,572,1,0,0,0,28,
        574,1,0,0,0,30,576,1,0,0,0,32,578,1,0,0,0,34,580,1,0,0,0,36,582,
        1,0,0,0,38,584,1,0,0,0,40,596,1,0,0,0,42,607,1,0,0,0,44,611,1,0,
        0,0,46,615,1,0,0,0,48,620,1,0,0,0,50,649,1,0,0,0,52,651,1,0,0,0,
        54,657,1,0,0,0,56,674,1,0,0,0,58,682,1,0,0,0,60,696,1,0,0,0,62,705,
        1,0,0,0,64,713,1,0,0,0,66,719,1,0,0,0,68,732,1,0,0,0,70,737,1,0,
        0,0,72,740,1,0,0,0,74,742,1,0,0,0,76,746,1,0,0,0,78,748,1,0,0,0,
        80,751,1,0,0,0,82,754,1,0,0,0,84,771,1,0,0,0,86,783,1,0,0,0,88,793,
        1,0,0,0,90,795,1,0,0,0,92,808,1,0,0,0,94,810,1,0,0,0,96,816,1,0,
        0,0,98,822,1,0,0,0,100,850,1,0,0,0,102,862,1,0,0,0,104,864,1,0,0,
        0,106,870,1,0,0,0,108,879,1,0,0,0,110,899,1,0,0,0,112,908,1,0,0,
        0,114,915,1,0,0,0,116,917,1,0,0,0,118,927,1,0,0,0,120,936,1,0,0,
        0,122,945,1,0,0,0,124,963,1,0,0,0,126,969,1,0,0,0,128,975,1,0,0,
        0,130,983,1,0,0,0,132,985,1,0,0,0,134,993,1,0,0,0,136,1005,1,0,0,
        0,138,1027,1,0,0,0,140,1039,1,0,0,0,142,1061,1,0,0,0,144,1069,1,
        0,0,0,146,1077,1,0,0,0,148,1085,1,0,0,0,150,1095,1,0,0,0,152,1097,
        1,0,0,0,154,1101,1,0,0,0,156,1104,1,0,0,0,158,1110,1,0,0,0,160,1128,
        1,0,0,0,162,1141,1,0,0,0,164,1149,1,0,0,0,166,1165,1,0,0,0,168,1173,
        1,0,0,0,170,1178,1,0,0,0,172,1197,1,0,0,0,174,1205,1,0,0,0,176,1207,
        1,0,0,0,178,1210,1,0,0,0,180,1213,1,0,0,0,182,1237,1,0,0,0,184,1243,
        1,0,0,0,186,1245,1,0,0,0,188,1254,1,0,0,0,190,1258,1,0,0,0,192,1289,
        1,0,0,0,194,1312,1,0,0,0,196,1319,1,0,0,0,198,1321,1,0,0,0,200,1332,
        1,0,0,0,202,1336,1,0,0,0,204,1344,1,0,0,0,206,1347,1,0,0,0,208,1350,
        1,0,0,0,210,1353,1,0,0,0,212,1361,1,0,0,0,214,1368,1,0,0,0,216,1380,
        1,0,0,0,218,1386,1,0,0,0,220,1394,1,0,0,0,222,1396,1,0,0,0,224,1398,
        1,0,0,0,226,1404,1,0,0,0,228,1412,1,0,0,0,230,1414,1,0,0,0,232,1421,
        1,0,0,0,234,1427,1,0,0,0,236,1449,1,0,0,0,238,1457,1,0,0,0,240,1469,
        1,0,0,0,242,1471,1,0,0,0,244,1476,1,0,0,0,246,1481,1,0,0,0,248,1486,
        1,0,0,0,250,1491,1,0,0,0,252,1497,1,0,0,0,254,1512,1,0,0,0,256,1522,
        1,0,0,0,258,1529,1,0,0,0,260,1544,1,0,0,0,262,1547,1,0,0,0,264,1556,
        1,0,0,0,266,1558,1,0,0,0,268,1560,1,0,0,0,270,1585,1,0,0,0,272,1587,
        1,0,0,0,274,1612,1,0,0,0,276,1614,1,0,0,0,278,1619,1,0,0,0,280,1627,
        1,0,0,0,282,1637,1,0,0,0,284,1643,1,0,0,0,286,1649,1,0,0,0,288,1653,
        1,0,0,0,290,1656,1,0,0,0,292,1664,1,0,0,0,294,1669,1,0,0,0,296,1677,
        1,0,0,0,298,1692,1,0,0,0,300,1694,1,0,0,0,302,1696,1,0,0,0,304,1698,
        1,0,0,0,306,1700,1,0,0,0,308,1705,1,0,0,0,310,1710,1,0,0,0,312,1738,
        1,0,0,0,314,1740,1,0,0,0,316,1760,1,0,0,0,318,1782,1,0,0,0,320,1784,
        1,0,0,0,322,1789,1,0,0,0,324,1793,1,0,0,0,326,1795,1,0,0,0,328,1797,
        1,0,0,0,330,1799,1,0,0,0,332,1807,1,0,0,0,334,1813,1,0,0,0,336,1815,
        1,0,0,0,338,1822,1,0,0,0,340,1829,1,0,0,0,342,1831,1,0,0,0,344,1833,
        1,0,0,0,346,1844,1,0,0,0,348,1846,1,0,0,0,350,1851,1,0,0,0,352,1854,
        1,0,0,0,354,1857,1,0,0,0,356,1862,1,0,0,0,358,1888,1,0,0,0,360,1901,
        1,0,0,0,362,1907,1,0,0,0,364,1909,1,0,0,0,366,1912,1,0,0,0,368,1929,
        1,0,0,0,370,1936,1,0,0,0,372,1948,1,0,0,0,374,1962,1,0,0,0,376,1964,
        1,0,0,0,378,1971,1,0,0,0,380,1973,1,0,0,0,382,383,6,0,-1,0,383,384,
        7,0,0,0,384,398,3,4,2,0,385,386,5,4,0,0,386,398,3,4,2,0,387,388,
        7,1,0,0,388,398,3,0,0,16,389,398,3,2,1,0,390,391,5,45,0,0,391,392,
        3,0,0,0,392,393,5,138,0,0,393,394,3,0,0,0,394,395,5,31,0,0,395,396,
        3,0,0,1,396,398,1,0,0,0,397,382,1,0,0,0,397,385,1,0,0,0,397,387,
        1,0,0,0,397,389,1,0,0,0,397,390,1,0,0,0,398,440,1,0,0,0,399,400,
        10,15,0,0,400,401,7,2,0,0,401,439,3,0,0,15,402,403,10,14,0,0,403,
        404,7,3,0,0,404,439,3,0,0,15,405,406,10,13,0,0,406,407,7,4,0,0,407,
        439,3,0,0,14,408,409,10,12,0,0,409,410,5,110,0,0,410,439,3,0,0,13,
        411,412,10,11,0,0,412,413,7,5,0,0,413,439,3,0,0,12,414,415,10,8,
        0,0,415,416,7,6,0,0,416,439,3,0,0,9,417,418,10,7,0,0,418,419,7,7,
        0,0,419,439,3,0,0,8,420,421,10,6,0,0,421,422,5,102,0,0,422,439,3,
        0,0,7,423,424,10,5,0,0,424,425,7,8,0,0,425,439,3,0,0,6,426,427,10,
        4,0,0,427,428,5,46,0,0,428,439,3,0,0,5,429,430,10,3,0,0,430,431,
        5,119,0,0,431,439,3,0,0,4,432,433,10,10,0,0,433,434,7,9,0,0,434,
        439,3,4,2,0,435,436,10,9,0,0,436,437,5,6,0,0,437,439,3,4,2,0,438,
        399,1,0,0,0,438,402,1,0,0,0,438,405,1,0,0,0,438,408,1,0,0,0,438,
        411,1,0,0,0,438,414,1,0,0,0,438,417,1,0,0,0,438,420,1,0,0,0,438,
        423,1,0,0,0,438,426,1,0,0,0,438,429,1,0,0,0,438,432,1,0,0,0,438,
        435,1,0,0,0,439,442,1,0,0,0,440,438,1,0,0,0,440,441,1,0,0,0,441,
        1,1,0,0,0,442,440,1,0,0,0,443,444,3,84,42,0,444,445,7,10,0,0,445,
        446,3,4,2,0,446,484,1,0,0,0,447,450,3,8,4,0,448,449,5,131,0,0,449,
        451,3,298,149,0,450,448,1,0,0,0,450,451,1,0,0,0,451,480,1,0,0,0,
        452,453,5,140,0,0,453,454,3,6,3,0,454,455,5,141,0,0,455,473,1,0,
        0,0,456,457,5,121,0,0,457,458,5,125,0,0,458,459,3,6,3,0,459,460,
        5,126,0,0,460,473,1,0,0,0,461,462,5,109,0,0,462,466,3,298,149,0,
        463,467,3,16,8,0,464,467,3,84,42,0,465,467,3,18,9,0,466,463,1,0,
        0,0,466,464,1,0,0,0,466,465,1,0,0,0,467,473,1,0,0,0,468,469,5,131,
        0,0,469,473,3,16,8,0,470,471,5,111,0,0,471,473,3,16,8,0,472,452,
        1,0,0,0,472,456,1,0,0,0,472,461,1,0,0,0,472,468,1,0,0,0,472,470,
        1,0,0,0,473,476,1,0,0,0,474,475,5,131,0,0,475,477,3,298,149,0,476,
        474,1,0,0,0,476,477,1,0,0,0,477,479,1,0,0,0,478,472,1,0,0,0,479,
        482,1,0,0,0,480,478,1,0,0,0,480,481,1,0,0,0,481,484,1,0,0,0,482,
        480,1,0,0,0,483,443,1,0,0,0,483,447,1,0,0,0,484,3,1,0,0,0,485,486,
        3,84,42,0,486,5,1,0,0,0,487,492,3,0,0,0,488,489,5,129,0,0,489,491,
        3,0,0,0,490,488,1,0,0,0,491,494,1,0,0,0,492,490,1,0,0,0,492,493,
        1,0,0,0,493,496,1,0,0,0,494,492,1,0,0,0,495,497,5,129,0,0,496,495,
        1,0,0,0,496,497,1,0,0,0,497,7,1,0,0,0,498,527,3,10,5,0,499,527,5,
        152,0,0,500,527,3,26,13,0,501,502,3,84,42,0,502,503,5,131,0,0,503,
        508,3,84,42,0,504,505,5,131,0,0,505,507,3,84,42,0,506,504,1,0,0,
        0,507,510,1,0,0,0,508,506,1,0,0,0,508,509,1,0,0,0,509,511,1,0,0,
        0,510,508,1,0,0,0,511,512,3,18,9,0,512,527,1,0,0,0,513,517,3,84,
        42,0,514,518,3,18,9,0,515,516,5,131,0,0,516,518,5,62,0,0,517,514,
        1,0,0,0,517,515,1,0,0,0,517,518,1,0,0,0,518,527,1,0,0,0,519,527,
        3,14,7,0,520,527,3,16,8,0,521,523,5,125,0,0,522,524,3,6,3,0,523,
        522,1,0,0,0,523,524,1,0,0,0,524,525,1,0,0,0,525,527,5,126,0,0,526,
        498,1,0,0,0,526,499,1,0,0,0,526,500,1,0,0,0,526,501,1,0,0,0,526,
        513,1,0,0,0,526,519,1,0,0,0,526,520,1,0,0,0,526,521,1,0,0,0,527,
        9,1,0,0,0,528,529,5,68,0,0,529,11,1,0,0,0,530,531,3,84,42,0,531,
        13,1,0,0,0,532,533,5,65,0,0,533,534,3,298,149,0,534,535,3,18,9,0,
        535,15,1,0,0,0,536,537,5,143,0,0,537,538,3,284,142,0,538,539,5,145,
        0,0,539,17,1,0,0,0,540,543,5,125,0,0,541,544,3,20,10,0,542,544,3,
        22,11,0,543,541,1,0,0,0,543,542,1,0,0,0,543,544,1,0,0,0,544,545,
        1,0,0,0,545,546,5,126,0,0,546,19,1,0,0,0,547,552,3,0,0,0,548,549,
        5,129,0,0,549,551,3,0,0,0,550,548,1,0,0,0,551,554,1,0,0,0,552,550,
        1,0,0,0,552,553,1,0,0,0,553,21,1,0,0,0,554,552,1,0,0,0,555,560,3,
        24,12,0,556,557,5,129,0,0,557,559,3,24,12,0,558,556,1,0,0,0,559,
        562,1,0,0,0,560,558,1,0,0,0,560,561,1,0,0,0,561,23,1,0,0,0,562,560,
        1,0,0,0,563,564,3,84,42,0,564,565,5,136,0,0,565,566,3,0,0,0,566,
        25,1,0,0,0,567,573,3,28,14,0,568,573,3,30,15,0,569,573,3,32,16,0,
        570,573,3,34,17,0,571,573,3,36,18,0,572,567,1,0,0,0,572,568,1,0,
        0,0,572,569,1,0,0,0,572,570,1,0,0,0,572,571,1,0,0,0,573,27,1,0,0,
        0,574,575,7,11,0,0,575,29,1,0,0,0,576,577,5,149,0,0,577,31,1,0,0,
        0,578,579,5,150,0,0,579,33,1,0,0,0,580,581,5,151,0,0,581,35,1,0,
        0,0,582,583,5,127,0,0,583,37,1,0,0,0,584,585,7,12,0,0,585,39,1,0,
        0,0,586,587,5,135,0,0,587,588,3,38,19,0,588,589,5,137,0,0,589,590,
        3,38,19,0,590,597,1,0,0,0,591,592,5,135,0,0,592,593,3,38,19,0,593,
        594,5,137,0,0,594,597,1,0,0,0,595,597,3,38,19,0,596,586,1,0,0,0,
        596,591,1,0,0,0,596,595,1,0,0,0,597,41,1,0,0,0,598,608,5,134,0,0,
        599,603,5,143,0,0,600,602,3,44,22,0,601,600,1,0,0,0,602,605,1,0,
        0,0,603,601,1,0,0,0,603,604,1,0,0,0,604,606,1,0,0,0,605,603,1,0,
        0,0,606,608,5,145,0,0,607,598,1,0,0,0,607,599,1,0,0,0,608,43,1,0,
        0,0,609,612,3,46,23,0,610,612,3,52,26,0,611,609,1,0,0,0,611,610,
        1,0,0,0,612,45,1,0,0,0,613,616,3,100,50,0,614,616,3,102,51,0,615,
        613,1,0,0,0,615,614,1,0,0,0,616,47,1,0,0,0,617,619,3,350,175,0,618,
        617,1,0,0,0,619,622,1,0,0,0,620,618,1,0,0,0,620,621,1,0,0,0,621,
        623,1,0,0,0,622,620,1,0,0,0,623,628,5,25,0,0,624,626,3,40,20,0,625,
        624,1,0,0,0,625,626,1,0,0,0,626,627,1,0,0,0,627,629,5,42,0,0,628,
        625,1,0,0,0,628,629,1,0,0,0,629,630,1,0,0,0,630,635,3,84,42,0,631,
        632,5,129,0,0,632,634,3,84,42,0,633,631,1,0,0,0,634,637,1,0,0,0,
        635,633,1,0,0,0,635,636,1,0,0,0,636,638,1,0,0,0,637,635,1,0,0,0,
        638,639,5,95,0,0,639,644,3,84,42,0,640,641,5,129,0,0,641,643,3,84,
        42,0,642,640,1,0,0,0,643,646,1,0,0,0,644,642,1,0,0,0,644,645,1,0,
        0,0,645,647,1,0,0,0,646,644,1,0,0,0,647,648,3,42,21,0,648,49,1,0,
        0,0,649,650,3,84,42,0,650,51,1,0,0,0,651,652,3,54,27,0,652,53,1,
        0,0,0,653,658,3,56,28,0,654,658,3,58,29,0,655,658,3,60,30,0,656,
        658,3,356,178,0,657,653,1,0,0,0,657,654,1,0,0,0,657,655,1,0,0,0,
        657,656,1,0,0,0,658,55,1,0,0,0,659,661,5,15,0,0,660,662,3,40,20,
        0,661,660,1,0,0,0,661,662,1,0,0,0,662,672,1,0,0,0,663,664,5,1,0,
        0,664,669,3,50,25,0,665,666,5,129,0,0,666,668,3,50,25,0,667,665,
        1,0,0,0,668,671,1,0,0,0,669,667,1,0,0,0,669,670,1,0,0,0,670,673,
        1,0,0,0,671,669,1,0,0,0,672,663,1,0,0,0,672,673,1,0,0,0,673,675,
        1,0,0,0,674,659,1,0,0,0,674,675,1,0,0,0,675,678,1,0,0,0,676,677,
        5,58,0,0,677,679,5,149,0,0,678,676,1,0,0,0,678,679,1,0,0,0,679,680,
        1,0,0,0,680,681,5,152,0,0,681,57,1,0,0,0,682,684,5,30,0,0,683,685,
        3,40,20,0,684,683,1,0,0,0,684,685,1,0,0,0,685,688,1,0,0,0,686,687,
        5,58,0,0,687,689,5,149,0,0,688,686,1,0,0,0,688,689,1,0,0,0,689,690,
        1,0,0,0,690,691,5,152,0,0,691,59,1,0,0,0,692,694,5,82,0,0,693,695,
        3,40,20,0,694,693,1,0,0,0,694,695,1,0,0,0,695,697,1,0,0,0,696,692,
        1,0,0,0,696,697,1,0,0,0,697,698,1,0,0,0,698,699,5,56,0,0,699,700,
        5,149,0,0,700,701,5,152,0,0,701,61,1,0,0,0,702,704,3,70,35,0,703,
        702,1,0,0,0,704,707,1,0,0,0,705,703,1,0,0,0,705,706,1,0,0,0,706,
        708,1,0,0,0,707,705,1,0,0,0,708,709,5,0,0,1,709,63,1,0,0,0,710,712,
        3,352,176,0,711,710,1,0,0,0,712,715,1,0,0,0,713,711,1,0,0,0,713,
        714,1,0,0,0,714,716,1,0,0,0,715,713,1,0,0,0,716,717,3,66,33,0,717,
        718,3,68,34,0,718,65,1,0,0,0,719,721,5,64,0,0,720,722,3,40,20,0,
        721,720,1,0,0,0,721,722,1,0,0,0,722,67,1,0,0,0,723,733,5,134,0,0,
        724,728,5,143,0,0,725,727,3,70,35,0,726,725,1,0,0,0,727,730,1,0,
        0,0,728,726,1,0,0,0,728,729,1,0,0,0,729,731,1,0,0,0,730,728,1,0,
        0,0,731,733,5,145,0,0,732,723,1,0,0,0,732,724,1,0,0,0,733,69,1,0,
        0,0,734,738,3,76,38,0,735,738,3,82,41,0,736,738,3,86,43,0,737,734,
        1,0,0,0,737,735,1,0,0,0,737,736,1,0,0,0,738,71,1,0,0,0,739,741,3,
        74,37,0,740,739,1,0,0,0,740,741,1,0,0,0,741,73,1,0,0,0,742,743,7,
        13,0,0,743,75,1,0,0,0,744,747,3,78,39,0,745,747,3,80,40,0,746,744,
        1,0,0,0,746,745,1,0,0,0,747,77,1,0,0,0,748,749,3,72,36,0,749,750,
        3,98,49,0,750,79,1,0,0,0,751,752,3,72,36,0,752,753,3,102,51,0,753,
        81,1,0,0,0,754,755,3,72,36,0,755,760,5,3,0,0,756,757,5,135,0,0,757,
        758,3,38,19,0,758,759,5,137,0,0,759,761,1,0,0,0,760,756,1,0,0,0,
        760,761,1,0,0,0,761,763,1,0,0,0,762,764,3,38,19,0,763,762,1,0,0,
        0,763,764,1,0,0,0,764,765,1,0,0,0,765,766,5,41,0,0,766,767,3,84,
        42,0,767,768,3,42,21,0,768,83,1,0,0,0,769,770,5,122,0,0,770,772,
        5,112,0,0,771,769,1,0,0,0,771,772,1,0,0,0,772,778,1,0,0,0,773,774,
        3,38,19,0,774,775,5,112,0,0,775,777,1,0,0,0,776,773,1,0,0,0,777,
        780,1,0,0,0,778,776,1,0,0,0,778,779,1,0,0,0,779,781,1,0,0,0,780,
        778,1,0,0,0,781,782,3,38,19,0,782,85,1,0,0,0,783,784,3,74,37,0,784,
        786,5,47,0,0,785,787,5,4,0,0,786,785,1,0,0,0,786,787,1,0,0,0,787,
        788,1,0,0,0,788,789,3,88,44,0,789,790,3,42,21,0,790,87,1,0,0,0,791,
        794,3,90,45,0,792,794,3,92,46,0,793,791,1,0,0,0,793,792,1,0,0,0,
        794,89,1,0,0,0,795,798,3,84,42,0,796,797,5,112,0,0,797,799,5,108,
        0,0,798,796,1,0,0,0,798,799,1,0,0,0,799,91,1,0,0,0,800,801,3,84,
        42,0,801,802,5,112,0,0,802,805,5,127,0,0,803,804,5,112,0,0,804,806,
        5,108,0,0,805,803,1,0,0,0,805,806,1,0,0,0,806,809,1,0,0,0,807,809,
        3,94,47,0,808,800,1,0,0,0,808,807,1,0,0,0,809,93,1,0,0,0,810,812,
        3,378,189,0,811,813,3,96,48,0,812,811,1,0,0,0,813,814,1,0,0,0,814,
        812,1,0,0,0,814,815,1,0,0,0,815,95,1,0,0,0,816,817,5,140,0,0,817,
        818,3,0,0,0,818,819,5,141,0,0,819,97,1,0,0,0,820,823,3,54,27,0,821,
        823,3,100,50,0,822,820,1,0,0,0,822,821,1,0,0,0,823,99,1,0,0,0,824,
        851,3,48,24,0,825,851,3,64,32,0,826,851,3,104,52,0,827,851,3,156,
        78,0,828,851,3,242,121,0,829,851,3,244,122,0,830,851,3,246,123,0,
        831,851,3,348,174,0,832,851,3,248,124,0,833,851,3,250,125,0,834,
        851,3,306,153,0,835,851,3,276,138,0,836,851,3,280,140,0,837,851,
        3,292,146,0,838,851,3,334,167,0,839,851,3,368,184,0,840,851,3,370,
        185,0,841,851,3,128,64,0,842,851,3,136,68,0,843,851,3,162,81,0,844,
        851,3,140,70,0,845,851,3,234,117,0,846,851,3,214,107,0,847,851,3,
        218,109,0,848,851,3,226,113,0,849,851,3,238,119,0,850,824,1,0,0,
        0,850,825,1,0,0,0,850,826,1,0,0,0,850,827,1,0,0,0,850,828,1,0,0,
        0,850,829,1,0,0,0,850,830,1,0,0,0,850,831,1,0,0,0,850,832,1,0,0,
        0,850,833,1,0,0,0,850,834,1,0,0,0,850,835,1,0,0,0,850,836,1,0,0,
        0,850,837,1,0,0,0,850,838,1,0,0,0,850,839,1,0,0,0,850,840,1,0,0,
        0,850,841,1,0,0,0,850,842,1,0,0,0,850,843,1,0,0,0,850,844,1,0,0,
        0,850,845,1,0,0,0,850,846,1,0,0,0,850,847,1,0,0,0,850,848,1,0,0,
        0,850,849,1,0,0,0,851,101,1,0,0,0,852,863,3,166,83,0,853,863,3,278,
        139,0,854,863,3,290,145,0,855,863,3,294,147,0,856,863,3,296,148,
        0,857,863,3,252,126,0,858,863,3,268,134,0,859,863,3,272,136,0,860,
        863,3,308,154,0,861,863,3,310,155,0,862,852,1,0,0,0,862,853,1,0,
        0,0,862,854,1,0,0,0,862,855,1,0,0,0,862,856,1,0,0,0,862,857,1,0,
        0,0,862,858,1,0,0,0,862,859,1,0,0,0,862,860,1,0,0,0,862,861,1,0,
        0,0,863,103,1,0,0,0,864,865,3,106,53,0,865,866,5,97,0,0,866,867,
        3,108,54,0,867,868,3,124,62,0,868,105,1,0,0,0,869,871,5,2,0,0,870,
        869,1,0,0,0,870,871,1,0,0,0,871,875,1,0,0,0,872,874,3,352,176,0,
        873,872,1,0,0,0,874,877,1,0,0,0,875,873,1,0,0,0,875,876,1,0,0,0,
        876,107,1,0,0,0,877,875,1,0,0,0,878,880,5,4,0,0,879,878,1,0,0,0,
        879,880,1,0,0,0,880,882,1,0,0,0,881,883,3,40,20,0,882,881,1,0,0,
        0,882,883,1,0,0,0,883,885,1,0,0,0,884,886,3,340,170,0,885,884,1,
        0,0,0,885,886,1,0,0,0,886,889,1,0,0,0,887,890,3,110,55,0,888,890,
        3,112,56,0,889,887,1,0,0,0,889,888,1,0,0,0,890,891,1,0,0,0,891,889,
        1,0,0,0,891,892,1,0,0,0,892,896,1,0,0,0,893,895,3,114,57,0,894,893,
        1,0,0,0,895,898,1,0,0,0,896,894,1,0,0,0,896,897,1,0,0,0,897,109,
        1,0,0,0,898,896,1,0,0,0,899,900,7,14,0,0,900,905,3,130,65,0,901,
        902,5,129,0,0,902,904,3,130,65,0,903,901,1,0,0,0,904,907,1,0,0,0,
        905,903,1,0,0,0,905,906,1,0,0,0,906,111,1,0,0,0,907,905,1,0,0,0,
        908,909,7,15,0,0,909,910,3,138,69,0,910,113,1,0,0,0,911,916,3,116,
        58,0,912,916,3,118,59,0,913,916,3,120,60,0,914,916,3,122,61,0,915,
        911,1,0,0,0,915,912,1,0,0,0,915,913,1,0,0,0,915,914,1,0,0,0,916,
        115,1,0,0,0,917,918,5,29,0,0,918,919,5,42,0,0,919,924,3,142,71,0,
        920,921,5,129,0,0,921,923,3,142,71,0,922,920,1,0,0,0,923,926,1,0,
        0,0,924,922,1,0,0,0,924,925,1,0,0,0,925,117,1,0,0,0,926,924,1,0,
        0,0,927,928,5,100,0,0,928,933,3,144,72,0,929,930,5,129,0,0,930,932,
        3,144,72,0,931,929,1,0,0,0,932,935,1,0,0,0,933,931,1,0,0,0,933,934,
        1,0,0,0,934,119,1,0,0,0,935,933,1,0,0,0,936,937,5,51,0,0,937,942,
        3,146,73,0,938,939,5,129,0,0,939,941,3,146,73,0,940,938,1,0,0,0,
        941,944,1,0,0,0,942,940,1,0,0,0,942,943,1,0,0,0,943,121,1,0,0,0,
        944,942,1,0,0,0,945,946,5,27,0,0,946,951,3,148,74,0,947,948,5,129,
        0,0,948,950,3,148,74,0,949,947,1,0,0,0,950,953,1,0,0,0,951,949,1,
        0,0,0,951,952,1,0,0,0,952,123,1,0,0,0,953,951,1,0,0,0,954,964,5,
        134,0,0,955,959,5,143,0,0,956,958,3,126,63,0,957,956,1,0,0,0,958,
        961,1,0,0,0,959,957,1,0,0,0,959,960,1,0,0,0,960,962,1,0,0,0,961,
        959,1,0,0,0,962,964,5,145,0,0,963,954,1,0,0,0,963,955,1,0,0,0,964,
        125,1,0,0,0,965,970,3,78,39,0,966,970,3,150,75,0,967,970,3,82,41,
        0,968,970,3,86,43,0,969,965,1,0,0,0,969,966,1,0,0,0,969,967,1,0,
        0,0,969,968,1,0,0,0,970,127,1,0,0,0,971,973,5,84,0,0,972,974,3,40,
        20,0,973,972,1,0,0,0,973,974,1,0,0,0,974,976,1,0,0,0,975,971,1,0,
        0,0,975,976,1,0,0,0,976,977,1,0,0,0,977,978,5,92,0,0,978,979,3,132,
        66,0,979,980,7,14,0,0,980,981,3,134,67,0,981,982,3,42,21,0,982,129,
        1,0,0,0,983,984,3,134,67,0,984,131,1,0,0,0,985,990,3,84,42,0,986,
        987,5,131,0,0,987,989,3,84,42,0,988,986,1,0,0,0,989,992,1,0,0,0,
        990,988,1,0,0,0,990,991,1,0,0,0,991,133,1,0,0,0,992,990,1,0,0,0,
        993,998,3,84,42,0,994,995,5,131,0,0,995,997,3,84,42,0,996,994,1,
        0,0,0,997,1000,1,0,0,0,998,996,1,0,0,0,998,999,1,0,0,0,999,135,1,
        0,0,0,1000,998,1,0,0,0,1001,1003,5,19,0,0,1002,1004,3,40,20,0,1003,
        1002,1,0,0,0,1003,1004,1,0,0,0,1004,1006,1,0,0,0,1005,1001,1,0,0,
        0,1005,1006,1,0,0,0,1006,1007,1,0,0,0,1007,1008,5,17,0,0,1008,1013,
        3,84,42,0,1009,1010,5,131,0,0,1010,1012,3,84,42,0,1011,1009,1,0,
        0,0,1012,1015,1,0,0,0,1013,1011,1,0,0,0,1013,1014,1,0,0,0,1014,1016,
        1,0,0,0,1015,1013,1,0,0,0,1016,1017,7,15,0,0,1017,1022,3,84,42,0,
        1018,1019,5,131,0,0,1019,1021,3,84,42,0,1020,1018,1,0,0,0,1021,1024,
        1,0,0,0,1022,1020,1,0,0,0,1022,1023,1,0,0,0,1023,1025,1,0,0,0,1024,
        1022,1,0,0,0,1025,1026,3,42,21,0,1026,137,1,0,0,0,1027,1032,3,84,
        42,0,1028,1029,5,131,0,0,1029,1031,3,84,42,0,1030,1028,1,0,0,0,1031,
        1034,1,0,0,0,1032,1030,1,0,0,0,1032,1033,1,0,0,0,1033,139,1,0,0,
        0,1034,1032,1,0,0,0,1035,1037,5,28,0,0,1036,1038,3,40,20,0,1037,
        1036,1,0,0,0,1037,1038,1,0,0,0,1038,1040,1,0,0,0,1039,1035,1,0,0,
        0,1039,1040,1,0,0,0,1040,1041,1,0,0,0,1041,1042,5,29,0,0,1042,1047,
        3,84,42,0,1043,1044,5,131,0,0,1044,1046,3,84,42,0,1045,1043,1,0,
        0,0,1046,1049,1,0,0,0,1047,1045,1,0,0,0,1047,1048,1,0,0,0,1048,1050,
        1,0,0,0,1049,1047,1,0,0,0,1050,1051,5,42,0,0,1051,1056,3,84,42,0,
        1052,1053,5,131,0,0,1053,1055,3,84,42,0,1054,1052,1,0,0,0,1055,1058,
        1,0,0,0,1056,1054,1,0,0,0,1056,1057,1,0,0,0,1057,1059,1,0,0,0,1058,
        1056,1,0,0,0,1059,1060,3,42,21,0,1060,141,1,0,0,0,1061,1066,3,84,
        42,0,1062,1063,5,131,0,0,1063,1065,3,84,42,0,1064,1062,1,0,0,0,1065,
        1068,1,0,0,0,1066,1064,1,0,0,0,1066,1067,1,0,0,0,1067,143,1,0,0,
        0,1068,1066,1,0,0,0,1069,1074,3,84,42,0,1070,1071,5,131,0,0,1071,
        1073,3,84,42,0,1072,1070,1,0,0,0,1073,1076,1,0,0,0,1074,1072,1,0,
        0,0,1074,1075,1,0,0,0,1075,145,1,0,0,0,1076,1074,1,0,0,0,1077,1082,
        3,84,42,0,1078,1079,5,131,0,0,1079,1081,3,84,42,0,1080,1078,1,0,
        0,0,1081,1084,1,0,0,0,1082,1080,1,0,0,0,1082,1083,1,0,0,0,1083,147,
        1,0,0,0,1084,1082,1,0,0,0,1085,1090,3,84,42,0,1086,1087,5,131,0,
        0,1087,1089,3,84,42,0,1088,1086,1,0,0,0,1089,1092,1,0,0,0,1090,1088,
        1,0,0,0,1090,1091,1,0,0,0,1091,149,1,0,0,0,1092,1090,1,0,0,0,1093,
        1096,3,152,76,0,1094,1096,3,154,77,0,1095,1093,1,0,0,0,1095,1094,
        1,0,0,0,1096,151,1,0,0,0,1097,1098,3,72,36,0,1098,1099,5,59,0,0,
        1099,1100,3,102,51,0,1100,153,1,0,0,0,1101,1102,3,72,36,0,1102,1103,
        3,102,51,0,1103,155,1,0,0,0,1104,1105,3,106,53,0,1105,1106,5,14,
        0,0,1106,1107,3,158,79,0,1107,1108,3,124,62,0,1108,157,1,0,0,0,1109,
        1111,5,4,0,0,1110,1109,1,0,0,0,1110,1111,1,0,0,0,1111,1113,1,0,0,
        0,1112,1114,3,40,20,0,1113,1112,1,0,0,0,1113,1114,1,0,0,0,1114,1116,
        1,0,0,0,1115,1117,3,340,170,0,1116,1115,1,0,0,0,1116,1117,1,0,0,
        0,1117,1120,1,0,0,0,1118,1121,3,160,80,0,1119,1121,3,112,56,0,1120,
        1118,1,0,0,0,1120,1119,1,0,0,0,1120,1121,1,0,0,0,1121,1125,1,0,0,
        0,1122,1124,3,114,57,0,1123,1122,1,0,0,0,1124,1127,1,0,0,0,1125,
        1123,1,0,0,0,1125,1126,1,0,0,0,1126,159,1,0,0,0,1127,1125,1,0,0,
        0,1128,1129,7,14,0,0,1129,1134,3,164,82,0,1130,1131,5,129,0,0,1131,
        1133,3,164,82,0,1132,1130,1,0,0,0,1133,1136,1,0,0,0,1134,1132,1,
        0,0,0,1134,1135,1,0,0,0,1135,161,1,0,0,0,1136,1134,1,0,0,0,1137,
        1139,5,84,0,0,1138,1140,3,40,20,0,1139,1138,1,0,0,0,1139,1140,1,
        0,0,0,1140,1142,1,0,0,0,1141,1137,1,0,0,0,1141,1142,1,0,0,0,1142,
        1143,1,0,0,0,1143,1144,5,89,0,0,1144,1145,3,84,42,0,1145,1146,7,
        14,0,0,1146,1147,3,84,42,0,1147,1148,3,42,21,0,1148,163,1,0,0,0,
        1149,1150,3,84,42,0,1150,165,1,0,0,0,1151,1154,3,172,86,0,1152,1155,
        5,35,0,0,1153,1155,3,352,176,0,1154,1152,1,0,0,0,1154,1153,1,0,0,
        0,1155,1157,1,0,0,0,1156,1158,3,180,90,0,1157,1156,1,0,0,0,1157,
        1158,1,0,0,0,1158,1166,1,0,0,0,1159,1162,3,168,84,0,1160,1162,3,
        170,85,0,1161,1159,1,0,0,0,1161,1160,1,0,0,0,1162,1163,1,0,0,0,1163,
        1164,3,180,90,0,1164,1166,1,0,0,0,1165,1151,1,0,0,0,1165,1161,1,
        0,0,0,1166,1168,1,0,0,0,1167,1169,3,330,165,0,1168,1167,1,0,0,0,
        1168,1169,1,0,0,0,1169,1170,1,0,0,0,1170,1171,3,124,62,0,1171,167,
        1,0,0,0,1172,1174,5,21,0,0,1173,1172,1,0,0,0,1173,1174,1,0,0,0,1174,
        1175,1,0,0,0,1175,1176,5,32,0,0,1176,169,1,0,0,0,1177,1179,3,178,
        89,0,1178,1177,1,0,0,0,1178,1179,1,0,0,0,1179,1181,1,0,0,0,1180,
        1182,5,26,0,0,1181,1180,1,0,0,0,1181,1182,1,0,0,0,1182,1184,1,0,
        0,0,1183,1185,5,2,0,0,1184,1183,1,0,0,0,1184,1185,1,0,0,0,1185,1187,
        1,0,0,0,1186,1188,7,16,0,0,1187,1186,1,0,0,0,1187,1188,1,0,0,0,1188,
        1190,1,0,0,0,1189,1191,7,17,0,0,1190,1189,1,0,0,0,1190,1191,1,0,
        0,0,1191,171,1,0,0,0,1192,1194,3,168,84,0,1193,1195,3,174,87,0,1194,
        1193,1,0,0,0,1194,1195,1,0,0,0,1195,1198,1,0,0,0,1196,1198,3,170,
        85,0,1197,1192,1,0,0,0,1197,1196,1,0,0,0,1198,1202,1,0,0,0,1199,
        1201,3,352,176,0,1200,1199,1,0,0,0,1201,1204,1,0,0,0,1202,1200,1,
        0,0,0,1202,1203,1,0,0,0,1203,173,1,0,0,0,1204,1202,1,0,0,0,1205,
        1206,3,176,88,0,1206,175,1,0,0,0,1207,1208,3,170,85,0,1208,1209,
        3,180,90,0,1209,177,1,0,0,0,1210,1211,7,18,0,0,1211,179,1,0,0,0,
        1212,1214,5,4,0,0,1213,1212,1,0,0,0,1213,1214,1,0,0,0,1214,1222,
        1,0,0,0,1215,1218,3,182,91,0,1216,1219,3,192,96,0,1217,1219,3,112,
        56,0,1218,1216,1,0,0,0,1218,1217,1,0,0,0,1218,1219,1,0,0,0,1219,
        1223,1,0,0,0,1220,1223,3,192,96,0,1221,1223,3,112,56,0,1222,1215,
        1,0,0,0,1222,1220,1,0,0,0,1222,1221,1,0,0,0,1223,1227,1,0,0,0,1224,
        1226,3,184,92,0,1225,1224,1,0,0,0,1226,1229,1,0,0,0,1227,1225,1,
        0,0,0,1227,1228,1,0,0,0,1228,181,1,0,0,0,1229,1227,1,0,0,0,1230,
        1231,5,135,0,0,1231,1232,3,38,19,0,1232,1234,5,137,0,0,1233,1235,
        3,38,19,0,1234,1233,1,0,0,0,1234,1235,1,0,0,0,1235,1238,1,0,0,0,
        1236,1238,3,38,19,0,1237,1230,1,0,0,0,1237,1236,1,0,0,0,1238,183,
        1,0,0,0,1239,1244,3,114,57,0,1240,1244,3,186,93,0,1241,1244,3,188,
        94,0,1242,1244,3,190,95,0,1243,1239,1,0,0,0,1243,1240,1,0,0,0,1243,
        1241,1,0,0,0,1243,1242,1,0,0,0,1244,185,1,0,0,0,1245,1246,5,12,0,
        0,1246,1251,3,84,42,0,1247,1248,5,131,0,0,1248,1250,3,84,42,0,1249,
        1247,1,0,0,0,1250,1253,1,0,0,0,1251,1249,1,0,0,0,1251,1252,1,0,0,
        0,1252,187,1,0,0,0,1253,1251,1,0,0,0,1254,1255,5,53,0,0,1255,1256,
        5,69,0,0,1256,1257,3,236,118,0,1257,189,1,0,0,0,1258,1259,5,36,0,
        0,1259,1260,5,11,0,0,1260,1265,3,240,120,0,1261,1262,5,129,0,0,1262,
        1264,3,240,120,0,1263,1261,1,0,0,0,1264,1267,1,0,0,0,1265,1263,1,
        0,0,0,1265,1266,1,0,0,0,1266,191,1,0,0,0,1267,1265,1,0,0,0,1268,
        1270,3,196,98,0,1269,1268,1,0,0,0,1270,1271,1,0,0,0,1271,1269,1,
        0,0,0,1271,1272,1,0,0,0,1272,1274,1,0,0,0,1273,1275,3,194,97,0,1274,
        1273,1,0,0,0,1274,1275,1,0,0,0,1275,1279,1,0,0,0,1276,1278,3,196,
        98,0,1277,1276,1,0,0,0,1278,1281,1,0,0,0,1279,1277,1,0,0,0,1279,
        1280,1,0,0,0,1280,1290,1,0,0,0,1281,1279,1,0,0,0,1282,1286,3,194,
        97,0,1283,1285,3,196,98,0,1284,1283,1,0,0,0,1285,1288,1,0,0,0,1286,
        1284,1,0,0,0,1286,1287,1,0,0,0,1287,1290,1,0,0,0,1288,1286,1,0,0,
        0,1289,1269,1,0,0,0,1289,1282,1,0,0,0,1290,193,1,0,0,0,1291,1300,
        3,340,170,0,1292,1294,5,71,0,0,1293,1295,5,66,0,0,1294,1293,1,0,
        0,0,1294,1295,1,0,0,0,1295,1301,1,0,0,0,1296,1298,5,66,0,0,1297,
        1299,5,71,0,0,1298,1297,1,0,0,0,1298,1299,1,0,0,0,1299,1301,1,0,
        0,0,1300,1292,1,0,0,0,1300,1296,1,0,0,0,1300,1301,1,0,0,0,1301,1313,
        1,0,0,0,1302,1304,5,71,0,0,1303,1305,5,66,0,0,1304,1303,1,0,0,0,
        1304,1305,1,0,0,0,1305,1311,1,0,0,0,1306,1308,5,66,0,0,1307,1309,
        5,71,0,0,1308,1307,1,0,0,0,1308,1309,1,0,0,0,1309,1311,1,0,0,0,1310,
        1302,1,0,0,0,1310,1306,1,0,0,0,1311,1313,1,0,0,0,1312,1291,1,0,0,
        0,1312,1310,1,0,0,0,1313,195,1,0,0,0,1314,1320,3,198,99,0,1315,1320,
        3,202,101,0,1316,1320,3,206,103,0,1317,1320,3,208,104,0,1318,1320,
        3,210,105,0,1319,1314,1,0,0,0,1319,1315,1,0,0,0,1319,1316,1,0,0,
        0,1319,1317,1,0,0,0,1319,1318,1,0,0,0,1320,197,1,0,0,0,1321,1326,
        3,200,100,0,1322,1323,5,129,0,0,1323,1325,3,216,108,0,1324,1322,
        1,0,0,0,1325,1328,1,0,0,0,1326,1324,1,0,0,0,1326,1327,1,0,0,0,1327,
        199,1,0,0,0,1328,1326,1,0,0,0,1329,1333,5,133,0,0,1330,1331,5,98,
        0,0,1331,1333,5,11,0,0,1332,1329,1,0,0,0,1332,1330,1,0,0,0,1333,
        1334,1,0,0,0,1334,1335,3,216,108,0,1335,201,1,0,0,0,1336,1341,3,
        204,102,0,1337,1338,5,129,0,0,1338,1340,3,220,110,0,1339,1337,1,
        0,0,0,1340,1343,1,0,0,0,1341,1339,1,0,0,0,1341,1342,1,0,0,0,1342,
        203,1,0,0,0,1343,1341,1,0,0,0,1344,1345,7,19,0,0,1345,1346,3,220,
        110,0,1346,205,1,0,0,0,1347,1348,7,20,0,0,1348,1349,3,222,111,0,
        1349,207,1,0,0,0,1350,1351,7,21,0,0,1351,1352,3,224,112,0,1352,209,
        1,0,0,0,1353,1358,3,212,106,0,1354,1355,5,129,0,0,1355,1357,3,228,
        114,0,1356,1354,1,0,0,0,1357,1360,1,0,0,0,1358,1356,1,0,0,0,1358,
        1359,1,0,0,0,1359,211,1,0,0,0,1360,1358,1,0,0,0,1361,1362,7,22,0,
        0,1362,1363,3,228,114,0,1363,213,1,0,0,0,1364,1366,5,84,0,0,1365,
        1367,3,40,20,0,1366,1365,1,0,0,0,1366,1367,1,0,0,0,1367,1369,1,0,
        0,0,1368,1364,1,0,0,0,1368,1369,1,0,0,0,1369,1370,1,0,0,0,1370,1371,
        5,99,0,0,1371,1375,3,84,42,0,1372,1376,5,133,0,0,1373,1374,5,98,
        0,0,1374,1376,5,11,0,0,1375,1372,1,0,0,0,1375,1373,1,0,0,0,1376,
        1377,1,0,0,0,1377,1378,3,134,67,0,1378,1379,3,42,21,0,1379,215,1,
        0,0,0,1380,1381,3,134,67,0,1381,217,1,0,0,0,1382,1384,5,84,0,0,1383,
        1385,3,40,20,0,1384,1383,1,0,0,0,1384,1385,1,0,0,0,1385,1387,1,0,
        0,0,1386,1382,1,0,0,0,1386,1387,1,0,0,0,1387,1388,1,0,0,0,1388,1389,
        5,90,0,0,1389,1390,3,132,66,0,1390,1391,7,19,0,0,1391,1392,3,134,
        67,0,1392,1393,3,42,21,0,1393,219,1,0,0,0,1394,1395,3,134,67,0,1395,
        221,1,0,0,0,1396,1397,3,134,67,0,1397,223,1,0,0,0,1398,1399,3,134,
        67,0,1399,225,1,0,0,0,1400,1402,5,84,0,0,1401,1403,3,40,20,0,1402,
        1401,1,0,0,0,1402,1403,1,0,0,0,1403,1405,1,0,0,0,1404,1400,1,0,0,
        0,1404,1405,1,0,0,0,1405,1406,1,0,0,0,1406,1407,5,80,0,0,1407,1408,
        3,132,66,0,1408,1409,7,22,0,0,1409,1410,3,134,67,0,1410,1411,3,42,
        21,0,1411,227,1,0,0,0,1412,1413,3,134,67,0,1413,229,1,0,0,0,1414,
        1417,3,232,116,0,1415,1416,5,131,0,0,1416,1418,3,232,116,0,1417,
        1415,1,0,0,0,1418,1419,1,0,0,0,1419,1417,1,0,0,0,1419,1420,1,0,0,
        0,1420,231,1,0,0,0,1421,1422,3,84,42,0,1422,233,1,0,0,0,1423,1425,
        5,54,0,0,1424,1426,3,40,20,0,1425,1424,1,0,0,0,1425,1426,1,0,0,0,
        1426,1428,1,0,0,0,1427,1423,1,0,0,0,1427,1428,1,0,0,0,1428,1429,
        1,0,0,0,1429,1430,5,53,0,0,1430,1435,3,84,42,0,1431,1432,5,131,0,
        0,1432,1434,3,84,42,0,1433,1431,1,0,0,0,1434,1437,1,0,0,0,1435,1433,
        1,0,0,0,1435,1436,1,0,0,0,1436,1438,1,0,0,0,1437,1435,1,0,0,0,1438,
        1439,5,69,0,0,1439,1444,3,84,42,0,1440,1441,5,131,0,0,1441,1443,
        3,84,42,0,1442,1440,1,0,0,0,1443,1446,1,0,0,0,1444,1442,1,0,0,0,
        1444,1445,1,0,0,0,1445,1447,1,0,0,0,1446,1444,1,0,0,0,1447,1448,
        3,42,21,0,1448,235,1,0,0,0,1449,1454,3,84,42,0,1450,1451,5,131,0,
        0,1451,1453,3,84,42,0,1452,1450,1,0,0,0,1453,1456,1,0,0,0,1454,1452,
        1,0,0,0,1454,1455,1,0,0,0,1455,237,1,0,0,0,1456,1454,1,0,0,0,1457,
        1462,5,37,0,0,1458,1460,3,40,20,0,1459,1458,1,0,0,0,1459,1460,1,
        0,0,0,1460,1461,1,0,0,0,1461,1463,5,69,0,0,1462,1459,1,0,0,0,1462,
        1463,1,0,0,0,1463,1464,1,0,0,0,1464,1465,3,84,42,0,1465,1466,5,11,
        0,0,1466,1467,3,84,42,0,1467,1468,3,42,21,0,1468,239,1,0,0,0,1469,
        1470,3,84,42,0,1470,241,1,0,0,0,1471,1472,3,106,53,0,1472,1473,5,
        23,0,0,1473,1474,3,158,79,0,1474,1475,3,124,62,0,1475,243,1,0,0,
        0,1476,1477,3,106,53,0,1477,1478,5,13,0,0,1478,1479,3,158,79,0,1479,
        1480,3,124,62,0,1480,245,1,0,0,0,1481,1482,3,106,53,0,1482,1483,
        5,88,0,0,1483,1484,3,158,79,0,1484,1485,3,124,62,0,1485,247,1,0,
        0,0,1486,1487,3,106,53,0,1487,1488,5,7,0,0,1488,1489,3,158,79,0,
        1489,1490,3,124,62,0,1490,249,1,0,0,0,1491,1492,3,106,53,0,1492,
        1493,5,7,0,0,1493,1494,5,88,0,0,1494,1495,3,158,79,0,1495,1496,3,
        124,62,0,1496,251,1,0,0,0,1497,1498,3,172,86,0,1498,1506,5,20,0,
        0,1499,1501,3,180,90,0,1500,1499,1,0,0,0,1500,1501,1,0,0,0,1501,
        1503,1,0,0,0,1502,1504,3,330,165,0,1503,1502,1,0,0,0,1503,1504,1,
        0,0,0,1504,1507,1,0,0,0,1505,1507,3,254,127,0,1506,1500,1,0,0,0,
        1506,1505,1,0,0,0,1507,1508,1,0,0,0,1508,1509,3,124,62,0,1509,253,
        1,0,0,0,1510,1513,3,256,128,0,1511,1513,3,258,129,0,1512,1510,1,
        0,0,0,1512,1511,1,0,0,0,1513,255,1,0,0,0,1514,1516,3,180,90,0,1515,
        1514,1,0,0,0,1515,1516,1,0,0,0,1516,1517,1,0,0,0,1517,1523,5,42,
        0,0,1518,1520,5,4,0,0,1519,1521,5,42,0,0,1520,1519,1,0,0,0,1520,
        1521,1,0,0,0,1521,1523,1,0,0,0,1522,1515,1,0,0,0,1522,1518,1,0,0,
        0,1522,1523,1,0,0,0,1523,1524,1,0,0,0,1524,1525,3,260,130,0,1525,
        1526,5,95,0,0,1526,1527,3,260,130,0,1527,257,1,0,0,0,1528,1530,3,
        180,90,0,1529,1528,1,0,0,0,1529,1530,1,0,0,0,1530,1531,1,0,0,0,1531,
        1532,5,125,0,0,1532,1533,3,260,130,0,1533,1534,5,129,0,0,1534,1539,
        3,260,130,0,1535,1536,5,129,0,0,1536,1538,3,260,130,0,1537,1535,
        1,0,0,0,1538,1541,1,0,0,0,1539,1537,1,0,0,0,1539,1540,1,0,0,0,1540,
        1542,1,0,0,0,1541,1539,1,0,0,0,1542,1543,5,126,0,0,1543,259,1,0,
        0,0,1544,1545,3,262,131,0,1545,261,1,0,0,0,1546,1548,3,264,132,0,
        1547,1546,1,0,0,0,1547,1548,1,0,0,0,1548,1552,1,0,0,0,1549,1550,
        3,38,19,0,1550,1551,7,20,0,0,1551,1553,1,0,0,0,1552,1549,1,0,0,0,
        1552,1553,1,0,0,0,1553,1554,1,0,0,0,1554,1555,3,222,111,0,1555,263,
        1,0,0,0,1556,1557,3,266,133,0,1557,265,1,0,0,0,1558,1559,3,340,170,
        0,1559,267,1,0,0,0,1560,1561,3,172,86,0,1561,1562,5,9,0,0,1562,1563,
        3,270,135,0,1563,1564,3,124,62,0,1564,269,1,0,0,0,1565,1571,3,180,
        90,0,1566,1567,5,69,0,0,1567,1568,3,260,130,0,1568,1569,5,136,0,
        0,1569,1570,3,260,130,0,1570,1572,1,0,0,0,1571,1566,1,0,0,0,1571,
        1572,1,0,0,0,1572,1586,1,0,0,0,1573,1575,5,4,0,0,1574,1573,1,0,0,
        0,1574,1575,1,0,0,0,1575,1583,1,0,0,0,1576,1578,5,69,0,0,1577,1576,
        1,0,0,0,1577,1578,1,0,0,0,1578,1579,1,0,0,0,1579,1580,3,260,130,
        0,1580,1581,5,136,0,0,1581,1582,3,260,130,0,1582,1584,1,0,0,0,1583,
        1577,1,0,0,0,1583,1584,1,0,0,0,1584,1586,1,0,0,0,1585,1565,1,0,0,
        0,1585,1574,1,0,0,0,1586,271,1,0,0,0,1587,1588,3,172,86,0,1588,1589,
        5,93,0,0,1589,1590,3,274,137,0,1590,1591,3,124,62,0,1591,273,1,0,
        0,0,1592,1598,3,180,90,0,1593,1594,5,39,0,0,1594,1595,3,260,130,
        0,1595,1596,5,94,0,0,1596,1597,3,260,130,0,1597,1599,1,0,0,0,1598,
        1593,1,0,0,0,1598,1599,1,0,0,0,1599,1613,1,0,0,0,1600,1602,5,4,0,
        0,1601,1600,1,0,0,0,1601,1602,1,0,0,0,1602,1610,1,0,0,0,1603,1605,
        5,39,0,0,1604,1603,1,0,0,0,1604,1605,1,0,0,0,1605,1606,1,0,0,0,1606,
        1607,3,260,130,0,1607,1608,5,94,0,0,1608,1609,3,260,130,0,1609,1611,
        1,0,0,0,1610,1604,1,0,0,0,1610,1611,1,0,0,0,1611,1613,1,0,0,0,1612,
        1592,1,0,0,0,1612,1601,1,0,0,0,1613,275,1,0,0,0,1614,1615,3,106,
        53,0,1615,1616,5,8,0,0,1616,1617,3,158,79,0,1617,1618,3,124,62,0,
        1618,277,1,0,0,0,1619,1620,3,172,86,0,1620,1621,5,87,0,0,1621,1623,
        3,180,90,0,1622,1624,3,330,165,0,1623,1622,1,0,0,0,1623,1624,1,0,
        0,0,1624,1625,1,0,0,0,1625,1626,3,124,62,0,1626,279,1,0,0,0,1627,
        1628,3,106,53,0,1628,1629,5,43,0,0,1629,1630,3,158,79,0,1630,1631,
        3,282,141,0,1631,281,1,0,0,0,1632,1638,5,134,0,0,1633,1634,5,143,
        0,0,1634,1635,3,284,142,0,1635,1636,5,145,0,0,1636,1638,1,0,0,0,
        1637,1632,1,0,0,0,1637,1633,1,0,0,0,1638,283,1,0,0,0,1639,1642,3,
        126,63,0,1640,1642,3,286,143,0,1641,1639,1,0,0,0,1641,1640,1,0,0,
        0,1642,1645,1,0,0,0,1643,1641,1,0,0,0,1643,1644,1,0,0,0,1644,1647,
        1,0,0,0,1645,1643,1,0,0,0,1646,1648,3,288,144,0,1647,1646,1,0,0,
        0,1647,1648,1,0,0,0,1648,285,1,0,0,0,1649,1650,3,72,36,0,1650,1651,
        5,83,0,0,1651,1652,3,102,51,0,1652,287,1,0,0,0,1653,1654,3,72,36,
        0,1654,1655,3,0,0,0,1655,289,1,0,0,0,1656,1657,3,172,86,0,1657,1658,
        5,33,0,0,1658,1660,3,180,90,0,1659,1661,3,330,165,0,1660,1659,1,
        0,0,0,1660,1661,1,0,0,0,1661,1662,1,0,0,0,1662,1663,3,282,141,0,
        1663,291,1,0,0,0,1664,1665,3,106,53,0,1665,1666,5,75,0,0,1666,1667,
        3,158,79,0,1667,1668,3,282,141,0,1668,293,1,0,0,0,1669,1670,3,172,
        86,0,1670,1671,5,10,0,0,1671,1673,3,180,90,0,1672,1674,3,330,165,
        0,1673,1672,1,0,0,0,1673,1674,1,0,0,0,1674,1675,1,0,0,0,1675,1676,
        3,282,141,0,1676,295,1,0,0,0,1677,1678,3,172,86,0,1678,1680,5,52,
        0,0,1679,1681,7,11,0,0,1680,1679,1,0,0,0,1680,1681,1,0,0,0,1681,
        1683,1,0,0,0,1682,1684,3,180,90,0,1683,1682,1,0,0,0,1683,1684,1,
        0,0,0,1684,1686,1,0,0,0,1685,1687,3,330,165,0,1686,1685,1,0,0,0,
        1686,1687,1,0,0,0,1687,1688,1,0,0,0,1688,1689,3,282,141,0,1689,297,
        1,0,0,0,1690,1693,3,302,151,0,1691,1693,3,300,150,0,1692,1690,1,
        0,0,0,1692,1691,1,0,0,0,1693,299,1,0,0,0,1694,1695,3,230,115,0,1695,
        301,1,0,0,0,1696,1697,3,304,152,0,1697,303,1,0,0,0,1698,1699,3,84,
        42,0,1699,305,1,0,0,0,1700,1701,3,106,53,0,1701,1702,5,50,0,0,1702,
        1703,3,158,79,0,1703,1704,3,124,62,0,1704,307,1,0,0,0,1705,1706,
        3,172,86,0,1706,1707,5,40,0,0,1707,1708,3,312,156,0,1708,1709,3,
        124,62,0,1709,309,1,0,0,0,1710,1711,3,172,86,0,1711,1712,5,93,0,
        0,1712,1713,5,40,0,0,1713,1714,3,312,156,0,1714,1715,3,124,62,0,
        1715,311,1,0,0,0,1716,1718,3,180,90,0,1717,1719,3,330,165,0,1718,
        1717,1,0,0,0,1718,1719,1,0,0,0,1719,1722,1,0,0,0,1720,1721,5,69,
        0,0,1721,1723,3,314,157,0,1722,1720,1,0,0,0,1722,1723,1,0,0,0,1723,
        1729,1,0,0,0,1724,1725,5,42,0,0,1725,1726,3,320,160,0,1726,1727,
        5,95,0,0,1727,1728,3,320,160,0,1728,1730,1,0,0,0,1729,1724,1,0,0,
        0,1729,1730,1,0,0,0,1730,1739,1,0,0,0,1731,1733,5,4,0,0,1732,1731,
        1,0,0,0,1732,1733,1,0,0,0,1733,1734,1,0,0,0,1734,1735,3,320,160,
        0,1735,1736,5,95,0,0,1736,1737,3,320,160,0,1737,1739,1,0,0,0,1738,
        1716,1,0,0,0,1738,1732,1,0,0,0,1739,313,1,0,0,0,1740,1741,3,316,
        158,0,1741,315,1,0,0,0,1742,1744,3,40,20,0,1743,1742,1,0,0,0,1743,
        1744,1,0,0,0,1744,1745,1,0,0,0,1745,1747,3,318,159,0,1746,1748,3,
        330,165,0,1747,1746,1,0,0,0,1747,1748,1,0,0,0,1748,1761,1,0,0,0,
        1749,1751,3,40,20,0,1750,1749,1,0,0,0,1750,1751,1,0,0,0,1751,1752,
        1,0,0,0,1752,1761,3,330,165,0,1753,1755,3,216,108,0,1754,1756,3,
        340,170,0,1755,1754,1,0,0,0,1755,1756,1,0,0,0,1756,1761,1,0,0,0,
        1757,1758,3,340,170,0,1758,1759,3,216,108,0,1759,1761,1,0,0,0,1760,
        1743,1,0,0,0,1760,1750,1,0,0,0,1760,1753,1,0,0,0,1760,1757,1,0,0,
        0,1761,317,1,0,0,0,1762,1764,3,196,98,0,1763,1762,1,0,0,0,1764,1765,
        1,0,0,0,1765,1763,1,0,0,0,1765,1766,1,0,0,0,1766,1768,1,0,0,0,1767,
        1769,3,194,97,0,1768,1767,1,0,0,0,1768,1769,1,0,0,0,1769,1773,1,
        0,0,0,1770,1772,3,196,98,0,1771,1770,1,0,0,0,1772,1775,1,0,0,0,1773,
        1771,1,0,0,0,1773,1774,1,0,0,0,1774,1783,1,0,0,0,1775,1773,1,0,0,
        0,1776,1778,3,194,97,0,1777,1779,3,196,98,0,1778,1777,1,0,0,0,1779,
        1780,1,0,0,0,1780,1778,1,0,0,0,1780,1781,1,0,0,0,1781,1783,1,0,0,
        0,1782,1763,1,0,0,0,1782,1776,1,0,0,0,1783,319,1,0,0,0,1784,1785,
        3,322,161,0,1785,321,1,0,0,0,1786,1787,3,222,111,0,1787,1788,5,131,
        0,0,1788,1790,1,0,0,0,1789,1786,1,0,0,0,1789,1790,1,0,0,0,1790,1791,
        1,0,0,0,1791,1792,3,324,162,0,1792,323,1,0,0,0,1793,1794,3,326,163,
        0,1794,325,1,0,0,0,1795,1796,3,328,164,0,1796,327,1,0,0,0,1797,1798,
        3,84,42,0,1798,329,1,0,0,0,1799,1800,3,332,166,0,1800,331,1,0,0,
        0,1801,1808,5,136,0,0,1802,1808,5,113,0,0,1803,1805,5,24,0,0,1804,
        1806,7,23,0,0,1805,1804,1,0,0,0,1805,1806,1,0,0,0,1806,1808,1,0,
        0,0,1807,1801,1,0,0,0,1807,1802,1,0,0,0,1807,1803,1,0,0,0,1808,1809,
        1,0,0,0,1809,1810,3,0,0,0,1810,333,1,0,0,0,1811,1814,3,336,168,0,
        1812,1814,3,338,169,0,1813,1811,1,0,0,0,1813,1812,1,0,0,0,1814,335,
        1,0,0,0,1815,1817,5,63,0,0,1816,1818,3,40,20,0,1817,1816,1,0,0,0,
        1817,1818,1,0,0,0,1818,1819,1,0,0,0,1819,1820,3,204,102,0,1820,1821,
        3,124,62,0,1821,337,1,0,0,0,1822,1824,5,63,0,0,1823,1825,3,40,20,
        0,1824,1823,1,0,0,0,1824,1825,1,0,0,0,1825,1826,1,0,0,0,1826,1827,
        3,344,172,0,1827,1828,3,124,62,0,1828,339,1,0,0,0,1829,1830,3,342,
        171,0,1830,341,1,0,0,0,1831,1832,3,344,172,0,1832,343,1,0,0,0,1833,
        1837,5,140,0,0,1834,1835,3,346,173,0,1835,1836,5,110,0,0,1836,1838,
        1,0,0,0,1837,1834,1,0,0,0,1837,1838,1,0,0,0,1838,1839,1,0,0,0,1839,
        1840,3,346,173,0,1840,1841,5,141,0,0,1841,345,1,0,0,0,1842,1845,
        3,26,13,0,1843,1845,3,12,6,0,1844,1842,1,0,0,0,1844,1843,1,0,0,0,
        1845,347,1,0,0,0,1846,1847,3,106,53,0,1847,1848,5,61,0,0,1848,1849,
        3,158,79,0,1849,1850,3,124,62,0,1850,349,1,0,0,0,1851,1852,5,121,
        0,0,1852,1853,3,354,177,0,1853,351,1,0,0,0,1854,1855,5,121,0,0,1855,
        1856,3,354,177,0,1856,353,1,0,0,0,1857,1858,3,216,108,0,1858,355,
        1,0,0,0,1859,1861,3,352,176,0,1860,1859,1,0,0,0,1861,1864,1,0,0,
        0,1862,1860,1,0,0,0,1862,1863,1,0,0,0,1863,1865,1,0,0,0,1864,1862,
        1,0,0,0,1865,1866,7,24,0,0,1866,1876,3,358,179,0,1867,1868,5,1,0,
        0,1868,1873,3,50,25,0,1869,1870,5,129,0,0,1870,1872,3,50,25,0,1871,
        1869,1,0,0,0,1872,1875,1,0,0,0,1873,1871,1,0,0,0,1873,1874,1,0,0,
        0,1874,1877,1,0,0,0,1875,1873,1,0,0,0,1876,1867,1,0,0,0,1876,1877,
        1,0,0,0,1877,1878,1,0,0,0,1878,1879,3,360,180,0,1879,357,1,0,0,0,
        1880,1882,3,40,20,0,1881,1880,1,0,0,0,1881,1882,1,0,0,0,1882,1886,
        1,0,0,0,1883,1887,5,133,0,0,1884,1885,5,98,0,0,1885,1887,5,11,0,
        0,1886,1883,1,0,0,0,1886,1884,1,0,0,0,1887,1889,1,0,0,0,1888,1881,
        1,0,0,0,1888,1889,1,0,0,0,1889,1890,1,0,0,0,1890,1891,3,216,108,
        0,1891,359,1,0,0,0,1892,1902,5,134,0,0,1893,1897,5,143,0,0,1894,
        1896,3,362,181,0,1895,1894,1,0,0,0,1896,1899,1,0,0,0,1897,1895,1,
        0,0,0,1897,1898,1,0,0,0,1898,1900,1,0,0,0,1899,1897,1,0,0,0,1900,
        1902,5,145,0,0,1901,1892,1,0,0,0,1901,1893,1,0,0,0,1902,361,1,0,
        0,0,1903,1908,3,78,39,0,1904,1908,3,364,182,0,1905,1908,3,82,41,
        0,1906,1908,3,86,43,0,1907,1903,1,0,0,0,1907,1904,1,0,0,0,1907,1905,
        1,0,0,0,1907,1906,1,0,0,0,1908,363,1,0,0,0,1909,1910,3,366,183,0,
        1910,365,1,0,0,0,1911,1913,5,35,0,0,1912,1911,1,0,0,0,1912,1913,
        1,0,0,0,1913,1915,1,0,0,0,1914,1916,7,22,0,0,1915,1914,1,0,0,0,1915,
        1916,1,0,0,0,1916,1917,1,0,0,0,1917,1919,3,228,114,0,1918,1920,3,
        192,96,0,1919,1918,1,0,0,0,1919,1920,1,0,0,0,1920,1922,1,0,0,0,1921,
        1923,3,330,165,0,1922,1921,1,0,0,0,1922,1923,1,0,0,0,1923,1924,1,
        0,0,0,1924,1925,3,360,180,0,1925,367,1,0,0,0,1926,1928,3,352,176,
        0,1927,1926,1,0,0,0,1928,1931,1,0,0,0,1929,1927,1,0,0,0,1929,1930,
        1,0,0,0,1930,1932,1,0,0,0,1931,1929,1,0,0,0,1932,1933,3,372,186,
        0,1933,1934,3,374,187,0,1934,369,1,0,0,0,1935,1937,5,86,0,0,1936,
        1935,1,0,0,0,1936,1937,1,0,0,0,1937,1938,1,0,0,0,1938,1942,5,57,
        0,0,1939,1941,3,352,176,0,1940,1939,1,0,0,0,1941,1944,1,0,0,0,1942,
        1940,1,0,0,0,1942,1943,1,0,0,0,1943,1945,1,0,0,0,1944,1942,1,0,0,
        0,1945,1946,3,372,186,0,1946,1947,3,374,187,0,1947,371,1,0,0,0,1948,
        1950,5,73,0,0,1949,1951,3,40,20,0,1950,1949,1,0,0,0,1950,1951,1,
        0,0,0,1951,373,1,0,0,0,1952,1963,5,134,0,0,1953,1958,5,143,0,0,1954,
        1957,3,70,35,0,1955,1957,3,376,188,0,1956,1954,1,0,0,0,1956,1955,
        1,0,0,0,1957,1960,1,0,0,0,1958,1956,1,0,0,0,1958,1959,1,0,0,0,1959,
        1961,1,0,0,0,1960,1958,1,0,0,0,1961,1963,5,145,0,0,1962,1952,1,0,
        0,0,1962,1953,1,0,0,0,1963,375,1,0,0,0,1964,1965,3,72,36,0,1965,
        1966,5,38,0,0,1966,1967,3,0,0,0,1967,1968,5,134,0,0,1968,377,1,0,
        0,0,1969,1972,3,90,45,0,1970,1972,3,380,190,0,1971,1969,1,0,0,0,
        1971,1970,1,0,0,0,1972,379,1,0,0,0,1973,1974,3,84,42,0,1974,1975,
        5,112,0,0,1975,1978,5,127,0,0,1976,1977,5,112,0,0,1977,1979,5,108,
        0,0,1978,1976,1,0,0,0,1978,1979,1,0,0,0,1979,381,1,0,0,0,235,397,
        438,440,450,466,472,476,480,483,492,496,508,517,523,526,543,552,
        560,572,596,603,607,611,615,620,625,628,635,644,657,661,669,672,
        674,678,684,688,694,696,705,713,721,728,732,737,740,746,760,763,
        771,778,786,793,798,805,808,814,822,850,862,870,875,879,882,885,
        889,891,896,905,915,924,933,942,951,959,963,969,973,975,990,998,
        1003,1005,1013,1022,1032,1037,1039,1047,1056,1066,1074,1082,1090,
        1095,1110,1113,1116,1120,1125,1134,1139,1141,1154,1157,1161,1165,
        1168,1173,1178,1181,1184,1187,1190,1194,1197,1202,1213,1218,1222,
        1227,1234,1237,1243,1251,1265,1271,1274,1279,1286,1289,1294,1298,
        1300,1304,1308,1310,1312,1319,1326,1332,1341,1358,1366,1368,1375,
        1384,1386,1402,1404,1419,1425,1427,1435,1444,1454,1459,1462,1500,
        1503,1506,1512,1515,1520,1522,1529,1539,1547,1552,1571,1574,1577,
        1583,1585,1598,1601,1604,1610,1612,1623,1637,1641,1643,1647,1660,
        1673,1680,1683,1686,1692,1718,1722,1729,1732,1738,1743,1747,1750,
        1755,1760,1765,1768,1773,1780,1782,1789,1805,1807,1813,1817,1824,
        1837,1844,1862,1873,1876,1881,1886,1888,1897,1901,1907,1912,1915,
        1919,1922,1929,1936,1942,1950,1956,1958,1962,1971,1978
    ];

    private static __ATN: antlr.ATN;
    public static get _ATN(): antlr.ATN {
        if (!KerMLParser.__ATN) {
            KerMLParser.__ATN = new antlr.ATNDeserializer().deserialize(KerMLParser._serializedATN);
        }

        return KerMLParser.__ATN;
    }


    private static readonly vocabulary = new antlr.Vocabulary(KerMLParser.literalNames, KerMLParser.symbolicNames, []);

    public override get vocabulary(): antlr.Vocabulary {
        return KerMLParser.vocabulary;
    }

    private static readonly decisionsToDFA = KerMLParser._ATN.decisionToState.map( (ds: antlr.DecisionState, index: number) => new antlr.DFA(ds, index) );
}

export class OwnedExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeReference(): TypeReferenceContext | null {
        return this.getRuleContext(0, TypeReferenceContext);
    }
    public ISTYPE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ISTYPE, 0);
    }
    public HASTYPE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.HASTYPE, 0);
    }
    public AT_SIGN(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.AT_SIGN, 0);
    }
    public AS(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.AS, 0);
    }
    public ALL(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ALL, 0);
    }
    public ownedExpression(): OwnedExpressionContext[];
    public ownedExpression(i: number): OwnedExpressionContext | null;
    public ownedExpression(i?: number): OwnedExpressionContext[] | OwnedExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(OwnedExpressionContext);
        }

        return this.getRuleContext(i, OwnedExpressionContext);
    }
    public PLUS(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.PLUS, 0);
    }
    public MINUS(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.MINUS, 0);
    }
    public TILDE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.TILDE, 0);
    }
    public NOT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.NOT, 0);
    }
    public primaryExpression(): PrimaryExpressionContext | null {
        return this.getRuleContext(0, PrimaryExpressionContext);
    }
    public IF(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.IF, 0);
    }
    public QUESTION(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.QUESTION, 0);
    }
    public ELSE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ELSE, 0);
    }
    public STAR_STAR(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.STAR_STAR, 0);
    }
    public CARET(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.CARET, 0);
    }
    public STAR(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.STAR, 0);
    }
    public SLASH(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SLASH, 0);
    }
    public PERCENT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.PERCENT, 0);
    }
    public DOT_DOT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.DOT_DOT, 0);
    }
    public LT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LT, 0);
    }
    public GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.GT, 0);
    }
    public LE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LE, 0);
    }
    public GE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.GE, 0);
    }
    public EQ_EQ(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.EQ_EQ, 0);
    }
    public BANG_EQ(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.BANG_EQ, 0);
    }
    public EQ_EQ_EQ(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.EQ_EQ_EQ, 0);
    }
    public BANG_EQ_EQ(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.BANG_EQ_EQ, 0);
    }
    public AMP(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.AMP, 0);
    }
    public AND(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.AND, 0);
    }
    public XOR(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.XOR, 0);
    }
    public PIPE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.PIPE, 0);
    }
    public OR(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.OR, 0);
    }
    public IMPLIES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.IMPLIES, 0);
    }
    public QUESTION_QUESTION(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.QUESTION_QUESTION, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedExpression;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedExpression) {
             listener.enterOwnedExpression(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedExpression) {
             listener.exitOwnedExpression(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedExpression) {
            return visitor.visitOwnedExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PrimaryExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public typeReference(): TypeReferenceContext | null {
        return this.getRuleContext(0, TypeReferenceContext);
    }
    public AT_AT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.AT_AT, 0);
    }
    public META(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.META, 0);
    }
    public baseExpression(): BaseExpressionContext | null {
        return this.getRuleContext(0, BaseExpressionContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public featureChainMember(): FeatureChainMemberContext[];
    public featureChainMember(i: number): FeatureChainMemberContext | null;
    public featureChainMember(i?: number): FeatureChainMemberContext[] | FeatureChainMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(FeatureChainMemberContext);
        }

        return this.getRuleContext(i, FeatureChainMemberContext);
    }
    public LBRACK(): antlr.TerminalNode[];
    public LBRACK(i: number): antlr.TerminalNode | null;
    public LBRACK(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.LBRACK);
    	} else {
    		return this.getToken(KerMLParser.LBRACK, i);
    	}
    }
    public sequenceExpressionList(): SequenceExpressionListContext[];
    public sequenceExpressionList(i: number): SequenceExpressionListContext | null;
    public sequenceExpressionList(i?: number): SequenceExpressionListContext[] | SequenceExpressionListContext | null {
        if (i === undefined) {
            return this.getRuleContexts(SequenceExpressionListContext);
        }

        return this.getRuleContext(i, SequenceExpressionListContext);
    }
    public RBRACK(): antlr.TerminalNode[];
    public RBRACK(i: number): antlr.TerminalNode | null;
    public RBRACK(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.RBRACK);
    	} else {
    		return this.getToken(KerMLParser.RBRACK, i);
    	}
    }
    public HASH(): antlr.TerminalNode[];
    public HASH(i: number): antlr.TerminalNode | null;
    public HASH(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.HASH);
    	} else {
    		return this.getToken(KerMLParser.HASH, i);
    	}
    }
    public LPAREN(): antlr.TerminalNode[];
    public LPAREN(i: number): antlr.TerminalNode | null;
    public LPAREN(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.LPAREN);
    	} else {
    		return this.getToken(KerMLParser.LPAREN, i);
    	}
    }
    public RPAREN(): antlr.TerminalNode[];
    public RPAREN(i: number): antlr.TerminalNode | null;
    public RPAREN(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.RPAREN);
    	} else {
    		return this.getToken(KerMLParser.RPAREN, i);
    	}
    }
    public ARROW(): antlr.TerminalNode[];
    public ARROW(i: number): antlr.TerminalNode | null;
    public ARROW(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.ARROW);
    	} else {
    		return this.getToken(KerMLParser.ARROW, i);
    	}
    }
    public bodyExpression(): BodyExpressionContext[];
    public bodyExpression(i: number): BodyExpressionContext | null;
    public bodyExpression(i?: number): BodyExpressionContext[] | BodyExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(BodyExpressionContext);
        }

        return this.getRuleContext(i, BodyExpressionContext);
    }
    public DOT_QUESTION(): antlr.TerminalNode[];
    public DOT_QUESTION(i: number): antlr.TerminalNode | null;
    public DOT_QUESTION(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT_QUESTION);
    	} else {
    		return this.getToken(KerMLParser.DOT_QUESTION, i);
    	}
    }
    public argumentList(): ArgumentListContext[];
    public argumentList(i: number): ArgumentListContext | null;
    public argumentList(i?: number): ArgumentListContext[] | ArgumentListContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ArgumentListContext);
        }

        return this.getRuleContext(i, ArgumentListContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_primaryExpression;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterPrimaryExpression) {
             listener.enterPrimaryExpression(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitPrimaryExpression) {
             listener.exitPrimaryExpression(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitPrimaryExpression) {
            return visitor.visitPrimaryExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeReferenceContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_typeReference;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterTypeReference) {
             listener.enterTypeReference(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitTypeReference) {
             listener.exitTypeReference(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitTypeReference) {
            return visitor.visitTypeReference(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SequenceExpressionListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedExpression(): OwnedExpressionContext[];
    public ownedExpression(i: number): OwnedExpressionContext | null;
    public ownedExpression(i?: number): OwnedExpressionContext[] | OwnedExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(OwnedExpressionContext);
        }

        return this.getRuleContext(i, OwnedExpressionContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_sequenceExpressionList;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterSequenceExpressionList) {
             listener.enterSequenceExpressionList(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitSequenceExpressionList) {
             listener.exitSequenceExpressionList(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitSequenceExpressionList) {
            return visitor.visitSequenceExpressionList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BaseExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public nullExpression(): NullExpressionContext | null {
        return this.getRuleContext(0, NullExpressionContext);
    }
    public REGULAR_COMMENT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.REGULAR_COMMENT, 0);
    }
    public literalExpression(): LiteralExpressionContext | null {
        return this.getRuleContext(0, LiteralExpressionContext);
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public argumentList(): ArgumentListContext | null {
        return this.getRuleContext(0, ArgumentListContext);
    }
    public METADATA(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.METADATA, 0);
    }
    public constructorExpression(): ConstructorExpressionContext | null {
        return this.getRuleContext(0, ConstructorExpressionContext);
    }
    public bodyExpression(): BodyExpressionContext | null {
        return this.getRuleContext(0, BodyExpressionContext);
    }
    public LPAREN(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LPAREN, 0);
    }
    public RPAREN(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.RPAREN, 0);
    }
    public sequenceExpressionList(): SequenceExpressionListContext | null {
        return this.getRuleContext(0, SequenceExpressionListContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_baseExpression;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterBaseExpression) {
             listener.enterBaseExpression(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitBaseExpression) {
             listener.exitBaseExpression(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitBaseExpression) {
            return visitor.visitBaseExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NullExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public NULL(): antlr.TerminalNode {
        return this.getToken(KerMLParser.NULL, 0)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_nullExpression;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNullExpression) {
             listener.enterNullExpression(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNullExpression) {
             listener.exitNullExpression(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNullExpression) {
            return visitor.visitNullExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureReferenceExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureReferenceExpression;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureReferenceExpression) {
             listener.enterFeatureReferenceExpression(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureReferenceExpression) {
             listener.exitFeatureReferenceExpression(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureReferenceExpression) {
            return visitor.visitFeatureReferenceExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConstructorExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public NEW(): antlr.TerminalNode {
        return this.getToken(KerMLParser.NEW, 0)!;
    }
    public featureChainMember(): FeatureChainMemberContext {
        return this.getRuleContext(0, FeatureChainMemberContext)!;
    }
    public argumentList(): ArgumentListContext {
        return this.getRuleContext(0, ArgumentListContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_constructorExpression;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterConstructorExpression) {
             listener.enterConstructorExpression(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitConstructorExpression) {
             listener.exitConstructorExpression(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitConstructorExpression) {
            return visitor.visitConstructorExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BodyExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LBRACE(): antlr.TerminalNode {
        return this.getToken(KerMLParser.LBRACE, 0)!;
    }
    public functionBodyPart(): FunctionBodyPartContext {
        return this.getRuleContext(0, FunctionBodyPartContext)!;
    }
    public RBRACE(): antlr.TerminalNode {
        return this.getToken(KerMLParser.RBRACE, 0)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_bodyExpression;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterBodyExpression) {
             listener.enterBodyExpression(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitBodyExpression) {
             listener.exitBodyExpression(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitBodyExpression) {
            return visitor.visitBodyExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ArgumentListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LPAREN(): antlr.TerminalNode {
        return this.getToken(KerMLParser.LPAREN, 0)!;
    }
    public RPAREN(): antlr.TerminalNode {
        return this.getToken(KerMLParser.RPAREN, 0)!;
    }
    public positionalArgumentList(): PositionalArgumentListContext | null {
        return this.getRuleContext(0, PositionalArgumentListContext);
    }
    public namedArgumentList(): NamedArgumentListContext | null {
        return this.getRuleContext(0, NamedArgumentListContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_argumentList;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterArgumentList) {
             listener.enterArgumentList(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitArgumentList) {
             listener.exitArgumentList(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitArgumentList) {
            return visitor.visitArgumentList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PositionalArgumentListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedExpression(): OwnedExpressionContext[];
    public ownedExpression(i: number): OwnedExpressionContext | null;
    public ownedExpression(i?: number): OwnedExpressionContext[] | OwnedExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(OwnedExpressionContext);
        }

        return this.getRuleContext(i, OwnedExpressionContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_positionalArgumentList;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterPositionalArgumentList) {
             listener.enterPositionalArgumentList(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitPositionalArgumentList) {
             listener.exitPositionalArgumentList(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitPositionalArgumentList) {
            return visitor.visitPositionalArgumentList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamedArgumentListContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public namedArgument(): NamedArgumentContext[];
    public namedArgument(i: number): NamedArgumentContext | null;
    public namedArgument(i?: number): NamedArgumentContext[] | NamedArgumentContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NamedArgumentContext);
        }

        return this.getRuleContext(i, NamedArgumentContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_namedArgumentList;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNamedArgumentList) {
             listener.enterNamedArgumentList(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNamedArgumentList) {
             listener.exitNamedArgumentList(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNamedArgumentList) {
            return visitor.visitNamedArgumentList(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamedArgumentContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public EQ(): antlr.TerminalNode {
        return this.getToken(KerMLParser.EQ, 0)!;
    }
    public ownedExpression(): OwnedExpressionContext {
        return this.getRuleContext(0, OwnedExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_namedArgument;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNamedArgument) {
             listener.enterNamedArgument(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNamedArgument) {
             listener.exitNamedArgument(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNamedArgument) {
            return visitor.visitNamedArgument(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LiteralExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public literalBoolean(): LiteralBooleanContext | null {
        return this.getRuleContext(0, LiteralBooleanContext);
    }
    public literalString(): LiteralStringContext | null {
        return this.getRuleContext(0, LiteralStringContext);
    }
    public literalInteger(): LiteralIntegerContext | null {
        return this.getRuleContext(0, LiteralIntegerContext);
    }
    public literalReal(): LiteralRealContext | null {
        return this.getRuleContext(0, LiteralRealContext);
    }
    public literalInfinity(): LiteralInfinityContext | null {
        return this.getRuleContext(0, LiteralInfinityContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_literalExpression;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterLiteralExpression) {
             listener.enterLiteralExpression(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitLiteralExpression) {
             listener.exitLiteralExpression(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitLiteralExpression) {
            return visitor.visitLiteralExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LiteralBooleanContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public TRUE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.TRUE, 0);
    }
    public FALSE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.FALSE, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_literalBoolean;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterLiteralBoolean) {
             listener.enterLiteralBoolean(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitLiteralBoolean) {
             listener.exitLiteralBoolean(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitLiteralBoolean) {
            return visitor.visitLiteralBoolean(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LiteralStringContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public DOUBLE_STRING(): antlr.TerminalNode {
        return this.getToken(KerMLParser.DOUBLE_STRING, 0)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_literalString;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterLiteralString) {
             listener.enterLiteralString(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitLiteralString) {
             listener.exitLiteralString(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitLiteralString) {
            return visitor.visitLiteralString(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LiteralIntegerContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public INTEGER(): antlr.TerminalNode {
        return this.getToken(KerMLParser.INTEGER, 0)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_literalInteger;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterLiteralInteger) {
             listener.enterLiteralInteger(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitLiteralInteger) {
             listener.exitLiteralInteger(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitLiteralInteger) {
            return visitor.visitLiteralInteger(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LiteralRealContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public REAL(): antlr.TerminalNode {
        return this.getToken(KerMLParser.REAL, 0)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_literalReal;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterLiteralReal) {
             listener.enterLiteralReal(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitLiteralReal) {
             listener.exitLiteralReal(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitLiteralReal) {
            return visitor.visitLiteralReal(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LiteralInfinityContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public STAR(): antlr.TerminalNode {
        return this.getToken(KerMLParser.STAR, 0)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_literalInfinity;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterLiteralInfinity) {
             listener.enterLiteralInfinity(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitLiteralInfinity) {
             listener.exitLiteralInfinity(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitLiteralInfinity) {
            return visitor.visitLiteralInfinity(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENTIFIER(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.IDENTIFIER, 0);
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.STRING, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_name;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterName) {
             listener.enterName(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitName) {
             listener.exitName(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitName) {
            return visitor.visitName(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class IdentificationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LT, 0);
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.GT, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_identification;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterIdentification) {
             listener.enterIdentification(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitIdentification) {
             listener.exitIdentification(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitIdentification) {
            return visitor.visitIdentification(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class RelationshipBodyContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public SEMI(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SEMI, 0);
    }
    public LBRACE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LBRACE, 0);
    }
    public RBRACE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.RBRACE, 0);
    }
    public relationshipOwnedElement(): RelationshipOwnedElementContext[];
    public relationshipOwnedElement(i: number): RelationshipOwnedElementContext | null;
    public relationshipOwnedElement(i?: number): RelationshipOwnedElementContext[] | RelationshipOwnedElementContext | null {
        if (i === undefined) {
            return this.getRuleContexts(RelationshipOwnedElementContext);
        }

        return this.getRuleContext(i, RelationshipOwnedElementContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_relationshipBody;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterRelationshipBody) {
             listener.enterRelationshipBody(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitRelationshipBody) {
             listener.exitRelationshipBody(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitRelationshipBody) {
            return visitor.visitRelationshipBody(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class RelationshipOwnedElementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedRelatedElement(): OwnedRelatedElementContext | null {
        return this.getRuleContext(0, OwnedRelatedElementContext);
    }
    public ownedAnnotation(): OwnedAnnotationContext | null {
        return this.getRuleContext(0, OwnedAnnotationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_relationshipOwnedElement;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterRelationshipOwnedElement) {
             listener.enterRelationshipOwnedElement(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitRelationshipOwnedElement) {
             listener.exitRelationshipOwnedElement(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitRelationshipOwnedElement) {
            return visitor.visitRelationshipOwnedElement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedRelatedElementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public nonFeatureElement(): NonFeatureElementContext | null {
        return this.getRuleContext(0, NonFeatureElementContext);
    }
    public featureElement(): FeatureElementContext | null {
        return this.getRuleContext(0, FeatureElementContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedRelatedElement;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedRelatedElement) {
             listener.enterOwnedRelatedElement(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedRelatedElement) {
             listener.exitOwnedRelatedElement(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedRelatedElement) {
            return visitor.visitOwnedRelatedElement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DependencyContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public DEPENDENCY(): antlr.TerminalNode {
        return this.getToken(KerMLParser.DEPENDENCY, 0)!;
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public TO(): antlr.TerminalNode {
        return this.getToken(KerMLParser.TO, 0)!;
    }
    public relationshipBody(): RelationshipBodyContext {
        return this.getRuleContext(0, RelationshipBodyContext)!;
    }
    public prefixMetadataAnnotation(): PrefixMetadataAnnotationContext[];
    public prefixMetadataAnnotation(i: number): PrefixMetadataAnnotationContext | null;
    public prefixMetadataAnnotation(i?: number): PrefixMetadataAnnotationContext[] | PrefixMetadataAnnotationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(PrefixMetadataAnnotationContext);
        }

        return this.getRuleContext(i, PrefixMetadataAnnotationContext);
    }
    public FROM(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.FROM, 0);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_dependency;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterDependency) {
             listener.enterDependency(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitDependency) {
             listener.exitDependency(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitDependency) {
            return visitor.visitDependency(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AnnotationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_annotation;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterAnnotation) {
             listener.enterAnnotation(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitAnnotation) {
             listener.exitAnnotation(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitAnnotation) {
            return visitor.visitAnnotation(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedAnnotationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public annotatingElement(): AnnotatingElementContext {
        return this.getRuleContext(0, AnnotatingElementContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedAnnotation;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedAnnotation) {
             listener.enterOwnedAnnotation(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedAnnotation) {
             listener.exitOwnedAnnotation(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedAnnotation) {
            return visitor.visitOwnedAnnotation(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AnnotatingElementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public comment(): CommentContext | null {
        return this.getRuleContext(0, CommentContext);
    }
    public documentation(): DocumentationContext | null {
        return this.getRuleContext(0, DocumentationContext);
    }
    public textualRepresentation(): TextualRepresentationContext | null {
        return this.getRuleContext(0, TextualRepresentationContext);
    }
    public metadataFeature(): MetadataFeatureContext | null {
        return this.getRuleContext(0, MetadataFeatureContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_annotatingElement;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterAnnotatingElement) {
             listener.enterAnnotatingElement(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitAnnotatingElement) {
             listener.exitAnnotatingElement(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitAnnotatingElement) {
            return visitor.visitAnnotatingElement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class CommentContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public REGULAR_COMMENT(): antlr.TerminalNode {
        return this.getToken(KerMLParser.REGULAR_COMMENT, 0)!;
    }
    public COMMENT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COMMENT, 0);
    }
    public LOCALE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LOCALE, 0);
    }
    public DOUBLE_STRING(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.DOUBLE_STRING, 0);
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public ABOUT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ABOUT, 0);
    }
    public annotation(): AnnotationContext[];
    public annotation(i: number): AnnotationContext | null;
    public annotation(i?: number): AnnotationContext[] | AnnotationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AnnotationContext);
        }

        return this.getRuleContext(i, AnnotationContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_comment;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterComment) {
             listener.enterComment(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitComment) {
             listener.exitComment(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitComment) {
            return visitor.visitComment(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DocumentationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public DOC(): antlr.TerminalNode {
        return this.getToken(KerMLParser.DOC, 0)!;
    }
    public REGULAR_COMMENT(): antlr.TerminalNode {
        return this.getToken(KerMLParser.REGULAR_COMMENT, 0)!;
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public LOCALE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LOCALE, 0);
    }
    public DOUBLE_STRING(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.DOUBLE_STRING, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_documentation;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterDocumentation) {
             listener.enterDocumentation(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitDocumentation) {
             listener.exitDocumentation(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitDocumentation) {
            return visitor.visitDocumentation(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TextualRepresentationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LANGUAGE(): antlr.TerminalNode {
        return this.getToken(KerMLParser.LANGUAGE, 0)!;
    }
    public DOUBLE_STRING(): antlr.TerminalNode {
        return this.getToken(KerMLParser.DOUBLE_STRING, 0)!;
    }
    public REGULAR_COMMENT(): antlr.TerminalNode {
        return this.getToken(KerMLParser.REGULAR_COMMENT, 0)!;
    }
    public REP(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.REP, 0);
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_textualRepresentation;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterTextualRepresentation) {
             listener.enterTextualRepresentation(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitTextualRepresentation) {
             listener.exitTextualRepresentation(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitTextualRepresentation) {
            return visitor.visitTextualRepresentation(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class RootNamespaceContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public EOF(): antlr.TerminalNode {
        return this.getToken(KerMLParser.EOF, 0)!;
    }
    public namespaceBodyElement(): NamespaceBodyElementContext[];
    public namespaceBodyElement(i: number): NamespaceBodyElementContext | null;
    public namespaceBodyElement(i?: number): NamespaceBodyElementContext[] | NamespaceBodyElementContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NamespaceBodyElementContext);
        }

        return this.getRuleContext(i, NamespaceBodyElementContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_rootNamespace;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterRootNamespace) {
             listener.enterRootNamespace(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitRootNamespace) {
             listener.exitRootNamespace(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitRootNamespace) {
            return visitor.visitRootNamespace(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamespaceContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public namespaceDeclaration(): NamespaceDeclarationContext {
        return this.getRuleContext(0, NamespaceDeclarationContext)!;
    }
    public namespaceBody(): NamespaceBodyContext {
        return this.getRuleContext(0, NamespaceBodyContext)!;
    }
    public prefixMetadataMember(): PrefixMetadataMemberContext[];
    public prefixMetadataMember(i: number): PrefixMetadataMemberContext | null;
    public prefixMetadataMember(i?: number): PrefixMetadataMemberContext[] | PrefixMetadataMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(PrefixMetadataMemberContext);
        }

        return this.getRuleContext(i, PrefixMetadataMemberContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_namespace;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNamespace) {
             listener.enterNamespace(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNamespace) {
             listener.exitNamespace(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNamespace) {
            return visitor.visitNamespace(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamespaceDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public NAMESPACE(): antlr.TerminalNode {
        return this.getToken(KerMLParser.NAMESPACE, 0)!;
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_namespaceDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNamespaceDeclaration) {
             listener.enterNamespaceDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNamespaceDeclaration) {
             listener.exitNamespaceDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNamespaceDeclaration) {
            return visitor.visitNamespaceDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamespaceBodyContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public SEMI(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SEMI, 0);
    }
    public LBRACE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LBRACE, 0);
    }
    public RBRACE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.RBRACE, 0);
    }
    public namespaceBodyElement(): NamespaceBodyElementContext[];
    public namespaceBodyElement(i: number): NamespaceBodyElementContext | null;
    public namespaceBodyElement(i?: number): NamespaceBodyElementContext[] | NamespaceBodyElementContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NamespaceBodyElementContext);
        }

        return this.getRuleContext(i, NamespaceBodyElementContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_namespaceBody;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNamespaceBody) {
             listener.enterNamespaceBody(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNamespaceBody) {
             listener.exitNamespaceBody(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNamespaceBody) {
            return visitor.visitNamespaceBody(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamespaceBodyElementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public namespaceMember(): NamespaceMemberContext | null {
        return this.getRuleContext(0, NamespaceMemberContext);
    }
    public aliasMember(): AliasMemberContext | null {
        return this.getRuleContext(0, AliasMemberContext);
    }
    public importRule(): ImportRuleContext | null {
        return this.getRuleContext(0, ImportRuleContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_namespaceBodyElement;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNamespaceBodyElement) {
             listener.enterNamespaceBodyElement(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNamespaceBodyElement) {
             listener.exitNamespaceBodyElement(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNamespaceBodyElement) {
            return visitor.visitNamespaceBodyElement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MemberPrefixContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public visibilityIndicator(): VisibilityIndicatorContext | null {
        return this.getRuleContext(0, VisibilityIndicatorContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_memberPrefix;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMemberPrefix) {
             listener.enterMemberPrefix(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMemberPrefix) {
             listener.exitMemberPrefix(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMemberPrefix) {
            return visitor.visitMemberPrefix(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class VisibilityIndicatorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public PUBLIC(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.PUBLIC, 0);
    }
    public PRIVATE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.PRIVATE, 0);
    }
    public PROTECTED(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.PROTECTED, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_visibilityIndicator;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterVisibilityIndicator) {
             listener.enterVisibilityIndicator(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitVisibilityIndicator) {
             listener.exitVisibilityIndicator(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitVisibilityIndicator) {
            return visitor.visitVisibilityIndicator(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamespaceMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public nonFeatureMember(): NonFeatureMemberContext | null {
        return this.getRuleContext(0, NonFeatureMemberContext);
    }
    public namespaceFeatureMember(): NamespaceFeatureMemberContext | null {
        return this.getRuleContext(0, NamespaceFeatureMemberContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_namespaceMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNamespaceMember) {
             listener.enterNamespaceMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNamespaceMember) {
             listener.exitNamespaceMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNamespaceMember) {
            return visitor.visitNamespaceMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NonFeatureMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public memberPrefix(): MemberPrefixContext {
        return this.getRuleContext(0, MemberPrefixContext)!;
    }
    public memberElement(): MemberElementContext {
        return this.getRuleContext(0, MemberElementContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_nonFeatureMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNonFeatureMember) {
             listener.enterNonFeatureMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNonFeatureMember) {
             listener.exitNonFeatureMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNonFeatureMember) {
            return visitor.visitNonFeatureMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamespaceFeatureMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public memberPrefix(): MemberPrefixContext {
        return this.getRuleContext(0, MemberPrefixContext)!;
    }
    public featureElement(): FeatureElementContext {
        return this.getRuleContext(0, FeatureElementContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_namespaceFeatureMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNamespaceFeatureMember) {
             listener.enterNamespaceFeatureMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNamespaceFeatureMember) {
             listener.exitNamespaceFeatureMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNamespaceFeatureMember) {
            return visitor.visitNamespaceFeatureMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AliasMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public memberPrefix(): MemberPrefixContext {
        return this.getRuleContext(0, MemberPrefixContext)!;
    }
    public ALIAS(): antlr.TerminalNode {
        return this.getToken(KerMLParser.ALIAS, 0)!;
    }
    public FOR(): antlr.TerminalNode {
        return this.getToken(KerMLParser.FOR, 0)!;
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public relationshipBody(): RelationshipBodyContext {
        return this.getRuleContext(0, RelationshipBodyContext)!;
    }
    public LT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LT, 0);
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.GT, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_aliasMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterAliasMember) {
             listener.enterAliasMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitAliasMember) {
             listener.exitAliasMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitAliasMember) {
            return visitor.visitAliasMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class QualifiedNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public DOLLAR(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.DOLLAR, 0);
    }
    public COLON_COLON(): antlr.TerminalNode[];
    public COLON_COLON(i: number): antlr.TerminalNode | null;
    public COLON_COLON(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COLON_COLON);
    	} else {
    		return this.getToken(KerMLParser.COLON_COLON, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_qualifiedName;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterQualifiedName) {
             listener.enterQualifiedName(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitQualifiedName) {
             listener.exitQualifiedName(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitQualifiedName) {
            return visitor.visitQualifiedName(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ImportRuleContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public visibilityIndicator(): VisibilityIndicatorContext {
        return this.getRuleContext(0, VisibilityIndicatorContext)!;
    }
    public IMPORT(): antlr.TerminalNode {
        return this.getToken(KerMLParser.IMPORT, 0)!;
    }
    public importDeclaration(): ImportDeclarationContext {
        return this.getRuleContext(0, ImportDeclarationContext)!;
    }
    public relationshipBody(): RelationshipBodyContext {
        return this.getRuleContext(0, RelationshipBodyContext)!;
    }
    public ALL(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ALL, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_importRule;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterImportRule) {
             listener.enterImportRule(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitImportRule) {
             listener.exitImportRule(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitImportRule) {
            return visitor.visitImportRule(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ImportDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public membershipImport(): MembershipImportContext | null {
        return this.getRuleContext(0, MembershipImportContext);
    }
    public namespaceImport(): NamespaceImportContext | null {
        return this.getRuleContext(0, NamespaceImportContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_importDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterImportDeclaration) {
             listener.enterImportDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitImportDeclaration) {
             listener.exitImportDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitImportDeclaration) {
            return visitor.visitImportDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MembershipImportContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public COLON_COLON(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_COLON, 0);
    }
    public STAR_STAR(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.STAR_STAR, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_membershipImport;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMembershipImport) {
             listener.enterMembershipImport(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMembershipImport) {
             listener.exitMembershipImport(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMembershipImport) {
            return visitor.visitMembershipImport(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamespaceImportContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext | null {
        return this.getRuleContext(0, QualifiedNameContext);
    }
    public COLON_COLON(): antlr.TerminalNode[];
    public COLON_COLON(i: number): antlr.TerminalNode | null;
    public COLON_COLON(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COLON_COLON);
    	} else {
    		return this.getToken(KerMLParser.COLON_COLON, i);
    	}
    }
    public STAR(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.STAR, 0);
    }
    public STAR_STAR(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.STAR_STAR, 0);
    }
    public filterPackage(): FilterPackageContext | null {
        return this.getRuleContext(0, FilterPackageContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_namespaceImport;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNamespaceImport) {
             listener.enterNamespaceImport(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNamespaceImport) {
             listener.exitNamespaceImport(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNamespaceImport) {
            return visitor.visitNamespaceImport(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FilterPackageContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public filterPackageImportDeclaration(): FilterPackageImportDeclarationContext {
        return this.getRuleContext(0, FilterPackageImportDeclarationContext)!;
    }
    public filterPackageMember(): FilterPackageMemberContext[];
    public filterPackageMember(i: number): FilterPackageMemberContext | null;
    public filterPackageMember(i?: number): FilterPackageMemberContext[] | FilterPackageMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(FilterPackageMemberContext);
        }

        return this.getRuleContext(i, FilterPackageMemberContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_filterPackage;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFilterPackage) {
             listener.enterFilterPackage(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFilterPackage) {
             listener.exitFilterPackage(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFilterPackage) {
            return visitor.visitFilterPackage(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FilterPackageMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LBRACK(): antlr.TerminalNode {
        return this.getToken(KerMLParser.LBRACK, 0)!;
    }
    public ownedExpression(): OwnedExpressionContext {
        return this.getRuleContext(0, OwnedExpressionContext)!;
    }
    public RBRACK(): antlr.TerminalNode {
        return this.getToken(KerMLParser.RBRACK, 0)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_filterPackageMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFilterPackageMember) {
             listener.enterFilterPackageMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFilterPackageMember) {
             listener.exitFilterPackageMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFilterPackageMember) {
            return visitor.visitFilterPackageMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MemberElementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public annotatingElement(): AnnotatingElementContext | null {
        return this.getRuleContext(0, AnnotatingElementContext);
    }
    public nonFeatureElement(): NonFeatureElementContext | null {
        return this.getRuleContext(0, NonFeatureElementContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_memberElement;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMemberElement) {
             listener.enterMemberElement(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMemberElement) {
             listener.exitMemberElement(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMemberElement) {
            return visitor.visitMemberElement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NonFeatureElementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public dependency(): DependencyContext | null {
        return this.getRuleContext(0, DependencyContext);
    }
    public namespace(): NamespaceContext | null {
        return this.getRuleContext(0, NamespaceContext);
    }
    public type(): TypeContext | null {
        return this.getRuleContext(0, TypeContext);
    }
    public classifier(): ClassifierContext | null {
        return this.getRuleContext(0, ClassifierContext);
    }
    public dataType(): DataTypeContext | null {
        return this.getRuleContext(0, DataTypeContext);
    }
    public class(): ClassContext | null {
        return this.getRuleContext(0, ClassContext);
    }
    public structure(): StructureContext | null {
        return this.getRuleContext(0, StructureContext);
    }
    public metaclass(): MetaclassContext | null {
        return this.getRuleContext(0, MetaclassContext);
    }
    public association(): AssociationContext | null {
        return this.getRuleContext(0, AssociationContext);
    }
    public associationStructure(): AssociationStructureContext | null {
        return this.getRuleContext(0, AssociationStructureContext);
    }
    public interaction(): InteractionContext | null {
        return this.getRuleContext(0, InteractionContext);
    }
    public behavior(): BehaviorContext | null {
        return this.getRuleContext(0, BehaviorContext);
    }
    public function(): FunctionContext | null {
        return this.getRuleContext(0, FunctionContext);
    }
    public predicate(): PredicateContext | null {
        return this.getRuleContext(0, PredicateContext);
    }
    public multiplicity(): MultiplicityContext | null {
        return this.getRuleContext(0, MultiplicityContext);
    }
    public package(): PackageContext | null {
        return this.getRuleContext(0, PackageContext);
    }
    public libraryPackage(): LibraryPackageContext | null {
        return this.getRuleContext(0, LibraryPackageContext);
    }
    public specialization(): SpecializationContext | null {
        return this.getRuleContext(0, SpecializationContext);
    }
    public conjugation(): ConjugationContext | null {
        return this.getRuleContext(0, ConjugationContext);
    }
    public subclassification(): SubclassificationContext | null {
        return this.getRuleContext(0, SubclassificationContext);
    }
    public disjoining(): DisjoiningContext | null {
        return this.getRuleContext(0, DisjoiningContext);
    }
    public featureInverting(): FeatureInvertingContext | null {
        return this.getRuleContext(0, FeatureInvertingContext);
    }
    public featureTyping(): FeatureTypingContext | null {
        return this.getRuleContext(0, FeatureTypingContext);
    }
    public subsetting(): SubsettingContext | null {
        return this.getRuleContext(0, SubsettingContext);
    }
    public redefinition(): RedefinitionContext | null {
        return this.getRuleContext(0, RedefinitionContext);
    }
    public typeFeaturing(): TypeFeaturingContext | null {
        return this.getRuleContext(0, TypeFeaturingContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_nonFeatureElement;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNonFeatureElement) {
             listener.enterNonFeatureElement(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNonFeatureElement) {
             listener.exitNonFeatureElement(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNonFeatureElement) {
            return visitor.visitNonFeatureElement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureElementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public feature(): FeatureContext | null {
        return this.getRuleContext(0, FeatureContext);
    }
    public step(): StepContext | null {
        return this.getRuleContext(0, StepContext);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public booleanExpression(): BooleanExpressionContext | null {
        return this.getRuleContext(0, BooleanExpressionContext);
    }
    public invariant(): InvariantContext | null {
        return this.getRuleContext(0, InvariantContext);
    }
    public connector(): ConnectorContext | null {
        return this.getRuleContext(0, ConnectorContext);
    }
    public bindingConnector(): BindingConnectorContext | null {
        return this.getRuleContext(0, BindingConnectorContext);
    }
    public succession(): SuccessionContext | null {
        return this.getRuleContext(0, SuccessionContext);
    }
    public flow(): FlowContext | null {
        return this.getRuleContext(0, FlowContext);
    }
    public successionFlow(): SuccessionFlowContext | null {
        return this.getRuleContext(0, SuccessionFlowContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureElement;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureElement) {
             listener.enterFeatureElement(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureElement) {
             listener.exitFeatureElement(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureElement) {
            return visitor.visitFeatureElement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typePrefix(): TypePrefixContext {
        return this.getRuleContext(0, TypePrefixContext)!;
    }
    public TYPE(): antlr.TerminalNode {
        return this.getToken(KerMLParser.TYPE, 0)!;
    }
    public typeDeclaration(): TypeDeclarationContext {
        return this.getRuleContext(0, TypeDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_type;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterType) {
             listener.enterType(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitType) {
             listener.exitType(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitType) {
            return visitor.visitType(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypePrefixContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ABSTRACT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ABSTRACT, 0);
    }
    public prefixMetadataMember(): PrefixMetadataMemberContext[];
    public prefixMetadataMember(i: number): PrefixMetadataMemberContext | null;
    public prefixMetadataMember(i?: number): PrefixMetadataMemberContext[] | PrefixMetadataMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(PrefixMetadataMemberContext);
        }

        return this.getRuleContext(i, PrefixMetadataMemberContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_typePrefix;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterTypePrefix) {
             listener.enterTypePrefix(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitTypePrefix) {
             listener.exitTypePrefix(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitTypePrefix) {
            return visitor.visitTypePrefix(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ALL(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ALL, 0);
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public ownedMultiplicity(): OwnedMultiplicityContext | null {
        return this.getRuleContext(0, OwnedMultiplicityContext);
    }
    public specializationPart(): SpecializationPartContext[];
    public specializationPart(i: number): SpecializationPartContext | null;
    public specializationPart(i?: number): SpecializationPartContext[] | SpecializationPartContext | null {
        if (i === undefined) {
            return this.getRuleContexts(SpecializationPartContext);
        }

        return this.getRuleContext(i, SpecializationPartContext);
    }
    public conjugationPart(): ConjugationPartContext[];
    public conjugationPart(i: number): ConjugationPartContext | null;
    public conjugationPart(i?: number): ConjugationPartContext[] | ConjugationPartContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ConjugationPartContext);
        }

        return this.getRuleContext(i, ConjugationPartContext);
    }
    public typeRelationshipPart(): TypeRelationshipPartContext[];
    public typeRelationshipPart(i: number): TypeRelationshipPartContext | null;
    public typeRelationshipPart(i?: number): TypeRelationshipPartContext[] | TypeRelationshipPartContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TypeRelationshipPartContext);
        }

        return this.getRuleContext(i, TypeRelationshipPartContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_typeDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterTypeDeclaration) {
             listener.enterTypeDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitTypeDeclaration) {
             listener.exitTypeDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitTypeDeclaration) {
            return visitor.visitTypeDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SpecializationPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedSpecialization(): OwnedSpecializationContext[];
    public ownedSpecialization(i: number): OwnedSpecializationContext | null;
    public ownedSpecialization(i?: number): OwnedSpecializationContext[] | OwnedSpecializationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(OwnedSpecializationContext);
        }

        return this.getRuleContext(i, OwnedSpecializationContext);
    }
    public COLON_GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_GT, 0);
    }
    public SPECIALIZES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SPECIALIZES, 0);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_specializationPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterSpecializationPart) {
             listener.enterSpecializationPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitSpecializationPart) {
             listener.exitSpecializationPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitSpecializationPart) {
            return visitor.visitSpecializationPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConjugationPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedConjugation(): OwnedConjugationContext {
        return this.getRuleContext(0, OwnedConjugationContext)!;
    }
    public TILDE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.TILDE, 0);
    }
    public CONJUGATES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.CONJUGATES, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_conjugationPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterConjugationPart) {
             listener.enterConjugationPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitConjugationPart) {
             listener.exitConjugationPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitConjugationPart) {
            return visitor.visitConjugationPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeRelationshipPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public disjoiningPart(): DisjoiningPartContext | null {
        return this.getRuleContext(0, DisjoiningPartContext);
    }
    public unioningPart(): UnioningPartContext | null {
        return this.getRuleContext(0, UnioningPartContext);
    }
    public intersectingPart(): IntersectingPartContext | null {
        return this.getRuleContext(0, IntersectingPartContext);
    }
    public differencingPart(): DifferencingPartContext | null {
        return this.getRuleContext(0, DifferencingPartContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_typeRelationshipPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterTypeRelationshipPart) {
             listener.enterTypeRelationshipPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitTypeRelationshipPart) {
             listener.exitTypeRelationshipPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitTypeRelationshipPart) {
            return visitor.visitTypeRelationshipPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DisjoiningPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public DISJOINT(): antlr.TerminalNode {
        return this.getToken(KerMLParser.DISJOINT, 0)!;
    }
    public FROM(): antlr.TerminalNode {
        return this.getToken(KerMLParser.FROM, 0)!;
    }
    public ownedDisjoining(): OwnedDisjoiningContext[];
    public ownedDisjoining(i: number): OwnedDisjoiningContext | null;
    public ownedDisjoining(i?: number): OwnedDisjoiningContext[] | OwnedDisjoiningContext | null {
        if (i === undefined) {
            return this.getRuleContexts(OwnedDisjoiningContext);
        }

        return this.getRuleContext(i, OwnedDisjoiningContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_disjoiningPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterDisjoiningPart) {
             listener.enterDisjoiningPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitDisjoiningPart) {
             listener.exitDisjoiningPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitDisjoiningPart) {
            return visitor.visitDisjoiningPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class UnioningPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public UNIONS(): antlr.TerminalNode {
        return this.getToken(KerMLParser.UNIONS, 0)!;
    }
    public unioning(): UnioningContext[];
    public unioning(i: number): UnioningContext | null;
    public unioning(i?: number): UnioningContext[] | UnioningContext | null {
        if (i === undefined) {
            return this.getRuleContexts(UnioningContext);
        }

        return this.getRuleContext(i, UnioningContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_unioningPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterUnioningPart) {
             listener.enterUnioningPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitUnioningPart) {
             listener.exitUnioningPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitUnioningPart) {
            return visitor.visitUnioningPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class IntersectingPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public INTERSECTS(): antlr.TerminalNode {
        return this.getToken(KerMLParser.INTERSECTS, 0)!;
    }
    public intersecting(): IntersectingContext[];
    public intersecting(i: number): IntersectingContext | null;
    public intersecting(i?: number): IntersectingContext[] | IntersectingContext | null {
        if (i === undefined) {
            return this.getRuleContexts(IntersectingContext);
        }

        return this.getRuleContext(i, IntersectingContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_intersectingPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterIntersectingPart) {
             listener.enterIntersectingPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitIntersectingPart) {
             listener.exitIntersectingPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitIntersectingPart) {
            return visitor.visitIntersectingPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DifferencingPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public DIFFERENCES(): antlr.TerminalNode {
        return this.getToken(KerMLParser.DIFFERENCES, 0)!;
    }
    public differencing(): DifferencingContext[];
    public differencing(i: number): DifferencingContext | null;
    public differencing(i?: number): DifferencingContext[] | DifferencingContext | null {
        if (i === undefined) {
            return this.getRuleContexts(DifferencingContext);
        }

        return this.getRuleContext(i, DifferencingContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_differencingPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterDifferencingPart) {
             listener.enterDifferencingPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitDifferencingPart) {
             listener.exitDifferencingPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitDifferencingPart) {
            return visitor.visitDifferencingPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeBodyContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public SEMI(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SEMI, 0);
    }
    public LBRACE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LBRACE, 0);
    }
    public RBRACE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.RBRACE, 0);
    }
    public typeBodyElement(): TypeBodyElementContext[];
    public typeBodyElement(i: number): TypeBodyElementContext | null;
    public typeBodyElement(i?: number): TypeBodyElementContext[] | TypeBodyElementContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TypeBodyElementContext);
        }

        return this.getRuleContext(i, TypeBodyElementContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_typeBody;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterTypeBody) {
             listener.enterTypeBody(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitTypeBody) {
             listener.exitTypeBody(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitTypeBody) {
            return visitor.visitTypeBody(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeBodyElementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public nonFeatureMember(): NonFeatureMemberContext | null {
        return this.getRuleContext(0, NonFeatureMemberContext);
    }
    public featureMember(): FeatureMemberContext | null {
        return this.getRuleContext(0, FeatureMemberContext);
    }
    public aliasMember(): AliasMemberContext | null {
        return this.getRuleContext(0, AliasMemberContext);
    }
    public importRule(): ImportRuleContext | null {
        return this.getRuleContext(0, ImportRuleContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_typeBodyElement;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterTypeBodyElement) {
             listener.enterTypeBodyElement(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitTypeBodyElement) {
             listener.exitTypeBodyElement(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitTypeBodyElement) {
            return visitor.visitTypeBodyElement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SpecializationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public SUBTYPE(): antlr.TerminalNode {
        return this.getToken(KerMLParser.SUBTYPE, 0)!;
    }
    public specificType(): SpecificTypeContext {
        return this.getRuleContext(0, SpecificTypeContext)!;
    }
    public generalType(): GeneralTypeContext {
        return this.getRuleContext(0, GeneralTypeContext)!;
    }
    public relationshipBody(): RelationshipBodyContext {
        return this.getRuleContext(0, RelationshipBodyContext)!;
    }
    public COLON_GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_GT, 0);
    }
    public SPECIALIZES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SPECIALIZES, 0);
    }
    public SPECIALIZATION(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SPECIALIZATION, 0);
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_specialization;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterSpecialization) {
             listener.enterSpecialization(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitSpecialization) {
             listener.exitSpecialization(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitSpecialization) {
            return visitor.visitSpecialization(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedSpecializationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public generalType(): GeneralTypeContext {
        return this.getRuleContext(0, GeneralTypeContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedSpecialization;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedSpecialization) {
             listener.enterOwnedSpecialization(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedSpecialization) {
             listener.exitOwnedSpecialization(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedSpecialization) {
            return visitor.visitOwnedSpecialization(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SpecificTypeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_specificType;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterSpecificType) {
             listener.enterSpecificType(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitSpecificType) {
             listener.exitSpecificType(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitSpecificType) {
            return visitor.visitSpecificType(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class GeneralTypeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_generalType;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterGeneralType) {
             listener.enterGeneralType(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitGeneralType) {
             listener.exitGeneralType(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitGeneralType) {
            return visitor.visitGeneralType(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConjugationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public CONJUGATE(): antlr.TerminalNode {
        return this.getToken(KerMLParser.CONJUGATE, 0)!;
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public relationshipBody(): RelationshipBodyContext {
        return this.getRuleContext(0, RelationshipBodyContext)!;
    }
    public TILDE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.TILDE, 0);
    }
    public CONJUGATES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.CONJUGATES, 0);
    }
    public CONJUGATION(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.CONJUGATION, 0);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_conjugation;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterConjugation) {
             listener.enterConjugation(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitConjugation) {
             listener.exitConjugation(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitConjugation) {
            return visitor.visitConjugation(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedConjugationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedConjugation;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedConjugation) {
             listener.enterOwnedConjugation(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedConjugation) {
             listener.exitOwnedConjugation(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedConjugation) {
            return visitor.visitOwnedConjugation(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DisjoiningContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public DISJOINT(): antlr.TerminalNode {
        return this.getToken(KerMLParser.DISJOINT, 0)!;
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public FROM(): antlr.TerminalNode {
        return this.getToken(KerMLParser.FROM, 0)!;
    }
    public relationshipBody(): RelationshipBodyContext {
        return this.getRuleContext(0, RelationshipBodyContext)!;
    }
    public DISJOINING(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.DISJOINING, 0);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_disjoining;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterDisjoining) {
             listener.enterDisjoining(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitDisjoining) {
             listener.exitDisjoining(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitDisjoining) {
            return visitor.visitDisjoining(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedDisjoiningContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedDisjoining;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedDisjoining) {
             listener.enterOwnedDisjoining(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedDisjoining) {
             listener.exitOwnedDisjoining(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedDisjoining) {
            return visitor.visitOwnedDisjoining(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class UnioningContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_unioning;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterUnioning) {
             listener.enterUnioning(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitUnioning) {
             listener.exitUnioning(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitUnioning) {
            return visitor.visitUnioning(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class IntersectingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_intersecting;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterIntersecting) {
             listener.enterIntersecting(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitIntersecting) {
             listener.exitIntersecting(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitIntersecting) {
            return visitor.visitIntersecting(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DifferencingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_differencing;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterDifferencing) {
             listener.enterDifferencing(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitDifferencing) {
             listener.exitDifferencing(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitDifferencing) {
            return visitor.visitDifferencing(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeFeatureMember(): TypeFeatureMemberContext | null {
        return this.getRuleContext(0, TypeFeatureMemberContext);
    }
    public ownedFeatureMember(): OwnedFeatureMemberContext | null {
        return this.getRuleContext(0, OwnedFeatureMemberContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureMember) {
             listener.enterFeatureMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureMember) {
             listener.exitFeatureMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureMember) {
            return visitor.visitFeatureMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeFeatureMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public memberPrefix(): MemberPrefixContext {
        return this.getRuleContext(0, MemberPrefixContext)!;
    }
    public MEMBER(): antlr.TerminalNode {
        return this.getToken(KerMLParser.MEMBER, 0)!;
    }
    public featureElement(): FeatureElementContext {
        return this.getRuleContext(0, FeatureElementContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_typeFeatureMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterTypeFeatureMember) {
             listener.enterTypeFeatureMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitTypeFeatureMember) {
             listener.exitTypeFeatureMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitTypeFeatureMember) {
            return visitor.visitTypeFeatureMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedFeatureMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public memberPrefix(): MemberPrefixContext {
        return this.getRuleContext(0, MemberPrefixContext)!;
    }
    public featureElement(): FeatureElementContext {
        return this.getRuleContext(0, FeatureElementContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedFeatureMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedFeatureMember) {
             listener.enterOwnedFeatureMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedFeatureMember) {
             listener.exitOwnedFeatureMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedFeatureMember) {
            return visitor.visitOwnedFeatureMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ClassifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typePrefix(): TypePrefixContext {
        return this.getRuleContext(0, TypePrefixContext)!;
    }
    public CLASSIFIER(): antlr.TerminalNode {
        return this.getToken(KerMLParser.CLASSIFIER, 0)!;
    }
    public classifierDeclaration(): ClassifierDeclarationContext {
        return this.getRuleContext(0, ClassifierDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_classifier;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterClassifier) {
             listener.enterClassifier(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitClassifier) {
             listener.exitClassifier(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitClassifier) {
            return visitor.visitClassifier(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ClassifierDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ALL(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ALL, 0);
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public ownedMultiplicity(): OwnedMultiplicityContext | null {
        return this.getRuleContext(0, OwnedMultiplicityContext);
    }
    public superclassingPart(): SuperclassingPartContext | null {
        return this.getRuleContext(0, SuperclassingPartContext);
    }
    public conjugationPart(): ConjugationPartContext | null {
        return this.getRuleContext(0, ConjugationPartContext);
    }
    public typeRelationshipPart(): TypeRelationshipPartContext[];
    public typeRelationshipPart(i: number): TypeRelationshipPartContext | null;
    public typeRelationshipPart(i?: number): TypeRelationshipPartContext[] | TypeRelationshipPartContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TypeRelationshipPartContext);
        }

        return this.getRuleContext(i, TypeRelationshipPartContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_classifierDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterClassifierDeclaration) {
             listener.enterClassifierDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitClassifierDeclaration) {
             listener.exitClassifierDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitClassifierDeclaration) {
            return visitor.visitClassifierDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SuperclassingPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedSubclassification(): OwnedSubclassificationContext[];
    public ownedSubclassification(i: number): OwnedSubclassificationContext | null;
    public ownedSubclassification(i?: number): OwnedSubclassificationContext[] | OwnedSubclassificationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(OwnedSubclassificationContext);
        }

        return this.getRuleContext(i, OwnedSubclassificationContext);
    }
    public COLON_GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_GT, 0);
    }
    public SPECIALIZES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SPECIALIZES, 0);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_superclassingPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterSuperclassingPart) {
             listener.enterSuperclassingPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitSuperclassingPart) {
             listener.exitSuperclassingPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitSuperclassingPart) {
            return visitor.visitSuperclassingPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SubclassificationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public SUBCLASSIFIER(): antlr.TerminalNode {
        return this.getToken(KerMLParser.SUBCLASSIFIER, 0)!;
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public relationshipBody(): RelationshipBodyContext {
        return this.getRuleContext(0, RelationshipBodyContext)!;
    }
    public COLON_GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_GT, 0);
    }
    public SPECIALIZES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SPECIALIZES, 0);
    }
    public SPECIALIZATION(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SPECIALIZATION, 0);
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_subclassification;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterSubclassification) {
             listener.enterSubclassification(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitSubclassification) {
             listener.exitSubclassification(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitSubclassification) {
            return visitor.visitSubclassification(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedSubclassificationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedSubclassification;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedSubclassification) {
             listener.enterOwnedSubclassification(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedSubclassification) {
             listener.exitOwnedSubclassification(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedSubclassification) {
            return visitor.visitOwnedSubclassification(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public featurePrefix(): FeaturePrefixContext | null {
        return this.getRuleContext(0, FeaturePrefixContext);
    }
    public featureDeclaration(): FeatureDeclarationContext | null {
        return this.getRuleContext(0, FeatureDeclarationContext);
    }
    public valuePart(): ValuePartContext | null {
        return this.getRuleContext(0, ValuePartContext);
    }
    public FEATURE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.FEATURE, 0);
    }
    public prefixMetadataMember(): PrefixMetadataMemberContext | null {
        return this.getRuleContext(0, PrefixMetadataMemberContext);
    }
    public endFeaturePrefix(): EndFeaturePrefixContext | null {
        return this.getRuleContext(0, EndFeaturePrefixContext);
    }
    public basicFeaturePrefix(): BasicFeaturePrefixContext | null {
        return this.getRuleContext(0, BasicFeaturePrefixContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_feature;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeature) {
             listener.enterFeature(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeature) {
             listener.exitFeature(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeature) {
            return visitor.visitFeature(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class EndFeaturePrefixContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public END(): antlr.TerminalNode {
        return this.getToken(KerMLParser.END, 0)!;
    }
    public CONST(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.CONST, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_endFeaturePrefix;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterEndFeaturePrefix) {
             listener.enterEndFeaturePrefix(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitEndFeaturePrefix) {
             listener.exitEndFeaturePrefix(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitEndFeaturePrefix) {
            return visitor.visitEndFeaturePrefix(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BasicFeaturePrefixContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featureDirection(): FeatureDirectionContext | null {
        return this.getRuleContext(0, FeatureDirectionContext);
    }
    public DERIVED(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.DERIVED, 0);
    }
    public ABSTRACT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ABSTRACT, 0);
    }
    public COMPOSITE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COMPOSITE, 0);
    }
    public PORTION(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.PORTION, 0);
    }
    public VAR(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.VAR, 0);
    }
    public CONST(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.CONST, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_basicFeaturePrefix;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterBasicFeaturePrefix) {
             listener.enterBasicFeaturePrefix(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitBasicFeaturePrefix) {
             listener.exitBasicFeaturePrefix(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitBasicFeaturePrefix) {
            return visitor.visitBasicFeaturePrefix(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeaturePrefixContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public endFeaturePrefix(): EndFeaturePrefixContext | null {
        return this.getRuleContext(0, EndFeaturePrefixContext);
    }
    public basicFeaturePrefix(): BasicFeaturePrefixContext | null {
        return this.getRuleContext(0, BasicFeaturePrefixContext);
    }
    public prefixMetadataMember(): PrefixMetadataMemberContext[];
    public prefixMetadataMember(i: number): PrefixMetadataMemberContext | null;
    public prefixMetadataMember(i?: number): PrefixMetadataMemberContext[] | PrefixMetadataMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(PrefixMetadataMemberContext);
        }

        return this.getRuleContext(i, PrefixMetadataMemberContext);
    }
    public ownedCrossFeatureMember(): OwnedCrossFeatureMemberContext | null {
        return this.getRuleContext(0, OwnedCrossFeatureMemberContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featurePrefix;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeaturePrefix) {
             listener.enterFeaturePrefix(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeaturePrefix) {
             listener.exitFeaturePrefix(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeaturePrefix) {
            return visitor.visitFeaturePrefix(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedCrossFeatureMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedCrossFeature(): OwnedCrossFeatureContext {
        return this.getRuleContext(0, OwnedCrossFeatureContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedCrossFeatureMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedCrossFeatureMember) {
             listener.enterOwnedCrossFeatureMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedCrossFeatureMember) {
             listener.exitOwnedCrossFeatureMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedCrossFeatureMember) {
            return visitor.visitOwnedCrossFeatureMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedCrossFeatureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public basicFeaturePrefix(): BasicFeaturePrefixContext {
        return this.getRuleContext(0, BasicFeaturePrefixContext)!;
    }
    public featureDeclaration(): FeatureDeclarationContext {
        return this.getRuleContext(0, FeatureDeclarationContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedCrossFeature;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedCrossFeature) {
             listener.enterOwnedCrossFeature(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedCrossFeature) {
             listener.exitOwnedCrossFeature(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedCrossFeature) {
            return visitor.visitOwnedCrossFeature(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureDirectionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IN(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.IN, 0);
    }
    public OUT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.OUT, 0);
    }
    public INOUT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.INOUT, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureDirection;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureDirection) {
             listener.enterFeatureDirection(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureDirection) {
             listener.exitFeatureDirection(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureDirection) {
            return visitor.visitFeatureDirection(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featureIdentification(): FeatureIdentificationContext | null {
        return this.getRuleContext(0, FeatureIdentificationContext);
    }
    public featureSpecializationPart(): FeatureSpecializationPartContext | null {
        return this.getRuleContext(0, FeatureSpecializationPartContext);
    }
    public conjugationPart(): ConjugationPartContext | null {
        return this.getRuleContext(0, ConjugationPartContext);
    }
    public ALL(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ALL, 0);
    }
    public featureRelationshipPart(): FeatureRelationshipPartContext[];
    public featureRelationshipPart(i: number): FeatureRelationshipPartContext | null;
    public featureRelationshipPart(i?: number): FeatureRelationshipPartContext[] | FeatureRelationshipPartContext | null {
        if (i === undefined) {
            return this.getRuleContexts(FeatureRelationshipPartContext);
        }

        return this.getRuleContext(i, FeatureRelationshipPartContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureDeclaration) {
             listener.enterFeatureDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureDeclaration) {
             listener.exitFeatureDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureDeclaration) {
            return visitor.visitFeatureDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureIdentificationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LT, 0);
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.GT, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureIdentification;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureIdentification) {
             listener.enterFeatureIdentification(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureIdentification) {
             listener.exitFeatureIdentification(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureIdentification) {
            return visitor.visitFeatureIdentification(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureRelationshipPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeRelationshipPart(): TypeRelationshipPartContext | null {
        return this.getRuleContext(0, TypeRelationshipPartContext);
    }
    public chainingPart(): ChainingPartContext | null {
        return this.getRuleContext(0, ChainingPartContext);
    }
    public invertingPart(): InvertingPartContext | null {
        return this.getRuleContext(0, InvertingPartContext);
    }
    public typeFeaturingPart(): TypeFeaturingPartContext | null {
        return this.getRuleContext(0, TypeFeaturingPartContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureRelationshipPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureRelationshipPart) {
             listener.enterFeatureRelationshipPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureRelationshipPart) {
             listener.exitFeatureRelationshipPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureRelationshipPart) {
            return visitor.visitFeatureRelationshipPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ChainingPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public CHAINS(): antlr.TerminalNode {
        return this.getToken(KerMLParser.CHAINS, 0)!;
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_chainingPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterChainingPart) {
             listener.enterChainingPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitChainingPart) {
             listener.exitChainingPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitChainingPart) {
            return visitor.visitChainingPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class InvertingPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public INVERSE(): antlr.TerminalNode {
        return this.getToken(KerMLParser.INVERSE, 0)!;
    }
    public OF(): antlr.TerminalNode {
        return this.getToken(KerMLParser.OF, 0)!;
    }
    public ownedFeatureInverting(): OwnedFeatureInvertingContext {
        return this.getRuleContext(0, OwnedFeatureInvertingContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_invertingPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterInvertingPart) {
             listener.enterInvertingPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitInvertingPart) {
             listener.exitInvertingPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitInvertingPart) {
            return visitor.visitInvertingPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeFeaturingPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public FEATURED(): antlr.TerminalNode {
        return this.getToken(KerMLParser.FEATURED, 0)!;
    }
    public BY(): antlr.TerminalNode {
        return this.getToken(KerMLParser.BY, 0)!;
    }
    public ownedTypeFeaturing(): OwnedTypeFeaturingContext[];
    public ownedTypeFeaturing(i: number): OwnedTypeFeaturingContext | null;
    public ownedTypeFeaturing(i?: number): OwnedTypeFeaturingContext[] | OwnedTypeFeaturingContext | null {
        if (i === undefined) {
            return this.getRuleContexts(OwnedTypeFeaturingContext);
        }

        return this.getRuleContext(i, OwnedTypeFeaturingContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_typeFeaturingPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterTypeFeaturingPart) {
             listener.enterTypeFeaturingPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitTypeFeaturingPart) {
             listener.exitTypeFeaturingPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitTypeFeaturingPart) {
            return visitor.visitTypeFeaturingPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureSpecializationPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featureSpecialization(): FeatureSpecializationContext[];
    public featureSpecialization(i: number): FeatureSpecializationContext | null;
    public featureSpecialization(i?: number): FeatureSpecializationContext[] | FeatureSpecializationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(FeatureSpecializationContext);
        }

        return this.getRuleContext(i, FeatureSpecializationContext);
    }
    public multiplicityPart(): MultiplicityPartContext | null {
        return this.getRuleContext(0, MultiplicityPartContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureSpecializationPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureSpecializationPart) {
             listener.enterFeatureSpecializationPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureSpecializationPart) {
             listener.exitFeatureSpecializationPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureSpecializationPart) {
            return visitor.visitFeatureSpecializationPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MultiplicityPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedMultiplicity(): OwnedMultiplicityContext | null {
        return this.getRuleContext(0, OwnedMultiplicityContext);
    }
    public ORDERED(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ORDERED, 0);
    }
    public NONUNIQUE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.NONUNIQUE, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_multiplicityPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMultiplicityPart) {
             listener.enterMultiplicityPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMultiplicityPart) {
             listener.exitMultiplicityPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMultiplicityPart) {
            return visitor.visitMultiplicityPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureSpecializationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typings(): TypingsContext | null {
        return this.getRuleContext(0, TypingsContext);
    }
    public subsettings(): SubsettingsContext | null {
        return this.getRuleContext(0, SubsettingsContext);
    }
    public references(): ReferencesContext | null {
        return this.getRuleContext(0, ReferencesContext);
    }
    public crosses(): CrossesContext | null {
        return this.getRuleContext(0, CrossesContext);
    }
    public redefinitions(): RedefinitionsContext | null {
        return this.getRuleContext(0, RedefinitionsContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureSpecialization;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureSpecialization) {
             listener.enterFeatureSpecialization(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureSpecialization) {
             listener.exitFeatureSpecialization(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureSpecialization) {
            return visitor.visitFeatureSpecialization(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypingsContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typedBy(): TypedByContext {
        return this.getRuleContext(0, TypedByContext)!;
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public ownedFeatureTyping(): OwnedFeatureTypingContext[];
    public ownedFeatureTyping(i: number): OwnedFeatureTypingContext | null;
    public ownedFeatureTyping(i?: number): OwnedFeatureTypingContext[] | OwnedFeatureTypingContext | null {
        if (i === undefined) {
            return this.getRuleContexts(OwnedFeatureTypingContext);
        }

        return this.getRuleContext(i, OwnedFeatureTypingContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_typings;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterTypings) {
             listener.enterTypings(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitTypings) {
             listener.exitTypings(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitTypings) {
            return visitor.visitTypings(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypedByContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedFeatureTyping(): OwnedFeatureTypingContext {
        return this.getRuleContext(0, OwnedFeatureTypingContext)!;
    }
    public COLON(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON, 0);
    }
    public TYPED(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.TYPED, 0);
    }
    public BY(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.BY, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_typedBy;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterTypedBy) {
             listener.enterTypedBy(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitTypedBy) {
             listener.exitTypedBy(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitTypedBy) {
            return visitor.visitTypedBy(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SubsettingsContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public subsets(): SubsetsContext {
        return this.getRuleContext(0, SubsetsContext)!;
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public ownedSubsetting(): OwnedSubsettingContext[];
    public ownedSubsetting(i: number): OwnedSubsettingContext | null;
    public ownedSubsetting(i?: number): OwnedSubsettingContext[] | OwnedSubsettingContext | null {
        if (i === undefined) {
            return this.getRuleContexts(OwnedSubsettingContext);
        }

        return this.getRuleContext(i, OwnedSubsettingContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_subsettings;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterSubsettings) {
             listener.enterSubsettings(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitSubsettings) {
             listener.exitSubsettings(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitSubsettings) {
            return visitor.visitSubsettings(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SubsetsContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedSubsetting(): OwnedSubsettingContext {
        return this.getRuleContext(0, OwnedSubsettingContext)!;
    }
    public COLON_GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_GT, 0);
    }
    public SUBSETS(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SUBSETS, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_subsets;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterSubsets) {
             listener.enterSubsets(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitSubsets) {
             listener.exitSubsets(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitSubsets) {
            return visitor.visitSubsets(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ReferencesContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedReferenceSubsetting(): OwnedReferenceSubsettingContext {
        return this.getRuleContext(0, OwnedReferenceSubsettingContext)!;
    }
    public COLON_COLON_GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_COLON_GT, 0);
    }
    public REFERENCES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.REFERENCES, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_references;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterReferences) {
             listener.enterReferences(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitReferences) {
             listener.exitReferences(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitReferences) {
            return visitor.visitReferences(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class CrossesContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedCrossSubsetting(): OwnedCrossSubsettingContext {
        return this.getRuleContext(0, OwnedCrossSubsettingContext)!;
    }
    public FAT_ARROW(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.FAT_ARROW, 0);
    }
    public CROSSES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.CROSSES, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_crosses;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterCrosses) {
             listener.enterCrosses(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitCrosses) {
             listener.exitCrosses(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitCrosses) {
            return visitor.visitCrosses(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class RedefinitionsContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public redefines(): RedefinesContext {
        return this.getRuleContext(0, RedefinesContext)!;
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public ownedRedefinition(): OwnedRedefinitionContext[];
    public ownedRedefinition(i: number): OwnedRedefinitionContext | null;
    public ownedRedefinition(i?: number): OwnedRedefinitionContext[] | OwnedRedefinitionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(OwnedRedefinitionContext);
        }

        return this.getRuleContext(i, OwnedRedefinitionContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_redefinitions;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterRedefinitions) {
             listener.enterRedefinitions(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitRedefinitions) {
             listener.exitRedefinitions(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitRedefinitions) {
            return visitor.visitRedefinitions(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class RedefinesContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedRedefinition(): OwnedRedefinitionContext {
        return this.getRuleContext(0, OwnedRedefinitionContext)!;
    }
    public COLON_GT_GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_GT_GT, 0);
    }
    public REDEFINES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.REDEFINES, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_redefines;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterRedefines) {
             listener.enterRedefines(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitRedefines) {
             listener.exitRedefines(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitRedefines) {
            return visitor.visitRedefines(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureTypingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public TYPING(): antlr.TerminalNode {
        return this.getToken(KerMLParser.TYPING, 0)!;
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public generalType(): GeneralTypeContext {
        return this.getRuleContext(0, GeneralTypeContext)!;
    }
    public relationshipBody(): RelationshipBodyContext {
        return this.getRuleContext(0, RelationshipBodyContext)!;
    }
    public COLON(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON, 0);
    }
    public TYPED(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.TYPED, 0);
    }
    public BY(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.BY, 0);
    }
    public SPECIALIZATION(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SPECIALIZATION, 0);
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureTyping;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureTyping) {
             listener.enterFeatureTyping(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureTyping) {
             listener.exitFeatureTyping(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureTyping) {
            return visitor.visitFeatureTyping(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedFeatureTypingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public generalType(): GeneralTypeContext {
        return this.getRuleContext(0, GeneralTypeContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedFeatureTyping;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedFeatureTyping) {
             listener.enterOwnedFeatureTyping(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedFeatureTyping) {
             listener.exitOwnedFeatureTyping(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedFeatureTyping) {
            return visitor.visitOwnedFeatureTyping(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SubsettingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public SUBSET(): antlr.TerminalNode {
        return this.getToken(KerMLParser.SUBSET, 0)!;
    }
    public specificType(): SpecificTypeContext {
        return this.getRuleContext(0, SpecificTypeContext)!;
    }
    public generalType(): GeneralTypeContext {
        return this.getRuleContext(0, GeneralTypeContext)!;
    }
    public relationshipBody(): RelationshipBodyContext {
        return this.getRuleContext(0, RelationshipBodyContext)!;
    }
    public COLON_GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_GT, 0);
    }
    public SUBSETS(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SUBSETS, 0);
    }
    public SPECIALIZATION(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SPECIALIZATION, 0);
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_subsetting;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterSubsetting) {
             listener.enterSubsetting(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitSubsetting) {
             listener.exitSubsetting(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitSubsetting) {
            return visitor.visitSubsetting(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedSubsettingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public generalType(): GeneralTypeContext {
        return this.getRuleContext(0, GeneralTypeContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedSubsetting;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedSubsetting) {
             listener.enterOwnedSubsetting(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedSubsetting) {
             listener.exitOwnedSubsetting(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedSubsetting) {
            return visitor.visitOwnedSubsetting(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedReferenceSubsettingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public generalType(): GeneralTypeContext {
        return this.getRuleContext(0, GeneralTypeContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedReferenceSubsetting;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedReferenceSubsetting) {
             listener.enterOwnedReferenceSubsetting(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedReferenceSubsetting) {
             listener.exitOwnedReferenceSubsetting(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedReferenceSubsetting) {
            return visitor.visitOwnedReferenceSubsetting(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedCrossSubsettingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public generalType(): GeneralTypeContext {
        return this.getRuleContext(0, GeneralTypeContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedCrossSubsetting;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedCrossSubsetting) {
             listener.enterOwnedCrossSubsetting(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedCrossSubsetting) {
             listener.exitOwnedCrossSubsetting(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedCrossSubsetting) {
            return visitor.visitOwnedCrossSubsetting(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class RedefinitionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public REDEFINITION(): antlr.TerminalNode {
        return this.getToken(KerMLParser.REDEFINITION, 0)!;
    }
    public specificType(): SpecificTypeContext {
        return this.getRuleContext(0, SpecificTypeContext)!;
    }
    public generalType(): GeneralTypeContext {
        return this.getRuleContext(0, GeneralTypeContext)!;
    }
    public relationshipBody(): RelationshipBodyContext {
        return this.getRuleContext(0, RelationshipBodyContext)!;
    }
    public COLON_GT_GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_GT_GT, 0);
    }
    public REDEFINES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.REDEFINES, 0);
    }
    public SPECIALIZATION(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SPECIALIZATION, 0);
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_redefinition;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterRedefinition) {
             listener.enterRedefinition(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitRedefinition) {
             listener.exitRedefinition(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitRedefinition) {
            return visitor.visitRedefinition(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedRedefinitionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public generalType(): GeneralTypeContext {
        return this.getRuleContext(0, GeneralTypeContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedRedefinition;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedRedefinition) {
             listener.enterOwnedRedefinition(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedRedefinition) {
             listener.exitOwnedRedefinition(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedRedefinition) {
            return visitor.visitOwnedRedefinition(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureChainContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedFeatureChaining(): OwnedFeatureChainingContext[];
    public ownedFeatureChaining(i: number): OwnedFeatureChainingContext | null;
    public ownedFeatureChaining(i?: number): OwnedFeatureChainingContext[] | OwnedFeatureChainingContext | null {
        if (i === undefined) {
            return this.getRuleContexts(OwnedFeatureChainingContext);
        }

        return this.getRuleContext(i, OwnedFeatureChainingContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureChain;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureChain) {
             listener.enterFeatureChain(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureChain) {
             listener.exitFeatureChain(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureChain) {
            return visitor.visitFeatureChain(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedFeatureChainingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedFeatureChaining;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedFeatureChaining) {
             listener.enterOwnedFeatureChaining(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedFeatureChaining) {
             listener.exitOwnedFeatureChaining(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedFeatureChaining) {
            return visitor.visitOwnedFeatureChaining(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureInvertingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public INVERSE(): antlr.TerminalNode {
        return this.getToken(KerMLParser.INVERSE, 0)!;
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public OF(): antlr.TerminalNode {
        return this.getToken(KerMLParser.OF, 0)!;
    }
    public relationshipBody(): RelationshipBodyContext {
        return this.getRuleContext(0, RelationshipBodyContext)!;
    }
    public INVERTING(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.INVERTING, 0);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureInverting;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureInverting) {
             listener.enterFeatureInverting(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureInverting) {
             listener.exitFeatureInverting(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureInverting) {
            return visitor.visitFeatureInverting(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedFeatureInvertingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.DOT);
    	} else {
    		return this.getToken(KerMLParser.DOT, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedFeatureInverting;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedFeatureInverting) {
             listener.enterOwnedFeatureInverting(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedFeatureInverting) {
             listener.exitOwnedFeatureInverting(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedFeatureInverting) {
            return visitor.visitOwnedFeatureInverting(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class TypeFeaturingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public FEATURING(): antlr.TerminalNode {
        return this.getToken(KerMLParser.FEATURING, 0)!;
    }
    public qualifiedName(): QualifiedNameContext[];
    public qualifiedName(i: number): QualifiedNameContext | null;
    public qualifiedName(i?: number): QualifiedNameContext[] | QualifiedNameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedNameContext);
        }

        return this.getRuleContext(i, QualifiedNameContext);
    }
    public BY(): antlr.TerminalNode {
        return this.getToken(KerMLParser.BY, 0)!;
    }
    public relationshipBody(): RelationshipBodyContext {
        return this.getRuleContext(0, RelationshipBodyContext)!;
    }
    public OF(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.OF, 0);
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_typeFeaturing;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterTypeFeaturing) {
             listener.enterTypeFeaturing(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitTypeFeaturing) {
             listener.exitTypeFeaturing(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitTypeFeaturing) {
            return visitor.visitTypeFeaturing(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedTypeFeaturingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedTypeFeaturing;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedTypeFeaturing) {
             listener.enterOwnedTypeFeaturing(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedTypeFeaturing) {
             listener.exitOwnedTypeFeaturing(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedTypeFeaturing) {
            return visitor.visitOwnedTypeFeaturing(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class DataTypeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typePrefix(): TypePrefixContext {
        return this.getRuleContext(0, TypePrefixContext)!;
    }
    public DATATYPE(): antlr.TerminalNode {
        return this.getToken(KerMLParser.DATATYPE, 0)!;
    }
    public classifierDeclaration(): ClassifierDeclarationContext {
        return this.getRuleContext(0, ClassifierDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_dataType;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterDataType) {
             listener.enterDataType(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitDataType) {
             listener.exitDataType(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitDataType) {
            return visitor.visitDataType(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ClassContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typePrefix(): TypePrefixContext {
        return this.getRuleContext(0, TypePrefixContext)!;
    }
    public CLASS(): antlr.TerminalNode {
        return this.getToken(KerMLParser.CLASS, 0)!;
    }
    public classifierDeclaration(): ClassifierDeclarationContext {
        return this.getRuleContext(0, ClassifierDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_class;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterClass) {
             listener.enterClass(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitClass) {
             listener.exitClass(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitClass) {
            return visitor.visitClass(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StructureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typePrefix(): TypePrefixContext {
        return this.getRuleContext(0, TypePrefixContext)!;
    }
    public STRUCT(): antlr.TerminalNode {
        return this.getToken(KerMLParser.STRUCT, 0)!;
    }
    public classifierDeclaration(): ClassifierDeclarationContext {
        return this.getRuleContext(0, ClassifierDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_structure;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterStructure) {
             listener.enterStructure(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitStructure) {
             listener.exitStructure(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitStructure) {
            return visitor.visitStructure(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AssociationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typePrefix(): TypePrefixContext {
        return this.getRuleContext(0, TypePrefixContext)!;
    }
    public ASSOC(): antlr.TerminalNode {
        return this.getToken(KerMLParser.ASSOC, 0)!;
    }
    public classifierDeclaration(): ClassifierDeclarationContext {
        return this.getRuleContext(0, ClassifierDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_association;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterAssociation) {
             listener.enterAssociation(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitAssociation) {
             listener.exitAssociation(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitAssociation) {
            return visitor.visitAssociation(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class AssociationStructureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typePrefix(): TypePrefixContext {
        return this.getRuleContext(0, TypePrefixContext)!;
    }
    public ASSOC(): antlr.TerminalNode {
        return this.getToken(KerMLParser.ASSOC, 0)!;
    }
    public STRUCT(): antlr.TerminalNode {
        return this.getToken(KerMLParser.STRUCT, 0)!;
    }
    public classifierDeclaration(): ClassifierDeclarationContext {
        return this.getRuleContext(0, ClassifierDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_associationStructure;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterAssociationStructure) {
             listener.enterAssociationStructure(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitAssociationStructure) {
             listener.exitAssociationStructure(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitAssociationStructure) {
            return visitor.visitAssociationStructure(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConnectorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featurePrefix(): FeaturePrefixContext {
        return this.getRuleContext(0, FeaturePrefixContext)!;
    }
    public CONNECTOR(): antlr.TerminalNode {
        return this.getToken(KerMLParser.CONNECTOR, 0)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public connectorDeclaration(): ConnectorDeclarationContext | null {
        return this.getRuleContext(0, ConnectorDeclarationContext);
    }
    public featureDeclaration(): FeatureDeclarationContext | null {
        return this.getRuleContext(0, FeatureDeclarationContext);
    }
    public valuePart(): ValuePartContext | null {
        return this.getRuleContext(0, ValuePartContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_connector;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterConnector) {
             listener.enterConnector(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitConnector) {
             listener.exitConnector(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitConnector) {
            return visitor.visitConnector(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConnectorDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public binaryConnectorDeclaration(): BinaryConnectorDeclarationContext | null {
        return this.getRuleContext(0, BinaryConnectorDeclarationContext);
    }
    public naryConnectorDeclaration(): NaryConnectorDeclarationContext | null {
        return this.getRuleContext(0, NaryConnectorDeclarationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_connectorDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterConnectorDeclaration) {
             listener.enterConnectorDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitConnectorDeclaration) {
             listener.exitConnectorDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitConnectorDeclaration) {
            return visitor.visitConnectorDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BinaryConnectorDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public connectorEndMember(): ConnectorEndMemberContext[];
    public connectorEndMember(i: number): ConnectorEndMemberContext | null;
    public connectorEndMember(i?: number): ConnectorEndMemberContext[] | ConnectorEndMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ConnectorEndMemberContext);
        }

        return this.getRuleContext(i, ConnectorEndMemberContext);
    }
    public TO(): antlr.TerminalNode {
        return this.getToken(KerMLParser.TO, 0)!;
    }
    public FROM(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.FROM, 0);
    }
    public ALL(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ALL, 0);
    }
    public featureDeclaration(): FeatureDeclarationContext | null {
        return this.getRuleContext(0, FeatureDeclarationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_binaryConnectorDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterBinaryConnectorDeclaration) {
             listener.enterBinaryConnectorDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitBinaryConnectorDeclaration) {
             listener.exitBinaryConnectorDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitBinaryConnectorDeclaration) {
            return visitor.visitBinaryConnectorDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NaryConnectorDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LPAREN(): antlr.TerminalNode {
        return this.getToken(KerMLParser.LPAREN, 0)!;
    }
    public connectorEndMember(): ConnectorEndMemberContext[];
    public connectorEndMember(i: number): ConnectorEndMemberContext | null;
    public connectorEndMember(i?: number): ConnectorEndMemberContext[] | ConnectorEndMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ConnectorEndMemberContext);
        }

        return this.getRuleContext(i, ConnectorEndMemberContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public RPAREN(): antlr.TerminalNode {
        return this.getToken(KerMLParser.RPAREN, 0)!;
    }
    public featureDeclaration(): FeatureDeclarationContext | null {
        return this.getRuleContext(0, FeatureDeclarationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_naryConnectorDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNaryConnectorDeclaration) {
             listener.enterNaryConnectorDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNaryConnectorDeclaration) {
             listener.exitNaryConnectorDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNaryConnectorDeclaration) {
            return visitor.visitNaryConnectorDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConnectorEndMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public connectorEnd(): ConnectorEndContext {
        return this.getRuleContext(0, ConnectorEndContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_connectorEndMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterConnectorEndMember) {
             listener.enterConnectorEndMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitConnectorEndMember) {
             listener.exitConnectorEndMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitConnectorEndMember) {
            return visitor.visitConnectorEndMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ConnectorEndContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedReferenceSubsetting(): OwnedReferenceSubsettingContext {
        return this.getRuleContext(0, OwnedReferenceSubsettingContext)!;
    }
    public ownedCrossMultiplicityMember(): OwnedCrossMultiplicityMemberContext | null {
        return this.getRuleContext(0, OwnedCrossMultiplicityMemberContext);
    }
    public name(): NameContext | null {
        return this.getRuleContext(0, NameContext);
    }
    public COLON_COLON_GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_COLON_GT, 0);
    }
    public REFERENCES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.REFERENCES, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_connectorEnd;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterConnectorEnd) {
             listener.enterConnectorEnd(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitConnectorEnd) {
             listener.exitConnectorEnd(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitConnectorEnd) {
            return visitor.visitConnectorEnd(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedCrossMultiplicityMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedCrossMultiplicity(): OwnedCrossMultiplicityContext {
        return this.getRuleContext(0, OwnedCrossMultiplicityContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedCrossMultiplicityMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedCrossMultiplicityMember) {
             listener.enterOwnedCrossMultiplicityMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedCrossMultiplicityMember) {
             listener.exitOwnedCrossMultiplicityMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedCrossMultiplicityMember) {
            return visitor.visitOwnedCrossMultiplicityMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedCrossMultiplicityContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedMultiplicity(): OwnedMultiplicityContext {
        return this.getRuleContext(0, OwnedMultiplicityContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedCrossMultiplicity;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedCrossMultiplicity) {
             listener.enterOwnedCrossMultiplicity(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedCrossMultiplicity) {
             listener.exitOwnedCrossMultiplicity(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedCrossMultiplicity) {
            return visitor.visitOwnedCrossMultiplicity(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BindingConnectorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featurePrefix(): FeaturePrefixContext {
        return this.getRuleContext(0, FeaturePrefixContext)!;
    }
    public BINDING(): antlr.TerminalNode {
        return this.getToken(KerMLParser.BINDING, 0)!;
    }
    public bindingConnectorDeclaration(): BindingConnectorDeclarationContext {
        return this.getRuleContext(0, BindingConnectorDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_bindingConnector;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterBindingConnector) {
             listener.enterBindingConnector(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitBindingConnector) {
             listener.exitBindingConnector(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitBindingConnector) {
            return visitor.visitBindingConnector(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BindingConnectorDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featureDeclaration(): FeatureDeclarationContext | null {
        return this.getRuleContext(0, FeatureDeclarationContext);
    }
    public OF(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.OF, 0);
    }
    public connectorEndMember(): ConnectorEndMemberContext[];
    public connectorEndMember(i: number): ConnectorEndMemberContext | null;
    public connectorEndMember(i?: number): ConnectorEndMemberContext[] | ConnectorEndMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ConnectorEndMemberContext);
        }

        return this.getRuleContext(i, ConnectorEndMemberContext);
    }
    public EQ(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.EQ, 0);
    }
    public ALL(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ALL, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_bindingConnectorDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterBindingConnectorDeclaration) {
             listener.enterBindingConnectorDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitBindingConnectorDeclaration) {
             listener.exitBindingConnectorDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitBindingConnectorDeclaration) {
            return visitor.visitBindingConnectorDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SuccessionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featurePrefix(): FeaturePrefixContext {
        return this.getRuleContext(0, FeaturePrefixContext)!;
    }
    public SUCCESSION(): antlr.TerminalNode {
        return this.getToken(KerMLParser.SUCCESSION, 0)!;
    }
    public successionDeclaration(): SuccessionDeclarationContext {
        return this.getRuleContext(0, SuccessionDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_succession;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterSuccession) {
             listener.enterSuccession(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitSuccession) {
             listener.exitSuccession(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitSuccession) {
            return visitor.visitSuccession(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SuccessionDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featureDeclaration(): FeatureDeclarationContext | null {
        return this.getRuleContext(0, FeatureDeclarationContext);
    }
    public FIRST(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.FIRST, 0);
    }
    public connectorEndMember(): ConnectorEndMemberContext[];
    public connectorEndMember(i: number): ConnectorEndMemberContext | null;
    public connectorEndMember(i?: number): ConnectorEndMemberContext[] | ConnectorEndMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ConnectorEndMemberContext);
        }

        return this.getRuleContext(i, ConnectorEndMemberContext);
    }
    public THEN(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.THEN, 0);
    }
    public ALL(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ALL, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_successionDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterSuccessionDeclaration) {
             listener.enterSuccessionDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitSuccessionDeclaration) {
             listener.exitSuccessionDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitSuccessionDeclaration) {
            return visitor.visitSuccessionDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BehaviorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typePrefix(): TypePrefixContext {
        return this.getRuleContext(0, TypePrefixContext)!;
    }
    public BEHAVIOR(): antlr.TerminalNode {
        return this.getToken(KerMLParser.BEHAVIOR, 0)!;
    }
    public classifierDeclaration(): ClassifierDeclarationContext {
        return this.getRuleContext(0, ClassifierDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_behavior;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterBehavior) {
             listener.enterBehavior(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitBehavior) {
             listener.exitBehavior(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitBehavior) {
            return visitor.visitBehavior(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class StepContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featurePrefix(): FeaturePrefixContext {
        return this.getRuleContext(0, FeaturePrefixContext)!;
    }
    public STEP(): antlr.TerminalNode {
        return this.getToken(KerMLParser.STEP, 0)!;
    }
    public featureDeclaration(): FeatureDeclarationContext {
        return this.getRuleContext(0, FeatureDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public valuePart(): ValuePartContext | null {
        return this.getRuleContext(0, ValuePartContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_step;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterStep) {
             listener.enterStep(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitStep) {
             listener.exitStep(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitStep) {
            return visitor.visitStep(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FunctionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typePrefix(): TypePrefixContext {
        return this.getRuleContext(0, TypePrefixContext)!;
    }
    public FUNCTION(): antlr.TerminalNode {
        return this.getToken(KerMLParser.FUNCTION, 0)!;
    }
    public classifierDeclaration(): ClassifierDeclarationContext {
        return this.getRuleContext(0, ClassifierDeclarationContext)!;
    }
    public functionBody(): FunctionBodyContext {
        return this.getRuleContext(0, FunctionBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_function;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFunction) {
             listener.enterFunction(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFunction) {
             listener.exitFunction(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFunction) {
            return visitor.visitFunction(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FunctionBodyContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public SEMI(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SEMI, 0);
    }
    public LBRACE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LBRACE, 0);
    }
    public functionBodyPart(): FunctionBodyPartContext | null {
        return this.getRuleContext(0, FunctionBodyPartContext);
    }
    public RBRACE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.RBRACE, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_functionBody;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFunctionBody) {
             listener.enterFunctionBody(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFunctionBody) {
             listener.exitFunctionBody(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFunctionBody) {
            return visitor.visitFunctionBody(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FunctionBodyPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeBodyElement(): TypeBodyElementContext[];
    public typeBodyElement(i: number): TypeBodyElementContext | null;
    public typeBodyElement(i?: number): TypeBodyElementContext[] | TypeBodyElementContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TypeBodyElementContext);
        }

        return this.getRuleContext(i, TypeBodyElementContext);
    }
    public returnFeatureMember(): ReturnFeatureMemberContext[];
    public returnFeatureMember(i: number): ReturnFeatureMemberContext | null;
    public returnFeatureMember(i?: number): ReturnFeatureMemberContext[] | ReturnFeatureMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ReturnFeatureMemberContext);
        }

        return this.getRuleContext(i, ReturnFeatureMemberContext);
    }
    public resultExpressionMember(): ResultExpressionMemberContext | null {
        return this.getRuleContext(0, ResultExpressionMemberContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_functionBodyPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFunctionBodyPart) {
             listener.enterFunctionBodyPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFunctionBodyPart) {
             listener.exitFunctionBodyPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFunctionBodyPart) {
            return visitor.visitFunctionBodyPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ReturnFeatureMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public memberPrefix(): MemberPrefixContext {
        return this.getRuleContext(0, MemberPrefixContext)!;
    }
    public RETURN(): antlr.TerminalNode {
        return this.getToken(KerMLParser.RETURN, 0)!;
    }
    public featureElement(): FeatureElementContext {
        return this.getRuleContext(0, FeatureElementContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_returnFeatureMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterReturnFeatureMember) {
             listener.enterReturnFeatureMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitReturnFeatureMember) {
             listener.exitReturnFeatureMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitReturnFeatureMember) {
            return visitor.visitReturnFeatureMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ResultExpressionMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public memberPrefix(): MemberPrefixContext {
        return this.getRuleContext(0, MemberPrefixContext)!;
    }
    public ownedExpression(): OwnedExpressionContext {
        return this.getRuleContext(0, OwnedExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_resultExpressionMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterResultExpressionMember) {
             listener.enterResultExpressionMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitResultExpressionMember) {
             listener.exitResultExpressionMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitResultExpressionMember) {
            return visitor.visitResultExpressionMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featurePrefix(): FeaturePrefixContext {
        return this.getRuleContext(0, FeaturePrefixContext)!;
    }
    public EXPR(): antlr.TerminalNode {
        return this.getToken(KerMLParser.EXPR, 0)!;
    }
    public featureDeclaration(): FeatureDeclarationContext {
        return this.getRuleContext(0, FeatureDeclarationContext)!;
    }
    public functionBody(): FunctionBodyContext {
        return this.getRuleContext(0, FunctionBodyContext)!;
    }
    public valuePart(): ValuePartContext | null {
        return this.getRuleContext(0, ValuePartContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_expression;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterExpression) {
             listener.enterExpression(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitExpression) {
             listener.exitExpression(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitExpression) {
            return visitor.visitExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PredicateContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typePrefix(): TypePrefixContext {
        return this.getRuleContext(0, TypePrefixContext)!;
    }
    public PREDICATE(): antlr.TerminalNode {
        return this.getToken(KerMLParser.PREDICATE, 0)!;
    }
    public classifierDeclaration(): ClassifierDeclarationContext {
        return this.getRuleContext(0, ClassifierDeclarationContext)!;
    }
    public functionBody(): FunctionBodyContext {
        return this.getRuleContext(0, FunctionBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_predicate;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterPredicate) {
             listener.enterPredicate(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitPredicate) {
             listener.exitPredicate(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitPredicate) {
            return visitor.visitPredicate(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class BooleanExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featurePrefix(): FeaturePrefixContext {
        return this.getRuleContext(0, FeaturePrefixContext)!;
    }
    public BOOL(): antlr.TerminalNode {
        return this.getToken(KerMLParser.BOOL, 0)!;
    }
    public featureDeclaration(): FeatureDeclarationContext {
        return this.getRuleContext(0, FeatureDeclarationContext)!;
    }
    public functionBody(): FunctionBodyContext {
        return this.getRuleContext(0, FunctionBodyContext)!;
    }
    public valuePart(): ValuePartContext | null {
        return this.getRuleContext(0, ValuePartContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_booleanExpression;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterBooleanExpression) {
             listener.enterBooleanExpression(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitBooleanExpression) {
             listener.exitBooleanExpression(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitBooleanExpression) {
            return visitor.visitBooleanExpression(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class InvariantContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featurePrefix(): FeaturePrefixContext {
        return this.getRuleContext(0, FeaturePrefixContext)!;
    }
    public INV(): antlr.TerminalNode {
        return this.getToken(KerMLParser.INV, 0)!;
    }
    public functionBody(): FunctionBodyContext {
        return this.getRuleContext(0, FunctionBodyContext)!;
    }
    public featureDeclaration(): FeatureDeclarationContext | null {
        return this.getRuleContext(0, FeatureDeclarationContext);
    }
    public valuePart(): ValuePartContext | null {
        return this.getRuleContext(0, ValuePartContext);
    }
    public TRUE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.TRUE, 0);
    }
    public FALSE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.FALSE, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_invariant;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterInvariant) {
             listener.enterInvariant(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitInvariant) {
             listener.exitInvariant(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitInvariant) {
            return visitor.visitInvariant(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureChainMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featureReferenceMember(): FeatureReferenceMemberContext | null {
        return this.getRuleContext(0, FeatureReferenceMemberContext);
    }
    public ownedFeatureChainMember(): OwnedFeatureChainMemberContext | null {
        return this.getRuleContext(0, OwnedFeatureChainMemberContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureChainMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureChainMember) {
             listener.enterFeatureChainMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureChainMember) {
             listener.exitFeatureChainMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureChainMember) {
            return visitor.visitFeatureChainMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedFeatureChainMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featureChain(): FeatureChainContext {
        return this.getRuleContext(0, FeatureChainContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedFeatureChainMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedFeatureChainMember) {
             listener.enterOwnedFeatureChainMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedFeatureChainMember) {
             listener.exitOwnedFeatureChainMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedFeatureChainMember) {
            return visitor.visitOwnedFeatureChainMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureReferenceMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featureReference(): FeatureReferenceContext {
        return this.getRuleContext(0, FeatureReferenceContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureReferenceMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureReferenceMember) {
             listener.enterFeatureReferenceMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureReferenceMember) {
             listener.exitFeatureReferenceMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureReferenceMember) {
            return visitor.visitFeatureReferenceMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureReferenceContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureReference;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureReference) {
             listener.enterFeatureReference(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureReference) {
             listener.exitFeatureReference(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureReference) {
            return visitor.visitFeatureReference(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class InteractionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typePrefix(): TypePrefixContext {
        return this.getRuleContext(0, TypePrefixContext)!;
    }
    public INTERACTION(): antlr.TerminalNode {
        return this.getToken(KerMLParser.INTERACTION, 0)!;
    }
    public classifierDeclaration(): ClassifierDeclarationContext {
        return this.getRuleContext(0, ClassifierDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_interaction;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterInteraction) {
             listener.enterInteraction(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitInteraction) {
             listener.exitInteraction(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitInteraction) {
            return visitor.visitInteraction(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FlowContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featurePrefix(): FeaturePrefixContext {
        return this.getRuleContext(0, FeaturePrefixContext)!;
    }
    public FLOW(): antlr.TerminalNode {
        return this.getToken(KerMLParser.FLOW, 0)!;
    }
    public flowDeclaration(): FlowDeclarationContext {
        return this.getRuleContext(0, FlowDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_flow;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFlow) {
             listener.enterFlow(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFlow) {
             listener.exitFlow(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFlow) {
            return visitor.visitFlow(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class SuccessionFlowContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featurePrefix(): FeaturePrefixContext {
        return this.getRuleContext(0, FeaturePrefixContext)!;
    }
    public SUCCESSION(): antlr.TerminalNode {
        return this.getToken(KerMLParser.SUCCESSION, 0)!;
    }
    public FLOW(): antlr.TerminalNode {
        return this.getToken(KerMLParser.FLOW, 0)!;
    }
    public flowDeclaration(): FlowDeclarationContext {
        return this.getRuleContext(0, FlowDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_successionFlow;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterSuccessionFlow) {
             listener.enterSuccessionFlow(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitSuccessionFlow) {
             listener.exitSuccessionFlow(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitSuccessionFlow) {
            return visitor.visitSuccessionFlow(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FlowDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featureDeclaration(): FeatureDeclarationContext | null {
        return this.getRuleContext(0, FeatureDeclarationContext);
    }
    public valuePart(): ValuePartContext | null {
        return this.getRuleContext(0, ValuePartContext);
    }
    public OF(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.OF, 0);
    }
    public payloadFeatureMember(): PayloadFeatureMemberContext | null {
        return this.getRuleContext(0, PayloadFeatureMemberContext);
    }
    public FROM(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.FROM, 0);
    }
    public flowEndMember(): FlowEndMemberContext[];
    public flowEndMember(i: number): FlowEndMemberContext | null;
    public flowEndMember(i?: number): FlowEndMemberContext[] | FlowEndMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(FlowEndMemberContext);
        }

        return this.getRuleContext(i, FlowEndMemberContext);
    }
    public TO(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.TO, 0);
    }
    public ALL(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ALL, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_flowDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFlowDeclaration) {
             listener.enterFlowDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFlowDeclaration) {
             listener.exitFlowDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFlowDeclaration) {
            return visitor.visitFlowDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PayloadFeatureMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public payloadFeature(): PayloadFeatureContext {
        return this.getRuleContext(0, PayloadFeatureContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_payloadFeatureMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterPayloadFeatureMember) {
             listener.enterPayloadFeatureMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitPayloadFeatureMember) {
             listener.exitPayloadFeatureMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitPayloadFeatureMember) {
            return visitor.visitPayloadFeatureMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PayloadFeatureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public payloadFeatureSpecializationPart(): PayloadFeatureSpecializationPartContext | null {
        return this.getRuleContext(0, PayloadFeatureSpecializationPartContext);
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public valuePart(): ValuePartContext | null {
        return this.getRuleContext(0, ValuePartContext);
    }
    public ownedFeatureTyping(): OwnedFeatureTypingContext | null {
        return this.getRuleContext(0, OwnedFeatureTypingContext);
    }
    public ownedMultiplicity(): OwnedMultiplicityContext | null {
        return this.getRuleContext(0, OwnedMultiplicityContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_payloadFeature;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterPayloadFeature) {
             listener.enterPayloadFeature(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitPayloadFeature) {
             listener.exitPayloadFeature(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitPayloadFeature) {
            return visitor.visitPayloadFeature(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PayloadFeatureSpecializationPartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featureSpecialization(): FeatureSpecializationContext[];
    public featureSpecialization(i: number): FeatureSpecializationContext | null;
    public featureSpecialization(i?: number): FeatureSpecializationContext[] | FeatureSpecializationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(FeatureSpecializationContext);
        }

        return this.getRuleContext(i, FeatureSpecializationContext);
    }
    public multiplicityPart(): MultiplicityPartContext | null {
        return this.getRuleContext(0, MultiplicityPartContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_payloadFeatureSpecializationPart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterPayloadFeatureSpecializationPart) {
             listener.enterPayloadFeatureSpecializationPart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitPayloadFeatureSpecializationPart) {
             listener.exitPayloadFeatureSpecializationPart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitPayloadFeatureSpecializationPart) {
            return visitor.visitPayloadFeatureSpecializationPart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FlowEndMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public flowEnd(): FlowEndContext {
        return this.getRuleContext(0, FlowEndContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_flowEndMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFlowEndMember) {
             listener.enterFlowEndMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFlowEndMember) {
             listener.exitFlowEndMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFlowEndMember) {
            return visitor.visitFlowEndMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FlowEndContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public flowFeatureMember(): FlowFeatureMemberContext {
        return this.getRuleContext(0, FlowFeatureMemberContext)!;
    }
    public ownedReferenceSubsetting(): OwnedReferenceSubsettingContext | null {
        return this.getRuleContext(0, OwnedReferenceSubsettingContext);
    }
    public DOT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.DOT, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_flowEnd;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFlowEnd) {
             listener.enterFlowEnd(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFlowEnd) {
             listener.exitFlowEnd(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFlowEnd) {
            return visitor.visitFlowEnd(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FlowFeatureMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public flowFeature(): FlowFeatureContext {
        return this.getRuleContext(0, FlowFeatureContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_flowFeatureMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFlowFeatureMember) {
             listener.enterFlowFeatureMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFlowFeatureMember) {
             listener.exitFlowFeatureMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFlowFeatureMember) {
            return visitor.visitFlowFeatureMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FlowFeatureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public flowFeatureRedefinition(): FlowFeatureRedefinitionContext {
        return this.getRuleContext(0, FlowFeatureRedefinitionContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_flowFeature;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFlowFeature) {
             listener.enterFlowFeature(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFlowFeature) {
             listener.exitFlowFeature(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFlowFeature) {
            return visitor.visitFlowFeature(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FlowFeatureRedefinitionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_flowFeatureRedefinition;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFlowFeatureRedefinition) {
             listener.enterFlowFeatureRedefinition(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFlowFeatureRedefinition) {
             listener.exitFlowFeatureRedefinition(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFlowFeatureRedefinition) {
            return visitor.visitFlowFeatureRedefinition(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ValuePartContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public featureValue(): FeatureValueContext {
        return this.getRuleContext(0, FeatureValueContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_valuePart;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterValuePart) {
             listener.enterValuePart(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitValuePart) {
             listener.exitValuePart(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitValuePart) {
            return visitor.visitValuePart(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FeatureValueContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedExpression(): OwnedExpressionContext {
        return this.getRuleContext(0, OwnedExpressionContext)!;
    }
    public EQ(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.EQ, 0);
    }
    public COLON_EQ(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_EQ, 0);
    }
    public DEFAULT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.DEFAULT, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_featureValue;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFeatureValue) {
             listener.enterFeatureValue(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFeatureValue) {
             listener.exitFeatureValue(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFeatureValue) {
            return visitor.visitFeatureValue(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MultiplicityContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public multiplicitySubset(): MultiplicitySubsetContext | null {
        return this.getRuleContext(0, MultiplicitySubsetContext);
    }
    public multiplicityRange(): MultiplicityRangeContext | null {
        return this.getRuleContext(0, MultiplicityRangeContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_multiplicity;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMultiplicity) {
             listener.enterMultiplicity(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMultiplicity) {
             listener.exitMultiplicity(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMultiplicity) {
            return visitor.visitMultiplicity(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MultiplicitySubsetContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public MULTIPLICITY(): antlr.TerminalNode {
        return this.getToken(KerMLParser.MULTIPLICITY, 0)!;
    }
    public subsets(): SubsetsContext {
        return this.getRuleContext(0, SubsetsContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_multiplicitySubset;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMultiplicitySubset) {
             listener.enterMultiplicitySubset(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMultiplicitySubset) {
             listener.exitMultiplicitySubset(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMultiplicitySubset) {
            return visitor.visitMultiplicitySubset(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MultiplicityRangeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public MULTIPLICITY(): antlr.TerminalNode {
        return this.getToken(KerMLParser.MULTIPLICITY, 0)!;
    }
    public multiplicityBounds(): MultiplicityBoundsContext {
        return this.getRuleContext(0, MultiplicityBoundsContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_multiplicityRange;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMultiplicityRange) {
             listener.enterMultiplicityRange(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMultiplicityRange) {
             listener.exitMultiplicityRange(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMultiplicityRange) {
            return visitor.visitMultiplicityRange(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedMultiplicityContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedMultiplicityRange(): OwnedMultiplicityRangeContext {
        return this.getRuleContext(0, OwnedMultiplicityRangeContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedMultiplicity;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedMultiplicity) {
             listener.enterOwnedMultiplicity(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedMultiplicity) {
             listener.exitOwnedMultiplicity(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedMultiplicity) {
            return visitor.visitOwnedMultiplicity(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class OwnedMultiplicityRangeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public multiplicityBounds(): MultiplicityBoundsContext {
        return this.getRuleContext(0, MultiplicityBoundsContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_ownedMultiplicityRange;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterOwnedMultiplicityRange) {
             listener.enterOwnedMultiplicityRange(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitOwnedMultiplicityRange) {
             listener.exitOwnedMultiplicityRange(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitOwnedMultiplicityRange) {
            return visitor.visitOwnedMultiplicityRange(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MultiplicityBoundsContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LBRACK(): antlr.TerminalNode {
        return this.getToken(KerMLParser.LBRACK, 0)!;
    }
    public multiplicityExpressionMember(): MultiplicityExpressionMemberContext[];
    public multiplicityExpressionMember(i: number): MultiplicityExpressionMemberContext | null;
    public multiplicityExpressionMember(i?: number): MultiplicityExpressionMemberContext[] | MultiplicityExpressionMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(MultiplicityExpressionMemberContext);
        }

        return this.getRuleContext(i, MultiplicityExpressionMemberContext);
    }
    public RBRACK(): antlr.TerminalNode {
        return this.getToken(KerMLParser.RBRACK, 0)!;
    }
    public DOT_DOT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.DOT_DOT, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_multiplicityBounds;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMultiplicityBounds) {
             listener.enterMultiplicityBounds(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMultiplicityBounds) {
             listener.exitMultiplicityBounds(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMultiplicityBounds) {
            return visitor.visitMultiplicityBounds(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MultiplicityExpressionMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public literalExpression(): LiteralExpressionContext | null {
        return this.getRuleContext(0, LiteralExpressionContext);
    }
    public featureReferenceExpression(): FeatureReferenceExpressionContext | null {
        return this.getRuleContext(0, FeatureReferenceExpressionContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_multiplicityExpressionMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMultiplicityExpressionMember) {
             listener.enterMultiplicityExpressionMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMultiplicityExpressionMember) {
             listener.exitMultiplicityExpressionMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMultiplicityExpressionMember) {
            return visitor.visitMultiplicityExpressionMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MetaclassContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typePrefix(): TypePrefixContext {
        return this.getRuleContext(0, TypePrefixContext)!;
    }
    public METACLASS(): antlr.TerminalNode {
        return this.getToken(KerMLParser.METACLASS, 0)!;
    }
    public classifierDeclaration(): ClassifierDeclarationContext {
        return this.getRuleContext(0, ClassifierDeclarationContext)!;
    }
    public typeBody(): TypeBodyContext {
        return this.getRuleContext(0, TypeBodyContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_metaclass;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMetaclass) {
             listener.enterMetaclass(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMetaclass) {
             listener.exitMetaclass(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMetaclass) {
            return visitor.visitMetaclass(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PrefixMetadataAnnotationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public HASH(): antlr.TerminalNode {
        return this.getToken(KerMLParser.HASH, 0)!;
    }
    public prefixMetadataFeature(): PrefixMetadataFeatureContext {
        return this.getRuleContext(0, PrefixMetadataFeatureContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_prefixMetadataAnnotation;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterPrefixMetadataAnnotation) {
             listener.enterPrefixMetadataAnnotation(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitPrefixMetadataAnnotation) {
             listener.exitPrefixMetadataAnnotation(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitPrefixMetadataAnnotation) {
            return visitor.visitPrefixMetadataAnnotation(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PrefixMetadataMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public HASH(): antlr.TerminalNode {
        return this.getToken(KerMLParser.HASH, 0)!;
    }
    public prefixMetadataFeature(): PrefixMetadataFeatureContext {
        return this.getRuleContext(0, PrefixMetadataFeatureContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_prefixMetadataMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterPrefixMetadataMember) {
             listener.enterPrefixMetadataMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitPrefixMetadataMember) {
             listener.exitPrefixMetadataMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitPrefixMetadataMember) {
            return visitor.visitPrefixMetadataMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PrefixMetadataFeatureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedFeatureTyping(): OwnedFeatureTypingContext {
        return this.getRuleContext(0, OwnedFeatureTypingContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_prefixMetadataFeature;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterPrefixMetadataFeature) {
             listener.enterPrefixMetadataFeature(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitPrefixMetadataFeature) {
             listener.exitPrefixMetadataFeature(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitPrefixMetadataFeature) {
            return visitor.visitPrefixMetadataFeature(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MetadataFeatureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public metadataFeatureDeclaration(): MetadataFeatureDeclarationContext {
        return this.getRuleContext(0, MetadataFeatureDeclarationContext)!;
    }
    public metadataBody(): MetadataBodyContext {
        return this.getRuleContext(0, MetadataBodyContext)!;
    }
    public AT_SIGN(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.AT_SIGN, 0);
    }
    public METADATA(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.METADATA, 0);
    }
    public prefixMetadataMember(): PrefixMetadataMemberContext[];
    public prefixMetadataMember(i: number): PrefixMetadataMemberContext | null;
    public prefixMetadataMember(i?: number): PrefixMetadataMemberContext[] | PrefixMetadataMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(PrefixMetadataMemberContext);
        }

        return this.getRuleContext(i, PrefixMetadataMemberContext);
    }
    public ABOUT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.ABOUT, 0);
    }
    public annotation(): AnnotationContext[];
    public annotation(i: number): AnnotationContext | null;
    public annotation(i?: number): AnnotationContext[] | AnnotationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AnnotationContext);
        }

        return this.getRuleContext(i, AnnotationContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COMMA);
    	} else {
    		return this.getToken(KerMLParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_metadataFeature;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMetadataFeature) {
             listener.enterMetadataFeature(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMetadataFeature) {
             listener.exitMetadataFeature(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMetadataFeature) {
            return visitor.visitMetadataFeature(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MetadataFeatureDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedFeatureTyping(): OwnedFeatureTypingContext {
        return this.getRuleContext(0, OwnedFeatureTypingContext)!;
    }
    public COLON(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON, 0);
    }
    public TYPED(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.TYPED, 0);
    }
    public BY(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.BY, 0);
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_metadataFeatureDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMetadataFeatureDeclaration) {
             listener.enterMetadataFeatureDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMetadataFeatureDeclaration) {
             listener.exitMetadataFeatureDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMetadataFeatureDeclaration) {
            return visitor.visitMetadataFeatureDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MetadataBodyContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public SEMI(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SEMI, 0);
    }
    public LBRACE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LBRACE, 0);
    }
    public RBRACE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.RBRACE, 0);
    }
    public metadataBodyElement(): MetadataBodyElementContext[];
    public metadataBodyElement(i: number): MetadataBodyElementContext | null;
    public metadataBodyElement(i?: number): MetadataBodyElementContext[] | MetadataBodyElementContext | null {
        if (i === undefined) {
            return this.getRuleContexts(MetadataBodyElementContext);
        }

        return this.getRuleContext(i, MetadataBodyElementContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_metadataBody;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMetadataBody) {
             listener.enterMetadataBody(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMetadataBody) {
             listener.exitMetadataBody(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMetadataBody) {
            return visitor.visitMetadataBody(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MetadataBodyElementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public nonFeatureMember(): NonFeatureMemberContext | null {
        return this.getRuleContext(0, NonFeatureMemberContext);
    }
    public metadataBodyFeatureMember(): MetadataBodyFeatureMemberContext | null {
        return this.getRuleContext(0, MetadataBodyFeatureMemberContext);
    }
    public aliasMember(): AliasMemberContext | null {
        return this.getRuleContext(0, AliasMemberContext);
    }
    public importRule(): ImportRuleContext | null {
        return this.getRuleContext(0, ImportRuleContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_metadataBodyElement;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMetadataBodyElement) {
             listener.enterMetadataBodyElement(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMetadataBodyElement) {
             listener.exitMetadataBodyElement(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMetadataBodyElement) {
            return visitor.visitMetadataBodyElement(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MetadataBodyFeatureMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public metadataBodyFeature(): MetadataBodyFeatureContext {
        return this.getRuleContext(0, MetadataBodyFeatureContext)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_metadataBodyFeatureMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMetadataBodyFeatureMember) {
             listener.enterMetadataBodyFeatureMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMetadataBodyFeatureMember) {
             listener.exitMetadataBodyFeatureMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMetadataBodyFeatureMember) {
            return visitor.visitMetadataBodyFeatureMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class MetadataBodyFeatureContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ownedRedefinition(): OwnedRedefinitionContext {
        return this.getRuleContext(0, OwnedRedefinitionContext)!;
    }
    public metadataBody(): MetadataBodyContext {
        return this.getRuleContext(0, MetadataBodyContext)!;
    }
    public FEATURE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.FEATURE, 0);
    }
    public featureSpecializationPart(): FeatureSpecializationPartContext | null {
        return this.getRuleContext(0, FeatureSpecializationPartContext);
    }
    public valuePart(): ValuePartContext | null {
        return this.getRuleContext(0, ValuePartContext);
    }
    public COLON_GT_GT(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.COLON_GT_GT, 0);
    }
    public REDEFINES(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.REDEFINES, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_metadataBodyFeature;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterMetadataBodyFeature) {
             listener.enterMetadataBodyFeature(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitMetadataBodyFeature) {
             listener.exitMetadataBodyFeature(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitMetadataBodyFeature) {
            return visitor.visitMetadataBodyFeature(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PackageContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public packageDeclaration(): PackageDeclarationContext {
        return this.getRuleContext(0, PackageDeclarationContext)!;
    }
    public packageBody(): PackageBodyContext {
        return this.getRuleContext(0, PackageBodyContext)!;
    }
    public prefixMetadataMember(): PrefixMetadataMemberContext[];
    public prefixMetadataMember(i: number): PrefixMetadataMemberContext | null;
    public prefixMetadataMember(i?: number): PrefixMetadataMemberContext[] | PrefixMetadataMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(PrefixMetadataMemberContext);
        }

        return this.getRuleContext(i, PrefixMetadataMemberContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_package;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterPackage) {
             listener.enterPackage(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitPackage) {
             listener.exitPackage(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitPackage) {
            return visitor.visitPackage(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class LibraryPackageContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public LIBRARY(): antlr.TerminalNode {
        return this.getToken(KerMLParser.LIBRARY, 0)!;
    }
    public packageDeclaration(): PackageDeclarationContext {
        return this.getRuleContext(0, PackageDeclarationContext)!;
    }
    public packageBody(): PackageBodyContext {
        return this.getRuleContext(0, PackageBodyContext)!;
    }
    public STANDARD(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.STANDARD, 0);
    }
    public prefixMetadataMember(): PrefixMetadataMemberContext[];
    public prefixMetadataMember(i: number): PrefixMetadataMemberContext | null;
    public prefixMetadataMember(i?: number): PrefixMetadataMemberContext[] | PrefixMetadataMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(PrefixMetadataMemberContext);
        }

        return this.getRuleContext(i, PrefixMetadataMemberContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_libraryPackage;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterLibraryPackage) {
             listener.enterLibraryPackage(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitLibraryPackage) {
             listener.exitLibraryPackage(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitLibraryPackage) {
            return visitor.visitLibraryPackage(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PackageDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public PACKAGE(): antlr.TerminalNode {
        return this.getToken(KerMLParser.PACKAGE, 0)!;
    }
    public identification(): IdentificationContext | null {
        return this.getRuleContext(0, IdentificationContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_packageDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterPackageDeclaration) {
             listener.enterPackageDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitPackageDeclaration) {
             listener.exitPackageDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitPackageDeclaration) {
            return visitor.visitPackageDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class PackageBodyContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public SEMI(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.SEMI, 0);
    }
    public LBRACE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.LBRACE, 0);
    }
    public RBRACE(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.RBRACE, 0);
    }
    public namespaceBodyElement(): NamespaceBodyElementContext[];
    public namespaceBodyElement(i: number): NamespaceBodyElementContext | null;
    public namespaceBodyElement(i?: number): NamespaceBodyElementContext[] | NamespaceBodyElementContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NamespaceBodyElementContext);
        }

        return this.getRuleContext(i, NamespaceBodyElementContext);
    }
    public elementFilterMember(): ElementFilterMemberContext[];
    public elementFilterMember(i: number): ElementFilterMemberContext | null;
    public elementFilterMember(i?: number): ElementFilterMemberContext[] | ElementFilterMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ElementFilterMemberContext);
        }

        return this.getRuleContext(i, ElementFilterMemberContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_packageBody;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterPackageBody) {
             listener.enterPackageBody(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitPackageBody) {
             listener.exitPackageBody(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitPackageBody) {
            return visitor.visitPackageBody(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class ElementFilterMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public memberPrefix(): MemberPrefixContext {
        return this.getRuleContext(0, MemberPrefixContext)!;
    }
    public FILTER(): antlr.TerminalNode {
        return this.getToken(KerMLParser.FILTER, 0)!;
    }
    public ownedExpression(): OwnedExpressionContext {
        return this.getRuleContext(0, OwnedExpressionContext)!;
    }
    public SEMI(): antlr.TerminalNode {
        return this.getToken(KerMLParser.SEMI, 0)!;
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_elementFilterMember;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterElementFilterMember) {
             listener.enterElementFilterMember(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitElementFilterMember) {
             listener.exitElementFilterMember(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitElementFilterMember) {
            return visitor.visitElementFilterMember(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class FilterPackageImportDeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public membershipImport(): MembershipImportContext | null {
        return this.getRuleContext(0, MembershipImportContext);
    }
    public namespaceImportDirect(): NamespaceImportDirectContext | null {
        return this.getRuleContext(0, NamespaceImportDirectContext);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_filterPackageImportDeclaration;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterFilterPackageImportDeclaration) {
             listener.enterFilterPackageImportDeclaration(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitFilterPackageImportDeclaration) {
             listener.exitFilterPackageImportDeclaration(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitFilterPackageImportDeclaration) {
            return visitor.visitFilterPackageImportDeclaration(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}


export class NamespaceImportDirectContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedName(): QualifiedNameContext {
        return this.getRuleContext(0, QualifiedNameContext)!;
    }
    public COLON_COLON(): antlr.TerminalNode[];
    public COLON_COLON(i: number): antlr.TerminalNode | null;
    public COLON_COLON(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(KerMLParser.COLON_COLON);
    	} else {
    		return this.getToken(KerMLParser.COLON_COLON, i);
    	}
    }
    public STAR(): antlr.TerminalNode {
        return this.getToken(KerMLParser.STAR, 0)!;
    }
    public STAR_STAR(): antlr.TerminalNode | null {
        return this.getToken(KerMLParser.STAR_STAR, 0);
    }
    public override get ruleIndex(): number {
        return KerMLParser.RULE_namespaceImportDirect;
    }
    public override enterRule(listener: KerMLParserListener): void {
        if(listener.enterNamespaceImportDirect) {
             listener.enterNamespaceImportDirect(this);
        }
    }
    public override exitRule(listener: KerMLParserListener): void {
        if(listener.exitNamespaceImportDirect) {
             listener.exitNamespaceImportDirect(this);
        }
    }
    public override accept<Result>(visitor: KerMLParserVisitor<Result>): Result | null {
        if (visitor.visitNamespaceImportDirect) {
            return visitor.visitNamespaceImportDirect(this);
        } else {
            return visitor.visitChildren(this);
        }
    }
}
