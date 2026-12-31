/**
 * Extract the element IDs of the standard library from the release's XMI files.
 *
 * The `elementId` of an element of a standard library model is a name-based (version 5) UUID
 * constructed from a name space identifier and a name (KerML 9.1; SysML 9.1, which takes the prefix
 * `https://www.omg.org/spec/SysML/`):
 * - a top-level standard library package: the name space identifier is the NameSpace_URL UUID, the
 *   name is the URL made of the prefix and the package's name;
 * - any element in it: the name space identifier is the UUID of the top-level package, the name is
 *   the string `path()` returns (KerML 8.3.2.1.2), its qualified name.
 *
 * The IDs are read from the release's XMI files (`sysml.library.xmi/`), never constructed here: this
 * writes `.element-ids.json` in the library directory with the `elementId` of every element that has a
 * qualified name, keyed by qualified name, with the name space identifier and name its UUID is
 * constructed from, its kind, short name and owner, and, for a top-level package, its file. The aliases are listed
 * with the element each is for. A client uses the list to give each library element its own ID.
 *
 * Used by `update-library.ts`.
 */
import { readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { escapedName } from '../server/src/utils/identUtils.js';
import { NAMESPACE_URL } from '../server/src/utils/uuid.js';
import { LIBRARY_REPO } from './libraryRelease.js';
import { nodesOf, readXmi, referencesOf, type XmiNode } from './xmiReader.js';

/** The URL prefix of the KerML library packages (KerML 9.1). */
export const KERML_BASE_URL = 'https://www.omg.org/spec/KerML/';
/** The URL prefix of the SysML library packages (SysML 9.1). */
export const SYSML_BASE_URL = 'https://www.omg.org/spec/SysML/';

/** The library the IDs are those of. */
export interface LibrarySource {
    /** The repository the library comes from. */
    repository: string;
    /** Its release tag. */
    release: string;
    /** The URI of the library in that release. */
    uri: string;
    /** The library projects, by their directory below the library: their name and version. */
    projects: Record<string, { name?: string; version?: string }>;
}

/** An element of the library: how its ID is constructed, and the ID. */
export interface LibraryElementId {
    /** The name space identifier of the UUID: for a top-level package `NAMESPACE_URL`, else the UUID of its top-level package. */
    namespaceId: string;
    /** The name of the UUID: for a top-level package its URL, else the string `path()` returns. */
    name: string;
    /** The `elementId`: the version 5 UUID of `name` in `namespaceId`. */
    elementId: string;
    /** The kind of the element, its metaclass (`PartDefinition`, `DataType`). */
    kind: string;
    /** Its short name, when it declares one next to its name (`SI::V` for `SI::volt`). */
    shortName?: string;
    /** The `elementId` of its owner; none for a top-level package. */
    ownerId?: string;
    /** For a top-level package: the URL prefix its URL is made of. */
    baseUrl?: string;
    /** For a top-level package: its file, relative to the library directory. */
    file?: string;
}

/** An alias of the library (SysML 7.5.3): a membership of its own, with a name, of an element. */
export interface LibraryAliasId {
    /** The `elementId` of the alias, its membership. */
    elementId: string;
    /** The `elementId` of the element it is an alias for. */
    targetId: string;
    /** The `elementId` of the namespace that owns the alias. */
    ownerId: string;
    /** Its short name, when it declares one next to its name. */
    shortName?: string;
}

/** The element IDs of a library, as `.element-ids.json` holds them. */
export interface LibraryElementIds {
    library: LibrarySource;
    /** The name space identifier of a top-level standard library package: the NameSpace_URL UUID (RFC 9562, D.9). */
    namespaceId: string;
    /** The elements that have a qualified name, by qualified name. */
    elements: Record<string, LibraryElementId>;
    /** The aliases, by their qualified name (the alias's name below its namespace's). */
    aliases: Record<string, LibraryAliasId>;
}

/** The library projects of `libraryDir`: the name and version of each `.project.json`, by directory. */
function libraryProjects(libraryDir: string): LibrarySource['projects'] {
    const projects: LibrarySource['projects'] = {};
    const directories = readdirSync(libraryDir, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile() && entry.name === '.project.json')
        .map(entry => relative(libraryDir, entry.parentPath).split(sep).join('/'))
        .sort();
    for (const directory of directories) {
        const { name, version } = JSON.parse(readFileSync(join(libraryDir, directory, '.project.json'), 'utf8')) as { name?: string; version?: string };
        projects[directory] = { name, version };
    }
    return projects;
}

/**
 * Reserved words are not quoted in the names the release's IDs are constructed from (`BaseFunctions::all`,
 * not `BaseFunctions::'all'`; 77 elements of release 2026-10), unlike KerML 8.3.2.1.2 `escapedName()`
 * writes them: only a name that is not a basic name is quoted. The release's IDs are normative (KerML 9.1).
 */
const NO_RESERVED_KEYWORDS: ReadonlySet<string> = new Set();

/** The URL prefix of a top-level package in the XMI file `path`: KerML's for the Kernel Libraries, else SysML's. */
function baseUrlOf(path: string): string {
    return path.split(/[\\/]/).includes('Kernel Libraries') ? KERML_BASE_URL : SYSML_BASE_URL;
}

/** An element of an XMI file that has a qualified name. */
interface XmiElement {
    qualifiedName: string;
    elementId: string;
    kind: string;
    shortName?: string;
    /** The `elementId` of its owner; none for a top-level package. */
    ownerId?: string;
    /** The `elementId` of its top-level package (its own, for a top-level package). */
    topId: string;
    isTopLevel: boolean;
}

/** An alias of an XMI file. */
interface XmiAlias {
    qualifiedName: string;
    elementId: string;
    targetId: string;
    ownerId: string;
    shortName?: string;
}

/**
 * The elements with a qualified name (KerML 8.3.2.1.2: no element from the root namespace down
 * declares none) and the aliases of the XMI file `xmi`, in file order. An element is a tag with an
 * `elementId` that is not a relationship of its owner (`ownedRelationship`); its name is its
 * `declaredName`, else its `declaredShortName`. An alias is a membership with a `memberName` (or
 * `memberShortName`), whose `memberElement` (an attribute when the element is in the same file, else a child with a
 * `href`) is the element it is for.
 */
export function xmiElements(xmi: string, file = 'XMI'): { elements: XmiElement[]; aliases: XmiAlias[]; unidentified: string[] } {
    const elements: XmiElement[] = [];
    const aliases: XmiAlias[] = [];
    /** The qualified names of the elements that have a name but no `elementId`. */
    const unidentified: string[] = [];
    /** Each element's qualified name (`''` for the root namespace; none below an unnamed element) and top-level package's ID. */
    const named = new Map<XmiNode, { qualifiedName?: string; topId?: string }>();
    /** Whether `node` is an element: a tag with an `elementId` or a name that is not a relationship of its owner. */
    const isElement = (node: XmiNode): boolean => node.tag !== 'ownedRelationship'
        && (node.attributes.has('elementId') || (node.attributes.get('declaredName') || node.attributes.get('declaredShortName')) !== undefined);
    /** The nearest element above `node`. */
    const ownerOf = (node: XmiNode): XmiNode | undefined => {
        let owner = node.parent;
        while (owner && !isElement(owner)) owner = owner.parent;
        return owner;
    };
    for (const node of nodesOf(readXmi(xmi, file))) {
        const attribute = node.attributes;
        const elementId = attribute.get('elementId');
        const owner = ownerOf(node);
        const ownerNamed = owner && named.get(owner);
        if (isElement(node)) {
            const declaredName = attribute.get('declaredName');
            const declaredShortName = attribute.get('declaredShortName');
            const declared = declaredName || declaredShortName;
            if (!owner) {
                named.set(node, { qualifiedName: '' });
            } else if (declared && ownerNamed?.qualifiedName !== undefined) {
                const written = escapedName(declared, NO_RESERVED_KEYWORDS);
                const isTopLevel = ownerNamed.qualifiedName === '';
                const qualifiedName = isTopLevel ? written : `${ownerNamed.qualifiedName}::${written}`;
                const topId = isTopLevel ? elementId : ownerNamed.topId;
                named.set(node, { qualifiedName, topId });
                if (elementId === undefined) {
                    unidentified.push(qualifiedName);
                } else elements.push({
                    qualifiedName,
                    elementId,
                    kind: (attribute.get('xsi:type') ?? '').replace(/^sysml:/, ''),
                    ...declaredName && declaredShortName ? { shortName: declaredShortName } : {},
                    ...isTopLevel ? {} : { ownerId: owner.attributes.get('elementId') },
                    topId: topId!,
                    isTopLevel,
                });
            }
        } else if (elementId !== undefined && (attribute.has('memberName') || attribute.has('memberShortName'))) {
            // An alias: a membership with a name, of the element its `memberElement` names.
            const memberName = attribute.get('memberName');
            const memberShortName = attribute.get('memberShortName');
            const [targetId] = referencesOf(node, 'memberElement');
            const ownerId = owner?.attributes.get('elementId');
            const ownerQualifiedName = ownerNamed?.qualifiedName;
            if (targetId === undefined || ownerId === undefined || ownerQualifiedName === undefined) continue;
            const written = escapedName(memberName || memberShortName!, NO_RESERVED_KEYWORDS);
            aliases.push({
                qualifiedName: ownerQualifiedName ? `${ownerQualifiedName}::${written}` : written,
                elementId,
                targetId,
                ownerId,
                ...memberName && memberShortName ? { shortName: memberShortName } : {},
            });
        }
    }
    return { elements, aliases, unidentified };
}

/** The `.kermlx` and `.sysmlx` files of `xmiDir`, as paths relative to it. */
function xmiFilesUnder(xmiDir: string): string[] {
    return readdirSync(xmiDir, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile() && /\.(kermlx|sysmlx)$/.test(entry.name))
        .map(entry => relative(xmiDir, join(entry.parentPath, entry.name)))
        .sort();
}

/** The `.sysml` or `.kerml` file, relative to the library directory, of the XMI file `path`. */
export function libraryFileOf(path: string): string {
    return path.split(sep).join('/').replace(/\.sysmlx$/, '.sysml').replace(/\.kermlx$/, '.kerml');
}

/**
 * The IDs of the elements with a qualified name, and of the aliases, of the XMI files `xmiFiles`, by
 * qualified name. Throws, naming the elements, when an element has a name but no ID, or when two
 * elements or two aliases have one qualified name or one ID.
 */
export function libraryElementIds(xmiFiles: readonly { path: string; content: string }[]): Pick<LibraryElementIds, 'elements' | 'aliases'> {
    const problems: string[] = [];
    const found = new Map<string, XmiElement & { baseUrl: string; file: string }>();
    const aliases = new Map<string, LibraryAliasId>();
    for (const { path, content } of xmiFiles) {
        const baseUrl = baseUrlOf(path);
        const read = xmiElements(content, path);
        for (const qualifiedName of read.unidentified) problems.push(`${qualifiedName} has no elementId`);
        for (const element of read.elements) {
            if (found.has(element.qualifiedName)) problems.push(`${element.qualifiedName} is listed twice`);
            else found.set(element.qualifiedName, { ...element, baseUrl, file: libraryFileOf(path) });
        }
        for (const { qualifiedName, ...alias } of read.aliases) {
            if (aliases.has(qualifiedName)) problems.push(`the alias ${qualifiedName} is listed twice`);
            else aliases.set(qualifiedName, alias);
        }
    }
    const elements = new Map<string, LibraryElementId>();
    for (const [qualifiedName, element] of found) {
        const { elementId, kind, shortName, ownerId } = element;
        const optional = { ...shortName ? { shortName } : {}, ...ownerId ? { ownerId } : {} };
        elements.set(qualifiedName, element.isTopLevel
            ? { namespaceId: NAMESPACE_URL, name: `${element.baseUrl}${qualifiedName}`, elementId, kind, ...optional, baseUrl: element.baseUrl, file: element.file }
            : { namespaceId: element.topId, name: qualifiedName, elementId, kind, ...optional });
    }
    const byId = new Map<string, string>();
    for (const [qualifiedName, { elementId }] of [...elements, ...aliases]) {
        if (byId.has(elementId)) problems.push(`${qualifiedName} and ${byId.get(elementId)} have the ID ${elementId}`);
        byId.set(elementId, qualifiedName);
    }
    if (problems.length > 0) throw new Error(`the library element IDs are not complete and unique:\n  ${problems.slice(0, 20).join('\n  ')}`);
    const sorted = <T>(map: Map<string, T>): Record<string, T> => Object.fromEntries([...map].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    return { elements: sorted(elements), aliases: sorted(aliases) };
}

/**
 * Write the element IDs of the XMI files in `xmiDir` (a `sysml.library.xmi/` of release `release`) to
 * `.element-ids.json` in the library directory `libraryDir`.
 */
export function writeLibraryElementIds(xmiDir: string, libraryDir: string, release: string): number {
    const { elements, aliases } = libraryElementIds(xmiFilesUnder(xmiDir).map(path => ({ path, content: readFileSync(join(xmiDir, path), 'utf8') })));
    const library: LibrarySource = {
        repository: LIBRARY_REPO,
        release,
        uri: `https://github.com/${LIBRARY_REPO}/tree/${release}/sysml.library`,
        projects: libraryProjects(libraryDir),
    };
    const list: LibraryElementIds = { library, namespaceId: NAMESPACE_URL, elements, aliases };
    const file = join(libraryDir, '.element-ids.json');
    writeFileSync(`${file}.tmp`, `${JSON.stringify(list, null, 2)}\n`);
    renameSync(`${file}.tmp`, file);
    return Object.keys(elements).length;
}

/** Read the element IDs of the library in `libraryDir`. */
export function readLibraryElementIds(libraryDir: string): LibraryElementIds {
    return JSON.parse(readFileSync(join(libraryDir, '.element-ids.json'), 'utf8')) as LibraryElementIds;
}
