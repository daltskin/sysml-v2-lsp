import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import type { SysMLElementDTO } from '../../server/src/model/sysmlModelTypes.js';

/**
 * What `sysml/model` reports follows the documents as they are opened, changed,
 * closed and reopened, also when one document changes what another one
 * resolves to: one document manager over the whole sequence gives what a fresh
 * one gives for the current texts.
 */
describe('sysml/model over a document lifecycle', () => {
    const uri = 'file:///owner.sysml';
    const baseUri = 'file:///base.sysml';

    /** The model of `dm`'s document `documentUri`: its elements depth first, and its diagnostics' codes. */
    function modelOf(dm: DocumentManager, documentUri = uri, version = 1): { elements: SysMLElementDTO[]; codes: string[] } {
        const model = new SysMLModelProvider(dm).getModel(documentUri, version, ['elements', 'diagnostics']);
        const elements: SysMLElementDTO[] = [];
        const walk = (all: SysMLElementDTO[]) => all.forEach(e => { elements.push(e); walk(e.children); });
        walk(model.elements!);
        return { elements, codes: (model.diagnostics ?? []).map(d => d.code ?? '') };
    }

    /** The `targetId` of the redefinition of each element in `usages`; null where it has none. */
    function redefinedIds(usages: SysMLElementDTO[]): (string | null)[] {
        return usages.map(e => e.relationships.find(r => r.type === 'redefinition' && r.sourceId === e.symbolId)?.targetId ?? null);
    }

    /** The ID of the element of `dm`'s document `documentUri` whose qualified name is `qualifiedName`. */
    function idOf(dm: DocumentManager, documentUri: string, qualifiedName: string, version = 1): string {
        const id = modelOf(dm, documentUri, version).elements.find(e => e.qualifiedName === qualifiedName)?.symbolId;
        expect(id).toBeTruthy();
        return id!;
    }

    /** The name and ID of each member of the element declared as `name` in `elements`, in written order. */
    function membersOf(elements: SysMLElementDTO[], name: string): { name: string; id: string }[] {
        return elements.find(e => e.declaredName === name)!.children.map(e => ({ name: e.name, id: e.symbolId }));
    }

    it('follows the redefined feature of a perform usage as its document changes, is closed and reopened (SysML 8.3.17.14)', () => {
        const dm = new DocumentManager();
        const text = (name: string) => `package N {\n    part def Base { perform action ${name}; }\n    part def Owner :> Base { perform action :>> ${name}; }\n}\n`;
        const performing = (version: number) => membersOf(modelOf(dm, uri, version).elements, 'Owner');

        dm.parse(TextDocument.create(uri, 'sysml', 1, text('a5')));
        const [{ id }] = performing(1);
        expect(id).toBeTruthy();
        expect(performing(1)).toEqual([{ name: 'a5', id }]);
        // Its ID follows its declaration as written: a new one for `:>> a7`, kept while only what it redefines changes.
        dm.parse(TextDocument.create(uri, 'sysml', 2, text('a7')));
        const [{ id: id7 }] = performing(2);
        expect(id7).not.toBe(id);
        expect(performing(2)).toEqual([{ name: 'a7', id: id7 }]);
        // The redefined feature renamed alone: the redefinition no longer resolves, so the usage is anonymous.
        dm.parse(TextDocument.create(uri, 'sysml', 3, text('a7').replace('perform action a7;', 'perform action a8;')));
        expect(performing(3)).toEqual([{ name: '', id: id7 }]);
        dm.remove(uri);
        dm.parse(TextDocument.create(uri, 'sysml', 3, text('a5')));
        expect(performing(3)).toEqual([{ name: 'a5', id }]);

        const fresh = new DocumentManager();
        fresh.parse(TextDocument.create(uri, 'sysml', 1, text('a5')));
        expect(membersOf(modelOf(fresh).elements, 'Owner')).toEqual(performing(3));
    });

    it('follows a general and its feature renamed in another document, closed and reopened (SysML 8.3.17.14, KerML 8.2.3.5.1)', () => {
        const base = (general: string, feature: string) => `package A {\n    part def ${general} { perform action ${feature}; }\n}\n`;
        const owner = (general: string, feature: string) =>
            `package B {\n    private import A::*;\n    part def Owner :> ${general} { perform action :>> ${feature}; }\n}\n`;
        const dm = new DocumentManager();
        const performing = (version: number) => {
            const { elements, codes } = modelOf(dm, uri, version);
            const owner = elements.find(e => e.declaredName === 'Owner')!;
            return {
                members: membersOf(elements, 'Owner'),
                redefined: redefinedIds(owner.children),
                unresolved: codes.filter(code => code === 'unresolved-redefinition').length,
            };
        };

        dm.parse(TextDocument.create(baseUri, 'sysml', 1, base('Base', 'a5')));
        dm.parse(TextDocument.create(uri, 'sysml', 1, owner('Base', 'a5')));
        const [{ id }] = performing(1).members;
        expect(id).toBeTruthy();
        const a5 = idOf(dm, baseUri, 'A::Base::a5');
        expect(performing(1)).toEqual({ members: [{ name: 'a5', id }], redefined: [a5], unresolved: 0 });
        // The general renamed in its document alone: the owner's general, and with it the redefinition, no longer resolves.
        dm.parse(TextDocument.create(baseUri, 'sysml', 2, base('Base2', 'a5')));
        expect(performing(1)).toEqual({ members: [{ name: '', id }], redefined: [null], unresolved: 1 });
        dm.parse(TextDocument.create(uri, 'sysml', 2, owner('Base2', 'a5')));
        const a5in2 = idOf(dm, baseUri, 'A::Base2::a5', 2);
        expect(performing(2)).toEqual({ members: [{ name: 'a5', id }], redefined: [a5in2], unresolved: 0 });
        // The redefined feature renamed in its document alone, then in the redefinition.
        dm.parse(TextDocument.create(baseUri, 'sysml', 3, base('Base2', 'a6')));
        expect(performing(2)).toEqual({ members: [{ name: '', id }], redefined: [null], unresolved: 1 });
        // The redefinition renamed: its ID follows its declaration as written, then stays while the base document changes.
        dm.parse(TextDocument.create(uri, 'sysml', 3, owner('Base2', 'a6')));
        const [{ id: id6 }] = performing(3).members;
        expect(id6).not.toBe(id);
        const a6 = idOf(dm, baseUri, 'A::Base2::a6', 3);
        expect(performing(3)).toEqual({ members: [{ name: 'a6', id: id6 }], redefined: [a6], unresolved: 0 });
        // The base document closed, reopened at the same version with the first general, then with the current one.
        dm.remove(baseUri);
        expect(performing(3)).toEqual({ members: [{ name: '', id: id6 }], redefined: [null], unresolved: 1 });
        dm.parse(TextDocument.create(baseUri, 'sysml', 3, base('Base', 'a6')));
        expect(performing(3)).toEqual({ members: [{ name: '', id: id6 }], redefined: [null], unresolved: 1 });
        dm.parse(TextDocument.create(baseUri, 'sysml', 3, base('Base2', 'a6')));
        expect(performing(3)).toEqual({ members: [{ name: 'a6', id: id6 }], redefined: [idOf(dm, baseUri, 'A::Base2::a6', 3)], unresolved: 0 });

        const fresh = new DocumentManager();
        fresh.parse(TextDocument.create(baseUri, 'sysml', 1, base('Base2', 'a6')));
        fresh.parse(TextDocument.create(uri, 'sysml', 1, owner('Base2', 'a6')));
        expect(membersOf(modelOf(fresh).elements, 'Owner')).toEqual(performing(3).members);
    });

    it('follows documents added to and removed from the workspace (SysML 8.3.17.14, KerML 8.2.3.5.1, 8.2.3.5.3)', () => {
        const otherUri = 'file:///other.sysml';
        const base = 'package A {\n    part def Base { perform action a5; }\n}\n';
        const other = 'package A2 {\n    part def Base { perform action a5; }\n}\n';
        const owner = 'package B {\n    private import A::*;\n    private import A2::*;\n    part def Owner :> Base { perform action :>> a5; }\n}\n';
        const dm = new DocumentManager();
        const performing = () => {
            const { elements, codes } = modelOf(dm);
            return { members: membersOf(elements, 'Owner'), unresolved: codes.filter(code => code === 'unresolved-redefinition').length };
        };

        // The owner's document alone: its general, and with it the redefinition, doesn't resolve.
        dm.parse(TextDocument.create(uri, 'sysml', 1, owner));
        const [{ id }] = performing().members;
        expect(id).toBeTruthy();
        expect(performing()).toEqual({ members: [{ name: '', id }], unresolved: 1 });
        // The general's document added.
        dm.parse(TextDocument.create(baseUri, 'sysml', 1, base));
        expect(performing()).toEqual({ members: [{ name: 'a5', id }], unresolved: 0 });
        // A document added whose package the owner also imports, with a second `Base`: the general is ambiguous.
        dm.parse(TextDocument.create(otherUri, 'sysml', 1, other));
        expect(performing()).toEqual({ members: [{ name: '', id }], unresolved: 1 });
        dm.remove(otherUri);
        expect(performing()).toEqual({ members: [{ name: 'a5', id }], unresolved: 0 });
        // The owner's document removed, then added again.
        dm.remove(uri);
        dm.parse(TextDocument.create(uri, 'sysml', 1, owner));
        expect(performing()).toEqual({ members: [{ name: 'a5', id }], unresolved: 0 });

        const fresh = new DocumentManager();
        fresh.parse(TextDocument.create(baseUri, 'sysml', 1, base));
        fresh.parse(TextDocument.create(uri, 'sysml', 1, owner));
        expect(membersOf(modelOf(fresh).elements, 'Owner')).toEqual(performing().members);
    });

    it('follows an import, an alias and a top-level feature of another document that a perform usage is named through (KerML 7.2.5.2, 8.2.3.5.1)', () => {
        const base = (feature: string, aliased: string, global: string) =>
            `package Lib {\n    action ${feature}; action k3;\n    alias Al for ${aliased};\n}\naction ${global};\n`;
        // `Lib` imports `k1` from another package instead of declaring it: the same name, another element.
        const moved = 'package Lib {\n    public import Lib2::*;\n    action k3;\n    alias Al for k3;\n}\npackage Lib2 { action k1; }\naction g1;\n';
        const owner = 'package Use {\n    private import Lib::*;\n    perform action :>> k1;\n    perform action :>> Al;\n}\naction def D { perform action :>> g1; }\n';
        const dm = new DocumentManager();
        const performing = (manager = dm) => {
            const { elements, codes } = modelOf(manager);
            const usages = elements.filter(e => e.type === 'perform action');
            return {
                names: usages.map(e => ({ name: e.name, id: e.symbolId })),
                redefined: redefinedIds(usages),
                unresolved: codes.filter(code => code === 'unresolved-redefinition').length,
            };
        };
        const named = (ids: string[], ...names: string[]) => names.map((name, i) => ({ name, id: ids[i] }));
        const none = [null, null, null];

        // The owner's document alone: no redefinition resolves.
        dm.parse(TextDocument.create(uri, 'sysml', 1, owner));
        const ids = performing().names.map(e => e.id);
        expect(new Set(ids).size).toBe(3);
        expect(performing()).toEqual({ names: named(ids, '', '', ''), redefined: none, unresolved: 3 });
        // The document they resolve to added: named through the import, the alias's member element and the global namespace.
        dm.parse(TextDocument.create(baseUri, 'sysml', 1, base('k1', 'k3', 'g1')));
        const first = [idOf(dm, baseUri, 'Lib::k1'), idOf(dm, baseUri, 'Lib::k3'), idOf(dm, baseUri, 'g1')];
        expect(performing()).toEqual({ names: named(ids, 'k1', 'k3', 'g1'), redefined: first, unresolved: 0 });
        // That document changed: the imported and top-level features renamed, the alias given another member element.
        dm.parse(TextDocument.create(baseUri, 'sysml', 2, base('k9', 'k9', 'g9')));
        expect(performing()).toEqual({ names: named(ids, '', 'k9', ''), redefined: [null, idOf(dm, baseUri, 'Lib::k9', 2), null], unresolved: 2 });
        // The same name `k1`, now another element: the redefinition follows it by ID.
        dm.parse(TextDocument.create(baseUri, 'sysml', 3, moved));
        const k1in2 = idOf(dm, baseUri, 'Lib2::k1', 3);
        expect(k1in2).not.toBe(first[0]);
        expect(performing()).toEqual({ names: named(ids, 'k1', 'k3', 'g1'), redefined: [k1in2, idOf(dm, baseUri, 'Lib::k3', 3), idOf(dm, baseUri, 'g1', 3)], unresolved: 0 });
        // Closed, then reopened at the same version with its first text.
        dm.remove(baseUri);
        expect(performing()).toEqual({ names: named(ids, '', '', ''), redefined: none, unresolved: 3 });
        dm.parse(TextDocument.create(baseUri, 'sysml', 3, base('k1', 'k3', 'g1')));
        expect(performing()).toEqual({ names: named(ids, 'k1', 'k3', 'g1'), redefined: first, unresolved: 0 });

        const fresh = new DocumentManager();
        fresh.parse(TextDocument.create(baseUri, 'sysml', 1, base('k1', 'k3', 'g1')));
        fresh.parse(TextDocument.create(uri, 'sysml', 1, owner));
        expect(performing(fresh)).toEqual(performing());
    });
});
