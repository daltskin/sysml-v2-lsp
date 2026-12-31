/**
 * Matches each declaration of a document of the textual library to the element of the release's XMI it declares, so the
 * library's model (`library-model.ts`) has the position of every declared element, unnamed ones included. The textual
 * library has no IDs and an unnamed element no qualified name, so they are matched by structure: owners first, and in
 * each owner by element kind and effective name, those of the same kind and name in document order, which the XMI keeps.
 */
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { languageOf } from '../server/src/language/languages.js';
import { elementKindOf } from '../server/src/library/standardLibraryElementKinds.js';
import { parseDocument } from '../server/src/parser/parseDocument.js';
import { getKind, SysMLElementKind, type SysMLSymbol } from '../server/src/symbols/sysmlElements.js';
import { SymbolTable } from '../server/src/symbols/symbolTable.js';
import type { XmiNode } from './xmiReader.js';

/** How `matchDeclarations` reads an XMI node. */
export interface XmiElementReader {
    /** The metaclass of an element or relationship; `Alias` for a membership that is an alias. */
    metaclassOf(node: XmiNode): string;
    /** The effective name of an element or alias, else its short name; none when it has neither. */
    nameOf(node: XmiNode): string | undefined;
    /** Whether a relationship owns an element, or is an alias. */
    ownsElement(relationship: XmiNode): boolean;
    /** Whether the server gives an element or relationship no element of its own, so what is below it belongs to its owner. */
    isTransparent(node: XmiNode): boolean;
}

/** The declarations of a document, matched. */
export interface MatchedDeclarations {
    /** The declaration of each XMI element that has one. */
    declarationOf: Map<XmiNode, SysMLSymbol>;
    /** The declarations no single element could be found for. */
    unmatched: SysMLSymbol[];
}

/** Which of an XMI element's descendants `elementsBelow` gives. */
type Reach = 'owned' | 'all';

/**
 * The steps in which an owner's declarations are matched, each for what the ones before left: among what the owner owns;
 * for a declaration the server gives this owner though it is in the body of a loop or if (`BODY_IN_OWNER`) or of an
 * element the server has none for, among everything below it that is not another declaration's; and for one the release resolved to an element without a name, by its kind alone.
 */
const STEPS: readonly { reach: Reach; byName: boolean }[] = [
    { reach: 'owned', byName: true },
    { reach: 'all', byName: true },
    { reach: 'all', byName: false },
];

/** The actions whose bodies the server has no element for (SysML 7.17.11, 7.17.12): it gives what they declare to the action's owner. */
const BODY_IN_OWNER: ReadonlySet<SysMLSymbol['kind']> = new Set([SysMLElementKind.IfActionUsage, SysMLElementKind.WhileLoopActionUsage, SysMLElementKind.ForLoopActionUsage]);

/**
 * Match the declarations of the library document `path` with text `content` to the elements of `root`, the root
 * namespace of its XMI. Declarations are matched only when there are as many elements of their kind and name.
 */
export function matchDeclarations(path: string, content: string, root: XmiNode, reader: XmiElementReader): MatchedDeclarations {
    const uri = pathToFileURL(join('/sysml.library', path)).toString();
    const table = new SymbolTable();
    table.build(uri, parseDocument(content, languageOf(uri)));
    const membersOf = new Map<SysMLSymbol | undefined, SysMLSymbol[]>();
    // A conjugated port definition is implied (SysML 8.3.12.2): the text's conjugate stands at its original's declaration.
    for (const symbol of table.getSymbolsForUri(uri).filter(declared => !declared.conjugated)) {
        const owner = table.getDeclaringOwner(symbol);
        const members = membersOf.get(owner);
        if (members) members.push(symbol);
        else membersOf.set(owner, [symbol]);
    }

    const declarationOf = new Map<XmiNode, SysMLSymbol>();
    const unmatched: SysMLSymbol[] = [];
    const owners: { symbol?: SysMLSymbol; node: XmiNode }[] = [{ node: root }];
    for (let index = 0; index < owners.length; index++) {
        const { symbol: ownerSymbol, node: owner } = owners[index];
        let left = membersOf.get(ownerSymbol) ?? [];
        for (const { reach, byName } of STEPS) {
            if (left.length === 0) break;
            const elements = elementsBelow(owner, reach, declarationOf, reader);
            const next: SysMLSymbol[] = [];
            for (const group of groupsOf(left, byName)) {
                const [first] = group;
                const nodes = elements.filter(node => (!byName || reader.nameOf(node) === (first.name || first.shortName || undefined))
                    && elementKindOf(reader.metaclassOf(node), node.parent && reader.metaclassOf(node.parent)) === first.kind);
                if (nodes.length !== group.length) {
                    next.push(...group);
                    continue;
                }
                group.forEach((declared, position) => {
                    declarationOf.set(nodes[position], declared);
                    owners.push({ symbol: declared, node: nodes[position] });
                });
            }
            left = next;
        }
        unmatched.push(...left);
    }
    return { declarationOf, unmatched };
}

/** `symbols` in document order, grouped by element kind and, with `byName`, name. */
function groupsOf(symbols: readonly SysMLSymbol[], byName: boolean): SysMLSymbol[][] {
    const groups = new Map<string, SysMLSymbol[]>();
    const inOrder = [...symbols].sort((a, b) => a.range.start.line - b.range.start.line || a.range.start.character - b.range.start.character);
    for (const symbol of inOrder) {
        const key = [symbol.kind.metaclass, getKind(symbol.kind), byName ? symbol.name || symbol.shortName || '' : ''].join('\0');
        const group = groups.get(key);
        if (group) group.push(symbol);
        else groups.set(key, [symbol]);
    }
    return [...groups.values()];
}

/**
 * The elements and aliases below `owner`, in document order, that are no declaration's yet: those it owns, itself or
 * through what the server has no element for; with reach `all`, also those its undeclared elements, loops and ifs own,
 * at any depth.
 */
function elementsBelow(owner: XmiNode, reach: Reach, declarationOf: ReadonlyMap<XmiNode, SysMLSymbol>, reader: XmiElementReader): XmiNode[] {
    const found: XmiNode[] = [];
    const pending = [...owner.children].reverse();
    for (let node = pending.pop(); node; node = pending.pop()) {
        const declared = declarationOf.get(node);
        if (declared) {
            if (reach === 'all' && BODY_IN_OWNER.has(declared.kind)) pending.push(...[...node.children].reverse());
            continue;
        }
        if (node.tag === 'ownedRelationship') {
            if (reader.metaclassOf(node) === 'Alias') found.push(node);
            else if (reader.ownsElement(node)) pending.push(...[...node.children].reverse());
        } else if (node.tag === 'ownedRelatedElement') {
            found.push(node);
            if (reach === 'all' || isBelowTransparent(node, owner, reader)) pending.push(...[...node.children].reverse());
        }
    }
    return found;
}

/** Whether `node`, or an element or relationship from it up to `owner`, is one the server has no element for. */
function isBelowTransparent(node: XmiNode, owner: XmiNode, reader: XmiElementReader): boolean {
    for (let current: XmiNode | undefined = node; current && current !== owner; current = current.parent) {
        if (reader.isTransparent(current)) return true;
    }
    return false;
}
