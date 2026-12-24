import { describe, expect, it } from 'vitest';
import { XmiReadError, nodesOf, readXmi, referencesOf } from '../../scripts/xmiReader.js';

/** An XMI document whose root holds `body`. */
function xmi(body: string): string {
    return `<?xml version="1.0" encoding="ASCII"?>\n<sysml:Namespace xmi:version="2.0" elementId="root">\n${body}\n</sysml:Namespace>\n`;
}

describe('XMI reader', () => {
    it('reads nested elements and their attributes, with entities and character references replaced', () => {
        const root = readXmi(xmi(`  <ownedRelationship xsi:type="sysml:OwningMembership" elementId="m">
    <ownedRelatedElement xsi:type="sysml:AttributeUsage" declaredName="a &amp; b &lt;&quot;&#x3bb;&#955;&#xA;" elementId="e"/>
  </ownedRelationship>`), 'a.sysmlx');
        expect(root.tag).toBe('sysml:Namespace');
        const [membership] = root.children;
        expect(membership.attributes.get('xsi:type')).toBe('sysml:OwningMembership');
        expect(membership.children[0].attributes.get('declaredName')).toBe('a & b <"λλ\n');
        expect(membership.children[0].parent).toBe(membership);
        expect(membership.children[0].line).toBe(4);
        expect([...nodesOf(root)].map(node => node.attributes.get('elementId'))).toEqual(['root', 'm', 'e']);
    });

    it('gives the IDs a reference names, in an attribute and in child elements with an href', () => {
        const root = readXmi(xmi(`<ownedRelationship xsi:type="sysml:FeatureTyping" elementId="t" type="same other">
<type href="Items.sysmlx#far"/><type href="../Base.kermlx#farther"/></ownedRelationship>`), 'a.sysmlx');
        expect(referencesOf(root.children[0], 'type')).toEqual(['same', 'other', 'far', 'farther']);
        expect(referencesOf(root.children[0], 'general')).toEqual([]);
    });

    it.each([
        ['a comment', '<!-- note -->', /a comment/, 1],
        ['a CDATA section', '<![CDATA[x]]>', /a CDATA section/, 1],
        ['a DOCTYPE', '<!DOCTYPE x>', /a DOCTYPE/, 1],
        ['a processing instruction', '<?pi data?>', /a processing instruction/, 1],
        ['text between elements', 'text', /text between elements/, 1],
        ['a single-quoted attribute', "<ownedRelationship elementId='m'/>", /a single-quoted attribute/, 1],
        ['an entity it does not know', '<ownedRelationship body="&nbsp;"/>', /an entity other than the predefined ones \(&nbsp;/, 1],
        ['an end tag that closes another element', '<ownedRelationship></ownedRelatedElement>', /<\/ownedRelatedElement> that does not close <ownedRelationship>/, 20],
        ['an attribute given twice', '<ownedRelationship a="1" a="2"/>', /the attribute a twice/, 1],
    ])('stops at %s, naming the file, position and construct', (_, body, construct, column) => {
        expect(() => readXmi(xmi(body), 'Lib/a.sysmlx')).toThrow(XmiReadError);
        expect(() => readXmi(xmi(body), 'Lib/a.sysmlx')).toThrow(construct);
        // The position of the construct it stops at: line 3 of the document, after the declaration and the root's start tag.
        expect(() => readXmi(xmi(body), 'Lib/a.sysmlx')).toThrow(`Lib/a.sysmlx:3:${column}: `);
    });

    it('stops at an element not closed, a second root and a file without elements', () => {
        expect(() => readXmi('<?xml version="1.0"?>\n<a><b>', 'f')).toThrow(/<b> not closed/);
        expect(() => readXmi('<a/><b/>', 'f')).toThrow(/a second root element <b>/);
        expect(() => readXmi('<?xml version="1.0"?>\n', 'f')).toThrow(/no root element/);
    });
});
