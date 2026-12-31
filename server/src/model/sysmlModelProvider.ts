/**
 * SysML Model Provider — converts the LSP server's internal representations
 * (ANTLR parse tree + SymbolTable) into the DTO shapes defined in
 * `sysmlModelTypes.ts`.
 *
 * This is the core of the `sysml/model` custom LSP request.  It reuses
 * the existing parse cache (via DocumentManager) so responses are near-instant.
 */

import { Range } from 'vscode-languageserver/node';
import { analyseComplexity, type ComplexityReport } from '../analysis/complexityAnalyzer.js';
import { DocumentManager } from '../documentManager.js';
import type { StandardLibraryDocument } from '../library/standardLibraryDocument.js';
import type { Declaration, RegistryElement } from '../symbols/elementRegistry.js';
import { clashNamesOf, describeAliasIssue, describeConflictingDeclarations, findConflicts, otherDeclarations } from '../symbols/namespaceResolver.js';
import { describeNamingIssue, describeResultDirectionIssue, describeUnresolvedNamingRedefinition, SymbolTable } from '../symbols/symbolTable.js';
import { type ControlFlow, OwnedSpecialization, KerMLElementKind, SysMLSymbol, ambiguityLabel, clashRange, declaredNamesOf, isActionNode, isControlNode, isActionStep, isDefinition, displayName, ReferenceChain, WrittenReferenceChain, isAnonymous, isFlow, isUsage, nameText, toMetaclassName, SysMLElementKind, getKind, memberNamesOf, specializationLanguage, referenceSubsettingOf, verifyingCaseOf } from '../symbols/sysmlElements.js';
import { occurrenceOf, resolveTypeName, unresolvedWrittenTargets } from '../symbols/typeResolution.js';

import type {
    ActivityActionDTO,
    ActivityDiagramDTO,
    ActivityStateDTO,
    ControlFlowDTO,
    DecisionNodeDTO,
    MessageDTO,
    ParticipantDTO,
    RangeDTO,
    ReferencePathHopDTO,
    RelationshipDTO,
    ResolvedFeatureDTO,
    ResolvedTypeDTO,
    SemanticDiagnosticDTO,
    SequenceDiagramDTO,
    SysMLElementDTO,
    SysMLModelResult,
    SysMLModelScope,
} from './sysmlModelTypes.js';

import { escapedQualifiedName, isIdentPart as isWordChar, writtenQualifiedName } from '../utils/identUtils.js';

/**
 * Maps SysML v2 control-node element kinds to their action-flow-view node type.
 * These kinds are emitted authoritatively by the symbol extractor, so the
 * action flow view no longer needs to guess control-node types from text.
 */
const CONTROL_NODE_TYPE: ReadonlyMap<SysMLElementKind | KerMLElementKind, string> = new Map<SysMLElementKind | KerMLElementKind, string>([
    [SysMLElementKind.ForkNode, 'fork'],
    [SysMLElementKind.JoinNode, 'join'],
    [SysMLElementKind.MergeNode, 'merge'],
    [SysMLElementKind.DecisionNode, 'decision'],
]);

// ── String-based extraction helpers (replacing regex) ──

/**
 * Check if `text` contains `word` as a whole word (word-boundary check).
 * Equivalent to `/\bword\b/.test(text)` but without regex.
 */
function containsWord(text: string, word: string): boolean {
    let idx = 0;
    while ((idx = text.indexOf(word, idx)) !== -1) {
        const before = idx > 0 ? text.charCodeAt(idx - 1) : 32;
        const after = idx + word.length < text.length ? text.charCodeAt(idx + word.length) : 32;
        if (!isWordChar(before) && !isWordChar(after)) return true;
        idx += 1;
    }
    return false;
}

/**
 * Find all positions where `word` appears as a whole word in `text`.
 * Returns array of { pos, afterPos } where afterPos is the index right after the word.
 */
function findWordPositions(text: string, word: string): { pos: number; afterPos: number }[] {
    const results: { pos: number; afterPos: number }[] = [];
    let idx = 0;
    while ((idx = text.indexOf(word, idx)) !== -1) {
        const before = idx > 0 ? text.charCodeAt(idx - 1) : 32;
        const afterIdx = idx + word.length;
        const after = afterIdx < text.length ? text.charCodeAt(afterIdx) : 32;
        if (!isWordChar(before) && !isWordChar(after)) {
            results.push({ pos: idx, afterPos: afterIdx });
        }
        idx += 1;
    }
    return results;
}

/** Case-insensitive findWordPositions. */
function findWordPositionsCI(text: string, word: string): { pos: number; afterPos: number }[] {
    const lower = text.toLowerCase();
    const wordLower = word.toLowerCase();
    const results: { pos: number; afterPos: number }[] = [];
    let idx = 0;
    while ((idx = lower.indexOf(wordLower, idx)) !== -1) {
        const before = idx > 0 ? lower.charCodeAt(idx - 1) : 32;
        const afterIdx = idx + wordLower.length;
        const after = afterIdx < lower.length ? lower.charCodeAt(afterIdx) : 32;
        if (!isWordChar(before) && !isWordChar(after)) {
            results.push({ pos: idx, afterPos: afterIdx });
        }
        idx += 1;
    }
    return results;
}

/** Skip whitespace characters starting at `pos`. */
function skipWS(text: string, pos: number): number {
    while (pos < text.length) {
        const ch = text[pos];
        if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') pos++;
        else break;
    }
    return pos;
}

/**
 * Read an identifier (letters, digits, underscores, `::` separators, and
 * optionally `.`) starting at `pos`.  Returns [identifier, endPos].
 */
function readIdent(text: string, pos: number, allowDots = false): [string, number] {
    let end = pos;
    while (end < text.length) {
        const ch = text.charCodeAt(end);
        if (isWordChar(ch)) {
            end++;
        } else if (allowDots && text[end] === '.') {
            end++;
        } else if (text[end] === ':' && end + 1 < text.length && text[end + 1] === ':') {
            end += 2;
        } else {
            break;
        }
    }
    return [text.substring(pos, end), end];
}

/**
 * Read a quoted name (' ... ') or plain identifier at `pos`.
 * Returns [name, endPos].
 */
function readNameOrQuoted(text: string, pos: number, allowDots = false): [string, number] {
    if (pos < text.length && text[pos] === "'") {
        const close = text.indexOf("'", pos + 1);
        if (close >= 0) return [text.substring(pos + 1, close), close + 1];
    }
    return readIdent(text, pos, allowDots);
}

/**
 * After finding a keyword at `afterPos`, skip whitespace and read an identifier.
 * Returns [identifier, endPos] or ['', afterPos] if none found.
 */
function readWordAfterKeyword(text: string, afterPos: number, allowDots = false): [string, number] {
    const start = skipWS(text, afterPos);
    return readIdent(text, start, allowDots);
}


/** Whether a kind is an action an action flow view shows as a node: an action definition or usage, or a perform action (SysML 7.17.2). */
function isActionNodeKind(kind: SysMLElementKind | KerMLElementKind): boolean {
    return kind === SysMLElementKind.ActionDef || kind === SysMLElementKind.ActionUsage || kind === SysMLElementKind.PerformActionUsage;
}

/** Whether a kind is a node of an action flow view: an action, or an action node with a keyword of its own (SysML 7.17.3, 7.17.7 to 7.17.12). */
function isDiagramNodeKind(kind: SysMLElementKind | KerMLElementKind): boolean {
    return isActionNodeKind(kind) || isActionNode(kind);
}

/** The name a node of an action flow view shows, by which its flows refer to it, as DTO fields: an unnamed one has its keyword. */
function nodeNameFields(symbol: SysMLSymbol): { name: string; shortName?: string } {
    return symbol.nodeName !== undefined && isAnonymous(symbol) ? { name: symbol.nodeName } : nameFields(symbol);
}

/** An end of a succession in an action flow view. */
interface FlowEnd {
    /** The name its flows show, where it has one. */
    name?: string;
    /** The element it is, where its name resolves to one. */
    element?: SysMLSymbol;
    /** The member of the diagram's action it is or, for an action reached inside another one, is in. */
    member?: SysMLSymbol;
    /** Whether it is a node of the diagram: an action, or a name that resolves to no element. */
    isNode: boolean;
}

/** An action and the elements declared in it, its steps among them. */
interface ActionSteps {
    symbolTable: SymbolTable;
    owner: SysMLSymbol;
    children: SysMLSymbol[];
}

/** A succession between two steps of an action. */
interface StepSuccession {
    from: FlowEnd;
    to: FlowEnd;
}

/** What tells one end from another: the diagram's member it is in by its ID, else its name. */
function endKey(end: FlowEnd): string {
    return end.member ? `#${end.member.symbolId}` : `:${end.name ?? ''}`;
}

/** An element's name and, when it has one, its short name, as DTO fields (KerML 8.3.2.1.2). */
function nameFields(symbol: SysMLSymbol): { name: string; shortName?: string } {
    // An anonymous element has no declared name (KerML 8.3.2.1.2); its display name is shown instead.
    const name = symbol.name;
    return symbol.shortName !== undefined ? { name, shortName: symbol.shortName } : { name };
}

/** What a document's model reads from the element registry (`SysMLModelProvider.modelContext`). */
interface ModelContext {
    /** The `symbolId` of the element a parsed specialization's target resolves to, if any. */
    targetIdOf(specialization: OwnedSpecialization): string | undefined;
    /** The `symbolId` of the element `alias` is for (KerML 7.2.5.2), if any. */
    aliasedIdOf(alias: SysMLSymbol): string | undefined;
    /** For a conjugated port typing whose target resolves to a conjugate: the `symbolId` of its port definition (its owner). */
    portDefinitionIdOf(specialization: OwnedSpecialization): string | undefined;
    /** For a relationship declared on its own, the `symbolId` of the element its specific resolves to, if any. */
    specificIdOf(specialization: OwnedSpecialization): string | undefined;
    /** The `symbolId`s of the ends of a `then` before a declaration (`SymbolTable.shorthandEndIdsOf`), where they have one. */
    shorthandEndIdsOf(symbol: SysMLSymbol): { sourceId?: string; targetId?: string } | undefined;
    /** The `symbolId` of the element a satisfy usage's `by` subject names (`SymbolTable.satisfyingFeatureIdOf`), if any. */
    subjectIdOf(symbol: SysMLSymbol): string | undefined;
    /** The `symbolId` of the requirement a satisfy requirement usage satisfies (`SymbolTable.satisfiedRequirementIdOf`). */
    satisfiedRequirementIdOf(symbol: SysMLSymbol): string | undefined;
    /** The `symbolId`s of the elements a metadata usage annotates (`SymbolTable.annotatedElementIdsOf`). */
    annotatedElementIdsOf(symbol: SysMLSymbol): string[];
    /** The symbol of the element with `symbolId`, in any document (`SymbolTable.getSymbolById`). */
    symbolById(symbolId: string): SysMLSymbol | undefined;
    /** The `symbolId` of the requirement a verify requirement usage verifies (`SymbolTable.verifiedRequirementIdOf`). */
    verifiedRequirementIdOf(symbol: SysMLSymbol): string | undefined;
    /** The subject a case inherits from the types it specializes, in any document (`SymbolTable.inheritedSubjectOf`). */
    inheritedSubjectOf(symbol: SysMLSymbol): SysMLSymbol | undefined;
    /** The declarations of the element `symbol` is a declaration of, when it has more than one. */
    declarationsOf(symbol: SysMLSymbol): readonly Declaration[] | undefined;
    /**
     * Whether no member declared before the element `symbol` is a declaration of, or before any of its
     * owners, has its name in its namespace (`ElementRegistry.hasEarlierSameNamedMember`): without one,
     * it has a qualified name if its owners do (KerML 8.3.2.1.2 `deriveElementQualifiedName`).
     */
    isFirstOfItsNameInEveryOwner(symbol: SysMLSymbol): boolean;
    /** Each hop of a feature chain written in `symbol`'s declaration, as written and as resolved (`NamespaceResolver.resolveChainPath`). */
    pathOf(symbol: SysMLSymbol, path: WrittenReferenceChain | undefined): ReferencePathHopDTO[] | undefined;
}

/**
 * Provides the full semantic model for a document by converting the
 * server's internal ANTLR parse tree and symbol table into serializable DTOs.
 *
 * Its symbols are the workspace symbol table's, which builds a document
 * again only when it, or a document its names depend on, changes.
 */
export class SysMLModelProvider {
    /** Namespace/import-aware name resolution (§7.5), shared with SemanticValidator. */

    constructor(private readonly documentManager: DocumentManager) { }

    /**
     * Build the model response for a document.
     *
     * @param uri       Document URI
     * @param version   Document version (for staleness detection)
     * @param scopes    Which sections to include (empty/undefined = all)
     */
    getModel(uri: string, version: number, scopes?: SysMLModelScope[]): SysMLModelResult {
        const startTime = Date.now();
        const parseResult = this.documentManager.get(uri);
        if (!parseResult) {
            return { version: -1 };
        }

        const scopeSet = new Set<SysMLModelScope>(
            scopes && scopes.length > 0
                ? scopes
                : ['elements', 'relationships', 'sequenceDiagrams', 'activityDiagrams', 'resolvedTypes', 'diagnostics'],
        );

        // The workspace symbol table: this document's symbols there carry the names, symbol IDs and
        // owners that depend on other documents, and are rebuilt when those change.
        // A standard library document is not part of the workspace: its symbols are the library's, by their standard IDs.
        const libraryDocument = this.documentManager.getStandardLibraryDocument(uri);
        const symbolTable = libraryDocument?.symbolTable ?? this.documentManager.getWorkspaceSymbolTable();

        const text = libraryDocument?.text ?? this.documentManager.getText(uri) ?? '';
        const lines = text.split('\n');

        const result: SysMLModelResult = { version };

        // --- Elements ---
        if (scopeSet.has('elements')) {
            result.elements = this.convertToElementDTOs(symbolTable, uri, lines, this.modelContext(symbolTable, libraryDocument));
        }

        // --- Relationships ---
        if (scopeSet.has('relationships')) {
            result.relationships = this.extractRelationships(symbolTable, uri, lines, this.modelContext(symbolTable, libraryDocument));
        }

        // --- Sequence Diagrams ---
        if (scopeSet.has('sequenceDiagrams')) {
            result.sequenceDiagrams = this.extractSequenceDiagrams(symbolTable, uri, lines);
        }

        // --- Action Flow Views ---
        if (scopeSet.has('activityDiagrams')) {
            result.activityDiagrams = this.extractActivityDiagrams(symbolTable, uri, lines);
        }

        // --- Resolved Types ---
        if (scopeSet.has('resolvedTypes')) {
            result.resolvedTypes = this.extractResolvedTypes(symbolTable, uri);
        }

        // --- Semantic Diagnostics ---
        if (scopeSet.has('diagnostics')) {
            // A standard library document gets no diagnostics.
            result.diagnostics = libraryDocument ? [] : this.extractSemanticDiagnostics(symbolTable, uri);
        }

        // --- Stats ---
        const allSymbols = symbolTable.getSymbolsForUri(uri);
        const resolved = allSymbols.filter(s => s.typeNames.length > 0);
        // Use the real ANTLR parse time (from worker or lazy main-thread),
        // not the model-build time which is much smaller on cache hits.
        const parseTimeMs = this.documentManager.getParseTimeMs(uri);
        const timingBreakdown = this.documentManager.getTimingBreakdown(uri);
        const modelBuildTimeMs = Date.now() - startTime;

        result.stats = {
            totalElements: allSymbols.length,
            resolvedElements: resolved.length,
            unresolvedElements: allSymbols.length - resolved.length,
            parseTimeMs,
            lexTimeMs: timingBreakdown.lexMs,
            parseOnlyTimeMs: timingBreakdown.parseMs,
            modelBuildTimeMs,
            complexity: this.withEscapedHotspotNames(analyseComplexity(allSymbols), this.documentManager.getLanguage(uri).reservedKeywords),
        };

        return result;
    }

    /** `report` with each hotspot's qualified name as KerML `qualifiedName` represents it (8.3.2.1.2), in its document's language. */
    private withEscapedHotspotNames(report: ComplexityReport, reservedKeywords: ReadonlySet<string>): ComplexityReport {
        return {
            ...report,
            hotspots: report.hotspots.map(hotspot => ({
                ...hotspot,
                qualifiedName: hotspot.qualifiedName === null ? null : escapedQualifiedName(hotspot.qualifiedName, reservedKeywords),
            })),
        };
    }

    // -----------------------------------------------------------------------
    // Element Tree Conversion
    // -----------------------------------------------------------------------

    /**
     * Convert the symbol table into a recursive element tree.
     *
     * The symbol table stores a flat list with `parentId` pointers.
     * We rebuild the tree by grouping symbols by parent and recursively
     * attaching children.
     */
    private convertToElementDTOs(
        symbolTable: SymbolTable,
        uri: string,
        lines: string[],
        context: ModelContext,
    ): SysMLElementDTO[] {
        const symbols = symbolTable.getSymbolsForUri(uri);

        // Each declaration's children are the declarations written in it, so two same-named
        // declarations of one namespace each keep their own.
        const childrenOf = new Map<SysMLSymbol, SysMLSymbol[]>();
        const roots: SysMLSymbol[] = [];
        for (const sym of symbols) {
            const owner = symbolTable.getDeclaringOwner(sym);
            if (!owner) {
                roots.push(sym);
                continue;
            }
            const list = childrenOf.get(owner) ?? [];
            list.push(sym);
            childrenOf.set(owner, list);
        }

        // Every element of a document is in its language, so its names escape alike.
        const { reservedKeywords } = this.documentManager.getLanguage(uri);
        return roots.map(s => this.symbolToElementDTO(s, childrenOf, lines, context, reservedKeywords));
    }

    /**
     * Convert a single SysMLSymbol into an SysMLElementDTO, recursively
     * including children.
     */
    private symbolToElementDTO(
        symbol: SysMLSymbol,
        childrenOf: Map<SysMLSymbol, SysMLSymbol[]>,
        lines: string[],
        context: ModelContext,
        reservedKeywords: ReadonlySet<string>,
    ): SysMLElementDTO {
        // Build children recursively from the parent→children index
        const childSymbols = (childrenOf.get(symbol) ?? [])
            // B1: Filter phantom self-referencing package children
            .filter(c => c.symbolId !== symbol.symbolId);
        const children: SysMLElementDTO[] = childSymbols.map(c =>
            this.symbolToElementDTO(c, childrenOf, lines, context, reservedKeywords),
        );

        // Build attributes
        const attributes: Record<string, string | number | boolean> = {};

        if (isFlow(symbol.kind)) {
            if (symbol.typeNames.length > 0) {
                attributes['flowType'] = symbol.typeNames.join(', ');
                // A KerML flow's typing was reported as `partType` before its flow
                // attributes were: kept for the clients reading it there.
                if (symbol.language === 'kerml') attributes['partType'] = attributes['flowType'];
            }
            if (symbol.flowDetails?.itemType) {
                attributes['itemType'] = symbol.flowDetails.itemType;
            }
        } else if (symbol.typeNames.length > 0) {
            const typeLabel = symbol.typeNames.join(', ');
            if (symbol.kind === SysMLElementKind.PortUsage || symbol.kind === SysMLElementKind.PortDef) {
                attributes['portType'] = typeLabel;
            } else {
                attributes['partType'] = typeLabel;
            }
        }

        if (symbol.flowDetails?.source) {
            attributes['flowSource'] = symbol.flowDetails.source;
        }
        if (symbol.flowDetails?.target) {
            attributes['flowTarget'] = symbol.flowDetails.target;
        }
        if (symbol.flowDetails?.isMessage) {
            attributes['isMessage'] = true;
        }

        if (symbol.documentation) {
            attributes['documentation'] = symbol.documentation;
        }

        // An anonymous element (`isAnonymous`): no name; clients show its `displayName`.
        if (isAnonymous(symbol)) {
            attributes['isAnonymous'] = true;
        }

        // Include prefix metadata annotations (#name)
        if (symbol.metadataAnnotations && symbol.metadataAnnotations.length > 0) {
            attributes['metadataAnnotations'] = symbol.metadataAnnotations.join(', ');
        }

        // Include expose targets for view usages/definitions
        if (symbol.exposeTargets && symbol.exposeTargets.length > 0) {
            attributes['exposeTargets'] = symbol.exposeTargets.join(',');
        }

        // Include view filters (e.g., "@ SysML::PartUsage")
        if (symbol.viewFilters && symbol.viewFilters.length > 0) {
            attributes['viewFilters'] = symbol.viewFilters.join(',');
        }

        // Include view rendering reference (e.g., "Views::asElementTable")
        if (symbol.viewRendering) {
            attributes['viewRendering'] = symbol.viewRendering;
        }

        // Prefix keywords are parsed from the element's own declaration.
        const prefix = prefixAttributesOf(symbol);
        if (prefix.direction) {
            attributes['direction'] = prefix.direction;
        }
        if (symbol.isReturn) {
            attributes['isReturn'] = true;
        }
        if (symbol.requirementKind) {
            attributes['requirementKind'] = symbol.requirementKind;
        }
        if (symbol.isNegated) {
            attributes['isNegated'] = true;
        }

        // Multiplicity from the element's own declaration, never a nested element's
        if (symbol.multiplicity) {
            attributes['multiplicity'] = symbol.multiplicity;
        }

        if (prefix.modifier) {
            attributes['modifier'] = prefix.modifier;
        }
        if (prefix.ordered) {
            attributes['ordered'] = true;
        }
        if (prefix.nonunique) {
            attributes['nonunique'] = true;
        }

        // Visibility is parsed from the owning membership's MemberPrefix.
        if (symbol.visibility) {
            attributes['visibility'] = symbol.visibility;
        }

        // The value is parsed from the element's own ValuePart.
        if (symbol.featureValue) {
            attributes['value'] = symbol.featureValue.expression;
            if (symbol.featureValue.isDefault) attributes['isDefault'] = true;
            if (symbol.featureValue.isInitial) attributes['isInitial'] = true;
        }

        // The result expression is parsed from the element's own body.
        if (symbol.resultExpression) {
            attributes['resultExpression'] = symbol.resultExpression;
        }

        // Inline relationships for this element
        const relationships: RelationshipDTO[] = [];

        relationships.push(...this.specializationRelationships(symbol, context), ...this.aliasRelationship(symbol, context));
        const connectorRelationship = this.connectorRelationship(symbol, context);
        if (connectorRelationship) relationships.push(connectorRelationship);
        const flowRelationship = this.flowRelationship(symbol, context);
        if (flowRelationship) relationships.push(flowRelationship);

        return {
            type: getKind(symbol.kind),
            language: symbol.language,
            name: nameFields(symbol).name,
            ...(symbol.shortName !== undefined && { shortName: symbol.shortName }),
            ...declaredNamesOf(symbol),
            // Null for a later same-named member of its namespace, and every member of one (KerML 8.3.2.1.2).
            qualifiedName: symbol.qualifiedName === undefined || !context.isFirstOfItsNameInEveryOwner(symbol)
                ? null : escapedQualifiedName(symbol.qualifiedName, reservedKeywords),
            displayName: displayName(symbol),
            symbolId: symbol.symbolId,
            range: this.rangeToDTO(symbol.range),
            ...(context.declarationsOf(symbol) && { declarations: context.declarationsOf(symbol)!.map(({ uri, range }) => ({ uri, range: this.rangeToDTO(range) })) }),
            children,
            attributes,
            relationships,
        };
    }

    /**
     * The typings, subclassifications, subsettings and redefinitions of the
     * element's own declaration, one per target in written order (SysML v2
     * 8.2.2.6.1, 8.2.2.6.2); for a relationship declared on its own, the one
     * it declares, from its specific to its general.
     */
    private specializationRelationships(symbol: SysMLSymbol, context: ModelContext): RelationshipDTO[] {
        return (symbol.ownedSpecializations ?? []).map(specialization => {
            const { kind, target, notation, specific } = specialization;
            const targetId = context.targetIdOf(specialization);
            // A relationship declared on its own relates its specific, not itself (KerML 8.3.3.1.8).
            const sourceId = specific ? context.specificIdOf(specialization) : symbol.symbolId;
            // Decided by the resolved target alone: `~P` and `P::'~P'` both type by the conjugate (SysML 8.3.12.3).
            const portDefinitionId = kind === 'typing' ? context.portDefinitionIdOf(specialization) : undefined;
            return {
                type: kind,
                language: specializationLanguage(specialization),
                // An anonymous succession is named by its ends, as it is shown (`a1→a2`).
                source: specific ? specific.target
                    : nameText(symbol) || (symbol.kind === SysMLElementKind.SuccessionAsUsage ? displayName(symbol) : ''),
                ...(sourceId !== undefined ? { sourceId } : {}),
                target,
                ...(targetId !== undefined ? { targetId } : {}),
                // Only a `~P` that resolves to the conjugate of a port definition (SysML 8.3.12.3); `~X` on any other element is not one.
                ...(portDefinitionId !== undefined ? { isConjugatedPort: true } : {}),
                ...(portDefinitionId !== undefined ? { portDefinitionId } : {}),
                ...(notation ? { notation } : {}),
            };
        });
    }

    /** The relationship from an alias to the element it is for (KerML 7.2.5.2); none for any other element. */
    private aliasRelationship(symbol: SysMLSymbol, context: ModelContext): RelationshipDTO[] {
        const alias = symbol.aliasTarget;
        if (!alias) return [];
        const targetId = context.aliasedIdOf(symbol);
        return [{
            type: 'alias',
            language: 'kerml',
            source: nameText(symbol),
            sourceId: symbol.symbolId,
            target: writtenQualifiedName(alias),
            ...(targetId !== undefined && { targetId }),
        }];
    }

    /**
     * What a document's model reads from the element registry: the element a
     * parsed specialization's target resolves to (`NamespaceResolver.resolveTarget`),
     * and the declarations of a package declared more than once. For a standard
     * library document, a specialization's target is the one the release resolved.
     */
    private modelContext(symbolTable: SymbolTable, libraryDocument?: StandardLibraryDocument): ModelContext {
        const registry = symbolTable.getElementRegistry();
        const indexes = symbolTable.getIndexes();
        const resolver = symbolTable.getResolver();
        // By element ID, for this model only: each owner is looked at once, however many members it has.
        const firstOfItsName = new Map<string, boolean>();
        // Walks up the owners without recursion, and stops at an owner seen before.
        const isFirstOfItsName = (element: RegistryElement): boolean => {
            const chain: RegistryElement[] = [];
            const seen = new Set<string>();
            let known: boolean | undefined;
            for (let e: RegistryElement | undefined = element; e && !seen.has(e.symbolId); e = e.ownerId === undefined ? undefined : registry.getElement(e.ownerId)) {
                known = firstOfItsName.get(e.symbolId);
                if (known !== undefined) break;
                seen.add(e.symbolId);
                chain.push(e);
            }
            let first = known ?? true;
            for (const e of chain.reverse()) {
                first = first && !registry.hasEarlierSameNamedMember(e);
                firstOfItsName.set(e.symbolId, first);
            }
            return first;
        };
        const targetIdOf = (specialization: OwnedSpecialization): string | undefined => {
            const libraryTargetId = libraryDocument?.relationships.get(specialization)?.targetId;
            if (libraryTargetId !== undefined) return libraryTargetId;
            const relationship = registry.relationshipOf(specialization);
            return relationship && resolver.resolveTarget(relationship, indexes).targetId;
        };
        return {
            targetIdOf,
            aliasedIdOf: alias => resolver.aliasedElementOf(alias, indexes).symbol?.symbolId,
            portDefinitionIdOf: specialization => {
                const targetId = targetIdOf(specialization);
                const conjugate = targetId === undefined ? undefined : registry.getElement(targetId);
                return conjugate?.kind === SysMLElementKind.ConjugatedPortDef ? conjugate.ownerId : undefined;
            },
            specificIdOf: specialization => {
                const librarySpecificId = libraryDocument?.relationships.get(specialization)?.specificId;
                if (librarySpecificId !== undefined) return librarySpecificId;
                const relationship = registry.relationshipOf(specialization);
                return relationship && resolver.resolveSpecific(relationship, indexes).targetId;
            },
            shorthandEndIdsOf: symbol => symbolTable.shorthandEndIdsOf(symbol),
            subjectIdOf: symbol => symbolTable.satisfyingFeatureIdOf(symbol),
            satisfiedRequirementIdOf: symbol => symbolTable.satisfiedRequirementIdOf(symbol),
            annotatedElementIdsOf: symbol => symbolTable.annotatedElementIdsOf(symbol),
            symbolById: symbolId => symbolTable.getSymbolById(symbolId),
            verifiedRequirementIdOf: symbol => symbolTable.verifiedRequirementIdOf(symbol),
            inheritedSubjectOf: symbol => symbolTable.inheritedSubjectOf(symbol),
            declarationsOf: symbol => {
                const declarations = registry.elementOf(symbol)?.declarations;
                return declarations && declarations.length > 1 ? declarations : undefined;
            },
            isFirstOfItsNameInEveryOwner: symbol => {
                const element = registry.elementOf(symbol);
                return element === undefined || isFirstOfItsName(element);
            },
            pathOf: (symbol, path) => {
                if (!path || path.length === 0) return undefined;
                const hops = resolver.resolveChainPath(symbol, path, indexes);
                return path.map(({ text, range }, index): ReferencePathHopDTO => {
                    const { resolved, targetId, ambiguous } = hops[index] ?? { resolved: false, ambiguous: false };
                    return {
                        text,
                        range: this.rangeToDTO(range),
                        status: resolved ? 'resolved' : ambiguous ? 'ambiguous' : 'unresolved',
                        ...(resolved && targetId !== undefined ? { targetId } : {}),
                    };
                });
            },
        };
    }

    /**
     * A KerML connector's, binding connector's or succession's, or a SysML
     * binding's or succession usage's, relationship between its two ends, as written
     * (KerML 8.2.5.5, SysML 8.2.2.13.2, 8.3.13.6).
     * None for one with another number of ends: a relationship has one source and one target.
     */
    private connectorRelationship(symbol: SysMLSymbol, context: ModelContext): RelationshipDTO | undefined {
        const type = symbol.kind === KerMLElementKind.Connector ? 'connection'
            : symbol.kind === KerMLElementKind.BindingConnector || symbol.kind === SysMLElementKind.BindingConnectorAsUsage ? 'binding'
                : symbol.kind === KerMLElementKind.Succession || symbol.kind === SysMLElementKind.SuccessionAsUsage ? 'succession'
                    : undefined;
        if (!type || symbol.ends?.length !== 2) return undefined;
        const endIds = context.shorthandEndIdsOf(symbol);
        return {
            type,
            language: symbol.language,
            source: symbol.ends[0],
            target: symbol.ends[1],
            ...(type === 'connection' ? { name: symbol.name } : {}),
            symbolId: symbol.symbolId,
            ...(endIds?.sourceId !== undefined ? { sourceId: endIds.sourceId } : {}),
            ...(endIds?.targetId !== undefined ? { targetId: endIds.targetId } : {}),
            ...this.endPathsOf(symbol, context),
        };
    }

    /**
     * The feature chains of the two ends of a connector or connector usage, hop by hop
     * (`RelationshipDTO.sourcePath`, `targetPath`), where both are written as end members.
     */
    private endPathsOf(symbol: SysMLSymbol, context: ModelContext): Pick<RelationshipDTO, 'sourcePath' | 'targetPath'> {
        if (symbol.endPaths?.length !== 2) return {};
        return this.pathFields(symbol, symbol.endPaths[0], symbol.endPaths[1], context);
    }

    /**
     * The end paths of a connection usage (`endPathsOf`) for the ends its text gives
     * (`extractConnectionEndpoints`), only where those are the ends parsed: a path never stands for another end.
     */
    private scannedEndPathsOf(symbol: SysMLSymbol, scanned: string[], context: ModelContext): Pick<RelationshipDTO, 'sourcePath' | 'targetPath'> {
        return symbol.ends?.length === 2 && scanned[0] === symbol.ends[0] && scanned[1] === symbol.ends[1]
            ? this.endPathsOf(symbol, context) : {};
    }

    /** `sourcePath` and `targetPath` for the chains `source` and `target` written in `symbol`'s declaration, each where written. */
    private pathFields(symbol: SysMLSymbol, source: WrittenReferenceChain | undefined, target: WrittenReferenceChain | undefined, context: ModelContext): Pick<RelationshipDTO, 'sourcePath' | 'targetPath'> {
        const sourcePath = context.pathOf(symbol, source);
        const targetPath = context.pathOf(symbol, target);
        return { ...(sourcePath ? { sourcePath } : {}), ...(targetPath ? { targetPath } : {}) };
    }

    /**
     * The flows of the succession flows among an action's children, `succession flow from a to b;` (SysML 8.3.16.4).
     * Their ends are given by their head names: for a parameter of an action, that action. The successions themselves are
     * the owner's control flows.
     */
    private successionFlowUsageFlows(children: SysMLSymbol[]): { from: string; to: string }[] {
        const flows: { from: string; to: string }[] = [];
        for (const child of children) {
            if (child.kind === SysMLElementKind.SuccessionFlowUsage && child.flowDetails?.source && child.flowDetails.target) {
                const details = child.flowDetails;
                const from = child.flowEndHeads?.source ?? details.source;
                const to = child.flowEndHeads?.target ?? details.target;
                if (from !== undefined && to !== undefined) flows.push({ from, to });
            }
        }
        return flows;
    }

    /**
     * An end of a succession of `owner`, as a node of its action flow view. Only an action is a node (SysML 7.17.1,
     * 7.17.4). A feature chain ends at the action it reaches, or, for any other feature, such as a port, at the action
     * it starts with, if that is one (SysML 7.6.1, 8.2.2.13.3). An end that names an alias is its element (SysML 7.5.2).
     */
    private flowEnd(symbolTable: SymbolTable, owner: SysMLSymbol, end: { name?: string; chain?: ReferenceChain; declared?: SysMLSymbol }): FlowEnd {
        const { declared, chain } = end;
        if (declared) return { name: nameText(declared) || declared.nodeName, element: declared, member: declared, isNode: isActionStep(declared.kind) };
        const member = symbolTable.memberAtEnd(owner, chain);
        const reached = symbolTable.actionAtEnd(owner, chain);
        if (reached) {
            // Reaching an action inside another action is reaching that one; inside a part, it is a step by itself.
            return { name: nameText(reached), element: reached, member: member && isActionStep(member.kind) ? member : reached, isNode: true };
        }
        const isChain = (chain?.length ?? 0) > 1;
        // An inherited step is a node too (SysML 7.17.2). The initial and final snapshots every action inherits are nodes
        // by their names.
        const own = member && (member.parentId === owner.symbolId || isActionStep(member.kind)) ? member : undefined;
        const isWrittenAsNamed = own !== undefined && end.name !== undefined && memberNamesOf(own).includes(end.name);
        const name = own && (isChain || !isWrittenAsNamed) ? nameText(own) : end.name;
        return { name, element: own, member: own, isNode: name !== undefined && (!member || isActionStep(member.kind)) };
    }

    /**
     * The action of this diagram that `perform a;` names (SysML 7.17.2): `a` is its node, and a second node with the same
     * name would make a flow to it ambiguous. A perform action with successions of its own keeps its node.
     */
    private performedNode({ symbolTable, children }: ActionSteps, node: SysMLSymbol): SysMLSymbol | undefined {
        const performedId = node.controlFlows?.length ? undefined : symbolTable.performedActionIdOf(node);
        return performedId === undefined ? undefined : children.find(c => c.symbolId === performedId && isDiagramNodeKind(c.kind));
    }

    /** An end of a succession among `steps`: the usage `declared` next to it, else what its name or chain refers to. */
    private stepEnd(steps: ActionSteps, name: string | undefined, chain: ReferenceChain | undefined, declared?: SysMLSymbol): FlowEnd {
        return this.flowEnd(steps.symbolTable, steps.owner, {
            name, chain: chain ?? (name === undefined ? undefined : [{ global: false, names: [name] }]),
            declared: declared && (this.performedNode(steps, declared) ?? declared),
        });
    }

    /** Every succession among the steps of an action (SysML 7.13.5, 7.17.4, 7.17.5), also one that is no flow. */
    private stepSuccessions(steps: ActionSteps): StepSuccession[] {
        return steps.children.flatMap(child => {
            if (child.kind !== SysMLElementKind.SuccessionAsUsage || !steps.symbolTable.isStepOfOwner(child)) return [];
            const shorthand = steps.symbolTable.shorthandEndsOf(child);
            const [source, target] = child.endHeads ?? child.ends ?? [];
            const [sourceChain, targetChain] = child.endChains ?? [];
            if (!shorthand && (source === undefined || target === undefined)) return [];
            return [{
                from: this.stepEnd(steps, source, shorthand?.sourceChain ?? sourceChain, shorthand?.source),
                to: this.stepEnd(steps, target, shorthand?.targetChain ?? targetChain, shorthand?.target),
            }];
        });
    }

    /** The succession flows among the steps of an action, which are successions too (SysML 8.3.16.4). */
    private stepSuccessionFlows(steps: ActionSteps): StepSuccession[] {
        return this.successionFlowUsageFlows(steps.children)
            .map(({ from, to }) => ({ from: this.stepEnd(steps, from, undefined), to: this.stepEnd(steps, to, undefined) }));
    }

    /**
     * The flows of an action's action flow view from `start` and to `done`, which every action inherits (SysML 7.17.4):
     * to each node of a drawn succession that no succession reaches, and from each that none leaves. All successions
     * count, also one with an end that is no node, and the `inherited` ones: a node counts as the ones it redefines
     * (SysML 7.6.1, 7.17.2). An inherited one from start or to done is no reason to leave that flow out. A terminate
     * action that ends its owner leads nowhere (SysML 7.17.10).
     */
    private startAndDoneFlows(symbolTable: SymbolTable, successions: StepSuccession[], inherited: StepSuccession[], children: SysMLSymbol[]): StepSuccession[] {
        // `start` and `done` name the initial and final nodes, unless the owner declares an action of that
        // name: then it is that action, which gets its own start or done flow like any other.
        const isSnapshot = (end: FlowEnd, name: string): boolean => end.name === name && !end.member;
        const reached = new Set([...successions, ...inherited.filter(({ from }) => !isSnapshot(from, 'start'))].map(({ to }) => endKey(to)));
        const left = new Set([...successions, ...inherited.filter(({ to }) => !isSnapshot(to, 'done'))].map(({ from }) => endKey(from)));
        const isIn = (keys: Set<string>, end: FlowEnd): boolean => keys.has(endKey(end))
            || (end.member !== undefined && inherited.length > 0 && symbolTable.redefinitionIdsOf(end.member).some(id => keys.has(`#${id}`)));
        const drawn = successions.filter(({ from, to }) => from.isNode && to.isNode);
        // A node inside another action is a step of that one.
        const step = (end: FlowEnd): FlowEnd => end.member && end.member !== end.element ? { ...end, name: nameText(end.member), element: end.member } : end;
        // A named merge node that nothing leaves leads to done, also when nothing reaches it (SysML 7.17.3).
        const merges = children.filter(child => child.kind === SysMLElementKind.MergeNode && !isAnonymous(child))
            .map((child): FlowEnd => ({ name: nameText(child), element: child, member: child, isNode: true }));
        const entries = drawn.map(({ from }) => step(from))
            .filter(end => !isSnapshot(end, 'start') && !isIn(reached, end));
        const exits = [...merges, ...drawn.map(({ to }) => step(to))]
            .filter(end => !isSnapshot(end, 'done') && !isIn(left, end) && !end.element?.terminatesOwner);
        return [
            ...entries.map(to => ({ from: { name: 'start', isNode: true }, to })),
            ...exits.map(from => ({ from, to: { name: 'done', isNode: true } })),
        ];
    }

    private flowRelationship(symbol: SysMLSymbol, context: ModelContext): RelationshipDTO | undefined {
        const details = symbol.flowDetails;
        if (!isFlow(symbol.kind) || !details?.source || !details.target) return undefined;
        if (symbol.kind === SysMLElementKind.SuccessionFlowUsage || symbol.kind === KerMLElementKind.SuccessionFlow) {
            return {
                type: 'succession',
                language: symbol.language,
                source: details.source,
                target: details.target,
                symbolId: symbol.symbolId,
                ...this.pathFields(symbol, symbol.flowEndPaths?.source, symbol.flowEndPaths?.target, context),
            };
        }
        return {
            type: 'flow',
            language: symbol.language,
            source: details.source,
            target: details.target,
            name: details.itemType ?? symbol.name,
            symbolId: symbol.symbolId,
            ...this.pathFields(symbol, symbol.flowEndPaths?.source, symbol.flowEndPaths?.target, context),
        };
    }

    // -----------------------------------------------------------------------
    // Relationship Extraction
    // -----------------------------------------------------------------------

    /**
     * Extract a flat list of relationships from the symbol table.
     * Includes typing, specialization, connections, and more.
     */
    private extractRelationships(
        symbolTable: SymbolTable,
        uri: string,
        lines: string[],
        context: ModelContext,
    ): RelationshipDTO[] {
        const symbols = symbolTable.getSymbolsForUri(uri);
        const symbolsById = new Map(symbols.map(s => [s.symbolId, s] as const));
        // The first subject usage of each owner: the subject of a verification case (SysML 7.24.2).
        const subjectByOwner = new Map<string, SysMLSymbol>();
        for (const s of symbols) {
            if (s.kind === SysMLElementKind.SubjectUsage && s.parentId && !subjectByOwner.has(s.parentId)) subjectByOwner.set(s.parentId, s);
        }
        const relationships: RelationshipDTO[] = [];

        for (const symbol of symbols) {
            // Skip packages and imports for relationship extraction —
            // their text spans child elements and causes false matches
            if (symbol.kind === KerMLElementKind.Package ||
                symbol.kind === KerMLElementKind.Import ||
                symbol.kind === KerMLElementKind.Comment ||
                symbol.kind === KerMLElementKind.Doc) {
                continue;
            }

            relationships.push(...this.specializationRelationships(symbol, context), ...this.aliasRelationship(symbol, context));

            // Connection usages create connection relationships
            if (symbol.kind === SysMLElementKind.ConnectionUsage) {
                const connectionTargets = this.extractConnectionEndpoints(symbol, lines);
                if (connectionTargets.length === 2) {
                    relationships.push({
                        type: 'connection',
                        language: symbol.language,
                        source: connectionTargets[0],
                        target: connectionTargets[1],
                        name: symbol.name,
                        symbolId: symbol.symbolId,
                        ...this.scannedEndPathsOf(symbol, connectionTargets, context),
                    });
                }
            }

            const connectorRelationship = this.connectorRelationship(symbol, context);
            if (connectorRelationship) relationships.push(connectorRelationship);

            // Flows retain their parsed endpoints and payload type even when
            // the payload type has no declaration in the workspace.
            const flowRelationship = this.flowRelationship(symbol, context);
            if (flowRelationship) relationships.push(flowRelationship);

            // Transition endpoints come directly from the grammar's `first`
            // source and `then` target references.
            if (symbol.kind === SysMLElementKind.TransitionUsage &&
                symbol.source && symbol.target) {
                relationships.push({
                    type: 'transition',
                    language: symbol.language,
                    source: symbol.source,
                    target: symbol.target,
                    name: symbol.transitionTrigger,
                    symbolId: symbol.symbolId,
                });
            }

            // Allocation usages create allocation relationships
            if (symbol.kind === SysMLElementKind.AllocationUsage) {
                const allocTargets = this.extractConnectionEndpoints(symbol, lines);
                if (allocTargets.length === 2) {
                    relationships.push({
                        type: 'allocation',
                        language: symbol.language,
                        source: allocTargets[0],
                        target: allocTargets[1],
                        name: symbol.name,
                        symbolId: symbol.symbolId,
                    });
                }
            }

            // A satisfy requirement usage (SysML 7.21.4): its requirement, from its
            // parse tree; its source, the `by` subject, else the usage's owner.
            const satisfy = this.satisfyRelationship(symbol, symbolsById, context);
            if (satisfy) relationships.push(satisfy);

            // A metadata usage annotates the elements of its `about` list, else its owner (SysML 7.27.2).
            relationships.push(...this.annotationRelationships(symbol, context));

            // A verify requirement usage (SysML 7.24.2): its requirement, from its parse tree.
            const verify = this.verifyRelationship(symbol, symbolsById, context);
            if (verify) relationships.push(verify);

            // The subject binding of an objective and of a verify usage (SysML 7.24.2).
            const binding = this.verificationSubjectBinding(symbol, symbolsById, subjectByOwner, context);
            if (binding) relationships.push(binding);
        }

        return relationships;
    }

    // -----------------------------------------------------------------------
    // Sequence Diagram Extraction
    // -----------------------------------------------------------------------

    /**
     * Extract sequence diagram data from the symbol table.
     *
     * Sequence diagrams are built from:
     * 1. Action definitions/usages with explicit send/accept message patterns
     * 2. Synthesised from action definitions that have first/then/done flows
     *    (flow-to-sequence synthesis — matches ANTLR behaviour)
     */
    private extractSequenceDiagrams(
        symbolTable: SymbolTable,
        uri: string,
        lines: string[],
    ): SequenceDiagramDTO[] {
        const symbols = symbolTable.getSymbolsForUri(uri);
        const diagrams: SequenceDiagramDTO[] = [];
        const seen = new Set<string>();

        for (const symbol of symbols) {
            if (symbol.kind !== SysMLElementKind.ActionDef &&
                symbol.kind !== SysMLElementKind.ActionUsage) {
                continue;
            }

            const children = this.getChildSymbols(symbol, symbolTable);
            const participants: ParticipantDTO[] = [];
            const messages: MessageDTO[] = [];

            // Parts/items inside an action are participants
            for (const child of children) {
                if (child.kind === SysMLElementKind.PartUsage ||
                    child.kind === SysMLElementKind.ItemUsage) {
                    participants.push({
                        ...nameFields(child),
                        type: child.typeNames.join(', ') || getKind(child.kind),
                        range: this.rangeToDTO(child.range),
                    });
                }
            }

            // ── D4: Extract send/accept messages from full body text ──
            const fullText = this.getFullElementText(symbol, lines);
            let occurrence = 1;

            // Broader send patterns: send <signal> via|to <target>
            for (const { afterPos } of findWordPositionsCI(fullText, 'send')) {
                const sigStart = skipWS(fullText, afterPos);
                const [signal, afterSig] = readIdent(fullText, sigStart, true);
                if (!signal) continue;
                const kwStart = skipWS(fullText, afterSig);
                const [kw, afterKw] = readIdent(fullText, kwStart);
                if (kw !== 'via' && kw !== 'to') continue;
                const tgtStart = skipWS(fullText, afterKw);
                const [target] = readIdent(fullText, tgtStart, true);
                if (!target) continue;
                messages.push({
                    name: `send_${occurrence}`,
                    from: nameText(symbol),
                    to: target,
                    payload: signal,
                    occurrence: occurrence++,
                    range: this.rangeToDTO(symbol.range),
                });
            }

            // Broader accept patterns: accept <signal> via|from <source>
            for (const { afterPos } of findWordPositionsCI(fullText, 'accept')) {
                const sigStart = skipWS(fullText, afterPos);
                const [signal, afterSig] = readIdent(fullText, sigStart, true);
                if (!signal) continue;
                const kwStart = skipWS(fullText, afterSig);
                const [kw, afterKw] = readIdent(fullText, kwStart);
                if (kw !== 'via' && kw !== 'from') continue;
                const srcStart = skipWS(fullText, afterKw);
                const [source] = readIdent(fullText, srcStart, true);
                if (!source) continue;
                messages.push({
                    name: `accept_${occurrence}`,
                    from: source,
                    to: nameText(symbol),
                    payload: signal,
                    occurrence: occurrence++,
                    range: this.rangeToDTO(symbol.range),
                });
            }

            // Also check child action usages for send/accept in their text
            for (const child of children) {
                if (child.kind === SysMLElementKind.ActionUsage) {
                    const childText = this.getFullElementText(child, lines);
                    for (const { afterPos } of findWordPositionsCI(childText, 'send')) {
                        const sigStart = skipWS(childText, afterPos);
                        const [signal, afterSig] = readIdent(childText, sigStart, true);
                        if (!signal) continue;
                        const kwStart = skipWS(childText, afterSig);
                        const [kw, afterKw] = readIdent(childText, kwStart);
                        if (kw !== 'via' && kw !== 'to') continue;
                        const tgtStart = skipWS(childText, afterKw);
                        const [target] = readIdent(childText, tgtStart, true);
                        if (!target) continue;
                        messages.push({
                            ...nameFields(child),
                            from: target ?? nameText(symbol),
                            to: signal ?? '',
                            payload: signal ?? '',
                            occurrence: occurrence++,
                            range: this.rangeToDTO(child.range),
                        });
                    }
                    for (const { afterPos } of findWordPositionsCI(childText, 'accept')) {
                        const sigStart = skipWS(childText, afterPos);
                        const [signal, afterSig] = readIdent(childText, sigStart, true);
                        if (!signal) continue;
                        const kwStart = skipWS(childText, afterSig);
                        const [kw, afterKw] = readIdent(childText, kwStart);
                        if (kw !== 'via' && kw !== 'from') continue;
                        const srcStart = skipWS(childText, afterKw);
                        const [source] = readIdent(childText, srcStart, true);
                        if (!source) continue;
                        messages.push({
                            ...nameFields(child),
                            from: source ?? '',
                            to: nameText(symbol),
                            payload: signal ?? '',
                            occurrence: occurrence++,
                            range: this.rangeToDTO(child.range),
                        });
                    }
                }
            }

            // Only include as explicit sequence diagram if it has participants or messages
            if (participants.length > 0 || messages.length > 0) {
                diagrams.push({
                    ...nameFields(symbol),
                    participants,
                    messages,
                    range: this.rangeToDTO(symbol.range),
                });
                // Only mark as fully handled if it has real messages;
                // items-only diagrams (0 messages) can be enriched by D3 synthesis
                if (messages.length > 0) {
                    seen.add(symbol.symbolId);
                }
            }
        }

        // ── D3: Flow-to-sequence synthesis ──
        // For action defs with first/then flows, synthesise a sequence diagram
        // using action children as participants and flow edges as messages.
        for (const symbol of symbols) {
            if (seen.has(symbol.symbolId)) continue;
            if (symbol.kind !== SysMLElementKind.ActionDef &&
                symbol.kind !== SysMLElementKind.ActionUsage) {
                continue;
            }

            const children = this.getChildSymbols(symbol, symbolTable);
            const hasChildActions = children.some(c =>
                c.kind === SysMLElementKind.ActionUsage || c.kind === SysMLElementKind.ActionDef,
            );
            if (!hasChildActions) continue;

            // Extract flows to check if this action has succession patterns
            const flows = this.extractSuccessions(symbol, lines);
            if (flows.length === 0) continue;

            // Build participants from child actions (excluding synthetic nodes)
            const participants: ParticipantDTO[] = children
                .filter(c => c.kind === SysMLElementKind.ActionUsage || c.kind === SysMLElementKind.ActionDef)
                .map(c => ({
                    ...nameFields(c),
                    type: c.typeNames.join(', ') || 'action',
                    range: this.rangeToDTO(c.range),
                }));

            // Build messages from flow edges (skip synthetic start/done)
            const messages: MessageDTO[] = [];
            let occ = 1;
            for (const flow of flows) {
                if (flow.from === 'start' || flow.to === 'done') continue;
                // Use the guard as the message label if present,
                // otherwise use the target action name (more meaningful
                // on a sequence diagram than a generic "flow_N" label).
                const label = flow.guard ?? flow.to;
                messages.push({
                    name: label,
                    from: flow.from,
                    to: flow.to,
                    payload: flow.guard ?? '',
                    occurrence: occ++,
                    range: flow.range,
                });
            }

            if (participants.length > 0 || messages.length > 0) {
                // Remove any items-only entry from the first pass for this symbol
                const existingIdx = diagrams.findIndex(d => d.name === symbol.name && d.shortName === symbol.shortName);
                if (existingIdx >= 0) {
                    diagrams.splice(existingIdx, 1);
                }
                diagrams.push({
                    ...nameFields(symbol),
                    participants,
                    messages,
                    range: this.rangeToDTO(symbol.range),
                });
            }
        }

        // ── D5: flow/message statements inside part/item/interface containers ──
        // Both `Message` and `FlowUsage` declare flow usages (SysML 8.2.2.16).
        // Project each owned flow symbol once, with the container's parts/items as participants.
        const containerKinds = new Set<SysMLElementKind | KerMLElementKind>([
            SysMLElementKind.PartDef,
            SysMLElementKind.PartUsage,
            SysMLElementKind.ItemDef,
            SysMLElementKind.ItemUsage,
            SysMLElementKind.InterfaceDef,
            SysMLElementKind.InterfaceUsage,
            SysMLElementKind.ConnectionDef,
            SysMLElementKind.ConnectionUsage,
            SysMLElementKind.OccurrenceDef,
            SysMLElementKind.OccurrenceUsage,
        ]);

        // Strip dotted/qualified suffix so message endpoints like
        // `producer.publish_source_event` reduce to `producer` (matches the
        // root participant name).
        const rootName = (qualified: string): string => {
            if (!qualified) return qualified;
            const dotIdx = qualified.indexOf('.');
            const head = dotIdx >= 0 ? qualified.substring(0, dotIdx) : qualified;
            const ccIdx = head.lastIndexOf('::');
            return ccIdx >= 0 ? head.substring(ccIdx + 2) : head;
        };

        for (const symbol of symbols) {
            if (seen.has(symbol.symbolId)) continue;
            if (!containerKinds.has(symbol.kind)) continue;

            const children = this.getChildSymbols(symbol, symbolTable);

            // Flow usages are available as parse-tree-derived symbols, so
            // their payload feature names do not need to be reparsed here.
            const parsedMessages: MessageDTO[] = [];
            let occ = 1;
            for (const child of children) {
                if (child.kind !== SysMLElementKind.FlowUsage) continue;
                const details = child.flowDetails;
                if (!details?.source || !details.target) continue;
                parsedMessages.push({
                    ...(isAnonymous(child) && details.itemType ? { name: details.itemType } : nameFields(child)),
                    from: rootName(details.source),
                    to: rootName(details.target),
                    // Without a payload, its name as before: never its short name, reported as `shortName`.
                    payload: details.itemType ?? (details.payloadDeclared ? '' : child.name),
                    occurrence: occ++,
                    range: this.rangeToDTO(child.range),
                });
            }

            if (parsedMessages.length === 0) continue;

            // Build participants from part/item children. Also synthesise any
            // participants referenced by messages that aren't declared as
            // children (e.g., `consumer` in a sibling block) so arrows still
            // render.
            const participants: ParticipantDTO[] = [];
            for (const child of children) {
                if (child.kind === SysMLElementKind.PartUsage ||
                    child.kind === SysMLElementKind.ItemUsage ||
                    child.kind === SysMLElementKind.PartDef ||
                    child.kind === SysMLElementKind.ItemDef ||
                    child.kind === SysMLElementKind.RefUsage) {
                    if (!participants.find(p => p.name === child.name && p.shortName === child.shortName)) {
                        participants.push({
                            ...nameFields(child),
                            type: child.typeNames.join(', ') || getKind(child.kind),
                            range: this.rangeToDTO(child.range),
                        });
                    }
                }
            }
            for (const msg of parsedMessages) {
                for (const endpoint of [msg.from, msg.to]) {
                    if (endpoint && !participants.find(p => p.name === endpoint || p.shortName === endpoint)) {
                        participants.push({
                            name: endpoint,
                            type: 'participant',
                            range: this.rangeToDTO(symbol.range),
                        });
                    }
                }
            }

            // Replace any earlier items-only diagram for this symbol.
            const existingIdx = diagrams.findIndex(d => d.name === symbol.name && d.shortName === symbol.shortName);
            if (existingIdx >= 0) {
                diagrams.splice(existingIdx, 1);
            }
            diagrams.push({
                ...nameFields(symbol),
                participants,
                messages: parsedMessages,
                range: this.rangeToDTO(symbol.range),
            });
            seen.add(symbol.symbolId);
        }

        return diagrams;
    }

    // -----------------------------------------------------------------------
    // Action Flow View Extraction
    // -----------------------------------------------------------------------

    /**
     * Extract action flow view data from action definitions and usages.
     *
     * D2: Now also includes ActionUsage elements that have child actions
     * (not just ActionDef), to capture perform actions and inline actions.
     */
    private extractActivityDiagrams(
        symbolTable: SymbolTable,
        uri: string,
        lines: string[],
    ): ActivityDiagramDTO[] {
        const symbols = symbolTable.getSymbolsForUri(uri);
        const diagrams: ActivityDiagramDTO[] = [];

        for (const symbol of symbols) {
            // D2: Include ActionDef and action usages, perform actions among them, with child actions
            if (!isDiagramNodeKind(symbol.kind) || isControlNode(symbol.kind)) {
                continue;
            }

            const children = this.getChildSymbols(symbol, symbolTable);
            const hasChildActions = children.some(c => isDiagramNodeKind(c.kind)) || symbol.controlFlows !== undefined;

            // For action usages, only include if they have child actions
            // (simple leaf actions like `action mount;` are not diagrams)
            if (symbol.kind !== SysMLElementKind.ActionDef && !hasChildActions) {
                continue;
            }
            // A perform action gets a diagram only with successions in its body (SysML 7.17.2); its child
            // actions alone do not make one. Action usages keep the child-action rule above.
            if (symbol.kind === SysMLElementKind.PerformActionUsage && !symbol.controlFlows?.length) {
                continue;
            }

            const actions: ActivityActionDTO[] = [];
            const decisions: DecisionNodeDTO[] = [];
            const flows: ControlFlowDTO[] = [];
            const states: ActivityStateDTO[] = [];

            const steps: ActionSteps = { symbolTable, owner: symbol, children };
            const endOf = (name: string | undefined, chain: ReferenceChain | undefined, declared?: SysMLSymbol) => this.stepEnd(steps, name, chain, declared);
            const controlFlows = (symbol.controlFlows ?? []).map(flow => {
                const ends = symbolTable.flowEndsOf(flow);
                return { flow, from: endOf(flow.source, flow.sourceChain, ends.source), to: endOf(flow.target, flow.targetChain, ends.target) };
            });

            // Decision nodes: only a parsed decision node has branches (a plain action is
            // not a decision, whatever words its text holds).
            const addDecision = (node: SysMLSymbol): void => {
                decisions.push({
                    ...nodeNameFields(node),
                    condition: '',
                    branches: controlFlows.filter(({ from }) => from.element === node).map(({ flow, to }) => this.decisionBranch(flow, to.name)),
                    range: this.rangeToDTO(node.range),
                });
            };

            for (const child of children) {
                const childText = this.getElementText(child, lines);

                const controlType = CONTROL_NODE_TYPE.get(child.kind);
                if (this.performedNode(steps, child)) continue;
                if (isDiagramNodeKind(child.kind)) {
                    // The node type is the element kind: fork, join, merge and decision nodes are their own
                    // kinds (SysML 7.17.3), and any other action is an action, whatever words its text holds.
                    const actionType = controlType ?? 'action';

                    const subActions = this.getChildSymbols(child, symbolTable)
                        .filter(c => isDiagramNodeKind(c.kind))
                        .map(c => this.symbolToActionDTO(c, symbolTable, lines));

                    actions.push({
                        ...nodeNameFields(child),
                        type: actionType,
                        kind: actionType,
                        isDefinition: child.kind === SysMLElementKind.ActionDef,
                        range: this.rangeToDTO(child.range),
                        parent: nameText(symbol),
                        parentId: child.parentId,
                        symbolId: child.symbolId,
                        // As before: each sub-action's name, else its short name; `subActions` has both.
                        children: subActions.map(a => a.name || a.shortName || ''),
                        subActions: subActions.length > 0 ? subActions : undefined,
                    });

                    if (controlType === 'decision') addDecision(child);
                }

                if (child.kind === SysMLElementKind.StateUsage ||
                    child.kind === SysMLElementKind.StateDef) {
                    const stateType = childText.toLowerCase().includes('initial')
                        ? 'initial'
                        : childText.toLowerCase().includes('final')
                            ? 'final'
                            : 'intermediate';
                    states.push({
                        ...nameFields(child),
                        type: stateType,
                        range: this.rangeToDTO(child.range),
                    });
                }
            }

            // The flows are the successions between two nodes, whatever notation they are written in: `flowEnd` tells what an
            // end is. Nodes are told apart by `symbolId`. An action a succession reaches that is not listed above
            // becomes a node of its own, added once.
            const reachedNodes = new Map<string, SysMLSymbol>();
            const keys = new Set<string>();
            const addFlow = ({ from, to, guard, always }: { from: FlowEnd; to: FlowEnd; guard?: string; always?: boolean }): void => {
                if (!from.isNode || !to.isNode || from.name === undefined || to.name === undefined) return;
                const key = `${endKey(from)}/${from.name}>${endKey(to)}/${to.name}`;
                // Each control flow is a succession of its own, also next to a guarded one between the same nodes.
                if (!always && keys.has(key)) return;
                keys.add(key);
                for (const { element } of [from, to]) if (element) reachedNodes.set(element.symbolId, element);
                flows.push({
                    from: from.name,
                    to: to.name,
                    ...(from.element ? { fromId: from.element.symbolId } : {}),
                    ...(to.element ? { toId: to.element.symbolId } : {}),
                    range: this.rangeToDTO(symbol.range),
                    ...(guard ? { guard } : {}),
                });
            };
            for (const { flow, from, to } of controlFlows) addFlow({ from, to, guard: flow.guard, always: true });
            const successionFlows = this.stepSuccessionFlows(steps);
            successionFlows.forEach(addFlow);
            const inherited = controlFlows.length + successionFlows.length === 0 ? [] : symbolTable.inheritedTypesOf(symbol).flatMap(type => {
                const inheritedSteps: ActionSteps = { symbolTable, owner: type, children: this.getChildSymbols(type, symbolTable) };
                return [...this.stepSuccessions(inheritedSteps), ...this.stepSuccessionFlows(inheritedSteps)];
            });
            this.startAndDoneFlows(symbolTable, [...this.stepSuccessions(steps), ...successionFlows], inherited, children).forEach(addFlow);

            // The other nodes a succession reaches: inherited (SysML 7.17.2), or inside a member of this action or of another
            // kind (SysML 7.6.1, 7.17.1).
            for (const node of reachedNodes.values()) {
                if (actions.some(a => a.symbolId === node.symbolId)) continue;
                const nodeType = CONTROL_NODE_TYPE.get(node.kind) ?? 'action';
                if (nodeType === 'decision') addDecision(node);
                actions.push({
                    ...nodeNameFields(node),
                    symbolId: node.symbolId,
                    type: nodeType,
                    kind: nodeType,
                    isDefinition: false,
                    range: this.rangeToDTO(node.range),
                    parent: nameText(symbol),
                    parentId: node.parentId,
                });
            }

            // D1: Add synthetic start/done control nodes when flows exist
            if (flows.length > 0) {
                const hasStartFlow = flows.some(f => f.from === 'start');
                const hasDoneFlow = flows.some(f => f.to === 'done');

                if (hasStartFlow) {
                    actions.unshift({
                        name: 'start',
                        type: 'initial',
                        isDefinition: false,
                        range: this.rangeToDTO(symbol.range),
                    });
                }
                if (hasDoneFlow) {
                    actions.push({
                        name: 'done',
                        type: 'final',
                        isDefinition: false,
                        range: this.rangeToDTO(symbol.range),
                    });
                }
            }

            if (actions.length > 0 || flows.length > 0 || states.length > 0) {
                diagrams.push({
                    ...nameFields(symbol),
                    actions,
                    decisions,
                    flows,
                    states,
                    range: this.rangeToDTO(symbol.range),
                });
            }
        }

        return diagrams;
    }

    // -----------------------------------------------------------------------
    // Resolved Types Extraction
    // -----------------------------------------------------------------------

    /**
     * Extract resolved type information from the symbol table.
     *
     * This provides specialization chains and feature lists for definitions.
     * Because the LSP server doesn't yet have a full type resolver or library
     * index, we provide what's available from the parse tree.
     */
    private extractResolvedTypes(
        symbolTable: SymbolTable,
        uri: string,
    ): Record<string, ResolvedTypeDTO> {
        const symbols = symbolTable.getSymbolsForUri(uri);
        const result: Record<string, ResolvedTypeDTO> = {};

        for (const symbol of symbols) {
            // Only include definitions and usages with specializations of their own, keyed by a
            // qualified name (one without, an anonymous element or a member of one, can't be referenced).
            const qualifiedName = symbol.qualifiedName;
            if (qualifiedName === undefined) continue;
            // A relationship declared on its own specializes its specific, not itself.
            const own = (symbol.ownedSpecializations ?? []).filter(specialization => !specialization.specific);
            if (!isDefinition(symbol.kind) && own.length === 0) {
                continue;
            }

            // Typings, subsettings and redefinitions are specializations too (KerML 8.3.3.1).
            const specializes = [...new Set(own.map(({ target }) => target))];

            // Build specialization chain (currently single-level without library)
            const specializationChain = [...specializes];

            // Collect features (child attributes, ports, etc.)
            const children = this.getChildSymbols(symbol, symbolTable);
            // A metadata usage annotates its owner, it is no feature of it (SysML 7.27.2).
            const features: ResolvedFeatureDTO[] = children
                .filter(c => isUsage(c.kind) && c.kind !== SysMLElementKind.MetadataUsage)
                .map(c => {
                    const prefix = prefixAttributesOf(c);
                    return {
                        ...nameFields(c),
                        kind: toMetaclassName(c.kind),
                        type: c.typeNames.join(', ') || undefined,
                        multiplicity: c.multiplicity,
                        direction: prefix.direction,
                        isReturn: c.isReturn || undefined,
                        visibility: c.visibility,
                        isDerived: prefix.keywords.includes('derived'),
                        isConstant: prefix.isConstant,
                        isReadonly: prefix.isConstant,
                    };
                });

            const reportedName = escapedQualifiedName(qualifiedName, this.documentManager.getLanguage(uri).reservedKeywords);
            result[reportedName] = {
                qualifiedName: reportedName,
                simpleName: symbol.name,
                ...(symbol.shortName !== undefined && { shortName: symbol.shortName }),
                kind: getKind(symbol.kind),
                isLibraryType: false,
                specializationChain,
                specializes,
                features,
            };
        }

        return result;
    }

    // -----------------------------------------------------------------------
    // Semantic Diagnostics
    // -----------------------------------------------------------------------

    /**
     * Extract semantic diagnostics beyond syntax errors.
     * Includes type resolution warnings, enum keyword validation, etc.
     */
    private extractSemanticDiagnostics(
        symbolTable: SymbolTable,
        uri: string,
    ): SemanticDiagnosticDTO[] {
        const symbols = symbolTable.getSymbolsForUri(uri);
        const diagnostics: SemanticDiagnosticDTO[] = [];

        // Unresolved-type resolution needs the *workspace* symbol table, not just
        // this document's own -- a type can be legitimately declared in, or
        // imported from, another file (see NamespaceResolver's own doc comment
        // for why this is shared with SemanticValidator rather than duplicated).
        const workspaceIndexes = symbolTable.getIndexes();
        const resolver = symbolTable.getResolver();

        // Ambiguous namespace names (two symbols of the *same* kind sharing a
        // qualifiedName, e.g. two `part def A` -- see
        // `findConflictedQualifiedNames`'s doc comment for why a package and
        // an unrelated definition sharing a name is NOT one of these) also
        // need the workspace symbol table: the conflict, and the resulting
        // unresolved references it causes, can span two files. Ported from
        // `SemanticValidator.checkAmbiguousNamespaceName` so the `sysml/model`
        // request's own diagnostics (Model Explorer, Dashboard, Feature
        // Inspector) explain *why* a reference is unresolved the same way the
        // editor's own diagnostics do, not just leave it unexplained.
        // By symbol ID, as this document's symbols are the workspace's.
        const conflicts = new Map([...findConflicts(workspaceIndexes, resolver)]
            .map(([declaration, conflict]) => [declaration.symbolId, conflict]));

        for (const symbol of symbols) {
            const conflict = conflicts.get(symbol.symbolId);
            // One per name it clashes on, which may be its short name (`<A> X` and `<A> Y` clash on `A`),
            // its name first.
            const clashNames = conflict ? clashNamesOf(symbol, conflict) : [];
            for (const name of clashNames) {
                const declarations = conflict?.declarationsByName.get(name);
                if (!declarations) continue;
                const others = otherDeclarations(declarations, symbol);
                diagnostics.push({
                    code: 'ambiguous-namespace-name',
                    message: `Ambiguous ${ambiguityLabel(symbol, name)}: also declared as ${describeConflictingDeclarations(others, symbol.uri)}.`,
                    severity: 'error',
                    range: this.rangeToDTO(clashRange(symbol, name)),
                    elementName: nameText(symbol),
                    id: symbol.symbolId,
                    clashNames,
                });
            }

            // Check for unresolved type references (check all typeNames)
            for (const [index, tn] of symbol.typeNames.entries()) {
                const { resolved, strippedTypeName, conjugatedBase, ambiguousBase } =
                    resolveTypeName(tn, symbol, resolver, workspaceIndexes, occurrenceOf(symbol.typeNames, index));
                if (!resolved) {
                    diagnostics.push({
                        code: 'unresolved-type',
                        message: ambiguousBase !== undefined
                            ? `Type '${strippedTypeName}' is ambiguous: '${ambiguousBase}' names more than one element in scope`
                            : `Type '${strippedTypeName}' could not be resolved in the current scope` +
                                (conjugatedBase !== undefined ? `: '${conjugatedBase}' is not a port definition` : ''),
                        severity: 'warning',
                        range: this.rangeToDTO(symbol.selectionRange),
                        elementName: nameText(symbol),
                        id: symbol.symbolId,
                    });
                }
            }
            // The targets written with a keyword and qualified, after `$::` or after an alias's `for`, which `typeNames` lacks.
            for (const typeName of unresolvedWrittenTargets(symbol, symbolTable, resolver, workspaceIndexes)) {
                diagnostics.push({
                    code: 'unresolved-type',
                    message: `Type '${typeName}' could not be resolved in the current scope`,
                    severity: 'warning',
                    range: this.rangeToDTO(symbol.selectionRange),
                    elementName: nameText(symbol),
                    id: symbol.symbolId,
                });
            }

            const aliasIssue = describeAliasIssue(symbol, resolver.aliasedElementOf(symbol, workspaceIndexes));
            if (aliasIssue) {
                diagnostics.push({
                    ...aliasIssue,
                    severity: 'warning',
                    range: this.rangeToDTO(symbol.selectionRange),
                    elementName: nameText(symbol),
                    id: symbol.symbolId,
                });
            }

            // A result parameter written with a direction other than `out`, as `SemanticValidator.checkResultDirection` reports it.
            const directionIssue = describeResultDirectionIssue(symbol);
            if (directionIssue) {
                diagnostics.push({
                    ...directionIssue,
                    severity: 'error',
                    range: this.rangeToDTO(directionIssue.range),
                    elementName: nameText(symbol),
                    id: symbol.symbolId,
                });
            }

            // Enum definitions without any enum values
            if (symbol.kind === SysMLElementKind.EnumDef) {
                const children = this.getChildSymbols(symbol, symbolTable);
                const hasEnumValues = children.some(c =>
                    c.kind === SysMLElementKind.EnumUsage ||
                    c.kind === SysMLElementKind.AttributeUsage,
                );
                if (!hasEnumValues) {
                    diagnostics.push({
                        code: 'empty-enum',
                        message: `Enumeration '${displayName(symbol)}' has no enum values defined`,
                        severity: 'info',
                        range: this.rangeToDTO(symbol.range),
                        elementName: nameText(symbol),
                        id: symbol.symbolId,
                    });
                }
            }
        }

        // Unresolved redefinitions naming a usage, as `SemanticValidator.checkUnresolvedNamingRedefinitions` reports them.
        for (const symbol of symbols) {
            const redefinition = symbolTable.unresolvedNamingRedefinitionOf(symbol);
            if (!redefinition) continue;
            diagnostics.push({
                ...describeUnresolvedNamingRedefinition(redefinition),
                severity: 'error',
                range: this.rangeToDTO(redefinition.range),
                elementName: nameText(symbol),
                id: symbol.symbolId,
            });
        }

        // Usages whose effective names did not settle, as `SemanticValidator.checkNamingIssues` reports them.
        for (const issue of symbolTable.getNamingIssues(uri)) {
            diagnostics.push({
                ...describeNamingIssue(issue),
                severity: 'warning',
                range: this.rangeToDTO(issue.symbol.selectionRange),
                elementName: nameText(issue.symbol),
                id: issue.symbol.symbolId,
            });
        }

        return diagnostics;
    }

    // -----------------------------------------------------------------------
    // Helper Methods
    // -----------------------------------------------------------------------

    /** Convert LSP Range → RangeDTO. */
    private rangeToDTO(range: Range): RangeDTO {
        return {
            start: { line: range.start.line, character: range.start.character },
            end: { line: range.end.line, character: range.end.character },
        };
    }

    /** The declarations written in declaration `parent`, in its document. */
    private getChildSymbols(parent: SysMLSymbol, symbolTable: SymbolTable): SysMLSymbol[] {
        return symbolTable.getSymbolsForUri(parent.uri).filter(s => symbolTable.getDeclaringOwner(s) === parent);
    }

    /**
     * Get the source text for an element's declaration line only
     * (not children's text).  This avoids over-matching on parent elements
     * whose range spans child elements.
     */
    private getElementText(symbol: SysMLSymbol, lines: string[]): string {
        const startLine = symbol.range.start.line;
        // Use only the first few lines of the element to capture its
        // declaration without including nested children's bodies.
        const endLine = Math.min(startLine + 2, symbol.range.end.line, lines.length - 1);
        return lines.slice(startLine, endLine + 1).join('\n');
    }

    /**
     * Get the full source text for an element's entire range.
     * Used when we need to scan the whole body (e.g., succession flows).
     */
    private getFullElementText(symbol: SysMLSymbol, lines: string[]): string {
        const startLine = symbol.range.start.line;
        const endLine = Math.min(symbol.range.end.line, lines.length - 1);
        return lines.slice(startLine, endLine + 1).join('\n');
    }

    /**
     * The two ends of a connection or allocation usage: those of its connector part (SysML 8.2.2.13.1
     * `ConnectorPart`, 8.2.2.15 `AllocationUsageDeclaration`), as parsed, else the end features its body
     * declares. None for one with another number of ends: a relationship has one source and one target.
     */
    private extractConnectionEndpoints(symbol: SysMLSymbol, lines: string[]): string[] {
        if (symbol.ends) return symbol.ends.length === 2 ? symbol.ends : [];
        const elementText = this.getElementText(symbol, lines);
        const endpoints: string[] = [];

        // Pattern: end X; end Y (connection end features)
        const endPositions = findWordPositions(elementText, 'end');
        for (const { afterPos } of endPositions) {
            const [name] = readWordAfterKeyword(elementText, afterPos, true);
            if (name) endpoints.push(name);
        }

        return endpoints;
    }

    /**
     * The satisfy relationship of a satisfy requirement usage (SysML 7.21.4): its requirement is its
     * target, its `by` subject its source, else its owner. Undefined for a usage without a requirement.
     */
    private satisfyRelationship(symbol: SysMLSymbol, symbolsById: Map<string, SysMLSymbol>, context: ModelContext): RelationshipDTO | undefined {
        const requirement = symbol.satisfaction?.requirement;
        if (!requirement) return undefined;
        // A negated satisfy asserts that the requirement is not satisfied, so it is no satisfy relationship (7.21.4).
        if (symbol.isNegated) return undefined;
        // The requirement resolves as the usage's typing, or its shorthand reference, resolves (7.21.4).
        const targetId = context.satisfiedRequirementIdOf(symbol);
        const target = { target: requirement, ...(targetId !== undefined ? { targetId } : {}) };
        const subject = symbol.satisfaction?.subject;
        const owner = symbol.parentId ? symbolsById.get(symbol.parentId) : undefined;
        if (subject) {
            const sourceId = context.subjectIdOf(symbol);
            return { type: 'satisfy', language: 'sysml', source: subject, ...(sourceId !== undefined ? { sourceId } : {}), ...target };
        }
        if (owner) return { type: 'satisfy', language: 'sysml', source: nameText(owner), sourceId: owner.symbolId, ...target };
        return { type: 'satisfy', language: 'sysml', ...target };
    }

    /**
     * The subject binding of an objective and of a verify usage in it (SysML 7.24.2, 7.22.2). Each is bound to the
     * subject it declares itself; a verify usage without one is bound by default to its objective's subject, and an
     * objective without one to the subject of its verification case. Undefined when no subject is found.
     */
    private verificationSubjectBinding(
        symbol: SysMLSymbol,
        symbolsById: Map<string, SysMLSymbol>,
        subjectByOwner: Map<string, SysMLSymbol>,
        context: ModelContext,
    ): RelationshipDTO | undefined {
        const owner = symbol.parentId ? symbolsById.get(symbol.parentId) : undefined;
        const objective = symbol.kind === SysMLElementKind.ObjectiveRequirementUsage ? symbol
            : symbol.kind === SysMLElementKind.VerifyRequirementUsage && owner?.kind === SysMLElementKind.ObjectiveRequirementUsage ? owner
                : undefined;
        if (!objective) return undefined;
        const verificationCase = objective.parentId ? symbolsById.get(objective.parentId) : undefined;
        if (verificationCase?.kind !== SysMLElementKind.VerificationCaseDef && verificationCase?.kind !== SysMLElementKind.VerificationCaseUsage) return undefined;
        // A case that declares no subject inherits one (SysML 7.24.2, 7.22.2): the subject of its definition, or of
        // a type that definition or the case specializes, in this document or another one.
        const caseSubject = subjectByOwner.get(verificationCase.symbolId) ?? context.inheritedSubjectOf(verificationCase);
        // The own subject of the usage, else of its objective, else the case's (SysML 7.24.2: a verify usage is bound
        // by default to the subject of its objective). For an objective, the first lookup is its own subject.
        const subject = subjectByOwner.get(symbol.symbolId) ?? subjectByOwner.get(objective.symbolId) ?? caseSubject;
        if (!subject) return undefined;
        return { type: 'binding', language: 'sysml', source: nameText(symbol), sourceId: symbol.symbolId, target: nameText(subject), targetId: subject.symbolId };
    }

    /**
     * The annotation relationships of a metadata usage (SysML 7.27.2, KerML 8.3.2.3): one from the usage to
     * each element it annotates, by ID, in the order of its `about` list.
     * The relationship is KerML's `Annotation`, which SysML reuses as it is, so it is tagged `kerml`. Without an
     * `about` list the usage annotates its owner, which the text doesn't say: that one is implied.
     */
    private annotationRelationships(symbol: SysMLSymbol, context: ModelContext): RelationshipDTO[] {
        const implied = symbol.annotatedElements === undefined;
        return context.annotatedElementIdsOf(symbol).map(targetId => {
            const target = context.symbolById(targetId);
            return {
                type: 'annotation', language: 'kerml' as const,
                source: nameText(symbol) || displayName(symbol), sourceId: symbol.symbolId,
                target: target ? nameText(target) || displayName(target) : targetId, targetId,
                ...(implied ? { isImplied: true } : {}),
            };
        });
    }

    /**
     * The verify relationship of a verify requirement usage (SysML 7.24.2): its requirement is its target, the
     * verification case whose objective holds it its source. A usage outside the objective of a verification case
     * verifies nothing (SysML 8.3.24.2). The target text is the name of the requirement the usage references, else
     * the usage's own name, else its typing (SysML 8.3.21.7).
     */
    private verifyRelationship(symbol: SysMLSymbol, symbolsById: Map<string, SysMLSymbol>, context: ModelContext): RelationshipDTO | undefined {
        const requirement = symbol.verification?.requirement;
        const verifier = verifyingCaseOf(symbol, id => symbolsById.get(id));
        if (!verifier) return undefined;
        const targetId = context.verifiedRequirementIdOf(symbol);
        const reference = referenceSubsettingOf(symbol);
        const target = { target: reference?.target ?? (nameText(symbol) || requirement || displayName(symbol)), ...(targetId !== undefined ? { targetId } : {}) };
        return { type: 'verify', language: 'sysml', source: nameText(verifier), sourceId: verifier.symbolId, ...target };
    }

    /**
     * The branch of a decision that a control flow out of it is (SysML 7.17.3, 7.17.5). A guarded succession gives its
     * guard as the condition, an `else` succession gives `else`, and an unguarded one gives none.
     */
    private decisionBranch(flow: ControlFlow, target = flow.target): { condition: string; target: string } {
        return { condition: flow.guard?.trim() || (flow.branch ? 'else' : ''), target };
    }

    /**
     * Extract succession (control flow) relationships from action body text.
     *
     * Handles multi-line succession chains, inline patterns, and
     * decision/merge control flow patterns:
     *   - Multi-line: `first X;` / `then Y;` / `then Z;`
     *   - Inline:     `first X then Y;`
     *   - Explicit:   `succession first X then Y;`
     *   - Decision:   `decide; if <cond> then X; merge Y;`
     *   - Quoted:     `then 'My Action';`
     */
    private extractSuccessions(
        parent: SysMLSymbol,
        lines: string[],
    ): ControlFlowDTO[] {
        const elementText = this.getFullElementText(parent, lines);
        const flows: ControlFlowDTO[] = [];
        const seen = new Set<string>();
        const range = this.rangeToDTO(parent.range);

        const addFlow = (from: string, to: string, guard?: string): void => {
            const key = `${from}->${to}`;
            if (seen.has(key)) return;
            seen.add(key);
            const f: ControlFlowDTO = { from, to, range };
            if (guard) f.guard = guard;
            flows.push(f);
        };

        // Helper: compute brace nesting depth at a given text position.
        function braceDepthAt(text: string, pos: number): number {
            let depth = 0;
            for (let i = 0; i < pos && i < text.length; i++) {
                if (text[i] === '{') depth++;
                else if (text[i] === '}') depth--;
            }
            return depth;
        }

        // Top-level depth is 1 (inside the parent element's opening brace).
        const firstBrace = elementText.indexOf('{');
        const topDepth = firstBrace >= 0
            ? braceDepthAt(elementText, firstBrace + 1)
            : 1;

        // Helper: strip qualified name prefix (e.g. "Pkg::name" → "name")
        const stripQualifier = (name: string): string => {
            const idx = name.lastIndexOf('::');
            return idx >= 0 ? name.substring(idx + 2) : name;
        };

        // ── Step 1: Collect first/then tokens in text order ──
        // Only collects tokens at the top-level brace depth to avoid
        // picking up nested `then` keywords inside if/else blocks.
        interface FlowToken { type: 'first' | 'then'; name: string; index: number }
        const tokens: FlowToken[] = [];

        // Find `first <name>` or `first '<quoted name>'`
        // Supports qualified names: `first Pkg::element`
        for (const { pos, afterPos } of findWordPositions(elementText, 'first')) {
            if (braceDepthAt(elementText, pos) !== topDepth) continue;
            const nameStart = skipWS(elementText, afterPos);
            const [name] = readNameOrQuoted(elementText, nameStart);
            if (name) {
                tokens.push({ type: 'first', name: stripQualifier(name), index: pos });
            }
        }

        // Find `then [action] <name>` — skips the optional `action` keyword
        // so that `then action startBatmobile` captures "startBatmobile".
        // Also supports quoted names and qualified names.
        for (const { pos, afterPos } of findWordPositions(elementText, 'then')) {
            // Only process tokens at the top-level brace depth
            if (braceDepthAt(elementText, pos) !== topDepth) continue;
            // Skip `then` that is part of `if <condition> then <target>`
            // Look back up to 100 chars for an `if` keyword without an intervening `;`
            const lookbackStart = Math.max(0, pos - 100);
            const preceding = elementText.substring(lookbackStart, pos);
            if (containsWord(preceding, 'if') && !preceding.includes(';')) continue;

            let nameStart = skipWS(elementText, afterPos);
            // Skip optional `action` keyword
            const [maybeAction, afterAction] = readIdent(elementText, nameStart);
            if (maybeAction === 'action') {
                nameStart = skipWS(elementText, afterAction);
            }
            const [name] = readNameOrQuoted(elementText, nameStart);
            // Skip `then if` — decision points handled in Step 4
            if (!name || name === 'if') continue;
            tokens.push({ type: 'then', name: stripQualifier(name), index: pos });
        }

        tokens.sort((a, b) => a.index - b.index);

        // ── Step 2: Build succession chains from ordered tokens ──
        const coveredIndices = new Set<number>();

        for (let i = 0; i < tokens.length; i++) {
            if (tokens[i].type === 'first') {
                const chain: string[] = [tokens[i].name];
                coveredIndices.add(i);
                for (let j = i + 1; j < tokens.length; j++) {
                    if (tokens[j].type === 'then') {
                        chain.push(tokens[j].name);
                        coveredIndices.add(j);
                    } else {
                        break;
                    }
                }
                for (let k = 0; k < chain.length - 1; k++) {
                    addFlow(chain[k], chain[k + 1]);
                }
            }
        }

        // Handle orphan `then` tokens not covered by a `first` chain.
        const uncoveredThens = tokens.filter(
            (t, i) => !coveredIndices.has(i) && t.type === 'then',
        );
        if (uncoveredThens.length > 0) {
            for (let i = 0; i < uncoveredThens.length - 1; i++) {
                addFlow(uncoveredThens[i].name, uncoveredThens[i + 1].name);
            }
        }

        // ── Synthesise start→first and last→done edges ──
        if (flows.length > 0) {
            const allTargets = new Set(flows.map(f => f.to));
            const allSources = new Set(flows.map(f => f.from));
            const entryActions = flows
                .map(f => f.from)
                .filter(name => name !== 'start' && name !== 'done' && !allTargets.has(name));
            const exitActions = flows
                .map(f => f.to)
                .filter(name => name !== 'start' && name !== 'done' && !allSources.has(name));

            if (entryActions.length > 0) {
                addFlow('start', entryActions[0]);
            }
            if (exitActions.length > 0) {
                addFlow(exitActions[exitActions.length - 1], 'done');
            }
        }

        // ── Step 3: Explicit `succession` keyword ──
        //   succession [first] X then Y;
        //   succession flow from X[.port] to Y[.port];
        for (const { afterPos } of findWordPositions(elementText, 'succession')) {
            let p = skipWS(elementText, afterPos);
            const [word1, afterWord1] = readIdent(elementText, p);

            // Check for `succession flow from X to Y`
            if (word1 === 'flow') {
                p = skipWS(elementText, afterWord1);
                const [fromKw, afterFrom] = readIdent(elementText, p);
                if (fromKw === 'from') {
                    p = skipWS(elementText, afterFrom);
                    const [srcFull, afterSrc] = readIdent(elementText, p, true);
                    // Strip `.port` suffix — take only the part before first dot
                    const src = srcFull.includes('.') ? srcFull.substring(0, srcFull.indexOf('.')) : srcFull;
                    p = skipWS(elementText, afterSrc);
                    const [toKw, afterTo] = readIdent(elementText, p);
                    if (toKw === 'to') {
                        p = skipWS(elementText, afterTo);
                        const [dstFull] = readIdent(elementText, p, true);
                        const dst = dstFull.includes('.') ? dstFull.substring(0, dstFull.indexOf('.')) : dstFull;
                        if (src && dst) addFlow(src, dst);
                    }
                }
                continue;
            }

            // Check for `succession [first] X then Y`
            let nameStart = p;
            if (word1 === 'first') {
                nameStart = skipWS(elementText, afterWord1);
            }
            const [name1] = readNameOrQuoted(elementText, nameStart);
            if (!name1) continue;
            // Find 'then' after name1
            const afterName1 = nameStart + name1.length + (elementText[nameStart] === "'" ? 2 : 0);
            const thenCheck = skipWS(elementText, afterName1);
            const [thenKw, afterThen] = readIdent(elementText, thenCheck);
            if (thenKw === 'then') {
                const name2Start = skipWS(elementText, afterThen);
                const [name2] = readNameOrQuoted(elementText, name2Start);
                if (name2) addFlow(stripQualifier(name1), stripQualifier(name2));
            }
        }

        // ── Step 4: Merge patterns ──
        // The decision branches (`decide`) come from the parse tree (the action's control flows);
        // `merge <target>;` is still read from the text.
        const branchTargets = (parent.controlFlows ?? [])
            .filter(flow => flow.source === 'decide')
            .map(flow => flow.target);
        if (branchTargets.length > 0) {
            // Extract merge target: `merge <target>;`
            for (const { pos: mergePos, afterPos: mergeAfter } of findWordPositions(elementText, 'merge')) {
                const mStart = skipWS(elementText, mergeAfter);
                const [mergeTarget] = readNameOrQuoted(elementText, mStart);
                if (!mergeTarget) continue;
                // Check for trailing `;`
                const afterMT = mStart + mergeTarget.length + (elementText[mStart] === "'" ? 2 : 0);
                const semiP = skipWS(elementText, afterMT);
                if (semiP >= elementText.length || elementText[semiP] !== ';') continue;

                for (const branch of branchTargets) {
                    addFlow(branch, mergeTarget);
                }
                // Connect merge target to next `then` in the chain
                const afterMerge = tokens.filter(
                    t => t.type === 'then' && t.index > mergePos,
                );
                if (afterMerge.length > 0) {
                    addFlow(mergeTarget, afterMerge[0].name);
                } else if (mergeTarget !== 'done') {
                    addFlow(mergeTarget, 'done');
                }
            }
        }

        return flows;
    }

    /** Convert an action symbol to an ActivityActionDTO. */
    private symbolToActionDTO(
        symbol: SysMLSymbol,
        symbolTable: SymbolTable,
        lines: string[],
    ): ActivityActionDTO {
        const controlType = CONTROL_NODE_TYPE.get(symbol.kind);
        let actionType = controlType ?? 'action';
        if (!isActionNode(symbol.kind)) {
            const lowerText = this.getElementText(symbol, lines).toLowerCase();
            if (lowerText.includes('fork')) actionType = 'fork';
            else if (lowerText.includes('join')) actionType = 'join';
            else if (lowerText.includes('merge')) actionType = 'merge';
            else if (lowerText.includes('decide')) actionType = 'decision';
        }

        return {
            ...nodeNameFields(symbol),
            type: actionType,
            kind: actionType,
            isDefinition: symbol.kind === SysMLElementKind.ActionDef,
            range: this.rangeToDTO(symbol.range),
            parentId: symbol.parentId,
        };
    }
}

const DIRECTIONS: ReadonlySet<string> = new Set(['in', 'out', 'inout']);
const MULTIPLICITY_KEYWORDS: ReadonlySet<string> = new Set(['ordered', 'nonunique']);

/**
 * An element's prefix as `sysml/model` attributes (SysML 8.2.2.6.2 `RefPrefix`,
 * `BasicUsagePrefix`, 8.2.2.6.6 `MultiplicityPart`): its direction, its other
 * prefix keywords as written (`modifier`), and `ordered`/`nonunique`. A result
 * parameter's direction is `out` (KerML 8.3.4.7.8), whatever is written.
 */
function prefixAttributesOf(symbol: SysMLSymbol): {
    keywords: string[];
    direction?: 'in' | 'out' | 'inout';
    modifier?: string;
    isConstant: boolean;
    ordered: boolean;
    nonunique: boolean;
} {
    const keywords = symbol.prefixKeywords ?? [];
    const direction = symbol.isReturn
        ? 'out'
        : keywords.find(keyword => DIRECTIONS.has(keyword)) as 'in' | 'out' | 'inout' | undefined;
    const modifiers = keywords.filter(keyword => !DIRECTIONS.has(keyword) && !MULTIPLICITY_KEYWORDS.has(keyword));
    return {
        keywords,
        direction,
        modifier: modifiers.length > 0 ? modifiers.join(', ') : undefined,
        isConstant: keywords.includes('constant'),
        ordered: keywords.includes('ordered'),
        nonunique: keywords.includes('nonunique'),
    };
}
