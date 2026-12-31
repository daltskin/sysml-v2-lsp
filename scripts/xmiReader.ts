/**
 * Read an XMI file of the standard library (`sysml.library.xmi/`) into a tree of its XML elements.
 *
 * The release's XMI is written by one tool, in a small part of XML: the XML declaration, then nested
 * elements whose content is other elements only, with double-quoted attributes whose values use the five
 * predefined entities and numeric character references. This reads that part, and nothing else: any
 * other construct (a comment, a CDATA section, a DOCTYPE, a processing instruction after the XML
 * declaration, text between elements, a single-quoted attribute, an entity it does not know, a tag that
 * is not closed as it was opened) stops it with an `XmiReadError` naming the file, position and
 * construct, rather than being skipped, so a release that uses more of XML is noticed.
 *
 * Used by `libraryElementIds.ts` and `library-model.ts`.
 */

/** An XML element of an XMI file. */
export interface XmiNode {
    /** Its tag name, with its prefix (`ownedRelationship`, `sysml:Namespace`). */
    readonly tag: string;
    /** Its attributes, their values with the entities and character references replaced. */
    readonly attributes: ReadonlyMap<string, string>;
    /** Its child elements, in order. */
    readonly children: XmiNode[];
    /** Its parent element; none for the root. */
    readonly parent?: XmiNode;
    /** Its line, counted from 1. */
    readonly line: number;
}

/** A construct of an XMI file that `readXmi` does not read. */
export class XmiReadError extends Error {
    constructor(readonly file: string, readonly line: number, readonly column: number, readonly construct: string) {
        super(`${file}:${line}:${column}: ${construct}; the XMI reader does not read it`);
    }
}

/** The XML declaration, which may only open the file. */
const XML_DECLARATION = /^<\?xml\s[^?>]*\?>/;
/** A start, end or empty-element tag with double-quoted attributes, at the position it is tried. */
const TAG = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[A-Za-z_][\w:.-]*="[^"<]*")*)\s*(\/?)>/y;
/** One attribute of a tag. */
const ATTRIBUTE = /([A-Za-z_][\w:.-]*)="([^"]*)"/g;
/** A predefined entity or a character reference. */
const REFERENCE = /&(?:#x([0-9a-fA-F]+)|#(\d+)|(amp|lt|gt|quot|apos));/g;
const PREDEFINED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Read XMI text `text` of file `file` (named in errors) into the tree of its elements; its root element. */
export function readXmi(text: string, file: string): XmiNode {
    const lineStarts = [0];
    for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) lineStarts.push(i + 1);
    const positionOf = (offset: number): { line: number; column: number } => {
        let low = 0;
        let high = lineStarts.length - 1;
        while (low < high) {
            const middle = (low + high + 1) >> 1;
            if (lineStarts[middle] <= offset) low = middle;
            else high = middle - 1;
        }
        return { line: low + 1, column: offset - lineStarts[low] + 1 };
    };
    const fail = (offset: number, construct: string): never => {
        const { line, column } = positionOf(offset);
        throw new XmiReadError(file, line, column, construct);
    };
    const unescape = (value: string, offset: number): string => {
        const replaced = value.replace(REFERENCE, (_, hex?: string, decimal?: string, name?: string) =>
            hex ? String.fromCodePoint(parseInt(hex, 16)) : decimal ? String.fromCodePoint(Number(decimal)) : PREDEFINED[name!]);
        // Every `&` of the value starts a reference the pattern above replaces; one left is an entity it does not know.
        const left = value.replace(REFERENCE, '');
        const at = left.indexOf('&');
        if (at !== -1) fail(offset, `an entity other than the predefined ones (${left.slice(at, at + 16)})`);
        return replaced;
    };

    const declaration = XML_DECLARATION.exec(text);
    let offset = declaration ? declaration[0].length : 0;
    const stack: XmiNode[] = [];
    let root: XmiNode | undefined;
    while (true) {
        while (offset < text.length && /\s/.test(text[offset])) offset++;
        if (offset >= text.length) break;
        if (text[offset] !== '<') fail(offset, 'text between elements');
        if (text.startsWith('<!--', offset)) fail(offset, 'a comment');
        if (text.startsWith('<![CDATA[', offset)) fail(offset, 'a CDATA section');
        if (text.startsWith('<!', offset)) fail(offset, 'a DOCTYPE or other markup declaration');
        if (text.startsWith('<?', offset)) fail(offset, 'a processing instruction');
        TAG.lastIndex = offset;
        const match = TAG.exec(text);
        if (!match) {
            const end = text.indexOf('>', offset);
            const tag = text.slice(offset, end === -1 ? undefined : end + 1);
            fail(offset, /\s[\w:.-]+='/.test(tag) ? 'a single-quoted attribute' : `a tag it cannot read (${tag.slice(0, 60)})`);
        }
        const [whole, closing, tag, attributeText, selfClosing] = match!;
        if (closing) {
            if (attributeText || selfClosing) fail(offset, `an end tag with attributes (${tag})`);
            const open = stack.pop();
            if (!open || open.tag !== tag) fail(offset, `an end tag </${tag}> that does not close ${open ? `<${open.tag}>` : 'any element'}`);
        } else {
            if (root && stack.length === 0) fail(offset, `a second root element <${tag}>`);
            const attributes = new Map<string, string>();
            for (const [, name, value] of attributeText.matchAll(ATTRIBUTE)) {
                if (attributes.has(name)) fail(offset, `the attribute ${name} twice`);
                attributes.set(name, unescape(value, offset));
            }
            const parent = stack.at(-1);
            const node: XmiNode = { tag, attributes, children: [], parent, line: positionOf(offset).line };
            if (parent) parent.children.push(node);
            else root = node;
            if (!selfClosing) stack.push(node);
        }
        offset += whole.length;
    }
    if (stack.length > 0) fail(text.length, `<${stack.at(-1)!.tag}> not closed`);
    if (!root) fail(0, 'no root element');
    return root!;
}

/**
 * The `elementId` a reference to an element in an XMI file names: in an attribute of the same file, the
 * `elementId` itself; in a child element (`<type href="Items.sysmlx#<id>"/>`), the part after `#` of its `href`.
 */
export function referencedId(value: string): string {
    const hash = value.lastIndexOf('#');
    return hash === -1 ? value : value.slice(hash + 1);
}

/**
 * The `elementId`s an XMI element refers to by its reference `name` (`type`, `redefinedFeature`): its
 * attribute of that name (IDs separated by spaces, in the same file), then each child element of that
 * name, by its `href`.
 */
export function referencesOf(node: XmiNode, name: string): string[] {
    const ids = (node.attributes.get(name) ?? '').split(/\s+/).filter(id => id !== '');
    for (const child of node.children) {
        if (child.tag !== name) continue;
        const href = child.attributes.get('href');
        if (href !== undefined) ids.push(referencedId(href));
    }
    return ids;
}

/** Every element of the tree under `root`, `root` first, each before its children (document order). */
export function* nodesOf(root: XmiNode): Generator<XmiNode> {
    const stack = [root];
    while (stack.length > 0) {
        const node = stack.pop()!;
        yield node;
        for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i]);
    }
}
