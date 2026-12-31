import { Diagnostic, DiagnosticSeverity, Position, Range } from 'vscode-languageserver/node';
import { DocumentManager } from '../documentManager.js';
import { languageOf } from '../language/languages.js';
import { NamespaceResolver, SymbolIndexes, buildSymbolIndexes, clashNamesOf, describeAliasIssue, describeConflictingDeclarations, findConflicts, memberKindOf, otherDeclarations, ownerOf } from '../symbols/namespaceResolver.js';
import { conformsTo, KerMLElementKind, SysMLSymbol, ambiguityLabel, clashRange, displayName, isAnonymous, isDefinition, isKerMLClassifier, isKerMLFeature, isMetadataContent, isUsage, memberNamesOf, nameText, SysMLElementKind, verifyingCaseOf } from '../symbols/sysmlElements.js';
import { describeNamingIssue, describeResultDirectionIssue, describeUnresolvedNamingRedefinition, NamingIssue, SymbolTable } from '../symbols/symbolTable.js';
import { occurrenceOf, resolveTypeName, unresolvedWrittenTargets } from '../symbols/typeResolution.js';
import { escapedName, scanFeaturePaths, splitQualifiedName } from '../utils/identUtils.js';
import { SYSML_RESERVED_KEYWORDS } from '../utils/sysmlKeywords.js';
import { THEN_WITHOUT_SOURCE_CODE, THEN_WITHOUT_SOURCE_MESSAGE } from '../parser/thenShorthand.js';
import { VERIFY_OUTSIDE_OBJECTIVE_CODE, VERIFY_OUTSIDE_OBJECTIVE_MESSAGE } from '../parser/verifyPlacement.js';

const CONSTRAINT_KEYWORDS = new Set([
    'and', 'or', 'not', 'xor', 'implies', 'if', 'then', 'else', 'true', 'false', 'null',
    'require', 'constraint', 'subject', 'return', 'doc', 'comment', 'assert', 'assume',
]);

/** Usages that connect features: never the namespace their ends are resolved in. */
const CONNECTOR_KINDS: ReadonlySet<SysMLElementKind | KerMLElementKind> = new Set([
    SysMLElementKind.ConnectionUsage,
    SysMLElementKind.BindingConnectorAsUsage,
    SysMLElementKind.InterfaceUsage,
    SysMLElementKind.AllocationUsage,
    SysMLElementKind.FlowUsage,
    SysMLElementKind.SuccessionFlowUsage,
]);


/**
 * What the static path (`SemanticValidator.validateSymbols`, used by the MCP tools) has beyond the symbols
 * it checks: the symbol table, to resolve each satisfy and verify usage's requirement to its element (SysML 7.21.4,
 * 7.24.2); and the one document whose requirements are reported.
 */
interface StaticRequirementContext {
    symbolTable?: SymbolTable;
    reportUri?: string;
}

/** A SysML definition or a KerML classifier, which a definition is one of (SysML 8.3.6). */
function isClassifierKind(kind: SysMLElementKind | KerMLElementKind): boolean {
    return isDefinition(kind) || isKerMLClassifier(kind);
}

/**
 * A KerML type whose specializations the resolved cycle walk follows: a
 * classifier, or a `type` declared as such (KerML 8.2.4.1.1), which
 * specializes types just as a classifier does (KerML 8.3.3.1).
 */
function isKerMLSpecializingType(kind: SysMLElementKind | KerMLElementKind): boolean {
    return isKerMLClassifier(kind) || kind === KerMLElementKind.Type;
}

/**
 * Semantic validator for SysML v2 documents.
 *
 * Runs validation rules on the symbol table that go beyond syntax checking:
 * - Unresolved type references
 * - Invalid multiplicity bounds
 * - Empty enumerations
 * - Duplicate definition names
 * - Mandatory features with unresolved types
 */
export class SemanticValidator {
    /**
     * Namespace/import-aware name resolution (§7.5): the workspace symbol table's
     * resolver while `validate` runs, shared with every other consumer of its
     * indexes; a resolver of its own without one (`validateSymbols`).
     */
    private namespaceResolverInstance?: NamespaceResolver;
    private tableResolver?: NamespaceResolver;
    private get namespaceResolver(): NamespaceResolver {
        if (this.tableResolver) return this.tableResolver;
        if (!this.namespaceResolverInstance) this.namespaceResolverInstance = new NamespaceResolver();
        return this.namespaceResolverInstance;
    }

    constructor(private readonly documentManager: DocumentManager) {
    }

    /**
     * The IDs of the requirements the satisfy requirement usages of the workspace satisfy (SysML 7.21.4). Read from the
     * symbol table's cache: the static path's own table for a static context, else the workspace table.
     */
    private satisfiedIds(staticContext?: StaticRequirementContext): ReadonlySet<string> {
        if (staticContext) return staticContext.symbolTable?.satisfiedRequirementIds() ?? new Set<string>();
        if (!this.documentManager) return new Set<string>();
        return this.documentManager.getWorkspaceSymbolTable().satisfiedRequirementIds();
    }

    /**
     * The IDs of the requirements the verify requirement usages of the workspace verify (SysML 7.24.2). Read from the
     * symbol table's cache, which the static path's own table provides for its symbols.
     */
    private verifiedIds(staticContext?: StaticRequirementContext): ReadonlySet<string> {
        if (staticContext) return staticContext.symbolTable?.verifiedRequirementIds() ?? new Set<string>();
        if (!this.documentManager) return new Set<string>();
        return this.documentManager.getWorkspaceSymbolTable().verifiedRequirementIds();
    }

    /**
     * Run all semantic validation rules and return LSP Diagnostic objects.
     */
    validate(uri: string): Diagnostic[] {
        const symbolTable = this.documentManager.getWorkspaceSymbolTable();
        const symbols = symbolTable.getSymbolsForUri(uri);
        if (symbols.length === 0) return [];

        const allSymbols = symbolTable.getAllSymbols();


        const text = this.documentManager.getText(uri) ?? '';
        // The workspace table's indexes and resolver, shared with every other consumer of them.
        const indexes = symbolTable.getIndexes();
        this.tableResolver = symbolTable.getResolver();

        const diagnostics: Diagnostic[] = [];

        for (const symbol of symbols) {
            diagnostics.push(
                ...this.checkUnresolvedType(symbol, indexes, symbolTable),
                ...this.checkMetadataUsageType(symbol, indexes),
                ...this.checkInvalidMultiplicity(symbol),
                ...this.checkResultDirection(symbol),
                ...this.checkEmptyEnum(symbol, symbols),
                ...this.checkNamingConvention(symbol, indexes),
                ...this.checkMissingDocumentation(symbol),
            );
        }

        diagnostics.push(...this.checkAmbiguousNamespaceName(symbols, indexes));
        diagnostics.push(...this.checkDuplicateDefinitions(symbols, indexes));
        diagnostics.push(...this.checkUnusedDefinitions(allSymbols, indexes, uri));
        diagnostics.push(...this.checkRedefinitionMultiplicity(symbols, indexes, text));
        diagnostics.push(...this.checkPortCompatibility(text, uri, symbols, indexes));
        diagnostics.push(...this.checkConstraintBodyReferences(text, uri, symbols, indexes));
        diagnostics.push(...this.checkCircularSpecialization(symbols, indexes));
        diagnostics.push(...this.checkNamingIssues(symbolTable.getNamingIssues(uri)));
        diagnostics.push(...this.checkUnresolvedNamingRedefinitions(symbols, symbolTable));
        diagnostics.push(...this.checkUnsatisfiedRequirements(symbols, indexes));
        diagnostics.push(...this.checkUnverifiedRequirements(symbols, indexes));
        diagnostics.push(...this.checkSatisfyWithoutAssert(symbols));
        diagnostics.push(...this.checkVerifyPlacement(symbols));
        diagnostics.push(...this.checkSuccessionSources(symbols));
        diagnostics.push(...this.checkVariantOwners(symbols));
        diagnostics.push(...this.checkUnresolvedRequirements(symbols, symbolTable));
        diagnostics.push(...this.checkViewpointSatisfaction(symbols, indexes));

        return this.dedupeDiagnostics(diagnostics);
    }

    /**
     * Rule: Unresolved type reference.
     *
     * When a feature (part, attribute, port, etc.) references a type name
     * that doesn't exist in the document's symbol table or the standard
     * library, flag it as a warning. If the feature has a mandatory
     * multiplicity (lower >= 1), escalate to error with extra context.
     */
    private checkUnresolvedType(
        symbol: SysMLSymbol,
        indexes: SymbolIndexes,
        symbolTable: SymbolTable | undefined,
    ): Diagnostic[] {
        // Every typing of a usage is checked (SysML 7.6.3, 8.2.2.6.5), as the `sysml/model` diagnostics do.
        const diagnostics: Diagnostic[] = [];
        for (const [index, written] of symbol.typeNames.entries()) {
            const { resolved, strippedTypeName: typeName, conjugatedBase, ambiguousBase } =
                resolveTypeName(written, symbol, this.namespaceResolver, indexes, occurrenceOf(symbol.typeNames, index));
            if (resolved) continue;

            const isMandatory = symbol.multiplicityRange &&
                symbol.multiplicityRange.lower >= 1;

            const severity = isMandatory
                ? DiagnosticSeverity.Error
                : DiagnosticSeverity.Warning;

            let message = ambiguousBase !== undefined
                ? `Type '${typeName}' is ambiguous: '${ambiguousBase}' names more than one element in scope`
                : `Type '${typeName}' is not defined in the current document or standard library`;
            if (conjugatedBase !== undefined) message += `: '${conjugatedBase}' is not a port definition`;
            if (isMandatory) {
                const multStr = symbol.multiplicity ?? '1';
                message += ` (feature '${displayName(symbol)}' requires multiplicity [${multStr}])`;
            }

            diagnostics.push({
                severity,
                range: symbol.selectionRange,
                message,
                source: 'sysml',
                code: 'unresolved-type',
                data: { typeName, elementName: nameText(symbol), symbolId: symbol.symbolId },
            });
        }
        // The targets written with a keyword and qualified, after `$::` or after an alias's `for`, which `typeNames` lacks.
        for (const typeName of unresolvedWrittenTargets(symbol, symbolTable, this.namespaceResolver, indexes)) {
            diagnostics.push({
                severity: DiagnosticSeverity.Warning,
                range: symbol.selectionRange,
                message: `Type '${typeName}' is not defined in the current document or standard library`,
                source: 'sysml',
                code: 'unresolved-type',
                data: { typeName, elementName: nameText(symbol), symbolId: symbol.symbolId },
            });
        }
        // An alias for an ambiguous name, on a circle of aliases or at the start of too long a chain of them is not resolved.
        const aliasIssue = describeAliasIssue(symbol, this.namespaceResolver.aliasedElementOf(symbol, indexes));
        if (aliasIssue) {
            diagnostics.push({
                ...aliasIssue,
                severity: DiagnosticSeverity.Warning,
                range: symbol.selectionRange,
                source: 'sysml',
                data: { elementName: nameText(symbol), symbolId: symbol.symbolId },
            });
        }
        return diagnostics;
    }

    /**
     * Rule: A metadata usage is typed by a metadata definition (SysML 8.3.27.3 MetadataUsage: its type is a
     * Metaclass, which a metadata definition is). A name that resolves to another kind of element, a package included,
     * is an error; one that does not resolve is `unresolved-type`'s.
     */
    private checkMetadataUsageType(symbol: SysMLSymbol, indexes: SymbolIndexes): Diagnostic[] {
        if (symbol.kind !== SysMLElementKind.MetadataUsage) return [];
        const diagnostics: Diagnostic[] = [];
        for (const specialization of symbol.ownedSpecializations ?? []) {
            if (specialization.kind !== 'typing') continue;
            const relationship = indexes.registry.relationshipOf(specialization);
            if (!relationship) continue;
            const { targetId } = this.namespaceResolver.resolveTarget(relationship, indexes);
            const target = targetId === undefined
                ? this.namespaceResolver.packageNamedAsType(relationship, symbol, indexes)
                : indexes.registry.getElement(targetId);
            if (!target || conformsTo(target.kind, KerMLElementKind.Metaclass)) continue;
            const typeName = relationship.target;
            diagnostics.push({
                severity: DiagnosticSeverity.Error,
                range: symbol.selectionRange,
                message: `Type '${typeName}' is not a metadata definition: a metadata usage is typed by a metadata definition`,
                source: 'sysml',
                code: 'invalid-metadata-type',
                data: { typeName, elementName: nameText(symbol), symbolId: symbol.symbolId },
            });
        }
        return diagnostics;
    }

    /**
     * Rule: Invalid multiplicity bounds.
     *
     * Checks that lower bound ≤ upper bound when both are numeric.
     * Examples of invalid: [5..2], [10..1]
     */
    private checkInvalidMultiplicity(symbol: SysMLSymbol): Diagnostic[] {
        if (!symbol.multiplicityRange || !symbol.multiplicity) return [];

        const { lower, upper } = symbol.multiplicityRange;
        if (typeof upper === 'number' && lower > upper) {
            return [{
                severity: DiagnosticSeverity.Error,
                range: symbol.selectionRange,
                message: `Invalid multiplicity [${symbol.multiplicity}]: lower bound (${lower}) exceeds upper bound (${upper})`,
                source: 'sysml',
                code: 'invalid-multiplicity',
                data: { symbolId: symbol.symbolId },
            }];
        }

        if (lower < 0) {
            return [{
                severity: DiagnosticSeverity.Error,
                range: symbol.selectionRange,
                message: `Invalid multiplicity [${symbol.multiplicity}]: lower bound cannot be negative`,
                source: 'sysml',
                code: 'invalid-multiplicity',
                data: { symbolId: symbol.symbolId },
            }];
        }

        return [];
    }

    /**
     * Rule: Direction of a result parameter.
     *
     * A result parameter must have the direction its membership requires, `out` (KerML 8.3.4.6.4,
     * 8.3.4.7.8), though the grammar accepts any (SysML 8.2.2.19 `ReturnParameterMember`, KerML
     * 8.2.5.7.1 `ReturnFeatureMember`). Reported on the direction keyword.
     * Examples of invalid: `return in r`, `return inout r`
     */
    private checkResultDirection(symbol: SysMLSymbol): Diagnostic[] {
        const issue = describeResultDirectionIssue(symbol);
        if (!issue) return [];
        return [{
            severity: DiagnosticSeverity.Error,
            source: 'sysml',
            ...issue,
            data: { symbolId: symbol.symbolId },
        }];
    }

    /**
     * Rule: Empty enumeration definition.
     *
     * An enum def with no enum values is likely incomplete.
     */
    private checkEmptyEnum(symbol: SysMLSymbol, allSymbols: SysMLSymbol[]): Diagnostic[] {
        if (symbol.kind !== SysMLElementKind.EnumDef) return [];

        const children = allSymbols.filter(s =>
            s.parentId === symbol.symbolId
        );
        const hasEnumValues = children.some(c =>
            c.kind === SysMLElementKind.EnumUsage ||
            c.kind === SysMLElementKind.AttributeUsage
        );

        if (!hasEnumValues) {
            return [{
                severity: DiagnosticSeverity.Information,
                range: symbol.selectionRange,
                message: `Enumeration '${displayName(symbol)}' has no enum values defined`,
                source: 'sysml',
                code: 'empty-enum',
                data: { symbolId: symbol.symbolId },
            }];
        }

        return [];
    }

    /**
     * Rule: Naming convention.
     * Definitions should use PascalCase, usages should use camelCase.
     */
    private checkNamingConvention(symbol: SysMLSymbol, indexes: SymbolIndexes): Diagnostic[] {
        if (!symbol.name) return [];
        // Skip non-identifiable kinds
        if (
            symbol.kind === KerMLElementKind.Package ||
            symbol.kind === KerMLElementKind.Import ||
            symbol.kind === KerMLElementKind.Comment ||
            symbol.kind === KerMLElementKind.Doc ||
            symbol.kind === KerMLElementKind.Alias ||
            symbol.kind === KerMLElementKind.Unknown
        ) return [];

        if (isDefinition(symbol.kind)) {
            // Definitions should be PascalCase (first letter uppercase)
            const ch = symbol.name[0];
            if (ch === ch.toLowerCase() && ch !== ch.toUpperCase()) {
                return [{
                    severity: DiagnosticSeverity.Hint,
                    range: symbol.selectionRange,
                    message: `Definition '${symbol.name}' should use PascalCase`,
                    source: 'sysml',
                    code: 'naming-convention',
                    data: { name: symbol.name, convention: 'PascalCase', symbolId: symbol.symbolId },
                }];
            }
        } else if (isUsage(symbol.kind) && !isMetadataContent(symbol, id => indexes.byId.get(id))) {
            // Usages should be camelCase (first letter lowercase); the convention
            // is for SysML's definitions and usages only, not KerML's types.
            const ch = symbol.name[0];
            if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) {
                return [{
                    severity: DiagnosticSeverity.Hint,
                    range: symbol.selectionRange,
                    message: `Usage '${symbol.name}' should use camelCase`,
                    source: 'sysml',
                    code: 'naming-convention',
                    data: { name: symbol.name, convention: 'camelCase', symbolId: symbol.symbolId },
                }];
            }
        }
        return [];
    }

    /**
     * Rule: Missing documentation.
     * Definitions without a doc comment get a hint.
     */
    private checkMissingDocumentation(symbol: SysMLSymbol): Diagnostic[] {
        if (!isDefinition(symbol.kind)) return [];
        if (symbol.documentation) return [];

        return [{
            severity: DiagnosticSeverity.Information,
            range: symbol.selectionRange,
            message: `Definition '${displayName(symbol)}' has no documentation`,
            source: 'sysml',
            code: 'missing-doc',
            data: { name: nameText(symbol), symbolId: symbol.symbolId },
        }];
    }

    /**
     * Rule: Unused definitions.
     * Definitions not referenced by any symbol typeNames and that do not
     * themselves specialize/redefine another type. A relationship declared on
     * its own (KerML 8.2.4) references its general and specializes its
     * specific, both as name resolution resolves them, by ID.
     */
    private checkUnusedDefinitions(symbols: SysMLSymbol[], indexes: SymbolIndexes, targetUri?: string): Diagnostic[] {
        const defs = symbols.filter(s =>
            s.kind === SysMLElementKind.PartDef || s.kind === SysMLElementKind.ActionDef,
        );
        const defsInScope = targetUri
            ? defs.filter(def => def.uri === targetUri)
            : defs;
        const referencedTypes = new Set(
            symbols
                .filter(s => s.kind !== KerMLElementKind.Package)
                .flatMap(s => s.typeNames.flatMap(name => [name, splitQualifiedName(name).at(-1)!])),
        );

        // Also consider expose targets in views as references
        for (const s of symbols) {
            if (s.exposeTargets) {
                for (const target of s.exposeTargets) {
                    // Extract simple name from qualified targets (e.g., "Pkg::MyPart" → "MyPart")
                    const simpleName = splitQualifiedName(target.replace(/::\*{1,2}$/, '')).pop();
                    if (simpleName) referencedTypes.add(simpleName);
                }
            }
        }

        const generalIds = new Set<string>();
        const specificIds = new Set<string>();
        for (const relationship of indexes.registry.standaloneRelationships()) {
            const generalId = this.namespaceResolver.resolveTarget(relationship, indexes).targetId;
            const specificId = this.namespaceResolver.resolveSpecific(relationship, indexes).targetId;
            if (generalId !== undefined) generalIds.add(generalId);
            if (specificId !== undefined) specificIds.add(specificId);
        }
        const elementIdOf = (def: SysMLSymbol) => indexes.registry.elementOf(def)?.symbolId ?? def.symbolId;

        const diagnostics: Diagnostic[] = [];
        for (const def of defsInScope) {
            const isReferenced = memberNamesOf(def).some(name => referencedTypes.has(name)) ||
                (def.shortName !== undefined && referencedTypes.has(def.shortName)) ||
                generalIds.has(elementIdOf(def));
            const hasBaseType = (def.typeNames?.length ?? 0) > 0 || specificIds.has(elementIdOf(def));

            if (!isReferenced && !hasBaseType) {
                diagnostics.push({
                    severity: DiagnosticSeverity.Warning,
                    range: def.selectionRange,
                    message: `Definition '${displayName(def)}' is not referenced by any usage in the workspace`,
                    source: 'sysml',
                    code: 'unused-definition',
                    data: { name: nameText(def), symbolId: def.symbolId },
                });
            }
        }
        return diagnostics;
    }

    /**
     * Rule: Duplicate definition names in the same scope.
     *
     * Two definitions (part def, port def, etc.) with the same name
     * in the same parent scope indicate a conflict.
     */
    /**
     * Static helper: run semantic validation rules without a DocumentManager.
     * Used by the MCP layer which works directly with SysMLSymbol arrays.
     */
    static validateSymbols(
        symbolsInUri: SysMLSymbol[],
        allNames: Set<string>,
        opts?: {
            allSymbols?: SysMLSymbol[];
            text?: string;
            uri?: string;
            includeStyleRules?: boolean;
            /** The table `allSymbols` belong to: resolves each satisfy usage's requirement to its element (SysML 7.21.4). */
            symbolTable?: SymbolTable;
        },
    ): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];
        const instance = Object.create(SemanticValidator.prototype) as SemanticValidator;
        const allSymbols = opts?.allSymbols ?? symbolsInUri;
        const includeStyleRules = opts?.includeStyleRules ?? true;
        const indexes = buildSymbolIndexes(allSymbols);

        for (const symbol of symbolsInUri) {
            diagnostics.push(
                ...instance.checkUnresolvedType(symbol, indexes, opts?.symbolTable),
                ...instance.checkMetadataUsageType(symbol, indexes),
                ...instance.checkInvalidMultiplicity(symbol),
                ...instance.checkResultDirection(symbol),
                ...instance.checkEmptyEnum(symbol, symbolsInUri),
            );

            if (includeStyleRules) {
                diagnostics.push(
                    ...instance.checkNamingConvention(symbol, indexes),
                    ...instance.checkMissingDocumentation(symbol),
                );
            }
        }

        diagnostics.push(...instance.checkAmbiguousNamespaceName(symbolsInUri, indexes));
        diagnostics.push(...instance.checkDuplicateDefinitions(symbolsInUri, indexes));
        diagnostics.push(...instance.checkUnusedDefinitions(allSymbols, indexes));
        diagnostics.push(...instance.checkRedefinitionMultiplicity(symbolsInUri, indexes, opts?.text));
        diagnostics.push(...instance.checkCircularSpecialization(symbolsInUri, indexes));
        const staticContext: StaticRequirementContext = {
            symbolTable: opts?.symbolTable,
            reportUri: opts?.uri,
        };
        diagnostics.push(...instance.checkUnsatisfiedRequirements(allSymbols, indexes, staticContext));
        diagnostics.push(...instance.checkUnverifiedRequirements(allSymbols, indexes, staticContext));
        diagnostics.push(...instance.checkSatisfyWithoutAssert(symbolsInUri));
        diagnostics.push(...instance.checkVerifyPlacement(symbolsInUri));
        diagnostics.push(...instance.checkSuccessionSources(symbolsInUri));
        diagnostics.push(...instance.checkVariantOwners(symbolsInUri));
        diagnostics.push(...instance.checkUnresolvedRequirements(symbolsInUri, opts?.symbolTable));

        if (opts?.text && opts.uri) {
            diagnostics.push(...instance.checkPortCompatibility(opts.text, opts.uri, symbolsInUri, indexes));
            diagnostics.push(...instance.checkConstraintBodyReferences(opts.text, opts.uri, symbolsInUri, indexes));
        }

        return instance.dedupeDiagnostics(diagnostics);
    }

    /**
     * Rule: Circular specialization chain.
     *
     * Detects cycles in definition specialization hierarchies, e.g. A :> B,
     * B :> C, C :> A. A cycle is valid (KerML 7.3.2.3, 8.2.3.5.1) but makes all
     * its types have the same instances, which is seldom intended: a warning.
     */
    private checkCircularSpecialization(symbolsInUri: SysMLSymbol[], indexes: SymbolIndexes): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];

        for (const def of symbolsInUri) {
            // By element, so also through an alias or a qualified name.
            const cycle = isKerMLSpecializingType(def.kind) || isDefinition(def.kind) ? this.classifierCycle(def, indexes) : undefined;
            if (cycle) {
                diagnostics.push({
                    severity: DiagnosticSeverity.Warning,
                    range: def.selectionRange,
                    message: `Circular specialization: ${cycle.join(' :> ')} :> ${cycle[0]}`,
                    source: 'sysml',
                    code: 'circular-specialization',
                    data: { symbolId: def.symbolId },
                });
            }
        }
        return diagnostics;
    }

    /**
     * The names on a cycle of specializations from the definition, KerML classifier or type `origin`
     * back to it, through the generals its specializations resolve to (KerML
     * 7.3.2.3), those declared on their own included (`allGeneralsOf`);
     * undefined when no path returns to `origin` itself.
     */
    private classifierCycle(origin: SysMLSymbol, indexes: SymbolIndexes): string[] | undefined {
        const { standardLibrary } = indexes.registry;
        const isWalked = (type: SysMLSymbol) => (isClassifierKind(type.kind) || isDefinition(type.kind) || type.kind === KerMLElementKind.Type)
            // A standard library type specializes no workspace type.
            && !standardLibrary?.isLibrarySymbol(type);
        // The types from `origin` to the one being walked, each with its generals still to walk.
        const path = [{ type: origin, generals: this.namespaceResolver.allGeneralsOf(origin, indexes).values() }];
        // A type seen before is on the path, or was explored without reaching `origin` and never reaches it.
        const seen = new Set<SysMLSymbol>([origin]);
        let cyclic = false;
        while (path.length > 0 && !cyclic) {
            const { done, value: general } = path[path.length - 1].generals.next();
            if (done) {
                path.pop();
            } else if (general === origin) {
                cyclic = true;
            } else if (!seen.has(general) && isWalked(general)) {
                seen.add(general);
                path.push({ type: general, generals: this.namespaceResolver.allGeneralsOf(general, indexes).values() });
            }
        }
        if (!cyclic) return undefined;
        // Names are written as `origin`'s document writes them: `part` is a name in KerML.
        const reserved = (this.documentManager?.getLanguage(origin.uri) ?? languageOf(origin.uri)).reservedKeywords;
        return path.map(({ type: symbol }) => isAnonymous(symbol) ? displayName(symbol) : escapedName(nameText(symbol), reserved));
    }

    /**
     * Rule: unsettled effective names.
     *
     * A usage named after a feature it references whose names did not settle
     * (`SymbolTable.getNamingIssues`): on a cycle of such usages, changing
     * without settling, or still changing when the budget of rounds ran out.
     */
    private checkNamingIssues(issues: readonly NamingIssue[]): Diagnostic[] {
        return issues.map(issue => ({
            severity: DiagnosticSeverity.Warning,
            range: issue.symbol.selectionRange,
            source: 'sysml',
            ...describeNamingIssue(issue),
            data: { symbolId: issue.symbol.symbolId },
        }));
    }

    /**
     * A perform action, exhibit state or include use case usage named after the feature it redefines, whose
     * redefined feature resolves to no feature or to more than one, is reported as an error: the name has no
     * resolution (KerML 8.2.3.5.1), and the usage stays anonymous (8.3.17.14, KerML 8.3.3.3.4).
     */
    private checkUnresolvedNamingRedefinitions(symbolsInUri: SysMLSymbol[], symbolTable: SymbolTable): Diagnostic[] {
        return symbolsInUri.flatMap(symbol => {
            const redefinition = symbolTable.unresolvedNamingRedefinitionOf(symbol);
            if (!redefinition) return [];
            return [{
                severity: DiagnosticSeverity.Error,
                range: redefinition.range,
                source: 'sysml',
                ...describeUnresolvedNamingRedefinition(redefinition),
                data: { name: redefinition.name, symbolId: symbol.symbolId },
            }];
        });
    }

    /**
     * Rule: unsatisfied requirements.
     *
     * Requirement usages that no satisfy requirement usage of the workspace resolves to receive a warning. Nested
     * requirement usages and those inside satisfy blocks are checked too (SysML 7.21.1); requirement definitions are not.
     */
    private checkUnsatisfiedRequirements(
        allSymbols: SysMLSymbol[],
        indexes: SymbolIndexes,
        staticContext?: StaticRequirementContext,
    ): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];
        const satisfiedIds = this.satisfiedIds(staticContext);

        // Find all requirement usages, nested ones and those inside satisfy blocks included (not defs; SysML 7.21.1).
        // With `reportUri`, only those of that document are reported; the satisfied IDs above come from all of them.
        const requirementUsages = allSymbols.filter(s =>
            // An anonymous one can't be named in a `satisfy` or `verify`, so it isn't reported.
            s.kind === SysMLElementKind.RequirementUsage && !isAnonymous(s) && (staticContext?.reportUri === undefined || s.uri === staticContext.reportUri),
        );

        for (const req of requirementUsages) {
            // A requirement is satisfied when a satisfy requirement usage resolves to it (SysML 7.21.4), by element ID.
            const isSatisfied = satisfiedIds.has(req.symbolId);

            if (!isSatisfied) {
                diagnostics.push({
                    severity: DiagnosticSeverity.Warning,
                    range: req.selectionRange,
                    message: `Requirement '${displayName(req)}' is not satisfied by any element`,
                    source: 'sysml',
                    code: 'unsatisfied-requirement',
                    data: { name: nameText(req), symbolId: req.symbolId, qualifiedName: req.qualifiedName },
                });
            }
        }

        return diagnostics;
    }

    /**
     * A satisfy requirement usage written without `assert` (SysML 8.2.2.21.2 declares `assert` before
     * `satisfy`; 7.21.4 also shows the bare form, which parses). It is reported as a warning.
     */
    private checkSatisfyWithoutAssert(symbolsInUri: SysMLSymbol[]): Diagnostic[] {
        return symbolsInUri
            .filter(s => s.kind === SysMLElementKind.SatisfyRequirementUsage && s.satisfaction?.asserted === false)
            .map(s => ({
                severity: DiagnosticSeverity.Warning,
                range: s.selectionRange,
                message: "A satisfy requirement usage should be declared with 'assert' before 'satisfy' (SysML 8.2.2.21.2)",
                source: 'sysml',
                code: 'satisfy-without-assert',
                data: { uri: s.uri },
            }));
    }

    /**
     * A satisfy or verify usage's requirement, written as a shorthand reference, must be defined (SysML 7.21.4, 7.24.2):
     * a reference to no element is reported as an error. A typed usage's typing is checked by the unresolved-type rule.
     */
    private checkUnresolvedRequirements(symbolsInUri: SysMLSymbol[], symbolTable: SymbolTable | undefined): Diagnostic[] {
        if (!symbolTable) return [];
        return symbolsInUri.flatMap(s => {
            const name = symbolTable.unresolvedShorthandRequirementOf(s);
            if (name === undefined) return [];
            const clause = s.kind === SysMLElementKind.SatisfyRequirementUsage ? '7.21.4' : '7.24.2';
            return [{
                severity: DiagnosticSeverity.Error,
                range: s.selectionRange,
                message: `Requirement '${name}' is not defined (SysML ${clause})`,
                source: 'sysml',
                code: 'unresolved-requirement',
                data: { uri: s.uri, name, symbolId: s.symbolId },
            }];
        });
    }

    /**
     * A verify requirement usage must be in the objective of a verification case (SysML 8.3.21.9, 8.4.20.1): the
     * grammar accepts it in any requirement body, but its semantics do not. It is reported as an error.
     */
    private checkVerifyPlacement(symbolsInUri: SysMLSymbol[]): Diagnostic[] {
        const byId = new Map(symbolsInUri.map(s => [s.symbolId, s] as const));
        return symbolsInUri
            .filter(s => s.kind === SysMLElementKind.VerifyRequirementUsage && verifyingCaseOf(s, id => byId.get(id)) === undefined)
            .map(s => ({
                severity: DiagnosticSeverity.Error,
                range: s.selectionRange,
                message: VERIFY_OUTSIDE_OBJECTIVE_MESSAGE,
                source: 'sysml',
                code: VERIFY_OUTSIDE_OBJECTIVE_CODE,
                data: { uri: s.uri },
            }));
    }

    /**
     * The source of a `then` is the nearest occurrence usage before it in its body (SysML 7.13.5, 7.17.4): one with
     * none before it is reported as an error.
     */
    private checkSuccessionSources(symbolsInUri: SysMLSymbol[]): Diagnostic[] {
        return symbolsInUri
            .filter(s => s.lacksSource)
            .map(s => ({
                severity: DiagnosticSeverity.Error,
                range: s.selectionRange,
                message: THEN_WITHOUT_SOURCE_MESSAGE,
                source: 'sysml',
                code: THEN_WITHOUT_SOURCE_CODE,
                data: { uri: s.uri, symbolId: s.symbolId },
            }));
    }

    /**
     * A variant must be a member of a variation (SysML 7.6.7, 8.3.6.5 `validateVariantMembershipOwningNamespace`): a
     * definition or usage declared with `variation`.
     */
    private checkVariantOwners(symbolsInUri: SysMLSymbol[]): Diagnostic[] {
        const byId = new Map(symbolsInUri.map(s => [s.symbolId, s]));
        return symbolsInUri
            .filter(s => {
                const owner = s.isVariant && s.parentId !== undefined ? byId.get(s.parentId) : undefined;
                return owner !== undefined && !owner.prefixKeywords?.includes('variation');
            })
            .map(s => ({
                severity: DiagnosticSeverity.Error,
                range: s.selectionRange,
                message: "A variant must be a member of a variation: declare its owner with 'variation' (SysML 7.6.7, 8.3.6.5)",
                source: 'sysml',
                code: 'variant-outside-variation',
                data: { uri: s.uri, symbolId: s.symbolId },
            }));
    }

    /**
     * Rule: unverified requirements.
     *
     * In SysML v2, `satisfy` declares that a design element fulfills a
     * requirement, while `verify` declares that a verification case (test)
     * checks whether a requirement is met.  Good practice requires both.
     *
     * This rule warns when a requirement usage has no `verify` statement
     * anywhere in the workspace, regardless of satisfaction status.
     *
     * SysML v2 verify patterns detected:
     *   verify <requirement> by <verificationCase>;
     *   verify <qualifiedName>;
     *   verification def X { objective { verify <requirement>; } }
     */
    private checkUnverifiedRequirements(
        allSymbols: SysMLSymbol[],
        indexes: SymbolIndexes,
        staticContext?: StaticRequirementContext,
    ): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];
        const satisfiedIds = this.satisfiedIds(staticContext);

        // The verified IDs: from the verify requirement usages of the static symbols, or from the workspace's verify relationships.
        const verifiedIds = this.verifiedIds(staticContext);

        // Check requirement usages, nested ones and those inside satisfy blocks included, that are not verified (SysML 7.21.1, 7.24.2).
        // With `reportUri`, only those of that document are reported; the verified names above come from all of them.
        const requirementUsages = allSymbols.filter(s =>
            // An anonymous one can't be named in a `satisfy` or `verify`, so it isn't reported.
            s.kind === SysMLElementKind.RequirementUsage && !isAnonymous(s) && (staticContext?.reportUri === undefined || s.uri === staticContext.reportUri),
        );

        for (const req of requirementUsages) {
            const isSatisfied = satisfiedIds.has(req.symbolId);

            const isVerified = verifiedIds.has(req.symbolId);

            if (!isVerified) {
                const message = isSatisfied
                    ? `Requirement '${displayName(req)}' is satisfied but has no verification case — ` +
                      `consider adding: verify ${escapedName(nameText(req), SYSML_RESERVED_KEYWORDS)}; in an objective of a verification case (SysML 7.24.2)`
                    : `Requirement '${displayName(req)}' has no verification case — ` +
                      `consider adding: verify ${escapedName(nameText(req), SYSML_RESERVED_KEYWORDS)}; in an objective of a verification case (SysML 7.24.2)`;
                diagnostics.push({
                    severity: DiagnosticSeverity.Warning,
                    range: req.selectionRange,
                    message,
                    source: 'sysml',
                    code: 'unverified-requirement',
                    data: { name: nameText(req), symbolId: req.symbolId, qualifiedName: req.qualifiedName },
                });
            }
        }

        return diagnostics;
    }

    /**
     * Rule: viewpoint satisfaction checking.
     *
     * Warns when:
     * - A view satisfies a viewpoint but has no expose directives
     * - A view references an undefined viewpoint
     */
    private checkViewpointSatisfaction(
        symbols: SysMLSymbol[],
        _indexes: SymbolIndexes,
    ): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];

        // Find all view usages
        const views = symbols.filter(s => s.kind === SysMLElementKind.ViewUsage);
        // Find all viewpoint names (used for future viewpoint reference validation)
        const _viewpointNames = new Set(
            symbols
                .filter(s => s.kind === SysMLElementKind.ViewpointDef || s.kind === SysMLElementKind.ViewpointUsage)
                .flatMap(memberNamesOf),
        );

        for (const view of views) {
            // Check if view satisfies a viewpoint (typeName references a viewpoint)
            // Views with satisfy directives reference viewpoint by type
            const hasExpose = view.exposeTargets && view.exposeTargets.length > 0;
            const hasFilter = view.viewFilters && view.viewFilters.length > 0;

            // Warn if view has no expose and no filter — it doesn't scope anything
            if (!hasExpose && !hasFilter) {
                diagnostics.push({
                    severity: DiagnosticSeverity.Information,
                    range: view.selectionRange,
                    message: `View '${displayName(view)}' has no expose or filter directives — it will show all elements`,
                    source: 'sysml',
                    code: 'view-no-scope',
                    data: { symbolId: view.symbolId },
                });
            }
        }

        return diagnostics;
    }

    /**
     * Rule: redefinition multiplicity must conform to base feature multiplicity.
     *
     * For `:>>` / `redefines`, this checks only the lower/upper numeric relation:
     *   base.lower <= redefined.lower <= redefined.upper <= base.upper (if bounded)
     */
    private checkRedefinitionMultiplicity(symbolsInUri: SysMLSymbol[], indexes: SymbolIndexes, text?: string): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];
        const lines = text?.split('\n');

        for (const s of symbolsInUri) {
            // A KerML feature: the features its redefinitions redefine, as resolved (KerML 8.3.3.3.8).
            if (isKerMLFeature(s.kind)) {
                for (const base of this.multiplicityBasesOf(s, indexes, true)) {
                    const diagnostic = this.redefinitionMultiplicityDiagnostic(s, base);
                    if (diagnostic) diagnostics.push(diagnostic);
                }
                continue;
            }
            // A SysML usage redefined by a relationship declared on its own (KerML 8.2.4.3): as resolved.
            const standaloneBases = this.multiplicityBasesOf(s, indexes, false);
            for (const base of standaloneBases) {
                const diagnostic = this.redefinitionMultiplicityDiagnostic(s, base);
                if (diagnostic) diagnostics.push(diagnostic);
            }
            if (!s.typeName || !s.multiplicityRange) continue;

            // In this parser path, lowercase typeName is a signal for `:>> baseFeature`
            const c0 = s.typeName.charCodeAt(0);
            const isLikelyRedef = c0 >= 97 && c0 <= 122;
            if (!isLikelyRedef) continue;

            // Verify this is actually a redefinition (:>> or redefines), not a
            // subsetting (:>) or typing (:). Check the source line if available.
            if (lines) {
                const lineIdx = s.selectionRange.start.line;
                const line = lines[lineIdx] || '';
                // Must contain :>> or redefines to be a redefinition
                if (!/:>>/.test(line) && !/\bredefines\b/.test(line)) continue;
            }

            const candidates = indexes.byName.get(s.typeName) ?? [];
            const base = candidates.find(c => !!c.multiplicityRange);
            if (!base || standaloneBases.some(b => b.symbolId === base.symbolId)) continue;
            const diagnostic = this.redefinitionMultiplicityDiagnostic(s, base);
            if (diagnostic) diagnostics.push(diagnostic);
        }

        return diagnostics;
    }

    /**
     * The features whose multiplicity `feature`'s must conform to: those its redefinitions redefine,
     * and for one without a multiplicity, those it redefines in turn, the first with one on each path
     * (KerML 8.3.3.1: a redefined feature's own multiplicity is that of the feature it redefines).
     * Redefinitions are followed by the IDs name resolution gives them, never by name; `owned` says
     * whether `feature`'s own redefinitions count, besides those declared on their own.
     */
    private multiplicityBasesOf(feature: SysMLSymbol, indexes: SymbolIndexes, owned: boolean): SysMLSymbol[] {
        const bases = new Map<string, SysMLSymbol>();
        const visited = new Set<string>([feature.symbolId]);
        const walk = (current: SysMLSymbol, ownedToo: boolean): void => {
            for (const redefined of this.redefinedFeaturesOf(current, indexes, ownedToo)) {
                if (visited.has(redefined.symbolId)) continue;
                visited.add(redefined.symbolId);
                if (redefined.multiplicityRange) bases.set(redefined.symbolId, redefined);
                else walk(redefined, true);
            }
        };
        walk(feature, owned);
        return [...bases.values()];
    }

    /**
     * The features `feature` redefines, as name resolution resolves them (KerML 8.2.3.5.1): by its own
     * redefinitions when `owned`, and by the redefinitions declared on their own with it as their
     * specific (KerML 8.2.4.3).
     */
    private redefinedFeaturesOf(feature: SysMLSymbol, indexes: SymbolIndexes, owned: boolean): SysMLSymbol[] {
        const relationships = [
            ...(owned ? (feature.ownedSpecializations ?? []).filter(specialization => specialization.kind === 'redefinition')
                .map(specialization => indexes.registry.relationshipOf(specialization)) : []),
            ...this.namespaceResolver.standaloneOf(feature, indexes).filter(relationship => relationship.kind === 'redefinition'),
        ];
        return relationships.flatMap(relationship => {
            const targetId = relationship && this.namespaceResolver.resolveTarget(relationship, indexes).targetId;
            const base = targetId === undefined ? undefined : indexes.byId.get(targetId);
            return base ? [base] : [];
        });
    }

    /** An error when `redefining`'s multiplicity isn't within the multiplicity of the feature `base` it redefines. */
    private redefinitionMultiplicityDiagnostic(redefining: SysMLSymbol, base: SysMLSymbol): Diagnostic | undefined {
        if (!redefining.multiplicityRange || !base.multiplicityRange) return undefined;
        const baseLower = base.multiplicityRange.lower;
        const baseUpper = base.multiplicityRange.upper;
        const curLower = redefining.multiplicityRange.lower;
        const curUpper = redefining.multiplicityRange.upper;

        const lowerOk = curLower >= baseLower;
        const upperOk = (baseUpper === '*') || (curUpper !== '*' && curUpper <= baseUpper);
        if (lowerOk && upperOk) return undefined;

        return {
            severity: DiagnosticSeverity.Error,
            range: redefining.selectionRange,
            message:
                `Redefinition multiplicity [${redefining.multiplicity ?? '?'}] is incompatible with base ` +
                `'${displayName(base)}' multiplicity [${base.multiplicity ?? '?'}]`,
            source: 'sysml',
            code: 'invalid-redefinition-multiplicity',
            data: { symbolId: redefining.symbolId },
        };
    }

    /**
     * Rule: both ends of a `connect a to b` relation should resolve to ports with compatible types.
     *
     * Flags connections where ports have different types, unless:
     * - One port is a conjugate (~) of the other
     * - The connection is inside an interface definition
     * - The connection is within an interface usage
     * - Both ports are untyped (empty port defs with no features)
     */
    private checkPortCompatibility(text: string, uri: string, symbolsInUri: SysMLSymbol[], indexes: SymbolIndexes): Diagnostic[] {
        if (!text) return [];
        const diagnostics: Diagnostic[] = [];
        const lines = text.split('\n');

        const paths = [...scanFeaturePaths(text)];
        for (let i = 0; i + 3 < paths.length; i++) {
            const [connect, leftEnd, to, rightEnd] = paths.slice(i, i + 4);
            if (text.slice(connect.start, connect.end) !== 'connect' ||
                text.slice(to.start, to.end) !== 'to' ||
                !/^\s+$/.test(text.slice(connect.end, leftEnd.start)) ||
                !/^\s+$/.test(text.slice(leftEnd.end, to.start)) ||
                !/^\s+$/.test(text.slice(to.end, rightEnd.start))) continue;
            const leftPath = [...leftEnd.parts];
            const rightPath = [...rightEnd.parts];
            const left = leftPath[leftPath.length - 1];
            const right = rightPath[rightPath.length - 1];

            const scope = this.connectorScope(symbolsInUri, this.indexToRange(text, connect.start, 0).start, indexes);
            const lSym = this.resolveConnectorEnd(leftPath, scope, indexes);
            const rSym = this.resolveConnectorEnd(rightPath, scope, indexes);
            if (!lSym || !rSym) continue;

            const lType = lSym.typeNames[0] ?? lSym.typeName;
            const rType = rSym.typeNames[0] ?? rSym.typeName;
            if (!lType || !rType || lType === rType) continue;

            // Skip conjugated pairs: a conjugated port definition is compatible with its original (SysML 7.12.3)
            if (this.isConjugateConnection(lSym, rSym, indexes)) continue;

            // Skip connections inside interface definitions
            const matchLine = text.substring(0, connect.start).split('\n').length - 1;
            let insideInterfaceDef = false;
            for (let i = matchLine; i >= 0 && i >= matchLine - 30; i--) {
                const line = (lines[i] || '').trim();
                if (/\binterface\s+def\b/.test(line)) { insideInterfaceDef = true; break; }
                if (/^\s*package\b/.test(line)) break;
            }
            if (insideInterfaceDef) continue;

            // Skip connections within an interface usage
            const precedingText = text.substring(Math.max(0, connect.start - 300), connect.start);
            if (/\binterface\s+\w[\w']*(:\w[\w']*)?\s*$/m.test(precedingText)) continue;

            // Skip connections between untyped port definitions (empty port defs
            // like `port def DiffPort;` have no children — they're compatible with anything)
            const lDefSyms = indexes.byName.get(lType) ?? [];
            const rDefSyms = indexes.byName.get(rType) ?? [];
            const lDef = lDefSyms.find(s => isDefinition(s.kind));
            const rDef = rDefSyms.find(s => isDefinition(s.kind));
            // Check if the definition has child symbols (features) by looking at byParent index
            // A port definition's conjugate is implied, not declared, so it is no feature of the definition (SysML 7.12.3).
            const lChildren = lDef ? this.namespaceResolver.ownedMembersOf(lDef, indexes).filter(s => !s.conjugated) : [];
            const rChildren = rDef ? this.namespaceResolver.ownedMembersOf(rDef, indexes).filter(s => !s.conjugated) : [];
            if (lChildren.length === 0 && rChildren.length === 0) continue;

            // Skip when port types share a common feature name — this indicates
            // a provider/consumer pattern (e.g., HandPort has out ignitionCmd,
            // IgnitionCmdPort has in ignitionCmd). Also skip when one port type
            // specializes the other (transitively).
            if (lDef && rDef) {
                // Check transitive specialization: walk the type hierarchy
                const lHierarchy = this.resolveTypeHierarchy(lType, indexes);
                const rHierarchy = this.resolveTypeHierarchy(rType, indexes);
                if (lHierarchy.has(rType) || rHierarchy.has(lType)) continue;
                // Check if they share a common ancestor
                const hasCommonAncestor = [...lHierarchy].some(t => rHierarchy.has(t));
                if (hasCommonAncestor) continue;

                // Check shared feature names (compatible flow items)
                const lChildNames = new Set(lChildren.flatMap(memberNamesOf));
                const hasSharedFeature = rChildren.some(c => memberNamesOf(c).some(name => lChildNames.has(name)));
                if (hasSharedFeature) continue;
            }

            const range = this.indexToRange(text, connect.start, rightEnd.end - connect.start);
            diagnostics.push({
                severity: DiagnosticSeverity.Warning,
                range,
                message: `Port compatibility issue: '${left}' (${lType}) is connected to '${right}' (${rType})`,
                source: 'sysml',
                code: 'incompatible-port-types',
                data: { uri, left, right, leftType: lType },
            });
        }

        return diagnostics;
    }

    /**
     * The innermost element around `position` that owns a connector declared
     * there: the connector's own symbol, when it has one, is skipped.
     */
    private connectorScope(symbols: SysMLSymbol[], position: Position, indexes: SymbolIndexes): SysMLSymbol | undefined {
        const before = (a: Position, b: Position) => a.line < b.line || (a.line === b.line && a.character <= b.character);
        const size = (r: Range) => (r.end.line - r.start.line) * 1_000_000 + (r.end.character - r.start.character);
        let scope: SysMLSymbol | undefined;
        for (const s of symbols) {
            if (!before(s.range.start, position) || !before(position, s.range.end)) continue;
            if (!scope || size(s.range) < size(scope.range)) scope = s;
        }
        while (scope && CONNECTOR_KINDS.has(scope.kind)) scope = ownerOf(scope, indexes);
        return scope;
    }

    /**
     * The port that a connector end (`a.p`, `a.p.q`) names, resolved from
     * `scope` outward: its first segment is a feature of `scope` or of one of
     * its owners, each next one a feature of the one before. Two parts can each
     * have a port of the same name, so an end is never matched by its last
     * segment alone, except when the path does not resolve and the workspace
     * has only one port of that name.
     */
    private resolveConnectorEnd(path: string[], scope: SysMLSymbol | undefined, indexes: SymbolIndexes): SysMLSymbol | undefined {
        let feature: SysMLSymbol | undefined;
        for (let namespace = scope; namespace && !feature; namespace = ownerOf(namespace, indexes)) {
            feature = this.findFeature(namespace, path[0], indexes);
        }
        for (const name of path.slice(1)) {
            feature = feature && this.findFeature(feature, name, indexes);
        }
        if (feature) return feature.kind === SysMLElementKind.PortUsage ? feature : undefined;
        const sameName = indexes.portsByName.get(path[path.length - 1]) ?? [];
        return sameName.length === 1 ? sameName[0] : undefined;
    }

    /**
     * Whether a connection's two ends are a conjugated port definition and its original (SysML 7.12.3, 8.3.12.2),
     * or one end is typed by a `~X` that resolves to no conjugate (its unresolved type is reported on its own).
     * Decided by the elements the ends' typings resolve to, not by how the type names are written.
     */
    private isConjugateConnection(left: SysMLSymbol, right: SysMLSymbol, indexes: SymbolIndexes): boolean {
        const lEnd = this.typingOf(left, indexes);
        const rEnd = this.typingOf(right, indexes);
        if (!lEnd || !rEnd) return false;
        if ((lEnd.conjugated && lEnd.targetId === undefined) || (rEnd.conjugated && rEnd.targetId === undefined)) return true;
        const lPort = this.portOf(lEnd.targetId, indexes);
        const rPort = this.portOf(rEnd.targetId, indexes);
        return lPort !== undefined && rPort !== undefined && lPort.original === rPort.original && lPort.conjugated !== rPort.conjugated;
    }

    /** The typing of a connection end: its target's `symbolId`, undefined when the target resolves to no element. */
    private typingOf(end: SysMLSymbol, indexes: SymbolIndexes): { targetId: string | undefined; conjugated: boolean } | undefined {
        const typing = end.ownedSpecializations?.find(specialization => specialization.kind === 'typing');
        if (!typing) return undefined;
        const relationship = indexes.registry.relationshipOf(typing);
        const targetId = relationship ? this.namespaceResolver.resolveTarget(relationship, indexes).targetId : undefined;
        return { targetId, conjugated: typing.conjugated === true };
    }

    /**
     * The port definition an element of `targetId` is, by ID: the element itself, or for a conjugated port
     * definition, its original, which owns it (SysML 7.12.3). Undefined when there is no such element.
     */
    private portOf(targetId: string | undefined, indexes: SymbolIndexes): { original: string; conjugated: boolean } | undefined {
        const element = targetId === undefined ? undefined : indexes.registry.getElement(targetId);
        if (!element || targetId === undefined) return undefined;
        const conjugated = element.kind === SysMLElementKind.ConjugatedPortDef;
        const original = conjugated ? element.ownerId : targetId;
        return original === undefined ? undefined : { original, conjugated };
    }

    /** The feature `name` of `owner`: its own member, else a member of one of its types or their supertypes. */
    private findFeature(owner: SysMLSymbol, name: string, indexes: SymbolIndexes): SysMLSymbol | undefined {
        const own = this.namespaceResolver.ownedMembersOf(owner, indexes).find(s => memberNamesOf(s).includes(name));
        if (own) return own;
        for (const typeName of owner.typeNames) {
            // KerML 1.0 section 7.3.4.6 resolves a chain segment in the
            // previous feature's namespace, not in unrelated same-named types.
            const type = this.namespaceResolver.resolveNameFrom(owner, typeName, indexes);
            if (!type || !isDefinition(type.kind)) continue;
            for (const definition of this.getSpecializationHierarchy(type, indexes).flat()) {
                const member = this.namespaceResolver.ownedMembersOf(definition, indexes).find(s => memberNamesOf(s).includes(name));
                if (member) return member;
            }
        }
        return undefined;
    }

    /**
     * Resolve the full type hierarchy for a type name by following
     * specialization chains transitively (max depth 10).
     * Returns a Set of all ancestor type names including the type itself.
     */
    private resolveTypeHierarchy(typeName: string, indexes: SymbolIndexes): Set<string> {
        const hierarchy = new Set<string>();
        const queue: string[] = [typeName];
        while (queue.length > 0 && hierarchy.size < 50) {
            const current = queue.shift()!;
            if (hierarchy.has(current)) continue;
            hierarchy.add(current);
            // Find the definition for this type
            const defs = indexes.byName.get(current) ?? [];
            for (const def of defs) {
                if (!isDefinition(def.kind)) continue;
                for (const parent of def.typeNames) {
                    if (!hierarchy.has(parent)) queue.push(parent);
                }
            }
        }
        return hierarchy;
    }

    /**
     * Rule: identifiers used in constraint bodies must resolve from parent-feature scope.
     */
    private checkConstraintBodyReferences(
        text: string,
        uri: string,
        symbolsInUri: SysMLSymbol[],
        indexes: SymbolIndexes,
    ): Diagnostic[] {
        if (!text) return [];
        const diagnostics: Diagnostic[] = [];
        const blocks = this.extractConstraintBlocks(text);
        // A reserved word of the document's language is never a reference (`in` of a parameter, `istype`).
        // `validateSymbols` checks without a document manager: then the language of the URI's extension.
        const reserved = (this.documentManager?.getLanguage(uri) ?? languageOf(uri)).reservedKeywords;

        for (const b of blocks) {
            if (this.hasDocumentationOnlyConstraintBody(b.body)) {
                // `require constraint { doc /* ... */ }` is valid inside viewpoints
                if (b.isRequire && this.isInsideViewpoint(text, b.bodyOffset)) continue;
                const trimStart = b.body.search(/\S/);
                const startInBody = trimStart >= 0 ? trimStart : 0;
                const trimmedLen = Math.max(1, b.body.trim().length);
                diagnostics.push({
                    severity: DiagnosticSeverity.Warning,
                    range: this.indexToRange(text, b.bodyOffset + startInBody, trimmedLen),
                    message: 'Invalid constraint body: expected expression, found documentation text',
                    source: 'sysml',
                    code: 'invalid-constraint-body',
                    data: { uri },
                });
                continue;
            }

            const parent = this.findConstraintScopeSymbol(symbolsInUri, indexes, b.startLine);
            if (!parent) continue;

            const parentMembers = this.getConstraintScopeMembers(parent, indexes);
            if (parentMembers.length === 0) continue;

            for (const reference of scanFeaturePaths(b.body)) {
                const expr = reference.name;
                if (this.isConstraintKeyword(expr) || reserved.has(expr)) continue;
                if (/^\d/.test(expr)) continue;

                const path = [...reference.parts];
                const ok = this.resolvePathFromParent(path, parentMembers, indexes);
                if (ok) continue;

                // For single-segment identifiers (no dots), check if the name
                // resolves in the broader scope: workspace symbols, or a name
                // visible from the constraint's scope, a standard library element
                // through an import (`import USCustomaryUnits::*`) among them.
                if (path.length === 1) {
                    const root = path[0];
                    if (indexes.byName.has(root) ||
                        this.namespaceResolver.resolveNameIn(parent, root, indexes) !== undefined) {
                        continue;
                    }
                }

                const absoluteStart = b.bodyOffset + reference.start;
                diagnostics.push({
                    severity: DiagnosticSeverity.Warning,
                    range: this.indexToRange(text, absoluteStart, reference.end - reference.start),
                    message: `Unresolved constraint reference '${expr}' in scope '${displayName(parent)}'`,
                    source: 'sysml',
                    code: 'unresolved-constraint-reference',
                    data: { uri, scopeName: nameText(parent), scopeId: parent.symbolId },
                });
            }
        }

        return diagnostics;
    }

    private extractConstraintBlocks(text: string): Array<{ body: string; bodyOffset: number; startLine: number; isRequire: boolean }> {
        const out: Array<{ body: string; bodyOffset: number; startLine: number; isRequire: boolean }> = [];
        const re = /\b(require\s+)?constraint\s*\{/g;
        let m: RegExpExecArray | null;

        while ((m = re.exec(text)) !== null) {
            const open = m.index + m[0].length - 1;
            let depth = 1;
            let i = open + 1;
            while (i < text.length && depth > 0) {
                const ch = text[i];
                if (ch === '{') depth++;
                if (ch === '}') depth--;
                i++;
            }
            if (depth !== 0) continue;
            const bodyStart = open + 1;
            const bodyEnd = i - 1;
            const body = text.slice(bodyStart, bodyEnd);
            const startLine = text.slice(0, bodyStart).split('\n').length - 1;
            out.push({ body, bodyOffset: bodyStart, startLine, isRequire: !!m[1] });
        }

        return out;
    }

    private resolvePathFromParent(path: string[], parentMembers: SysMLSymbol[], indexes: SymbolIndexes): boolean {
        const root = parentMembers.find(s => memberNamesOf(s).includes(path[0]));
        if (!root) return false;
        if (path.length === 1) return true;

        let current = root;
        for (let i = 1; i < path.length; i++) {
            const typeName = current.typeNames[0] ?? current.typeName;
            if (!typeName) return false;
            const typeDef = this.namespaceResolver.resolveNameFrom(current, typeName, indexes);
            if (!typeDef || !isDefinition(typeDef.kind)) return false;

            // SysML v2.0 §7.6.6 feature-chain segments after the root must resolve
            // as public members of the preceding feature's type.
            const member = this.getConstraintScopeMembers(typeDef, indexes, true)
                .find(s => memberNamesOf(s).includes(path[i]));
            if (!member) return false;
            current = member;
        }

        return true;
    }

    private getConstraintScopeMembers(
        scope: SysMLSymbol,
        indexes: SymbolIndexes,
        publicOnly = false,
    ): SysMLSymbol[] {
        const hierarchy = [[scope]];
        const visited = new Set<SysMLSymbol>([scope]);
        let frontier = [scope];
        while (frontier.length > 0) {
            const next: SysMLSymbol[] = [];
            for (const current of frontier) {
                for (const typeName of current.typeNames) {
                    const supertype = this.namespaceResolver.resolveNameFrom(current, typeName, indexes);
                    if (!supertype || !isDefinition(supertype.kind) || visited.has(supertype)) continue;

                    visited.add(supertype);
                    next.push(supertype);
                }
            }
            if (next.length > 0) hierarchy.push(next);
            frontier = next;
        }

        const membersByLevel = hierarchy.map(level =>
            level.flatMap(namespace => this.namespaceResolver.ownedMembersOf(namespace, indexes)));
        const hiddenMembers = new Set<string>();

        // KerML v1.0 §7.3.4.5 removes redefined inherited features from the
        // effective feature set. SysML v2.0 §7.21.2 applies this to requirement
        // subjects of actual ancestors, regardless of their depth in a combined
        // hierarchy or whether the derived requirement gives its subject a new name.
        for (let level = membersByLevel.length - 1; level >= 0; level--) {
            for (const redefining of membersByLevel[level]) {
                for (const target of redefining.redefinedFeatureTargets ?? []) {
                    const owner = ownerOf(redefining, indexes);
                    if (!owner) continue;
                    for (const candidate of this.resolveInheritedRedefinitionTarget(owner, target, hiddenMembers, indexes)) {
                        hiddenMembers.add(candidate.symbolId);
                    }
                }
                if (redefining.kind === SysMLElementKind.SubjectUsage) {
                    const owner = ownerOf(redefining, indexes);
                    if (!owner) continue;
                    for (const ancestor of this.getSpecializationHierarchy(owner, indexes).slice(1).flat()) {
                        for (const candidate of this.namespaceResolver.ownedMembersOf(ancestor, indexes)) {
                            if (candidate.kind === SysMLElementKind.SubjectUsage) hiddenMembers.add(candidate.symbolId);
                        }
                    }
                }
            }
        }

        const membersByName = new Map<string, SysMLSymbol>();
        for (let level = 0; level < membersByLevel.length; level++) {
            for (const member of membersByLevel[level]) {
                if (level > 0 && member.visibility === 'private') continue;
                if (publicOnly && member.visibility !== undefined && member.visibility !== 'public') continue;
                // A member shadows an inherited one known by any of the same names.
                const names = memberNamesOf(member);
                if (hiddenMembers.has(member.symbolId) || names.some(name => membersByName.has(name))) continue;
                for (const name of names) membersByName.set(name, member);
            }
        }

        return [...new Set(membersByName.values())];
    }

    private resolveInheritedRedefinitionTarget(
        owner: SysMLSymbol,
        target: string,
        alreadyRedefined: ReadonlySet<string>,
        indexes: SymbolIndexes,
    ): SysMLSymbol[] {
        if (target.includes('.')) return [];
        const segments = target.split('::');
        const targetName = segments.pop()?.replace(/^'|'$/g, '');
        if (!targetName) return [];
        const qualifier = segments.join('::').replace(/^'|'$/g, '');
        const matches = new Map<string, SysMLSymbol>();

        // KerML v1.0 §7.3.4.5 resolves an owned redefinition target from the
        // redefining type's direct supertypes, not from its local namespace.
        for (const supertype of this.resolveDirectSupertypes(owner, indexes)) {
            const branch = this.getSpecializationHierarchy(supertype, indexes);
            const anchors = qualifier
                ? branch.flat().filter(type => this.matchesSpecializationQualifier(type, qualifier))
                : [supertype];
            for (const anchor of anchors) {
                let frontier = [anchor];
                const visited = new Set<SysMLSymbol>(frontier);
                const candidates: SysMLSymbol[] = [];
                while (frontier.length > 0 && candidates.length === 0) {
                    for (const type of frontier) {
                        for (const member of this.namespaceResolver.ownedMembersOf(type, indexes)) {
                            if (memberNamesOf(member).includes(targetName) && member.visibility !== 'private'
                                && !alreadyRedefined.has(member.symbolId)) {
                                candidates.push(member);
                            }
                        }
                    }
                    if (candidates.length > 0) break;

                    const next = new Map<string, SysMLSymbol>();
                    for (const type of frontier) {
                        for (const parent of this.resolveDirectSupertypes(type, indexes)) {
                            if (visited.has(parent)) continue;
                            visited.add(parent);
                            next.set(parent.symbolId, parent);
                        }
                    }
                    frontier = [...next.values()];
                }

                for (const candidate of candidates) matches.set(candidate.symbolId, candidate);
            }
        }

        // An unqualified target shared by unrelated inheritance branches is
        // ambiguous here; do not guess and suppress an arbitrary same-named feature.
        return matches.size === 1 ? [...matches.values()] : [];
    }

    private resolveDirectSupertypes(scope: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol[] {
        const supertypes = new Map<string, SysMLSymbol>();
        for (const typeName of scope.typeNames) {
            const supertype = this.namespaceResolver.resolveNameFrom(scope, typeName, indexes);
            if (supertype && isDefinition(supertype.kind)) supertypes.set(supertype.symbolId, supertype);
        }
        return [...supertypes.values()];
    }

    private getSpecializationHierarchy(scope: SysMLSymbol, indexes: SymbolIndexes): SysMLSymbol[][] {
        const levels = [[scope]];
        const visited = new Set<SysMLSymbol>([scope]);
        let frontier = [scope];
        while (frontier.length > 0) {
            const next: SysMLSymbol[] = [];
            for (const type of frontier) {
                for (const parent of this.resolveDirectSupertypes(type, indexes)) {
                    if (visited.has(parent)) continue;
                    visited.add(parent);
                    next.push(parent);
                }
            }
            if (next.length > 0) levels.push(next);
            frontier = next;
        }
        return levels;
    }

    private matchesSpecializationQualifier(type: SysMLSymbol, qualifier: string): boolean {
        return memberNamesOf(type).includes(qualifier)
            || type.qualifiedName === qualifier
            || type.qualifiedName?.endsWith(`::${qualifier}`) === true;
    }

    private findContainingSymbolByLine(symbols: SysMLSymbol[], line: number): SysMLSymbol | undefined {
        return symbols
            .filter(s => s.range.start.line <= line && s.range.end.line >= line)
            .sort((a, b) => {
                const ar = (a.range.end.line - a.range.start.line) * 1000 + (a.range.end.character - a.range.start.character);
                const br = (b.range.end.line - b.range.start.line) * 1000 + (b.range.end.character - b.range.start.character);
                return ar - br;
            })[0];
    }

    private findConstraintScopeSymbol(
        symbolsInUri: SysMLSymbol[],
        indexes: SymbolIndexes,
        line: number,
    ): SysMLSymbol | undefined {
        let scope = this.findContainingSymbolByLine(symbolsInUri, line);
        while (scope) {
            const members = this.getConstraintScopeMembers(scope, indexes);
            if (members.length > 0) return scope;
            if (!scope.parentId) return scope;
            scope = ownerOf(scope, indexes);
        }
        return undefined;
    }

    private isConstraintKeyword(value: string): boolean {
        return CONSTRAINT_KEYWORDS.has(value);
    }

    private hasDocumentationOnlyConstraintBody(body: string): boolean {
        const trimmed = body.trim();
        if (!trimmed) return false;

        // Remove comments to inspect non-comment content.
        const withoutComments = trimmed
            .replace(/\/\*[\s\S]*?\*\//g, ' ')
            .replace(/\/\/[^\n\r]*/g, ' ')
            .trim();

        // Documentation marker with no expression-like operators/tokens.
        if (withoutComments === 'doc' || withoutComments === 'comment') {
            return true;
        }

        // If only prose-like tokens remain and there are no expression operators,
        // treat it as misplaced documentation text.
        const hasExprSignal = /[<>=!+\-*/%()[\].,:]|\b(and|or|not)\b/.test(withoutComments);
        const proseOnly = /^[A-Za-z_\s]+$/.test(withoutComments);
        return proseOnly && !hasExprSignal;
    }

    private isInsideViewpoint(text: string, offset: number): boolean {
        const preceding = text.slice(0, offset);
        let depth = 0;
        for (let i = preceding.length - 1; i >= 0; i--) {
            const ch = preceding[i];
            if (ch === '}') depth++;
            if (ch === '{') {
                if (depth > 0) { depth--; continue; }
                // Found unmatched '{' — check what keyword precedes it
                const before = preceding.slice(0, i).trimEnd();
                return /\bviewpoint\b/.test(before.slice(-40));
            }
        }
        return false;
    }

    /** Cached line-offset table for indexToRange — avoids O(n) text.slice().split() per call */
    private lineOffsetCache?: { text: string; offsets: number[] };

    private indexToRange(text: string, start: number, length: number) {
        // Build or reuse line-offset table for this text
        let offsets: number[];
        if (this.lineOffsetCache && this.lineOffsetCache.text === text) {
            offsets = this.lineOffsetCache.offsets;
        } else {
            offsets = [0];
            for (let i = 0; i < text.length; i++) {
                if (text[i] === '\n') offsets.push(i + 1);
            }
            this.lineOffsetCache = { text, offsets };
        }

        // Binary search for start line
        let lo = 0;
        let hi = offsets.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >>> 1;
            if (offsets[mid] <= start) lo = mid;
            else hi = mid - 1;
        }
        const startLine = lo;
        const startChar = start - offsets[startLine];
        return {
            start: { line: startLine, character: startChar },
            end: { line: startLine, character: startChar + length },
        };
    }

    private dedupeDiagnostics(diags: Diagnostic[]): Diagnostic[] {
        const seen = new Set<string>();
        const out: Diagnostic[] = [];
        for (const d of diags) {
            const key = [
                d.code ?? 'no-code',
                d.range.start.line,
                d.range.start.character,
                d.range.end.line,
                d.range.end.character,
                d.message,
            ].join('|');
            if (seen.has(key)) continue;
            seen.add(key);
            out.push(d);
        }
        return out;
    }

    /**
     * Rule: Duplicate definition.
     *
     * Two or more elements of one namespace sharing a name, or short name, though of kinds that are
     * distinguishable (KerML 8.3.2.4.3): a `part def X` and an `attribute def X`. Not an error, but the
     * name is declared more than once, so each such declaration gets a warning naming the others. Not
     * reported for a declaration that is itself an ambiguous name (`ambiguous-namespace-name`), which
     * is the error; a declaration of another kind sharing that name still is.
     */
    private checkDuplicateDefinitions(symbols: SysMLSymbol[], indexes: SymbolIndexes): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];
        // The names each declaration is ambiguous on, by symbol ID: the registry's symbols are not the document's objects.
        const ambiguousNames = new Map<string, Set<string>>();
        for (const [declaration, conflict] of findConflicts(indexes, this.namespaceResolver)) {
            ambiguousNames.set(declaration.symbolId, new Set([...conflict.declarationsByName.keys()]));
        }
        const siblingsByScope = new Map<string, SysMLSymbol[]>();

        for (const symbol of symbols) {
            if (isAnonymous(symbol)) continue;
            const scope = this.namespaceResolver.ownerIdOf(symbol, indexes);
            let siblings = siblingsByScope.get(scope);
            if (!siblings) {
                siblings = this.namespaceResolver.siblingsOf(symbol, indexes);
                siblingsByScope.set(scope, siblings);
            }
            // By each name it is known by: `<A> X` and `<A> Y` both declare `A`.
            for (const name of memberNamesOf(symbol)) {
                const sharing = siblings.filter(s => memberNamesOf(s).includes(name));
                if (sharing.length < 2 || ambiguousNames.get(symbol.symbolId)?.has(name)) continue;
                // An alias has the kind of the element it is for, or its own kind.
                if (new Set(sharing.flatMap(s => [s.kind, memberKindOf(s, indexes, this.namespaceResolver)])).size < 2) continue;
                diagnostics.push({
                    severity: DiagnosticSeverity.Warning,
                    range: clashRange(symbol, name),
                    message: `Duplicate ${ambiguityLabel(symbol, name)}: also declared as ${describeConflictingDeclarations(otherDeclarations(sharing, symbol), symbol.uri)}.`,
                    source: 'sysml',
                    code: 'duplicate-definition',
                    data: { symbolId: symbol.symbolId },
                });
            }
        }

        return diagnostics;
    }

    /**
     * Rule: Ambiguous namespace name.
     *
     * Two members of one namespace, owned by the same element (or both top-level), that share a
     * name or short name and whose kinds are indistinguishable: one's kind conforms to the other's,
     * e.g. two definitions of one kind, or a part and an item (KerML 8.3.2.4.3 `isDistinguishableFrom`,
     * 8.3.2.4.5 `validateNamespaceDistinguishibility`; SysML 7.2.2). Each such declaration is reported
     * once per name it clashes on, so a clash is reported by this one diagnostic alone.
     * A `package A` and a `part def A` sharing a name are distinguishable and not reported.
     * Workspace-wide, so a clash spanning two files is caught. The name resolver treats the whole
     * conflicted name as unresolvable while this holds (`buildSymbolIndexes`), so this is also the
     * diagnostic explaining why references through that name are unexpectedly unresolved.
     */
    private checkAmbiguousNamespaceName(symbols: SysMLSymbol[], indexes: SymbolIndexes): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];
        const conflicts = findConflicts(indexes, this.namespaceResolver);
        if (conflicts.size === 0) return diagnostics;

        for (const symbol of symbols) {
            const conflict = conflicts.get(symbol);
            if (!conflict) continue;

            // One per name it clashes on, which may be its short name (`<A> X` and `<A> Y` clash on `A`),
            // its name first.
            for (const name of memberNamesOf(symbol)) {
                const declarations = conflict.declarationsByName.get(name);
                if (!declarations) continue;
                const others = otherDeclarations(declarations, symbol);
                diagnostics.push({
                    severity: DiagnosticSeverity.Error,
                    range: clashRange(symbol, name),
                    message: `Ambiguous ${ambiguityLabel(symbol, name)}: also declared as ${describeConflictingDeclarations(others, symbol.uri)}.`,
                    source: 'sysml',
                    code: 'ambiguous-namespace-name',
                    data: { name: nameText(symbol), symbolId: symbol.symbolId, clashNames: clashNamesOf(symbol, conflict) },
                });
            }
        }

        return diagnostics;
    }
}
