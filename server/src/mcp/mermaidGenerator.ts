/**
 * SysML → Mermaid Diagram Generator
 *
 * Converts SysML symbol data into Mermaid diagram markup for visual preview.
 * Supports multiple diagram types, auto-detecting the best fit based
 * on the element kinds present in the model.
 */

import type { ControlFlow, SysMLSymbol } from '../symbols/sysmlElements.js';
import { KerMLElementKind, displayName, isActionNode, isActionStep, isAnonymous, isDefinition, isMetadataContent, isState, isSuccession, memberNamesOf, nameText, SysMLElementKind } from '../symbols/sysmlElements.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DiagramType = 'general' | 'activity' | 'state' | 'sequence' | 'interconnection' | 'usecase';

export interface MermaidResult {
    /** The Mermaid markup string */
    diagram: string;
    /** The detected or requested diagram type */
    diagramType: DiagramType;
    /** Human-readable description of what the diagram shows */
    description: string;
    /** Number of elements rendered in the diagram */
    elementCount: number;
}

// ---------------------------------------------------------------------------
// Sanitisation — Mermaid is picky about node IDs and labels
// ---------------------------------------------------------------------------

/** Create a safe Mermaid node ID from a qualified name (no regex). */
function safeId(name: string): string {
    let result = '';
    for (let i = 0; i < name.length; i++) {
        const c = name.charCodeAt(i);
        if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
            (c >= 48 && c <= 57) || c === 95) {
            result += name[i];
        } else {
            result += '_';
        }
    }
    // Trim leading/trailing underscores
    let start = 0;
    while (start < result.length && result[start] === '_') start++;
    let end = result.length;
    while (end > start && result[end - 1] === '_') end--;
    return result.substring(start, end) || 'node';
}

/** Lookups over all symbols: by name (qualified, or simple for type references), and by symbol ID. */
interface SymbolLookup {
    byName: Map<string, SysMLSymbol>;
    byId: Map<string, SysMLSymbol>;
}

/**
 * What a node ID is made from: the qualified name when there is one (readable),
 * else the symbol ID (`safeId` turns its dashes into underscores).
 */
function nodeKey(sym: SysMLSymbol): string {
    return sym.qualifiedName ?? sym.symbolId;
}

/** The Mermaid node ID of `sym`. */
function nodeId(sym: SysMLSymbol): string {
    return safeId(nodeKey(sym));
}

/** `sym`'s owner, by its parentId. */
function ownerOf(sym: SysMLSymbol, lookup: SymbolLookup): SysMLSymbol | undefined {
    return sym.parentId ? lookup.byId.get(sym.parentId) : undefined;
}

/** Whether `sym` is owned by `ancestor`, directly or through its owners. */
function isOwnedBy(sym: SysMLSymbol, ancestor: SysMLSymbol, lookup: SymbolLookup): boolean {
    for (let owner = ownerOf(sym, lookup); owner; owner = ownerOf(owner, lookup)) {
        if (owner.symbolId === ancestor.symbolId) return true;
    }
    return false;
}

/** Escape label text for Mermaid: quotes and angle brackets as entity codes (`<PD2>` stays visible), no regex. */
function escapeLabel(text: string): string {
    let result = '';
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '"') {
            result += '#quot;';
        } else if (ch === '<') {
            result += '#lt;';
        } else if (ch === '>') {
            result += '#gt;';
        } else {
            result += ch;
        }
    }
    return result;
}

// ---------------------------------------------------------------------------
// Children index — SysMLSymbol.children[] is not populated by the parser,
// so we build an owner→members lookup from parentId instead.
// ---------------------------------------------------------------------------

function buildChildrenIndex(allSymbols: SysMLSymbol[]): Map<string, SysMLSymbol[]> {
    const index = new Map<string, SysMLSymbol[]>();
    const seen = new Set<string>();
    for (const s of allSymbols) {
        // Deduplicate — the symbol table may contain the same symbol
        // under both its qualified name and simple name keys.
        if (seen.has(s.symbolId)) continue;
        seen.add(s.symbolId);

        if (s.parentId) {
            const list = index.get(s.parentId) ?? [];
            list.push(s);
            index.set(s.parentId, list);
        }
    }
    return index;
}

/**
 * The member reached from `owner` by `path`, each segment matched against
 * a member's name or short name (KerML 8.2.3.5.3, `memberName` and
 * `memberShortName`); undefined when a segment matches no single member.
 */
function ownedMemberByPath(
    owner: SysMLSymbol,
    path: string[],
    childrenOf: Map<string, SysMLSymbol[]>,
): SysMLSymbol | undefined {
    let current = owner;
    for (const segment of path) {
        const [match, ...others] = (childrenOf.get(current.symbolId) ?? [])
            .filter(member => memberNamesOf(member).includes(segment));
        if (!match || others.length > 0) return undefined;
        current = match;
    }
    return current === owner ? undefined : current;
}

// ---------------------------------------------------------------------------
// Styling — Mermaid classDef / cssClass directives
// ---------------------------------------------------------------------------

/** Colour palette keyed by camelCase kind label (e.g. PartDef, Package). */
const STYLE_PALETTE: Record<string, { fill: string; stroke: string; color: string }> = {
    Package: { fill: '#e8f4f8', stroke: '#2196F3', color: '#1565C0' },
    PartDef: { fill: '#e8f5e9', stroke: '#4CAF50', color: '#2E7D32' },
    PortDef: { fill: '#fff3e0', stroke: '#FF9800', color: '#E65100' },
    Part: { fill: '#f1f8e9', stroke: '#8BC34A', color: '#33691E' },
    Port: { fill: '#fff8e1', stroke: '#FFC107', color: '#F57F17' },
    AttributeDef: { fill: '#fce4ec', stroke: '#E91E63', color: '#880E4F' },
    InterfaceDef: { fill: '#ede7f6', stroke: '#673AB7', color: '#311B92' },
    InterfaceUsage: { fill: '#f3e5f5', stroke: '#9C27B0', color: '#4A148C' },
    ConnectionDef: { fill: '#e0f2f1', stroke: '#009688', color: '#004D40' },
    ConnectionUsage: { fill: '#e0f7fa', stroke: '#00BCD4', color: '#006064' },
    ActionDef: { fill: '#e8eaf6', stroke: '#3F51B5', color: '#1A237E' },
    ActionUsage: { fill: '#e3f2fd', stroke: '#2196F3', color: '#0D47A1' },
    PerformActionUsage: { fill: '#e3f2fd', stroke: '#2196F3', color: '#0D47A1' },
    ForkNode: { fill: '#37474F', stroke: '#263238', color: '#FFFFFF' },
    JoinNode: { fill: '#37474F', stroke: '#263238', color: '#FFFFFF' },
    MergeNode: { fill: '#fff3e0', stroke: '#FB8C00', color: '#E65100' },
    DecisionNode: { fill: '#fff3e0', stroke: '#FB8C00', color: '#E65100' },
    StateDef: { fill: '#f3e5f5', stroke: '#9C27B0', color: '#4A148C' },
    StateUsage: { fill: '#fce4ec', stroke: '#E91E63', color: '#880E4F' },
    ExhibitStateUsage: { fill: '#fce4ec', stroke: '#E91E63', color: '#880E4F' },
    ItemDef: { fill: '#efebe9', stroke: '#795548', color: '#3E2723' },
    ItemUsage: { fill: '#efebe9', stroke: '#795548', color: '#3E2723' },
    EnumerationDef: { fill: '#eceff1', stroke: '#607D8B', color: '#263238' },
    RequirementDef: { fill: '#fff9c4', stroke: '#F9A825', color: '#F57F17' },
    RequirementUsage: { fill: '#fffde7', stroke: '#FBC02D', color: '#F57F17' },
    UseCaseDef: { fill: '#e1f5fe', stroke: '#0288D1', color: '#01579B' },
    UseCaseUsage: { fill: '#e1f5fe', stroke: '#0288D1', color: '#01579B' },
    IncludeUseCaseUsage: { fill: '#e1f5fe', stroke: '#0288D1', color: '#01579B' },
    ActorUsage: { fill: '#fbe9e7', stroke: '#FF5722', color: '#BF360C' },
    SubjectUsage: { fill: '#e8eaf6', stroke: '#3F51B5', color: '#1A237E' },
    StakeholderUsage: { fill: '#f3e5f5', stroke: '#9C27B0', color: '#4A148C' },
    OccurrenceDef: { fill: '#e0f7fa', stroke: '#00ACC1', color: '#006064' },
    OccurrenceUsage: { fill: '#e0f7fa', stroke: '#00ACC1', color: '#006064' },
};

/** Default style for kinds not explicitly listed. */
const DEFAULT_STYLE = { fill: '#f5f5f5', stroke: '#9E9E9E', color: '#212121' };

/**
 * Emit classDef lines + style application for the given id→kindLabel map.
 * Works for classDiagram (`cssClass "id" cls`), flowchart (`style id ...`),
 * and stateDiagram-v2 (`classDef` + `class`).
 *
 * @param format  'cssClass' for classDiagram, 'style' for flowchart, 'class' for state
 */
function emitStyleDirectives(
    lines: string[],
    nodeStyles: Map<string, string>,   // nodeId → kindLabel
    format: 'cssClass' | 'style' | 'class',
): void {
    if (format === 'style') {
        // flowchart: direct per-node style directives (most reliable)
        for (const [nodeId, kindLabel] of nodeStyles) {
            const p = STYLE_PALETTE[kindLabel] ?? DEFAULT_STYLE;
            lines.push(
                `    style ${nodeId} fill:${p.fill},stroke:${p.stroke},stroke-width:2px,color:${p.color}`,
            );
        }
        return;
    }

    // Collect which style class names are actually used
    const usedClasses = new Map<string, { fill: string; stroke: string; color: string }>();
    for (const kindLabel of nodeStyles.values()) {
        if (!usedClasses.has(kindLabel)) {
            usedClasses.set(kindLabel, STYLE_PALETTE[kindLabel] ?? DEFAULT_STYLE);
        }
    }

    // Emit classDef lines (style name = kindLabel + "Style" to avoid clashes)
    for (const [kindLabel, palette] of usedClasses) {
        const cls = kindLabel + 'Style';
        lines.push(
            `    classDef ${cls} fill:${palette.fill},stroke:${palette.stroke},stroke-width:2px,color:${palette.color}`,
        );
    }

    // Apply to nodes
    if (format === 'cssClass') {
        // classDiagram syntax: cssClass "nodeId" styleName
        for (const [nodeId, kindLabel] of nodeStyles) {
            lines.push(`    cssClass "${nodeId}" ${kindLabel}Style`);
        }
    } else {
        // stateDiagram syntax: class id1,id2 styleName
        const grouped = new Map<string, string[]>();
        for (const [nodeId, kindLabel] of nodeStyles) {
            const cls = kindLabel + 'Style';
            const arr = grouped.get(cls) ?? [];
            arr.push(nodeId);
            grouped.set(cls, arr);
        }
        for (const [cls, ids] of grouped) {
            lines.push(`    class ${ids.join(',')} ${cls}`);
        }
    }
}

// ---------------------------------------------------------------------------
// Diagram Type Auto-Detection
// ---------------------------------------------------------------------------

/**
 * Infer the best diagram type from the symbols present.
 * Priority: if actions dominate → activity; if states dominate → state;
 * otherwise → general view.
 *
 * An action node or a succession counts as a step of an action only. Any other one, such as the succession to the
 * first state, belongs to the view of its owner. So do the entry, do and exit actions of a state that have no steps
 * of their own, whatever else they declare, such as a parameter (SysML 7.18.2).
 */
export function inferDiagramType(shown: SysMLSymbol[]): DiagramType {
    const byId = new Map(shown.map(s => [s.symbolId, s]));
    const ownersOfSteps = new Set(shown.filter(s => isActionStep(s.kind)).map(s => s.parentId));
    const isPartOfOwnersView = (s: SysMLSymbol): boolean => {
        const owner = s.parentId === undefined ? undefined : byId.get(s.parentId);
        if (!owner) return false;
        if (s.kind === SysMLElementKind.PerformActionUsage) return isState(owner.kind) && !ownersOfSteps.has(s.symbolId);
        return (isActionNode(s.kind) || isSuccession(s.kind)) && owner.kind !== SysMLElementKind.ActionDef && !isActionLike(owner.kind);
    };
    const symbols = shown.filter(s => !isPartOfOwnersView(s));
    const kinds = new Map<SysMLElementKind | KerMLElementKind, number>();
    for (const s of symbols) {
        kinds.set(s.kind, (kinds.get(s.kind) ?? 0) + 1);
    }

    const actionCount = (kinds.get(SysMLElementKind.ActionDef) ?? 0)
        + (kinds.get(SysMLElementKind.ActionUsage) ?? 0)
        + (kinds.get(SysMLElementKind.PerformActionUsage) ?? 0)
        + symbols.filter(s => isActionNode(s.kind)).length;

    const stateCount = (kinds.get(SysMLElementKind.StateDef) ?? 0)
        + (kinds.get(SysMLElementKind.StateUsage) ?? 0)
        + (kinds.get(SysMLElementKind.TransitionUsage) ?? 0)
        + (kinds.get(SysMLElementKind.ExhibitStateUsage) ?? 0);

    const structuralCount = (kinds.get(SysMLElementKind.PartDef) ?? 0)
        + (kinds.get(SysMLElementKind.PartUsage) ?? 0)
        + (kinds.get(SysMLElementKind.PortDef) ?? 0)
        + (kinds.get(SysMLElementKind.PortUsage) ?? 0)
        + (kinds.get(SysMLElementKind.InterfaceDef) ?? 0)
        + (kinds.get(SysMLElementKind.InterfaceUsage) ?? 0)
        + (kinds.get(SysMLElementKind.ConnectionDef) ?? 0)
        + (kinds.get(SysMLElementKind.ConnectionUsage) ?? 0);

    const useCaseCount = (kinds.get(SysMLElementKind.UseCaseDef) ?? 0)
        + (kinds.get(SysMLElementKind.UseCaseUsage) ?? 0)
        + (kinds.get(SysMLElementKind.IncludeUseCaseUsage) ?? 0)
        + (kinds.get(SysMLElementKind.ActorUsage) ?? 0)
        + (kinds.get(SysMLElementKind.SubjectUsage) ?? 0)
        + (kinds.get(SysMLElementKind.StakeholderUsage) ?? 0);

    const sequenceCount = (kinds.get(SysMLElementKind.OccurrenceDef) ?? 0)
        + (kinds.get(SysMLElementKind.OccurrenceUsage) ?? 0);

    // Sequence-specific: multiple participant types + action def with child actions
    const partDefCount = kinds.get(SysMLElementKind.PartDef) ?? 0;
    const actionDefCount = kinds.get(SysMLElementKind.ActionDef) ?? 0;
    const connectionCount = (kinds.get(SysMLElementKind.ConnectionUsage) ?? 0)
        + (kinds.get(SysMLElementKind.InterfaceUsage) ?? 0);

    const total = symbols.length;
    if (total === 0) return 'general';

    // If use case elements dominate → use case diagram
    if (useCaseCount > 0 && useCaseCount / total > 0.3) return 'usecase';
    // Sequence: ≥3 participant types + action def(s) + no connections → message-passing pattern
    if (partDefCount >= 3 && actionDefCount > 0 && actionCount > 0 && connectionCount === 0) {
        return 'sequence';
    }
    // Also detect sequence from occurrence defs
    if (sequenceCount > 0 && sequenceCount / total > 0.3) return 'sequence';
    // If >40% are actions, use action flow view
    if (actionCount > 0 && actionCount / total > 0.4) return 'activity';
    // If >40% are states, use state diagram
    if (stateCount > 0 && stateCount / total > 0.4) return 'state';
    // If ports/connections dominate, use interconnection (rendered as flowchart)
    if (structuralCount > 0 && (kinds.get(SysMLElementKind.ConnectionUsage) ?? 0) > 0
        && (kinds.get(SysMLElementKind.InterfaceUsage) ?? 0) + (kinds.get(SysMLElementKind.ConnectionUsage) ?? 0) > 2) {
        return 'interconnection';
    }

    return 'general';
}

// ---------------------------------------------------------------------------
// General View → Mermaid classDiagram
// ---------------------------------------------------------------------------

/**
 * Build a map from symbol ID → short display ID.
 * Uses simple names where unambiguous, otherwise disambiguates with parent prefix.
 */
function buildDisplayIds(symbols: SysMLSymbol[], lookup: SymbolLookup): Map<string, string> {
    const nameCount = new Map<string, number>();
    for (const s of symbols) {
        nameCount.set(nameText(s), (nameCount.get(nameText(s)) ?? 0) + 1);
    }

    const ids = new Map<string, string>();
    for (const s of symbols) {
        // An anonymous element has no name to show: identified by its symbol ID.
        if (isAnonymous(s)) {
            ids.set(s.symbolId, nodeId(s));
            continue;
        }
        let displayId: string;
        const owner = ownerOf(s, lookup);
        if (nameCount.get(nameText(s))! > 1 && owner) {
            // Disambiguate with parent name
            displayId = safeId(`${nameText(owner)}_${nameText(s)}`);
        } else {
            displayId = safeId(nameText(s));
        }
        ids.set(s.symbolId, displayId);
    }
    return ids;
}

function generateGeneralView(symbols: SysMLSymbol[], lookup: SymbolLookup): MermaidResult {
    const lines: string[] = [
        '%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#e8f5e9", "lineColor": "#546E7A"}}}%%',
        'classDiagram',
    ];
    const rendered = new Set<string>();
    const nodeStyles = new Map<string, string>();  // nodeId → kindLabel for styling
    let elementCount = 0;

    // Build parent→children index (sym.children is not populated by the parser)
    const childrenOf = buildChildrenIndex([...lookup.byId.values()]);

    // Only render definitions and structural usages (skip attributes, docs, metadata, etc.)
    const meaningful = symbols.filter(s =>
        s.kind !== KerMLElementKind.Comment
        && s.kind !== KerMLElementKind.Doc
        && s.kind !== KerMLElementKind.Import
        && s.kind !== KerMLElementKind.Alias
        && s.kind !== KerMLElementKind.Unknown
        && s.kind !== SysMLElementKind.AttributeUsage
        && s.kind !== SysMLElementKind.AttributeDef
        && s.kind !== SysMLElementKind.PortUsage
        // A succession orders two usages and is no class of its own (SysML 7.13.5).
        && !isSuccession(s.kind)
        && !isMetadataContent(s, id => lookup.byId.get(id))
    );

    const displayIds = buildDisplayIds(meaningful, lookup);

    for (const sym of meaningful) {
        const id = displayIds.get(sym.symbolId) ?? nodeId(sym);
        if (rendered.has(id)) continue;
        rendered.add(id);
        elementCount++;

        // Collect members: attributes, ports, nested parts
        const childSymbols = (childrenOf.get(sym.symbolId) ?? [])
            .filter(c =>
                c.kind === SysMLElementKind.AttributeUsage
                || c.kind === SysMLElementKind.PortUsage
                || c.kind === SysMLElementKind.PartUsage
            );

        // Convert kind to camelCase for Mermaid annotation (hyphens break rendering)
        // e.g. "part def" → "PartDef", "port" → "Port", "package" → "Package"
        const kindLabel = sym.kind.keyword
            .split(/\s+/)
            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
            .join('');

        // Track for styling
        nodeStyles.set(id, kindLabel);

        // A class with a name only is shown by its node ID; any other by its display name (`<PD2> PartDef2`, `: Engine`).
        const label = displayName(sym);
        const classDecl = label === sym.name ? `class ${id}` : `class ${id}["${escapeLabel(label)}"]`;
        if (childSymbols.length > 0) {
            lines.push(`    ${classDecl} {`);
            lines.push(`        <<${kindLabel}>>`)
            for (const child of childSymbols) {
                const typeStr = child.typeNames.length > 0 ? ` : ${child.typeNames[0]}` : '';
                const mult = child.multiplicity ? `[${child.multiplicity}]` : '';
                lines.push(`        +${escapeLabel(isAnonymous(child) ? '' : displayName(child))}${typeStr}${mult}`);
            }
            lines.push('    }');
        } else {
            lines.push(`    ${classDecl}`);
            lines.push(`    <<${kindLabel}>> ${id}`);
        }
    }

    // Relationships: specialisation and containment
    for (const sym of meaningful) {
        const id = displayIds.get(sym.symbolId) ?? nodeId(sym);

        for (const typeName of sym.typeNames) {
            const target = lookup.byName.get(typeName)
                ?? [...lookup.byName.values()].find(s => memberNamesOf(s).includes(typeName));
            if (target) {
                const targetId = displayIds.get(target.symbolId) ?? nodeId(target);
                if (rendered.has(targetId)) {
                    lines.push(`    ${targetId} <|-- ${id} : specializes`);
                }
            }
        }

        const owner = ownerOf(sym, lookup);
        if (owner) {
            const parentId = displayIds.get(owner.symbolId) ?? nodeId(owner);
            if (rendered.has(parentId) && rendered.has(id)
                && (isDefinition(sym.kind) || sym.kind === SysMLElementKind.PartUsage)) {
                lines.push(`    ${parentId} *-- ${id} : contains`);
            }
        }
    }

    // Styling — emitted at the end so it never breaks node declarations
    emitStyleDirectives(lines, nodeStyles, 'cssClass');

    return {
        diagram: lines.join('\n'),
        diagramType: 'general',
        description: `General View showing ${elementCount} elements with specialisation and containment relationships`,
        elementCount,
    };
}

// ---------------------------------------------------------------------------
// Action Flow View → Mermaid flowchart
// ---------------------------------------------------------------------------

/** The elements a control flow of an action relates, where they resolve: each as the path of features to it, itself last. */
export type FlowEndLookup = (owner: SysMLSymbol, flow: ControlFlow) => { source?: SysMLSymbol[]; target?: SysMLSymbol[] };

/** Whether a symbol kind is an action or an action node with a keyword of its own (both flow in the action flow view). */
function isActionLike(kind: SysMLElementKind | KerMLElementKind): boolean {
    return kind === SysMLElementKind.ActionUsage
        || kind === SysMLElementKind.PerformActionUsage
        || isActionNode(kind);
}

/**
 * Build the Mermaid node declaration for an action step or control node.
 *
 * Control nodes use SysML v2 graphical notation shapes:
 *   - fork / join  → synchronization bar (rendered as a dark bar-style node)
 *   - decide / merge → diamond (decision/merge notation)
 * Ordinary actions render as a labelled rectangle.
 */
function actionNodeDecl(
    id: string,
    sym: SysMLSymbol,
    indent: string,
    typeSuffix = '',
    name = displayName(sym),
): { line: string; styleKind: string } {
    const label = escapeLabel(name);
    switch (sym.kind) {
        case SysMLElementKind.ForkNode:
            return { line: `${indent}${id}["▬ fork ${label}"]`, styleKind: 'ForkNode' };
        case SysMLElementKind.JoinNode:
            return { line: `${indent}${id}["▬ join ${label}"]`, styleKind: 'JoinNode' };
        case SysMLElementKind.DecisionNode:
            return { line: `${indent}${id}{"decide ${label}"}`, styleKind: 'DecisionNode' };
        case SysMLElementKind.MergeNode:
            return { line: `${indent}${id}{"merge ${label}"}`, styleKind: 'MergeNode' };
        default:
            return { line: `${indent}${id}["▶ ${label}${typeSuffix}"]`, styleKind: 'ActionUsage' };
    }
}

function generateActivityView(symbols: SysMLSymbol[], lookup: SymbolLookup, flowEnds?: FlowEndLookup): MermaidResult {
    const lines: string[] = [
        '%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#e3f2fd", "lineColor": "#546E7A"}}}%%',
        'flowchart TD',
    ];
    const nodeStyles = new Map<string, string>();  // nodeId → kindLabel for styling
    let elementCount = 0;

    // Find action defs and their child actions
    const actionDefs = symbols.filter(s =>
        s.kind === SysMLElementKind.ActionDef
    );
    const actions = symbols.filter(s => isActionLike(s.kind));

    // Build parent→children index (sym.children is not populated by the parser)
    const childrenOf = buildChildrenIndex([...lookup.byId.values()]);

    // The symbol IDs of the actions rendered inside a subgraph
    const drawn = new Set<string>();

    // Render action definitions as subgraphs with their child actions
    for (const def of actionDefs) {
        const defId = nodeId(def);
        lines.push(`    subgraph ${defId}["${escapeLabel(displayName(def))}"]`);
        elementCount++;

        const childActions = (childrenOf.get(def.symbolId) ?? [])
            .filter(c => isActionLike(c.kind));

        for (const action of childActions) {
            const actionId = nodeId(action);
            const { line, styleKind } = actionNodeDecl(actionId, action, '        ');
            lines.push(line);
            drawn.add(action.symbolId);
            nodeStyles.set(actionId, styleKind);
            elementCount++;
        }

        // The node of a flow's end, drawn once. An action declared in `def` is its own node. Any other one, inherited or
        // reached through a type, is told apart by the IDs along its path, as one declared step is a step of each usage
        // that has it (SysML 7.6.1). A name that resolves to no element is a node by its name. An element that is no
        // action is none (SysML 7.17.1).
        const nodeOfEnd = (name: string, path: SysMLSymbol[] = []): string | undefined => {
            const element = path.at(-1);
            if (element && !isActionStep(element.kind)) return undefined;
            const isDeclared = path.length > 0 && isOwnedBy(path[0], def, lookup)
                && path.every((step, i) => i === 0 || step.parentId === path[i - 1].symbolId);
            const id = !element ? safeId(`${nodeKey(def)}::${name}`)
                : isDeclared ? nodeId(element) : safeId([def, ...path].map(step => step.symbolId).join('::'));
            if (element && isDeclared) drawn.add(element.symbolId);
            if (nodeStyles.has(id)) return id;
            const shape = name === 'start' ? `((${escapeLabel(name)}))` : name === 'done' ? `(((${escapeLabel(name)})))` : `["▶ ${escapeLabel(name)}"]`;
            const { line, styleKind } = element ? actionNodeDecl(id, element, '        ', '', isDeclared ? undefined : path.map(displayName).join('.')) : { line: `        ${id}${shape}`, styleKind: 'ActionUsage' };
            lines.push(line);
            nodeStyles.set(id, styleKind);
            elementCount++;
            return id;
        };
        for (const flow of def.controlFlows ?? []) {
            const ends = flowEnds?.(def, flow);
            const sourceId = nodeOfEnd(flow.source, ends?.source);
            const targetId = nodeOfEnd(flow.target, ends?.target);
            if (sourceId === undefined || targetId === undefined) continue;
            const guard = flow.guard ? `|"${escapeLabel(flow.guard)}"|` : '';
            lines.push(`        ${sourceId} -->${guard} ${targetId}`);
        }

        lines.push('    end');
    }

    // Standalone actions (not part of a def)
    for (const action of actions) {
        if (drawn.has(action.symbolId)) continue; // Already rendered inside a subgraph
        const actionId = nodeId(action);
        const typeStr = action.name && action.typeNames.length > 0 ? `\\n: ${action.typeNames[0]}` : '';
        const { line, styleKind } = actionNodeDecl(actionId, action, '    ', typeStr);
        lines.push(line);
        nodeStyles.set(actionId, styleKind);
        elementCount++;
    }

    if (elementCount === 0) {
        return generateGeneralView(symbols, lookup);
    }

    // Styling
    emitStyleDirectives(lines, nodeStyles, 'style');

    return {
        diagram: lines.join('\n'),
        diagramType: 'activity',
        description: `Activity View showing ${elementCount} actions and declared control flow`,
        elementCount,
    };
}

// ---------------------------------------------------------------------------
// State → Mermaid stateDiagram-v2
// ---------------------------------------------------------------------------

function generateStateView(symbols: SysMLSymbol[], lookup: SymbolLookup): MermaidResult {
    const lines: string[] = [
        '%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#f3e5f5", "lineColor": "#546E7A"}}}%%',
        'stateDiagram-v2',
    ];
    const nodeStyles = new Map<string, string>();  // nodeId → kindLabel for styling
    let elementCount = 0;

    const stateDefs = symbols.filter(s => s.kind === SysMLElementKind.StateDef);
    const states = symbols.filter(s =>
        s.kind === SysMLElementKind.StateUsage
        || s.kind === SysMLElementKind.ExhibitStateUsage
    );
    const transitions = symbols.filter(s => s.kind === SysMLElementKind.TransitionUsage);

    // Build parent→children index (sym.children is not populated by the parser)
    const childrenOf = buildChildrenIndex([...lookup.byId.values()]);

    // State definitions as composite states
    for (const def of stateDefs) {
        const defId = nodeId(def);
        lines.push(`    state "${escapeLabel(displayName(def))}" as ${defId} {`);
        nodeStyles.set(defId, 'StateDef');
        elementCount++;

        const childStates = (childrenOf.get(def.symbolId) ?? [])
            .filter(c => c.kind === SysMLElementKind.StateUsage || c.kind === SysMLElementKind.ExhibitStateUsage);

        for (const child of childStates) {
            const childId = nodeId(child);
            lines.push(`        ${childId} : ${escapeLabel(displayName(child))}`);
            nodeStyles.set(childId, 'StateUsage');
            elementCount++;
        }

        lines.push('    }');
    }

    // Standalone states
    for (const state of states) {
        if (stateDefs.some(d => d.symbolId === state.parentId)) {
            continue;
        }
        const stateId = nodeId(state);
        lines.push(`    ${stateId} : ${escapeLabel(displayName(state))}`);
        nodeStyles.set(stateId, 'StateUsage');
        elementCount++;
    }

    // Transitions
    for (const trans of transitions) {
        if (!trans.source || !trans.target) continue;

        const resolveEndpointId = (reference: string): string => {
            const qualifiedReference = reference.replace(/\./g, '::');
            const owner = ownerOf(trans, lookup);
            const ownerName = owner?.qualifiedName;
            const relativeName = ownerName
                ? `${ownerName}::${qualifiedReference}`
                : qualifiedReference;
            const endpoint = (owner && ownedMemberByPath(owner, qualifiedReference.split('::'), childrenOf))
                ?? lookup.byName.get(relativeName)
                ?? lookup.byName.get(qualifiedReference)
                ?? lookup.byName.get(reference);
            return endpoint ? nodeId(endpoint) : safeId(reference);
        };

        const srcId = resolveEndpointId(trans.source);
        const tgtId = resolveEndpointId(trans.target);
        const label = trans.transitionTrigger
            ? ` : ${escapeLabel(trans.transitionTrigger)}`
            : '';
        lines.push(`    ${srcId} --> ${tgtId}${label}`);
    }

    if (elementCount === 0) {
        return generateGeneralView(symbols, lookup);
    }

    // Styling
    emitStyleDirectives(lines, nodeStyles, 'class');

    return {
        diagram: lines.join('\n'),
        diagramType: 'state',
        description: `State View showing ${elementCount} states and transitions`,
        elementCount,
    };
}

// ---------------------------------------------------------------------------
// Interconnection → Mermaid flowchart (parts + ports + connections)
// ---------------------------------------------------------------------------

function generateInterconnectionView(symbols: SysMLSymbol[], lookup: SymbolLookup): MermaidResult {
    const lines: string[] = [
        '%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#f1f8e9", "lineColor": "#546E7A"}}}%%',
        'flowchart LR',
    ];
    const nodeStyles = new Map<string, string>();  // nodeId → kindLabel for styling
    let elementCount = 0;

    const parts = symbols.filter(s =>
        s.kind === SysMLElementKind.PartDef || s.kind === SysMLElementKind.PartUsage
    );
    const connections = symbols.filter(s =>
        s.kind === SysMLElementKind.ConnectionUsage
        || s.kind === SysMLElementKind.InterfaceUsage
    );

    // Build parent→children index (sym.children is not populated by the parser)
    const childrenOf = buildChildrenIndex([...lookup.byId.values()]);

    for (const part of parts) {
        const id = nodeId(part);
        const label = escapeLabel(displayName(part));
        const typeStr = part.name && part.typeNames.length > 0 ? `\\n: ${part.typeNames[0]}` : '';

        // Parts with ports get rendered as subgraphs
        const ports = (childrenOf.get(part.symbolId) ?? [])
            .filter(c => c.kind === SysMLElementKind.PortUsage);

        if (ports.length > 0) {
            lines.push(`    subgraph ${id}["■ ${label}${typeStr}"]`);
            for (const port of ports) {
                const portId = nodeId(port);
                const portLabel = escapeLabel(displayName(port));
                const portType = port.typeNames.length > 0 ? ` : ${port.typeNames[0]}` : '';
                lines.push(`        ${portId}(("${portLabel}${portType}"))`);
                nodeStyles.set(portId, 'Port');
                elementCount++;
            }
            lines.push('    end');
        } else {
            lines.push(`    ${id}["■ ${label}${typeStr}"]`);
        }
        nodeStyles.set(id, isDefinition(part.kind) ? 'PartDef' : 'Part');
        elementCount++;
    }

    // Connections as edges
    for (const conn of connections) {
        if (conn.typeNames.length >= 2) {
            const srcId = safeId(conn.typeNames[0]);
            const tgtId = safeId(conn.typeNames[1]);
            const edgeLabel = conn.name || conn.specialization;
            const label = edgeLabel ? ` |${escapeLabel(edgeLabel)}|` : '';
            lines.push(`    ${srcId} <-->${label} ${tgtId}`);
        }
    }

    if (elementCount === 0) {
        return generateGeneralView(symbols, lookup);
    }

    // Styling
    emitStyleDirectives(lines, nodeStyles, 'style');

    return {
        diagram: lines.join('\n'),
        diagramType: 'interconnection',
        description: `Interconnection View showing ${elementCount} parts, ports, and connections`,
        elementCount,
    };
}

// ---------------------------------------------------------------------------
// Sequence → Mermaid sequenceDiagram
// ---------------------------------------------------------------------------

function generateSequenceView(symbols: SysMLSymbol[], lookup: SymbolLookup): MermaidResult {
    const lines: string[] = [
        '%%{init: {"theme": "base", "themeVariables": {"actorBkg": "#e0f7fa", "actorTextColor": "#006064", "signalColor": "#546E7A", "labelBoxBkgColor": "#e8f5e9"}}}%%',
        'sequenceDiagram',
    ];
    let elementCount = 0;

    // Collect candidate participants.
    // Prefer part usages (instances) over part defs (types) — usages represent
    // the actual swim-lane participants; defs are just their types.
    const partUsages = symbols.filter(s =>
        s.kind === SysMLElementKind.PartUsage
        || s.kind === SysMLElementKind.OccurrenceUsage
        || s.kind === SysMLElementKind.ActorUsage
    );
    const partDefs = symbols.filter(s =>
        s.kind === SysMLElementKind.PartDef
        || s.kind === SysMLElementKind.OccurrenceDef
    );
    const participants = partUsages.length >= 2 ? partUsages
        : partDefs.length >= 2 ? partDefs
            : [...partUsages, ...partDefs];

    // Collect messages: action usages that represent interactions
    const messages = symbols.filter(s =>
        s.kind === SysMLElementKind.ActionUsage
        || s.kind === SysMLElementKind.PerformActionUsage
    );

    // Declare participants
    for (const p of participants) {
        const label = escapeLabel(displayName(p));
        if (p.kind === SysMLElementKind.ActorUsage) {
            lines.push(`    actor ${nodeId(p)} as ${label}`);
        } else {
            lines.push(`    participant ${nodeId(p)} as ${label}`);
        }
        elementCount++;
    }

    // Generate messages from action usages.
    // Routing strategy:
    //   1. If the action has ≥2 typeNames, use them as source→target.
    //   2. Otherwise use a "cascade forward, then return" pattern:
    //      first half of messages flow P0→P1→P2→…→Pn,
    //      second half return Pn→…→P1→P0.
    //      This models a natural request-response chain.
    if (messages.length > 0 && participants.length >= 2) {
        const pIds = participants.map(p => nodeId(p));
        const n = pIds.length;

        for (let i = 0; i < messages.length; i++) {
            const msg = messages[i];
            const label = escapeLabel(displayName(msg));

            let srcIdx: number;
            let tgtIdx: number;

            if (msg.typeNames.length >= 2) {
                // Explicit source/target from type annotations
                srcIdx = participants.findIndex(p => p.name === msg.typeNames[0]);
                tgtIdx = participants.findIndex(p => p.name === msg.typeNames[1]);
                if (srcIdx < 0) srcIdx = 0;
                if (tgtIdx < 0) tgtIdx = Math.min(1, n - 1);
            } else {
                // Cascade: forward through participants, then return
                const forwardSteps = n - 1; // P0→P1→…→P(n-1)
                if (i < forwardSteps) {
                    srcIdx = i;
                    tgtIdx = i + 1;
                } else {
                    // Return leg: mirror back
                    const returnStep = i - forwardSteps;
                    srcIdx = Math.max(0, n - 1 - returnStep);
                    tgtIdx = Math.max(0, n - 2 - returnStep);
                }
            }

            lines.push(`    ${pIds[srcIdx]}->>+${pIds[tgtIdx]}: ${label}`);
            lines.push(`    ${pIds[tgtIdx]}-->>-${pIds[srcIdx]}: done`);
            elementCount++;
        }
    } else if (messages.length > 0) {
        // Not enough participants — render as notes
        for (const msg of messages) {
            lines.push(`    Note over ${participants.length > 0 ? nodeId(participants[0]) : 'System'}: ${escapeLabel(displayName(msg))}`);
            elementCount++;
        }
    }

    if (elementCount === 0) {
        return generateGeneralView(symbols, lookup);
    }

    return {
        diagram: lines.join('\n'),
        diagramType: 'sequence',
        description: `Sequence View showing ${participants.length} participants and ${messages.length} interactions`,
        elementCount,
    };
}

// ---------------------------------------------------------------------------
// Use Case → Mermaid flowchart (actors + use cases + relationships)
// ---------------------------------------------------------------------------

function generateUseCaseView(symbols: SysMLSymbol[], lookup: SymbolLookup): MermaidResult {
    const lines: string[] = [
        '%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#e1f5fe", "lineColor": "#546E7A"}}}%%',
        'flowchart LR',
    ];
    const nodeStyles = new Map<string, string>();  // nodeId → kindLabel for styling
    let elementCount = 0;

    // ── Collect by kind ──────────────────────────────────────────────────
    const actors = symbols.filter(s => s.kind === SysMLElementKind.ActorUsage);
    const subjects = symbols.filter(s => s.kind === SysMLElementKind.SubjectUsage);
    const stakeholders = symbols.filter(s => s.kind === SysMLElementKind.StakeholderUsage);
    const allUseCaseDefs = symbols.filter(s => s.kind === SysMLElementKind.UseCaseDef);
    const allUseCaseUsages = symbols.filter(s => s.kind === SysMLElementKind.UseCaseUsage);
    const includes = symbols.filter(s => s.kind === SysMLElementKind.IncludeUseCaseUsage);

    // ── De-duplicate: keep defs; drop usages whose type matches a def ───
    const untypedUsages = allUseCaseUsages.filter(u =>
        !u.typeNames.some(t => {
            const resolved = lookup.byName.get(t)
                ?? [...lookup.byName.values()].find(s => memberNamesOf(s).includes(t));
            return resolved && resolved.kind === SysMLElementKind.UseCaseDef;
        }),
    );
    const canonicalUseCases = [...allUseCaseDefs, ...untypedUsages];

    // ── Actors — rendered OUTSIDE the system-boundary subgraph ──────────
    // In SysML v2, actor usages live inside use case def bodies (not at
    // package level).  The same actor name may appear in multiple use case
    // defs, so we de-duplicate by name for node rendering and keep every
    // occurrence for association arrows. An anonymous actor goes by its
    // display text, so `actor : User;` in several use cases is one node.
    const uniqueActorNames = new Map<string, SysMLSymbol>(); // display text → first occurrence
    for (const a of actors) {
        if (!uniqueActorNames.has(displayName(a))) uniqueActorNames.set(displayName(a), a);
    }

    lines.push('    %% Actors');
    for (const [name] of uniqueActorNames) {
        const id = `actor_${safeId(name)}`;
        lines.push(`    ${id}{{"🧑 ${escapeLabel(name)}"}}`);
        nodeStyles.set(id, 'ActorUsage');
        elementCount++;
    }

    // ── System-boundary subgraphs (one per package) ─────────────────────
    const packages = symbols.filter(s => s.kind === KerMLElementKind.Package);
    const renderedUCs = new Set<string>();

    for (const pkg of packages) {
        const pkgId = nodeId(pkg);
        // Gather canonical use cases that are direct or nested children of
        // this package (but NOT actors — they live outside the boundary).
        const childUCs = canonicalUseCases.filter(uc => isOwnedBy(uc, pkg, lookup));

        if (childUCs.length > 0) {
            lines.push(`    subgraph ${pkgId}["📦 ${escapeLabel(displayName(pkg))}"]`);
            nodeStyles.set(pkgId, 'Package');

            for (const uc of childUCs) {
                const ucId = nodeId(uc);
                lines.push(`        ${ucId}(["${escapeLabel(displayName(uc))}"])`);
                nodeStyles.set(ucId, 'UseCaseDef');
                renderedUCs.add(uc.symbolId);
                elementCount++;
            }

            lines.push('    end');
            elementCount++;
        }
    }

    // Render use cases not inside any package
    for (const uc of canonicalUseCases) {
        if (renderedUCs.has(uc.symbolId)) continue;
        const ucId = nodeId(uc);
        lines.push(`    ${ucId}(["${escapeLabel(displayName(uc))}"])`);
        nodeStyles.set(ucId, 'UseCaseDef');
        renderedUCs.add(uc.symbolId);
        elementCount++;
    }

    // ── Actor → Use-Case associations ───────────────────────────────────
    // Track emitted edges to avoid duplicates when the same actor name
    // appears in multiple use case defs pointing to the same target.
    const emittedEdges = new Set<string>();
    lines.push('    %% Associations');
    for (const actor of actors) {
        const actorId = `actor_${safeId(displayName(actor))}`;

        // Case A: Actor is nested inside a UseCaseDef → explicit participation
        const parentSym = ownerOf(actor, lookup);
        if (parentSym && parentSym.kind === SysMLElementKind.UseCaseDef) {
            const ucId = nodeId(parentSym);
            const edgeKey = `${actorId}-->${ucId}`;
            if (!emittedEdges.has(edgeKey)) {
                lines.push(`    ${actorId} --> ${ucId}`);
                emittedEdges.add(edgeKey);
            }
            continue;
        }

        // Case B: Actor at package/root level → connect to all sibling
        // canonical use cases (standard UML heuristic).
        const siblings = canonicalUseCases.filter(uc =>
            uc.parentId === actor.parentId,
        );
        for (const uc of siblings) {
            const ucId = nodeId(uc);
            const edgeKey = `${actorId}-->${ucId}`;
            if (!emittedEdges.has(edgeKey)) {
                lines.push(`    ${actorId} --> ${ucId}`);
                emittedEdges.add(edgeKey);
            }
        }
    }

    // ── «include» relationships (dashed arrows) ─────────────────────────
    for (const inc of includes) {
        if (inc.typeNames.length === 0) continue;
        const targetName = inc.typeNames[0];
        const target = lookup.byName.get(targetName)
            ?? [...lookup.byName.values()].find(s => memberNamesOf(s).includes(targetName));
        if (!target) continue;

        // Source is the parent element (ideally a UseCaseDef).
        const src = ownerOf(inc, lookup);
        if (src && (src.kind === SysMLElementKind.UseCaseDef
            || src.kind === SysMLElementKind.UseCaseUsage)) {
            lines.push(`    ${nodeId(src)} -.->|"«include»"| ${nodeId(target)}`);
        }
        // If the include lives at package level we can't determine a source
        // use case, so we omit the arrow rather than draw a misleading one.
    }

    // ── Subject nodes ───────────────────────────────────────────────────
    for (const subj of subjects) {
        const subjId = nodeId(subj);
        lines.push(`    ${subjId}["📋 ${escapeLabel(displayName(subj))}"]`);
        nodeStyles.set(subjId, 'SubjectUsage');
        elementCount++;
    }

    // ── Stakeholder nodes ───────────────────────────────────────────────
    for (const sh of stakeholders) {
        const shId = nodeId(sh);
        lines.push(`    ${shId}{{"👤 ${escapeLabel(displayName(sh))}"}}`);
        nodeStyles.set(shId, 'StakeholderUsage');
        elementCount++;

        // Connect stakeholder to its parent requirement
        const parentSym = ownerOf(sh, lookup);
        if (parentSym && (parentSym.kind === SysMLElementKind.RequirementDef
            || parentSym.kind === SysMLElementKind.RequirementUsage)) {
            const reqId = nodeId(parentSym);
            lines.push(`    ${shId} -.->|"«stakeholder»"| ${reqId}`);
        }
    }

    if (elementCount === 0) {
        return generateGeneralView(symbols, lookup);
    }

    // Styling
    emitStyleDirectives(lines, nodeStyles, 'style');

    return {
        diagram: lines.join('\n'),
        diagramType: 'usecase',
        description: `Use Case View showing ${actors.length} actors and ${canonicalUseCases.length} use cases`,
        elementCount,
    };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generate a Mermaid diagram from SysML symbols.
 *
 * @param symbols    The symbols to visualise
 * @param allSymbols All symbols in the symbol table (for cross-reference lookup)
 * @param diagramType  Optional override; auto-detected if omitted
 * @param flowEnds   The elements a control flow relates (`SymbolTable.elementPathsAtFlowEnds`); without it, its ends are nodes by their names
 */
export function generateMermaidDiagram(
    symbols: SysMLSymbol[],
    allSymbols: SysMLSymbol[],
    diagramType?: DiagramType,
    flowEnds?: FlowEndLookup,
): MermaidResult {
    // Build lookups for cross-references: by name, and by symbol ID for owners
    const lookup: SymbolLookup = { byName: new Map(), byId: new Map() };
    for (const s of allSymbols) {
        if (s.qualifiedName !== undefined) lookup.byName.set(s.qualifiedName, s);
        // Also index by simple name for type lookups
        for (const name of memberNamesOf(s)) {
            if (!lookup.byName.has(name)) lookup.byName.set(name, s);
        }
        lookup.byId.set(s.symbolId, s);
    }

    const type = diagramType ?? inferDiagramType(symbols);

    switch (type) {
        case 'activity':
            return generateActivityView(symbols, lookup, flowEnds);
        case 'state':
            return generateStateView(symbols, lookup);
        case 'sequence':
            return generateSequenceView(symbols, lookup);
        case 'usecase':
            return generateUseCaseView(symbols, lookup);
        case 'interconnection':
            return generateInterconnectionView(symbols, lookup);
        case 'general':
        default:
            return generateGeneralView(symbols, lookup);
    }
}

/**
 * Diff two sets of symbols and return only those that are new or changed.
 */
export function diffSymbols(
    originalSymbols: SysMLSymbol[],
    modifiedSymbols: SysMLSymbol[],
): { added: SysMLSymbol[]; changed: SysMLSymbol[]; removed: string[]; unchanged: SysMLSymbol[] } {
    // Matched by symbol ID: stable across edits, for anonymous elements too
    const origMap = new Map(originalSymbols.map(s => [s.symbolId, s]));
    const modMap = new Map(modifiedSymbols.map(s => [s.symbolId, s]));

    const added: SysMLSymbol[] = [];
    const changed: SysMLSymbol[] = [];
    const unchanged: SysMLSymbol[] = [];
    const removed: string[] = [];

    for (const [id, sym] of modMap) {
        const orig = origMap.get(id);
        if (!orig) {
            added.push(sym);
        } else if (
            orig.kind !== sym.kind
            || orig.typeNames.join(',') !== sym.typeNames.join(',')
            || orig.children.length !== sym.children.length
            || orig.multiplicity !== sym.multiplicity
            || orig.documentation !== sym.documentation
            || orig.source !== sym.source
            || orig.target !== sym.target
            || orig.transitionTrigger !== sym.transitionTrigger
            || JSON.stringify(orig.controlFlows) !== JSON.stringify(sym.controlFlows)
        ) {
            changed.push(sym);
        } else {
            unchanged.push(sym);
        }
    }

    for (const [id, orig] of origMap) {
        if (!modMap.has(id)) {
            removed.push(orig.qualifiedName ?? orig.name);
        }
    }

    return { added, changed, removed, unchanged };
}
