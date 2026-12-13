import { Diagnostic, DiagnosticSeverity, Position, Range } from 'vscode-languageserver/node';
import { DocumentManager } from '../documentManager.js';
import { languageOf } from '../language/languages.js';
import { getLibraryPackageNames, resolveLibraryType } from '../library/libraryIndex.js';
import { SysMLModelProvider } from '../model/sysmlModelProvider.js';
import { NamespaceResolver, SymbolIndexes, buildSymbolIndexes, describeConflictingDeclarations, findConflicts, otherDeclarations, ownerOf } from '../symbols/namespaceResolver.js';
import { KerMLElementKind, SysMLSymbol, ambiguityLabel, clashLabel, clashRange, displayName, isAnonymous, isDefinition, isKerMLClassifier, isKerMLFeature, isUsage, memberNamesOf, nameText, SysMLElementKind } from '../symbols/sysmlElements.js';
import { describeNamingIssue, NamingIssue } from '../symbols/symbolTable.js';
import { resolveTypeName } from '../symbols/typeResolution.js';
import { escapedName, scanFeaturePaths, splitQualifiedName, stripComments } from '../utils/identUtils.js';
import { SYSML_RESERVED_KEYWORDS } from '../utils/sysmlKeywords.js';

const CONSTRAINT_KEYWORDS = new Set([
    'and', 'or', 'not', 'xor', 'implies', 'if', 'then', 'else', 'true', 'false', 'null',
    'require', 'constraint', 'subject', 'return', 'doc', 'comment', 'assert', 'assume',
]);

/** Usages that connect features: never the namespace their ends are resolved in. */
const CONNECTOR_KINDS: ReadonlySet<SysMLElementKind | KerMLElementKind> = new Set([
    SysMLElementKind.ConnectionUsage,
    SysMLElementKind.InterfaceUsage,
    SysMLElementKind.AllocationUsage,
    SysMLElementKind.FlowUsage,
    SysMLElementKind.SuccessionFlowUsage,
    SysMLElementKind.SuccessionAsUsage,
]);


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
    private readonly modelProvider: SysMLModelProvider;

    /** Cached workspace-wide satisfy data, invalidated when any document text changes (`DocumentManager.getRevision`). */
    private satisfyCache?: {
        revisionKey: string;
        satisfiedNames: Set<string>;
        satisfyBlockRanges: Map<string, Array<{ startLine: number; endLine: number }>>;
    };

    /** Cached workspace-wide verify data, invalidated when any document text changes (`DocumentManager.getRevision`). */
    private verifyCache?: {
        revisionKey: string;
        verifiedNames: Set<string>;
    };

    /** Each document's satisfy block ranges, by URI, for the text revision they were taken from. */
    private satisfyBlockRangesByUri = new Map<string, { revision: number; ranges: Array<{ startLine: number; endLine: number }> }>();

    /** Cached library package names — never changes after init. */
    private libraryNamesCache?: Set<string>;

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
        this.modelProvider = new SysMLModelProvider(documentManager);
    }

    private addRequirementNameVariants(out: Set<string>, ref: string | undefined): void {
        if (!ref) return;
        const trimmed = ref.trim();
        if (!trimmed) return;
        out.add(trimmed);
        const lastSeg = trimmed.includes('::') ? trimmed.split('::').pop()! : trimmed;
        out.add(lastSeg);
    }

    private collectWorkspaceRequirementRelationshipNames(): {
        satisfiedNames: Set<string>;
        verifiedNames: Set<string>;
    } {
        const satisfiedNames = new Set<string>();
        const verifiedNames = new Set<string>();
        const uris = this.documentManager.getUris();

        for (const uri of uris) {
            const version = this.documentManager.getVersion(uri);
            if (version < 0) continue;

            const model = this.modelProvider.getModel(uri, version, ['relationships']);
            const rels = model.relationships ?? [];
            for (const rel of rels) {
                if (rel.type === 'satisfy') {
                    this.addRequirementNameVariants(satisfiedNames, rel.target);
                } else if (rel.type === 'verify') {
                    this.addRequirementNameVariants(verifiedNames, rel.target);
                }
            }
        }

        return { satisfiedNames, verifiedNames };
    }

    /**
     * Run all semantic validation rules and return LSP Diagnostic objects.
     */
    validate(uri: string): Diagnostic[] {
        const symbolTable = this.documentManager.getWorkspaceSymbolTable();
        const symbols = symbolTable.getSymbolsForUri(uri);
        if (symbols.length === 0) return [];

        const allSymbols = symbolTable.getAllSymbols();

        // Library names never change after server init — cache permanently.
        if (!this.libraryNamesCache) {
            this.libraryNamesCache = new Set(getLibraryPackageNames());
        }
        const libraryNames = this.libraryNamesCache;

        const text = this.documentManager.getText(uri) ?? '';
        // The workspace table's indexes and resolver, shared with every other consumer of them.
        const indexes = symbolTable.getIndexes();
        this.tableResolver = symbolTable.getResolver();

        const diagnostics: Diagnostic[] = [];

        for (const symbol of symbols) {
            diagnostics.push(
                ...this.checkUnresolvedType(symbol, indexes, libraryNames),
                ...this.checkInvalidMultiplicity(symbol),
                ...this.checkEmptyEnum(symbol, symbols),
                ...this.checkNamingConvention(symbol),
                ...this.checkMissingDocumentation(symbol),
            );
        }

        diagnostics.push(...this.checkDuplicateDefinitions(symbols, indexes));
        diagnostics.push(...this.checkAmbiguousNamespaceName(symbols, indexes));
        diagnostics.push(...this.checkUnusedDefinitions(allSymbols, indexes, uri));
        diagnostics.push(...this.checkRedefinitionMultiplicity(symbols, indexes, text));
        diagnostics.push(...this.checkPortCompatibility(text, uri, symbols, indexes));
        diagnostics.push(...this.checkConstraintBodyReferences(text, uri, symbols, indexes));
        diagnostics.push(...this.checkCircularSpecialization(symbols, indexes));
        diagnostics.push(...this.checkNamingIssues(symbolTable.getNamingIssues(uri)));
        diagnostics.push(...this.checkUnsatisfiedRequirements(symbols, indexes));
        diagnostics.push(...this.checkUnverifiedRequirements(symbols, indexes));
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
        libraryNames: Set<string>,
    ): Diagnostic[] {
        if (!symbol.typeName) return [];

        const { resolved, strippedTypeName: typeName } =
            resolveTypeName(symbol.typeName, symbol, this.namespaceResolver, indexes, libraryNames);
        if (resolved) return [];

        const isMandatory = symbol.multiplicityRange &&
            symbol.multiplicityRange.lower >= 1;

        const severity = isMandatory
            ? DiagnosticSeverity.Error
            : DiagnosticSeverity.Warning;

        let message = `Type '${typeName}' is not defined in the current document or standard library`;
        if (isMandatory) {
            const multStr = symbol.multiplicity ?? '1';
            message += ` (feature '${displayName(symbol)}' requires multiplicity [${multStr}])`;
        }

        return [{
            severity,
            range: symbol.selectionRange,
            message,
            source: 'sysml',
            code: 'unresolved-type',
            data: { typeName, elementName: nameText(symbol), symbolId: symbol.symbolId },
        }];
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
    private checkNamingConvention(symbol: SysMLSymbol): Diagnostic[] {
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
        } else if (isUsage(symbol.kind)) {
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
        },
    ): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];
        const instance = Object.create(SemanticValidator.prototype) as SemanticValidator;
        const allSymbols = opts?.allSymbols ?? symbolsInUri;
        const includeStyleRules = opts?.includeStyleRules ?? true;
        const indexes = buildSymbolIndexes(allSymbols);

        for (const symbol of symbolsInUri) {
            diagnostics.push(
                ...instance.checkUnresolvedType(symbol, indexes, new Set()),
                ...instance.checkInvalidMultiplicity(symbol),
                ...instance.checkEmptyEnum(symbol, symbolsInUri),
            );

            if (includeStyleRules) {
                diagnostics.push(
                    ...instance.checkNamingConvention(symbol),
                    ...instance.checkMissingDocumentation(symbol),
                );
            }
        }

        diagnostics.push(...instance.checkDuplicateDefinitions(symbolsInUri, indexes));
        diagnostics.push(...instance.checkUnusedDefinitions(allSymbols, indexes));
        diagnostics.push(...instance.checkRedefinitionMultiplicity(symbolsInUri, indexes, opts?.text));
        diagnostics.push(...instance.checkCircularSpecialization(symbolsInUri, indexes));
        diagnostics.push(...instance.checkUnsatisfiedRequirements(
            allSymbols, indexes, opts?.text ? [opts.text] : [],
        ));
        diagnostics.push(...instance.checkUnverifiedRequirements(
            allSymbols, indexes, opts?.text ? [opts.text] : [],
        ));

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
            let cycle: string[] | undefined;
            if (isKerMLSpecializingType(def.kind)) {
                cycle = this.classifierCycle(def, indexes);
            } else if (isDefinition(def.kind) && def.typeNames.length > 0) {
                const visited = new Set<string>();
                // A specialization written with either of its names closes the cycle.
                for (const name of memberNamesOf(def)) visited.add(name);
                cycle = this.followSpecializationChain(isAnonymous(def) ? '' : escapedName(nameText(def), SYSML_RESERVED_KEYWORDS), def.typeNames, visited, indexes);
            }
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
     * The names on a cycle of specializations from the KerML classifier or type `origin`
     * back to it, through the generals its specializations resolve to (KerML
     * 7.3.2.3), those declared on their own included (`allGeneralsOf`);
     * undefined when no path returns to `origin` itself.
     */
    private classifierCycle(origin: SysMLSymbol, indexes: SymbolIndexes): string[] | undefined {
        const path: SysMLSymbol[] = [origin];
        const onPath = new Set<SysMLSymbol>(path);
        // A general explored without reaching `origin` never reaches it.
        const explored = new Set<SysMLSymbol>();
        const walk = (current: SysMLSymbol): SysMLSymbol[] | undefined => {
            for (const general of this.namespaceResolver.allGeneralsOf(current, indexes)) {
                if (general === origin) return [...path];
                if (onPath.has(general) || explored.has(general) || !(isClassifierKind(general.kind) || general.kind === KerMLElementKind.Type)) continue;
                path.push(general);
                onPath.add(general);
                const cycle = walk(general);
                if (cycle) return cycle;
                path.pop();
                onPath.delete(general);
                explored.add(general);
            }
            return undefined;
        };
        // Names are written as `origin`'s document writes them: `part` is a name in KerML.
        const reserved = (this.documentManager?.getLanguage(origin.uri) ?? languageOf(origin.uri)).reservedKeywords;
        return walk(origin)?.map(symbol => isAnonymous(symbol) ? displayName(symbol) : escapedName(nameText(symbol), reserved));
    }

    /**
     * Walk the specialization chain from a set of type names and detect if any
     * path leads back to a name already in the visited set.
     */
    private followSpecializationChain(
        originName: string,
        typeNames: string[],
        visited: Set<string>,
        indexes: SymbolIndexes,
    ): string[] | undefined {
        for (const tn of typeNames) {
            if (visited.has(tn)) {
                // Found a cycle — reconstruct the path for the message
                return [...visited];
            }
            // Look up the definition for this type name
            const candidates = indexes.definitionsByName.get(tn);
            if (!candidates || candidates.length === 0) continue;

            const target = candidates[0];
            if (target.typeNames.length === 0) continue;

            visited.add(tn);
            const cycle = this.followSpecializationChain(originName, target.typeNames, visited, indexes);
            if (cycle) return cycle;
            visited.delete(tn);
        }
        return undefined;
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
     * Rule: unsatisfied requirements.
     *
     * Requirement usages that are not referenced by any `satisfy` statement
     * anywhere in the workspace receive a warning. Only top-level requirement
     * usages are checked — nested requirements inside a satisfy block or
     * requirement definitions are skipped.
     */
    private checkUnsatisfiedRequirements(
        allSymbols: SysMLSymbol[],
        indexes: SymbolIndexes,
        workspaceTexts?: string[],
    ): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];

        // Collect all satisfied requirement names and satisfy block line ranges.
        // Use a cache keyed by workspace version to avoid rescanning on every keystroke.
        let satisfiedNames: Set<string>;
        let satisfyBlockRanges: Map<string, Array<{ startLine: number; endLine: number }>>;

        if (workspaceTexts) {
            // Static/MCP path — no caching.
            satisfiedNames = new Set<string>();
            satisfyBlockRanges = new Map();
            for (const text of workspaceTexts) {
                const stripped = stripComments(text);
                this.extractSatisfyReferences(stripped, satisfiedNames);
                satisfyBlockRanges.set('__static__', this.extractSatisfyBlockRanges(stripped));
            }
        } else if (this.documentManager) {
            // A fingerprint of every cached document's text revision.
            const uris = this.documentManager.getUris();
            const revisionKey = uris.map(u => u + ':' + this.documentManager.getRevision(u)).join('|');

            if (this.satisfyCache && this.satisfyCache.revisionKey === revisionKey) {
                satisfiedNames = this.satisfyCache.satisfiedNames;
                satisfyBlockRanges = this.satisfyCache.satisfyBlockRanges;
            } else {
                const relNames = this.collectWorkspaceRequirementRelationshipNames();
                satisfiedNames = relNames.satisfiedNames;
                satisfyBlockRanges = new Map();
                for (const uri of uris) {
                    const ranges = this.satisfyBlockRangesOf(uri);
                    if (ranges) satisfyBlockRanges.set(uri, ranges);
                }
                this.satisfyCache = { revisionKey, satisfiedNames, satisfyBlockRanges };
                // Pre-populate verify cache from the same scan.
                if (!this.verifyCache || this.verifyCache.revisionKey !== revisionKey) {
                    this.verifyCache = { revisionKey, verifiedNames: relNames.verifiedNames };
                }
            }
        } else {
            satisfiedNames = new Set<string>();
            satisfyBlockRanges = new Map();
        }

        // Find all top-level requirement usages (not defs, not nested inside satisfy blocks).
        const requirementUsages = allSymbols.filter(s =>
            // An anonymous one can't be named in a `satisfy` or `verify`, so it isn't reported.
            s.kind === SysMLElementKind.RequirementUsage && !isAnonymous(s),
        );

        for (const req of requirementUsages) {
            // Skip requirements whose parent is also a requirement usage —
            // they are nested sub-requirements, not independently satisfiable.
            if (ownerOf(req, indexes)?.kind === SysMLElementKind.RequirementUsage) continue;

            // Skip requirements that appear inside a satisfy block — they are
            // redefinitions of sub-requirements, not independent requirements.
            const uriRanges = satisfyBlockRanges.get(req.uri) ?? satisfyBlockRanges.get('__static__') ?? [];
            const reqLine = req.selectionRange.start.line;
            if (uriRanges.some(r => reqLine >= r.startLine && reqLine <= r.endLine)) continue;

            // Check if this requirement is satisfied by name (simple or qualified).
            const isSatisfied =
                memberNamesOf(req).some(name => satisfiedNames.has(name)) ||
                (req.qualifiedName !== undefined && satisfiedNames.has(req.qualifiedName));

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
     * Extract requirement references from `satisfy` statements in a text, its comments stripped.
     * Adds both the full qualified name and the simple (last segment) name.
     *
     * Patterns matched:
     *   satisfy QualifiedName by ...
     *   satisfy QualifiedName;
     */
    private extractSatisfyReferences(stripped: string, out: Set<string>): void {
        // Match: satisfy QualifiedName by ...
        //        satisfy QualifiedName;
        //        satisfy requirement X : Y;
        const re = /\bsatisfy\s+(?:requirement\s+)?([\w]+(?:::[\w]+)*)\s+(?:by\b|;|:)/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(stripped)) !== null) {
            const ref = m[1];
            out.add(ref);
            // Also add the simple (last-segment) name for matching
            const lastSeg = ref.includes('::') ? ref.split('::').pop()! : ref;
            out.add(lastSeg);
        }
    }

    /**
     * The satisfy block ranges of document `uri`, taken from its text once per
     * revision of that text (`DocumentManager.getRevision`), so a document
     * opened again isn't given the ranges of its earlier text; undefined for a
     * document without text.
     */
    private satisfyBlockRangesOf(uri: string): Array<{ startLine: number; endLine: number }> | undefined {
        const revision = this.documentManager.getRevision(uri);
        const cached = this.satisfyBlockRangesByUri.get(uri);
        if (cached && cached.revision === revision) return cached.ranges;
        const stripped = this.documentManager.getStrippedText(uri);
        if (!stripped) return undefined;
        const ranges = this.extractSatisfyBlockRanges(stripped);
        this.satisfyBlockRangesByUri.set(uri, { revision, ranges });
        return ranges;
    }

    /**
     * Extract the line ranges of satisfy block bodies from text, its comments stripped.
     * Returns an array of { startLine, endLine } for each satisfy { ... } block.
     */
    private extractSatisfyBlockRanges(stripped: string): Array<{ startLine: number; endLine: number }> {
        const ranges: Array<{ startLine: number; endLine: number }> = [];
        const re = /\bsatisfy\b[^;{]*\{/g;
        let m: RegExpExecArray | null;

        // Pre-build a line-offset table so offset→line lookups are O(log n)
        // instead of the previous O(n) slice+split per match.
        let lineOffsets: number[] | undefined;

        while ((m = re.exec(stripped)) !== null) {
            const open = m.index + m[0].length - 1;
            let depth = 1;
            let i = open + 1;
            while (i < stripped.length && depth > 0) {
                if (stripped[i] === '{') depth++;
                if (stripped[i] === '}') depth--;
                i++;
            }
            if (depth !== 0) continue;

            // Lazily build the line-offset table on the first real match; stripping comments
            // keeps every newline and offset, so the stripped text's are the text's.
            if (!lineOffsets) {
                lineOffsets = [0];
                for (let j = 0; j < stripped.length; j++) {
                    if (stripped[j] === '\n') lineOffsets.push(j + 1);
                }
            }

            ranges.push({
                startLine: this.offsetToLine(lineOffsets, open),
                endLine: this.offsetToLine(lineOffsets, i - 1),
            });
        }
        return ranges;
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
     *   verification case def X { verify <requirement>; }
     */
    private checkUnverifiedRequirements(
        allSymbols: SysMLSymbol[],
        indexes: SymbolIndexes,
        workspaceTexts?: string[],
    ): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];

        // Collect all satisfied and verified requirement names across workspace.
        let satisfiedNames: Set<string>;
        let verifiedNames: Set<string>;
        let satisfyBlockRanges: Map<string, Array<{ startLine: number; endLine: number }>>;

        if (workspaceTexts) {
            // Static/MCP path — no caching.
            satisfiedNames = new Set<string>();
            verifiedNames = new Set<string>();
            satisfyBlockRanges = new Map();
            for (const text of workspaceTexts) {
                const stripped = stripComments(text);
                this.extractSatisfyReferences(stripped, satisfiedNames);
                this.extractVerifyReferences(stripped, verifiedNames);
                satisfyBlockRanges.set('__static__', this.extractSatisfyBlockRanges(stripped));
            }
        } else if (this.documentManager) {
            const uris = this.documentManager.getUris();
            const revisionKey = uris.map(u => u + ':' + this.documentManager.getRevision(u)).join('|');

            const satisfyCacheValid = this.satisfyCache && this.satisfyCache.revisionKey === revisionKey;
            const verifyCacheValid = this.verifyCache && this.verifyCache.revisionKey === revisionKey;

            // Collect from model once if either cache is stale.
            if (!satisfyCacheValid || !verifyCacheValid) {
                const relNames = this.collectWorkspaceRequirementRelationshipNames();

                if (!satisfyCacheValid) {
                    satisfyBlockRanges = new Map();
                    for (const uri of uris) {
                        const ranges = this.satisfyBlockRangesOf(uri);
                        if (ranges) satisfyBlockRanges.set(uri, ranges);
                    }
                    this.satisfyCache = { revisionKey, satisfiedNames: relNames.satisfiedNames, satisfyBlockRanges };
                }
                if (!verifyCacheValid) {
                    this.verifyCache = { revisionKey, verifiedNames: relNames.verifiedNames };
                }
            }

            satisfiedNames = this.satisfyCache!.satisfiedNames;
            satisfyBlockRanges = this.satisfyCache!.satisfyBlockRanges;
            verifiedNames = this.verifyCache!.verifiedNames;
        } else {
            satisfiedNames = new Set<string>();
            verifiedNames = new Set<string>();
            satisfyBlockRanges = new Map();
        }

        // Check top-level requirement usages that ARE satisfied but NOT verified.
        const requirementUsages = allSymbols.filter(s =>
            // An anonymous one can't be named in a `satisfy` or `verify`, so it isn't reported.
            s.kind === SysMLElementKind.RequirementUsage && !isAnonymous(s),
        );

        for (const req of requirementUsages) {
            // Skip nested sub-requirements.
            if (ownerOf(req, indexes)?.kind === SysMLElementKind.RequirementUsage) continue;

            // Skip requirements inside satisfy blocks.
            const uriRanges = satisfyBlockRanges.get(req.uri) ?? satisfyBlockRanges.get('__static__') ?? [];
            const reqLine = req.selectionRange.start.line;
            if (uriRanges.some(r => reqLine >= r.startLine && reqLine <= r.endLine)) continue;

            const isSatisfied =
                memberNamesOf(req).some(name => satisfiedNames.has(name)) ||
                (req.qualifiedName !== undefined && satisfiedNames.has(req.qualifiedName));

            const isVerified =
                memberNamesOf(req).some(name => verifiedNames.has(name)) ||
                (req.qualifiedName !== undefined && verifiedNames.has(req.qualifiedName));

            if (!isVerified) {
                const message = isSatisfied
                    ? `Requirement '${displayName(req)}' is satisfied but has no verification case — ` +
                      `consider adding: verify ${escapedName(nameText(req), SYSML_RESERVED_KEYWORDS)} by <VerificationCase>;`
                    : `Requirement '${displayName(req)}' has no verification case — ` +
                      `consider adding: verify ${escapedName(nameText(req), SYSML_RESERVED_KEYWORDS)} by <VerificationCase>;`;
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
     * Extract requirement references from `verify` statements in text.
     * Adds both the full qualified name and the simple (last segment) name.
     *
     * Patterns matched:
     *   verify QualifiedName by ...
     *   verify QualifiedName;
     *   verify requirement QualifiedName by ...
     */
    private extractVerifyReferences(stripped: string, out: Set<string>): void {
        const re = /\bverify\s+(?:requirement\s+)?([\w]+(?:::[\w]+)*)\s*(?:by\b|;|:|\{)/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(stripped)) !== null) {
            const ref = m[1];
            out.add(ref);
            const lastSeg = ref.includes('::') ? ref.split('::').pop()! : ref;
            out.add(lastSeg);
        }
    }

    /** Binary-search a sorted line-offset table to find the 0-based line for a character offset. */
    private offsetToLine(lineOffsets: number[], offset: number): number {
        let lo = 0;
        let hi = lineOffsets.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >>> 1;
            if (lineOffsets[mid] <= offset) lo = mid;
            else hi = mid - 1;
        }
        return lo;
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

            // Skip conjugated pairs: ~PortType is compatible with PortType
            if (lType === '~' + rType || rType === '~' + lType) continue;
            if (lType.startsWith('~') && lType.slice(1) === rType) continue;
            if (rType.startsWith('~') && rType.slice(1) === lType) continue;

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
            const lChildren = lDef ? this.namespaceResolver.ownedMembersOf(lDef, indexes) : [];
            const rChildren = rDef ? this.namespaceResolver.ownedMembersOf(rDef, indexes) : [];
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
                if (this.isConstraintKeyword(expr)) continue;
                if (/^\d/.test(expr)) continue;

                const path = [...reference.parts];
                const ok = this.resolvePathFromParent(path, parentMembers, indexes);
                if (ok) continue;

                // For single-segment identifiers (no dots), check if the name
                // resolves in the broader scope: workspace symbols (covers
                // imports) or standard library types (covers wildcard imports
                // like `import USCustomaryUnits::*`).
                if (path.length === 1) {
                    const root = path[0];
                    if (indexes.byName.has(root) ||
                        resolveLibraryType(root) !== undefined) {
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
     * Definitions of the document that share a name, or short name, with
     * another definition of the namespace they are declared in, counted over
     * every document declaring that namespace (KerML 8.3.2.4.3).
     */
    private checkDuplicateDefinitions(symbols: SysMLSymbol[], indexes: SymbolIndexes): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];
        // The definitions of each namespace, by its ID in the registry: one however many documents declare it.
        const definitionsByScope = new Map<string, SysMLSymbol[]>();

        for (const symbol of symbols) {
            // An anonymous definition declares no name, so it can't duplicate one.
            if (!isClassifierKind(symbol.kind) || isAnonymous(symbol)) continue;
            const scope = this.namespaceResolver.ownerIdOf(symbol, indexes);
            let definitions = definitionsByScope.get(scope);
            if (!definitions) {
                definitions = this.namespaceResolver.siblingsOf(symbol, indexes).filter(s => isClassifierKind(s.kind));
                definitionsByScope.set(scope, definitions);
            }
            // By each name it is known by: `<A> X` and `<A> Y` both define `A` (KerML 8.3.2.4.3).
            for (const name of memberNamesOf(symbol)) {
                const count = definitions.filter(definition => memberNamesOf(definition).includes(name)).length;
                if (count < 2) continue;
                diagnostics.push({
                    severity: DiagnosticSeverity.Warning,
                    range: clashRange(symbol, name),
                    message: `Duplicate ${isDefinition(symbol.kind) ? 'definition' : 'classifier'}: ${clashLabel(symbol, name)} is defined ${count} times in the same scope`,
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
     * A qualifiedName claimed by more than one symbol *of the same kind*
     * (excluding Package, which may be legitimately reopened across files)
     * is a genuine naming conflict per KerML's `Membership.isDistinguishableFrom`
     * (v1.0 §8.3.2.4.4): two memberships are distinguishable -- not a
     * conflict -- when their element kinds don't conform to each other,
     * regardless of a name collision. A `package A` and an unrelated
     * `part def A` sharing a name is therefore valid SysML and NOT flagged
     * here; two `part def A` (or any other matching pair) sharing a name is
     * (see `findConflictedQualifiedNames`'s own doc comment for the full
     * rule and its "same kind" approximation of metaclass conformance).
     * Workspace-wide (unlike `checkDuplicateDefinitions`, which only sees
     * one document's own symbols), so a conflict spanning two files is
     * still caught. The name resolver treats the whole conflicted
     * qualifiedName as unresolvable while this holds (`buildSymbolIndexes`),
     * so this is also the diagnostic explaining *why* references through
     * that name -- including from inside one of the conflicting
     * declarations to its own child -- are unexpectedly unresolved.
     */
    private checkAmbiguousNamespaceName(symbols: SysMLSymbol[], indexes: SymbolIndexes): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];
        const conflicts = findConflicts(indexes);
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
                    data: { name: nameText(symbol), symbolId: symbol.symbolId },
                });
            }
        }

        return diagnostics;
    }
}
