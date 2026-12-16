import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { DefinitionProvider } from '../../server/src/providers/definitionProvider.js';
import { HoverProvider } from '../../server/src/providers/hoverProvider.js';

/**
 * A succession shorthand with a declaration, `then action a { ... }` (SysML 7.17.4), is the succession
 * `first x then a;` and the declaration `action a { ... }`. The declaration owns its body, so a name in the body
 * resolves from the body of the action, not from the succession that shares its text.
 */
describe('names in the body of a succession shorthand with a declaration (SysML 7.17.4)', () => {
    const uri = 'file:///shorthand.sysml';

    function setup(text: string) {
        const dm = new DocumentManager();
        const doc = TextDocument.create(uri, 'sysml', 1, text);
        dm.parse(doc);
        return { dm, doc };
    }

    /** The offset in the middle of the `occurrence`-th `word` at or after `after`. */
    function offsetOf(text: string, after: string, word: string, occurrence: number): number {
        let from = text.indexOf(after);
        expect(from).toBeGreaterThanOrEqual(0);
        let offset = -1;
        for (let i = 0; i < occurrence; i++) {
            offset = text.indexOf(word, from);
            expect(offset).toBeGreaterThanOrEqual(0);
            from = offset + 1;
        }
        return offset + Math.floor(word.length / 2);
    }

    /** The text of the line the definition of the `occurrence`-th `word` after `after` is on. */
    function definitionOf(text: string, after: string, word: string, occurrence = 1): string | undefined {
        const { dm, doc } = setup(text);
        const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position: doc.positionAt(offsetOf(text, after, word, occurrence)) });
        return location ? text.split('\n')[location.range.start.line].trim() : undefined;
    }

    function hasHover(text: string, after: string, word: string, occurrence = 1): boolean {
        const { dm, doc } = setup(text);
        return new HoverProvider(dm).provideHover({ textDocument: { uri }, position: doc.positionAt(offsetOf(text, after, word, occurrence)) }) !== null;
    }

    // `request` is redeclared in each action; the one an action's body names is its own.
    const redeclared = `package P {
    item def Subscribe { attribute topic : String; }
    item def Publish { attribute topic : String; }
    action def Server {
        action subscribing {
            in ref request : Subscribe[1];
            out attribute topic : String[1] = request.topic;
        }
        then merge m;
        then action publishing {
            in ref request : Publish[1];
            out attribute topic = request.topic;
        }
        action plain {
            in ref request : Publish[1];
            out attribute topic = request.topic;
        }
    }
}
`;

    it('resolves a name the body of a then action redeclares to the redeclaration, as in a plain action', () => {
        expect(definitionOf(redeclared, 'then action publishing', 'request', 2)).toBe('in ref request : Publish[1];');
        expect(definitionOf(redeclared, 'action plain', 'request', 2)).toBe('in ref request : Publish[1];');
        // The first action's own `request` is not taken by the later body.
        expect(definitionOf(redeclared, 'action subscribing', 'request', 2)).toBe('in ref request : Subscribe[1];');
    });

    it('resolves the feature after a redeclared name in a then action body through its type', () => {
        // The second `topic` after the action is the one named through `request`.
        expect(definitionOf(redeclared, 'then action publishing', 'topic', 2)).toBe('item def Publish { attribute topic : String; }');
    });

    it('gives the names of a then action body a hover', () => {
        expect(hasHover(redeclared, 'then action publishing', 'request', 2)).toBe(true);
    });

    it('resolves a name in the body of an anonymous then action, which has the same range as its succession', () => {
        const text = `package P {
    action def A {
        in x : Real;
        action a1 { out x : Real; }
        then action {
            action g { out x : Real; }
            flow g.x to h.x;
            action h { in x : Real; }
        }
    }
}
`;
        expect(definitionOf(text, 'flow g.x', 'g')).toBe('action g { out x : Real; }');
        // The chain ends are the features of `g` and `h`, not the `x` of the enclosing definition.
        expect(definitionOf(text, 'flow g.x', 'x', 1)).toBe('action g { out x : Real; }');
        expect(definitionOf(text, 'flow g.x', 'x', 2)).toBe('action h { in x : Real; }');
        expect(hasHover(text, 'flow g.x', 'x', 1)).toBe(true);
    });

    it('resolves a feature chain through a named action inside a then action body, with quoted names', () => {
        const text = `package P {
    action def A {
        out engineTorque : Real;
        accept engineStart : Real;
        then action {
            action 'generate torque' { out engineTorque : Real; }
            flow 'generate torque'.engineTorque to 'amplify torque'.engineTorque;
            action 'amplify torque' { in engineTorque : Real; }
        }
    }
}
`;
        expect(definitionOf(text, 'flow', "generate torque", 1)).toBe("action 'generate torque' { out engineTorque : Real; }");
        expect(definitionOf(text, 'flow', 'engineTorque', 1)).toBe("action 'generate torque' { out engineTorque : Real; }");
        expect(definitionOf(text, 'flow', 'engineTorque', 2)).toBe("action 'amplify torque' { in engineTorque : Real; }");
    });

    it('resolves a name in a then action nested in the body of a then action to the nearest declaration', () => {
        const text = `package P {
    action def A {
        action first1;
        then action outer {
            in ref v : Real;
            then action inner {
                in ref v : Real;
                out ref w = v;
            }
        }
    }
}
`;
        // `v` in `out ref w = v;` is the `v` of `inner`, not the one of `outer`.
        expect(definitionOf(text, 'out ref w', 'v', 1)).toBe('in ref v : Real;');
        const { dm, doc } = setup(text);
        const location = new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position: doc.positionAt(offsetOf(text, 'out ref w', 'v', 1)) });
        expect(location!.range.start.line).toBe(6);
    });
});
