/**
 * The standard library at run time, from its model (`standardLibraryModel.ts`): every library
 * element and relationship by its standard ID (KerML 9.1, SysML 9.1), with the targets of its
 * relationships resolved as the release resolved them, so no library name is ever resolved again.
 * Immutable and loaded once per process; the element registry reads it for an ID that is not a
 * workspace element's, and the resolver computes a library namespace's member table from it alone.
 */

import type { Position, Range } from 'vscode-languageserver';
import type { RegistryElement, RegistryRelationship } from '../symbols/elementRegistry.js';
import { ImportTarget, isType, kindLanguage, SysMLSymbol } from '../symbols/sysmlElements.js';
import { isPositionInRange } from '../parser/positionUtils.js';
import { loadLibraryModel } from '../platform/libraryFiles.js';
import { canonicalLibraryUri } from '../utils/documentUri.js';
import { joinQualifiedName } from '../utils/identUtils.js';
import { elementKindOf } from './standardLibraryElementKinds.js';
import { initStandardLibraryFiles } from './standardLibraryFiles.js';
import {
    STANDARD_LIBRARY_MODEL_VERSION, StandardLibraryModel, StandardLibraryModelElement, StandardLibraryRange,
} from './standardLibraryModel.js';

/** The standard library, by ID: its elements, relationships and top-level packages, and a symbol for each element on demand. */
export class StandardLibrary {
    /** The library release the model was built from. */
    readonly release: string;
    private readonly modelElements = new Map<string, StandardLibraryModelElement>();
    /** The IDs of the elements that are a member of their owner: all but those declared in an expression (`StandardLibraryModelElement.owner`). */
    private readonly memberIds = new Set<string>();
    private readonly elements = new Map<string, RegistryElement>();
    private readonly relationships = new Map<string, RegistryRelationship>();
    /** The relationships declared on their own (KerML 8.2.4.1.2), by the ID of their specific. */
    private readonly standaloneBySpecific = new Map<string, RegistryRelationship[]>();
    /** The relationship each library symbol's import is (`relationshipOf`). */
    private readonly importRelationships = new WeakMap<ImportTarget, RegistryRelationship>();
    /** The symbols built so far (`symbolOf`), kept for the process: the library never changes. */
    private readonly symbols = new Map<string, SysMLSymbol>();
    private readonly rootIds: string[] = [];
    /** The names and short names of the members of the library's types (`hasTypeMember`), collected on first use. */
    private typeMemberNames?: Set<string>;
    /** Each document's URI, by its index in the model's `files`. */
    private readonly uris: string[];
    /** The IDs of the elements each document declares, in document order, by the document's canonical URI (`canonicalLibraryUri`). */
    private readonly declaredByUri = new Map<string, string[]>();

    /**
     * @param model the model, as read from its file
     * @param uriOf the URI of a document of the textual library, by its path relative to the library's directory
     * @throws Error when the model is of another version, or an element's metaclass has no kind
     */
    constructor(model: StandardLibraryModel, uriOf: (file: string) => string) {
        if (model.version !== STANDARD_LIBRARY_MODEL_VERSION) {
            throw new Error(`The standard library model has version ${model.version}; this server reads version ${STANDARD_LIBRARY_MODEL_VERSION}`);
        }
        this.release = model.release;
        this.uris = model.files.map(uriOf);
        for (const uri of this.uris) this.declaredByUri.set(canonicalLibraryUri(uri), []);
        for (const element of model.elements) {
            this.modelElements.set(element.id, element);
            for (const id of element.members ?? []) this.memberIds.add(id);
        }
        for (const element of model.elements) this.addElement(element);
        for (const element of model.elements) {
            if (element.file !== undefined && element.range) this.declaredByUri.get(canonicalLibraryUri(this.uris[element.file]))?.push(element.id);
        }
    }

    /** Whether `uri` is a document of the textual library, however it is spelled (`canonicalLibraryUri`). */
    isLibraryDocument(uri: string): boolean {
        return this.declaredByUri.has(canonicalLibraryUri(uri));
    }

    /** The symbols of the elements the library document `uri` declares, owners before their members; none for any other URI. */
    symbolsOfDocument(uri: string): SysMLSymbol[] {
        return (this.declaredByUri.get(canonicalLibraryUri(uri)) ?? []).map(id => this.symbolOf(id)!);
    }

    /** The innermost element the library document `uri` declares at `position`, by the model's ranges; none outside every declaration. */
    symbolAt(uri: string, position: Position): SysMLSymbol | undefined {
        let innermost: SysMLSymbol | undefined;
        for (const symbol of this.symbolsOfDocument(uri)) {
            if (isPositionInRange(position, symbol.range) && (!innermost || isPositionInRange(symbol.range.start, innermost.range))) innermost = symbol;
        }
        return innermost;
    }

    /**
     * The general of one of the element `id`'s own specializations (a typing, subsetting, redefinition, specialization or
     * conjugation; not one declared on its own, nor a feature chain), when `segments` name it: its last segment the general's
     * name or short name, and each one before it that of the general's owner in turn. An owner without a name in the library,
     * as a result parameter, whose name is that of the one it redefines (KerML 8.3.3.3.4), is named by its segment when its
     * own owner is by the one before. The IDs, one for each segment, of the elements they name; none when no general is named so.
     */
    generalNamed(id: string, segments: readonly string[]): string[] | undefined {
        const isNamed = (element: StandardLibraryModelElement | undefined, name: string) => element?.name === name || element?.shortName === name;
        for (const relationship of this.modelElements.get(id)?.relationships ?? []) {
            if (relationship.specific !== undefined || relationship.specificChain || relationship.chain) continue;
            const ids: string[] = [];
            let current: StandardLibraryModelElement | undefined = this.modelElements.get(relationship.target);
            for (let index = segments.length - 1; index >= 0 && current; index--) {
                const owner: StandardLibraryModelElement | undefined = current.owner === undefined ? undefined : this.modelElements.get(current.owner);
                const isUnnamedOwner = ids.length > 0 && index > 0 && current.name === undefined && current.shortName === undefined &&
                    isNamed(owner, segments[index - 1]);
                if (!isNamed(current, segments[index]) && !isUnnamedOwner) break;
                ids.unshift(current.id);
                current = owner;
            }
            if (ids.length === segments.length) return ids;
        }
        return undefined;
    }

    /** The library element with `id`, if any. */
    getElement(id: string): RegistryElement | undefined {
        return this.elements.get(id);
    }

    /** The library relationship with `id`, if any. */
    getRelationship(id: string): RegistryRelationship | undefined {
        return this.relationships.get(id);
    }

    /** The library's top-level packages, in the model's order. */
    getRootIds(): readonly string[] {
        return this.rootIds;
    }

    /** The top-level package that directly or indirectly owns the element with `id`; none for that package itself. */
    packageOf(id: string): RegistryElement | undefined {
        let element = this.elements.get(id);
        while (element?.ownerId !== undefined) element = this.elements.get(element.ownerId);
        return element?.symbolId === id ? undefined : element;
    }

    /** The relationships declared on their own whose specific is the element with `id`. */
    standaloneOf(id: string): readonly RegistryRelationship[] {
        return this.standaloneBySpecific.get(id) ?? [];
    }

    /** The relationship an import of a library symbol is; none for any other import. */
    relationshipOf(parsed: ImportTarget): RegistryRelationship | undefined {
        return this.importRelationships.get(parsed);
    }

    /** For a library alias, the ID of the element it is for (KerML 7.2.5.2); none for any other element. */
    aliasTargetOf(id: string): string | undefined {
        return this.modelElements.get(id)?.target;
    }

    /**
     * Whether a type of the library has a member by the name or short name `name`, which a workspace type may inherit by a
     * specialization its kind implies (SysML 8.4.1). A parameter of an expression body is a member of the body, not of the type.
     */
    hasTypeMember(name: string): boolean {
        if (!this.typeMemberNames) {
            this.typeMemberNames = new Set();
            for (const { symbolId, ownerId, name: memberName, shortName } of this.elements.values()) {
                const owner = ownerId === undefined ? undefined : this.elements.get(ownerId);
                if (!owner || !isType(owner.kind) || !this.memberIds.has(symbolId)) continue;
                if (memberName !== undefined) this.typeMemberNames.add(memberName);
                if (shortName !== undefined) this.typeMemberNames.add(shortName);
            }
        }
        return this.typeMemberNames.has(name);
    }

    /** Whether `symbol` is a library element's symbol (`symbolOf`). */
    isLibrarySymbol(symbol: SysMLSymbol): boolean {
        return this.symbols.get(symbol.symbolId) === symbol;
    }

    /** Whether the library element with `id` is a directed feature other than a result parameter (KerML 7.4.7.2). */
    isParameter(id: string): boolean {
        const element = this.modelElements.get(id);
        return element?.properties?.direction !== undefined && element.membership !== 'ReturnParameterMembership';
    }

    /** The symbol of the library element with `id`, built on first use and kept; none for an ID of no library element. */
    symbolOf(id: string): SysMLSymbol | undefined {
        const cached = this.symbols.get(id);
        if (cached) return cached;
        const element = this.modelElements.get(id);
        const registered = this.elements.get(id);
        if (!element || !registered) return undefined;
        const symbol = this.buildSymbol(element, registered);
        this.symbols.set(id, symbol);
        return symbol;
    }

    private addElement(element: StandardLibraryModelElement): void {
        const kind = elementKindOf(element.metaclass, element.membership);
        if (!kind) throw new Error(`The standard library model has element ${element.id} of metaclass ${element.metaclass}, which has no element kind`);
        const declarations = element.file === undefined || !element.range ? [] : [{ uri: this.uris[element.file], range: toRange(element.range) }];
        const ownedRelationshipIds: string[] = [];
        for (const relationship of element.relationships ?? []) {
            const specificId = relationship.specific;
            const registered: RegistryRelationship = {
                symbolId: relationship.id,
                // A port conjugation: the conjugate inherits the original's visible and protected memberships (KerML 7.3.2.4,
                // SysML 8.3.12.2), as from a general; only their directions are reversed, which no name resolution reads.
                kind: relationship.kind === 'conjugation' ? 'specializes' : relationship.kind,
                ownerId: element.id,
                sourceId: specificId ?? element.id,
                target: this.qualifiedNameOf(relationship.target) ?? '',
                targetId: relationship.target,
                declarations,
            };
            this.relationships.set(relationship.id, registered);
            if (relationship.specificChain) continue;
            if (specificId === undefined) {
                ownedRelationshipIds.push(relationship.id);
                continue;
            }
            registered.specificId = specificId;
            const list = this.standaloneBySpecific.get(specificId);
            if (list) list.push(registered);
            else this.standaloneBySpecific.set(specificId, [registered]);
        }
        for (const imported of element.imports ?? []) {
            this.relationships.set(imported.id, {
                symbolId: imported.id,
                kind: 'import',
                ownerId: element.id,
                sourceId: element.id,
                target: this.qualifiedNameOf(imported.target) ?? '',
                targetId: imported.target,
                declarations,
            });
            ownedRelationshipIds.push(imported.id);
        }
        this.elements.set(element.id, {
            symbolId: element.id,
            kind,
            name: element.name,
            shortName: element.shortName,
            isLibraryPackage: element.metaclass === 'LibraryPackage' || undefined,
            ownerId: element.owner,
            ownedElementIds: element.members ?? [],
            ownedRelationshipIds,
            declarations,
        });
        if (element.owner === undefined) this.rootIds.push(element.id);
    }

    private buildSymbol(element: StandardLibraryModelElement, registered: RegistryElement): SysMLSymbol {
        // An element the textual library has no declaration of is navigated to at its nearest owner's: its symbol
        // takes that position, while it stays without a declaration (`declarations`) and out of its document's outline.
        const positioned = this.positionedOf(element);
        const range = positioned?.range ? toRange(positioned.range) : ZERO_RANGE;
        const targetsOf = (kind: string) => (element.relationships ?? [])
            .filter(relationship => relationship.kind === kind && relationship.specific === undefined && !relationship.specificChain)
            .map(relationship => this.qualifiedNameOf(relationship.target) ?? '');
        const importTargets = (element.imports ?? []).map(imported => {
            const parsed: ImportTarget = { kind: imported.kind, target: this.qualifiedNameOf(imported.target) ?? '', visibility: imported.visibility };
            this.importRelationships.set(parsed, this.relationships.get(imported.id)!);
            return parsed;
        });
        return {
            name: element.name ?? '',
            shortName: element.shortName,
            symbolId: element.id,
            kind: registered.kind,
            language: kindLanguage(registered.kind),
            isLibraryPackage: registered.isLibraryPackage,
            qualifiedName: this.qualifiedNameOf(element.id),
            range,
            selectionRange: positioned?.selectionRange ? toRange(positioned.selectionRange) : range,
            uri: positioned?.file === undefined ? '' : this.uris[positioned.file],
            // Text only, as a workspace symbol's: the targets are by ID in the relationships.
            typeNames: targetsOf('typing'),
            specializationNames: targetsOf('specializes'),
            documentation: element.documentation,
            visibility: element.visibility,
            parentId: element.owner,
            children: (element.members ?? []).map(id => this.qualifiedNameOf(id) ?? '').filter(name => name !== ''),
            importTargets: importTargets.length > 0 ? importTargets : undefined,
        };
    }

    /** `element`, or its nearest owner, that has a position in the textual library; none when no owner has. */
    private positionedOf(element: StandardLibraryModelElement): StandardLibraryModelElement | undefined {
        let current: StandardLibraryModelElement | undefined = element;
        while (current && (current.file === undefined || !current.range)) {
            current = current.owner === undefined ? undefined : this.modelElements.get(current.owner);
        }
        return current;
    }

    /**
     * The qualified name of the library element with `id`, as text (KerML 8.3.2.4.5): none when it or an owner has
     * no name, or it is declared in an expression, which has none. An alias by its own name.
     */
    private qualifiedNameOf(id: string): string | undefined {
        const names: string[] = [];
        for (let current = this.modelElements.get(id); current; current = current.owner === undefined ? undefined : this.modelElements.get(current.owner)) {
            const name = current.name ?? current.shortName;
            if (name === undefined || (current.owner !== undefined && !this.memberIds.has(current.id))) return undefined;
            names.unshift(name);
        }
        return names.length > 0 ? joinQualifiedName(names) : undefined;
    }
}

const ZERO_RANGE: Range = { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } };

function toRange([startLine, startCharacter, endLine, endCharacter]: StandardLibraryRange): Range {
    return { start: { line: startLine, character: startCharacter }, end: { line: endLine, character: endCharacter } };
}

/** The standard library of this process, once loaded (`setStandardLibrary`). */
let current: StandardLibrary | undefined;

/**
 * Make `library` the standard library of this process: every element registry created after this call
 * reads it. None: no library, so a name reaching the library is unresolved.
 */
export function setStandardLibrary(library: StandardLibrary | undefined): void {
    current = library;
}

/** The standard library of this process, if one is loaded. */
export function getStandardLibrary(): StandardLibrary | undefined {
    return current;
}

/**
 * Load the model of the bundled standard library and make it the process's (`setStandardLibrary`), with the
 * documents it is of (`initStandardLibraryFiles`), which are read on first use.
 * A model that cannot be read leaves the process without a library: no name falls back to one.
 *
 * @param serverDir `__dirname` of the running server module
 * @returns the library, or why there is none
 */
export function loadStandardLibrary(serverDir: string): { library?: StandardLibrary; error?: string } {
    initStandardLibraryFiles(serverDir);
    try {
        const { model, uriOf } = loadLibraryModel(serverDir);
        const library = new StandardLibrary(model as StandardLibraryModel, uriOf);
        setStandardLibrary(library);
        return { library };
    } catch (error) {
        setStandardLibrary(undefined);
        return { error: error instanceof Error ? error.message : String(error) };
    }
}
