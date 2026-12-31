import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { generateMermaidDiagram } from '../../server/src/mcp/mermaidGenerator.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { CallHierarchyProvider } from '../../server/src/providers/callHierarchyProvider.js';
import { DefinitionProvider } from '../../server/src/providers/definitionProvider.js';
import { DiagnosticsProvider } from '../../server/src/providers/diagnosticsProvider.js';
import { ReferencesProvider } from '../../server/src/providers/referencesProvider.js';
import { SemanticValidator } from '../../server/src/providers/semanticValidator.js';
import { displayName, SysMLElementKind, SysMLSymbol } from '../../server/src/symbols/sysmlElements.js';

function parse(text: string, languageId = 'sysml') {
    const uri = `test://succession-shorthand.${languageId}`;
    const dm = new DocumentManager();
    dm.parse(TextDocument.create(uri, languageId, 1, text));
    return { dm, uri };
}

/** The document's symbols, its successions, and its succession relationships as `source->target`. */
function modelOf(text: string) {
    const { dm, uri } = parse(text);
    const symbols = dm.getSymbolTable(uri)!.getSymbolsForUri(uri);
    const relationships = (new SysMLModelProvider(dm).getModel(uri, 1, ['relationships']).relationships ?? []).filter(r => r.type === 'succession');
    return {
        dm, uri, symbols, relationships,
        successions: symbols.filter(s => s.kind === SysMLElementKind.SuccessionAsUsage),
        ends: relationships.map(r => `${r.source}->${r.target}`),
    };
}

function named(symbols: SysMLSymbol[], name: string): SysMLSymbol {
    const found = symbols.filter(s => s.name === name);
    expect(found, name).toHaveLength(1);
    return found[0];
}

function syntaxErrors(text: string, languageId = 'sysml') {
    const { dm, uri } = parse(text, languageId);
    return new DiagnosticsProvider(dm).getDiagnostics(uri);
}

function sourceErrors(text: string) {
    const { dm, uri } = parse(text);
    return new SemanticValidator(dm).validate(uri).filter(d => d.code === 'succession-without-source');
}

/** The action flow view of the action `name`, the first one without it. */
function diagramOf(text: string, name?: string) {
    const { dm, uri } = parse(text);
    return new SysMLModelProvider(dm).getModel(uri, 1, ['activityDiagrams']).activityDiagrams?.find(d => name === undefined || d.name === name);
}

/** The flows of the first action flow view. */
function flowElementsOf(text: string) {
    return diagramOf(text)?.flows;
}

/** The flows of the first action flow view as `from->to`. */
function flowsOf(text: string) {
    return flowElementsOf(text)?.map(f => `${f.from}->${f.to}`);
}

describe('then before an occurrence usage outside an action body (SysML 7.13.5)', () => {
    it('gives consecutive shorthands the successions of the explicit form', () => {
        const { successions, ends } = modelOf(`package P { occurrence def Flight {
            timeslice preflight; then timeslice inflight; then timeslice postflight;
        } }`);
        const explicit = modelOf(`package P { occurrence def Flight {
            timeslice preflight; timeslice inflight; timeslice postflight;
            first preflight then inflight; first inflight then postflight;
        } }`);
        expect(ends).toEqual(['preflight->inflight', 'inflight->postflight']);
        expect(ends).toEqual(explicit.ends);
        expect(successions.map(displayName)).toEqual(['preflight→inflight', 'inflight→postflight']);
        expect(successions.every(s => s.name === '')).toBe(true);
    });

    it.each([
        ['occurrence def O', 'part'], ['occurrence o', 'part'], ['part def D', 'part'], ['part p', 'part'],
        ['item def I', 'item'], ['item i', 'item'], ['port def Q', 'port'], ['state def S', 'state'], ['state s', 'state'],
        ['state def S2', 'part'], ['interface def F', 'snapshot'], ['connection def C', 'part'], ['requirement def R', 'part'],
        ['action def A', 'part'], ['part outer { part inner', 'part'], ['use case def U', 'action'], ['calc def K', 'action'],
    ])('gives a succession in the body of %s', (owner, kind) => {
        const { ends } = modelOf(`package P { ${owner} { ${kind} a; then ${kind} b; } ${owner.includes('{') ? '}' : ''} }`);
        expect(ends).toEqual(['a->b']);
    });

    it.each([
        'occurrence b;', 'individual occurrence b;', 'timeslice b;', 'snapshot b;', 'event occurrence b;', 'item b;', 'part b;',
        'ref part b;', 'port b;', 'action b;', 'state b;', 'calc b;', 'constraint b;', 'requirement b;', 'use case b;', 'message b;',
    ])('gives a succession to %s', usage => {
        expect(modelOf(`package P { part def D { part a; then ${usage} } }`).ends).toEqual(['a->b']);
    });

    it('takes the nearest occurrence usage before the then, and skips other members', () => {
        const { ends } = modelOf(`package P { part def D {
            part a; part b; attribute q; ref r; doc /* text */ enum e; part def Inner; bind a = b; first a then b;
            then part c;
        } }`);
        // `first a then b;` is a succession of its own, and no source.
        expect(ends).toEqual(['a->b', 'b->c']);
    });

    it.each([
        ['part def D', 'connection c connect a to b;', 'c'], ['part def D', 'interface i connect a to b;', 'i'],
        ['part def D', 'allocation l allocate a to b;', 'l'], ['part def D', 'flow f;', 'f'], ['part def D', 'message m from a.x to b.y;', 'm'],
    ])('takes each occurrence usage as the source, in a %s: %s (SysML 7.17.4)', (owner, usage, source) => {
        expect(modelOf(`package P { ${owner} { part a; part b; ${usage} then part z; } }`).ends).toEqual([`${source}->z`]);
    });

    it.each(['subject s;', 'actor p;', 'stakeholder h;'])('skips a parameter of a requirement: %s', parameter => {
        expect(modelOf(`package P { requirement def R { part a; ${parameter} then part z; } }`).ends).toEqual(['a->z']);
    });

    it('takes the entry action before a state, and a message, as the source', () => {
        expect(modelOf('package P { state def S { entry action e; then state s1; then state s2; } }').ends).toEqual(['e->s1', 's1->s2']);
        expect(modelOf('package P { part def D { part a; message m; then event occurrence e; } }').ends).toEqual(['m->e']);
    });

    it.each([
        ['state a; then state b; accept G then c; accept H then d; state c; state d;', 'a', 'b'],
        ['state a; then state b; accept G then c; state c;', 'a', 'b'],
        ['state a; then exhibit state b; if true then c; state c;', 'a', 'b'],
        ['entry action a; then state b; then c; state c;', 'a', 'b'],
    ])('is not mixed up with the transitions written after its target in a state body: %s', (body, source, target) => {
        const { symbols, relationships, successions } = modelOf(`package P { item def G; item def H; state def D { ${body} } }`);
        expect(relationships).toMatchObject([{ source, sourceId: named(symbols, source).symbolId, target, targetId: named(symbols, target).symbolId }]);
        expect(successions.map(displayName)).toEqual([`${source}→${target}`]);
    });

    it.each(['transition t first a accept G then b;', 'accept G then b;'])('skips a transition, written out or after a state: %s', transition => {
        expect(modelOf(`package P { item def G; state def D { state a; ${transition} then state c; state b; } }`).ends).toEqual(['a->c']);
    });

    it('takes a variant as the source', () => {
        expect(modelOf('package P { variation part def D { variant part a; then part b; } }').ends).toEqual(['a->b']);
        expect(modelOf('package P { part def D { part q; variant part a; then part b; } }').ends).toEqual(['a->b']);
        expect(sourceErrors('package P { variation part def D { variant part a; then part b; } }')).toEqual([]);
    });

    it('gives no relationship and no source error between default interface ends, which have no symbol', () => {
        const text = 'package P { interface def I { end a; then end b; } }';
        expect(modelOf(text).ends).toEqual([]);
        expect(sourceErrors(text)).toEqual([]);
    });

    it.each([
        ['entry action i; then off;', ['i->off']],
        ['entry action i; private then off;', ['i->off']],
        ['entry action i; then off; then on;', ['i->off', 'i->on']],
        ['entry action i { out attribute s : ScalarValues::Boolean; } if not i.s then off; if i.s then on;', ['i->off', 'i->on']],
        ['entry send new G() to p; then off;', ['send->off']],
        ['entry assign x := 1; then off;', ['assign->off']],
        ['entry action i { in y = } then off;', ['i->off']],
        ['entry action i; then off', ['i->off']],
    ])('takes the entry action as the source of a then that names a state (SysML 7.18.2): %s', (entry, expected) => {
        const text = `package P { item def G; part p; state def D { attribute x; ${entry} state off; state on; } }`;
        const { symbols, relationships, ends } = modelOf(text);
        expect(ends).toEqual(expected);
        for (const { source, sourceId, target, targetId } of relationships) {
            expect(symbols.find(s => s.symbolId === sourceId && (s.name || s.nodeName) === source), source).toBeDefined();
            expect(targetId).toBe(named(symbols, target).symbolId);
        }
        expect(sourceErrors(text)).toEqual([]);
    });

    it('takes the entry action of its own state, not an action around that state', () => {
        const text = 'package P { action def A { action a; state s { entry action i; then off; state off; } then action b; } }';
        expect(modelOf(text).ends).toEqual(['i->off', 's->b']);
    });

    it('is no class in the general Mermaid diagram', () => {
        const withThen = modelOf('package P { part def D { part a; then part b; } }').symbols;
        const { diagram, elementCount } = generateMermaidDiagram(withThen, withThen, 'general');
        expect(diagram).not.toContain('Succession');
        expect(elementCount).toBe(4);
    });

    it('relates usages without a name by their IDs', () => {
        const { symbols, relationships } = modelOf('package P { part def D { event a.b; then event c.d; } }');
        const events = symbols.filter(s => s.kind === SysMLElementKind.EventOccurrenceUsage);
        expect(events).toHaveLength(2);
        expect(relationships).toMatchObject([{ sourceId: events[0].symbolId, targetId: events[1].symbolId }]);
    });

    it.each([
        ['action a; then action b;', 'a', 'b'],
        ['action a; first a; then action b;', 'a', 'b'],
        ['action a; first a; then part b;', 'a', 'b'],
        ['action x { action a; } action a; then merge b;', 'a', 'b'],
    ])('relates the elements of a then before a declaration in an action body by their IDs: %s', (body, source, target) => {
        const { symbols, relationships } = modelOf(`package P { action def A { ${body} } }`);
        const member = (name: string) => symbols.find(s => s.name === name && s.parentId === named(symbols, 'A').symbolId)?.symbolId;
        expect(relationships).toMatchObject([{ source, sourceId: member(source), target, targetId: member(target) }]);
    });

    it('gives no ID to a source whose name resolves to no element', () => {
        const [relationship] = modelOf('package P { action def A { first missing; then action b; } }').relationships;
        expect(relationship).toMatchObject({ source: 'missing', target: 'b' });
        expect(relationship.sourceId).toBeUndefined();
        expect(relationship.targetId).toBeDefined();
    });

    it('leaves the declaration to the usage, a member of the body', () => {
        const { symbols, successions } = modelOf(`package P { part def T; part def D {
            part a;
            then [0..1] private part <s> b[3] : T { doc /* about b */ part c; }
        } }`);
        const b = named(symbols, 'b');
        expect(b).toMatchObject({ shortName: 's', multiplicity: '3', typeName: 'T', visibility: 'private', documentation: 'about b' });
        expect(b.parentId).toBe(named(symbols, 'D').symbolId);
        expect(named(symbols, 'c').parentId).toBe(b.symbolId);
        expect(successions).toHaveLength(1);
        const [succession] = successions;
        expect(succession.parentId).toBe(b.parentId);
        expect([succession.shortName, succession.multiplicity, succession.typeName, succession.visibility, succession.documentation])
            .toEqual([undefined, undefined, undefined, undefined, undefined]);
    });

    it('gives no succession for the word then in a comment, a string or a name', () => {
        const { successions } = modelOf(`package P { part def D {
            part a; /* then part x; */ part 'then'; part thenCount; attribute s = "then part b;";
        } }`);
        expect(successions).toEqual([]);
    });

    it('leaves the action flow view as it is', () => {
        const withThen = (then: string) => `package P { action def A { action a; then action b; part p; ${then} part q; } }`;
        expect(flowsOf(withThen('then'))).toEqual(flowsOf(withThen('')));
    });
});

describe('the source of a then in an action body (SysML 7.17.4)', () => {
    it.each([
        ['a part', 'action a; part p; then action b;', 'p->b'],
        ['a message', 'action a; message m from a.x to a.y; then action b;', 'm->b'],
        ['a connection', 'part p; part q; connection k connect p to q; then action b;', 'k->b'],
        ['a part with a parameter in its body', 'action a; part p { in item i; } then action b;', 'p->b'],
    ])('is %s when that is the nearest occurrence usage, which gives no flow in the action flow view', (_, body, end) => {
        const text = `package P { action def A { ${body} } }`;
        const { ends, relationships } = modelOf(text);
        expect(ends).toEqual([end]);
        expect(relationships[0].sourceId).toBeDefined();
        expect(relationships[0].targetId).toBeDefined();
        expect(flowsOf(text)).toEqual([]);
    });

    it.each([
        'attribute q;', 'in item i;', 'out ref part p;', 'inout action c;', 'private in item i;', 'flow f from a.x to b.y;', 'flow a.x to b.y;', 'succession flow a.x to b.y;', 'flow of Real from a.x to b.y;',
    ])('is the action before a member that is skipped, and gives the flow: %s', skipped => {
        const text = `package P { action def A { action a; ${skipped} then action b; } }`;
        expect(modelOf(text).ends).toContain('a->b');
        expect(flowsOf(text)).toContain('a->b');
    });

    it.each([
        'action b; in action p; then b;', 'action a; in action p; then b; action b;', 'attribute g; in action p; if g then b; action b;',
    ])('is a parameter for a shorthand that names its target directly after it: %s', body => {
        expect(modelOf(`package P { action def A { ${body} } }`).ends).toEqual(['p->b']);
    });

    it('is never a flow between two ends, also when it follows a then itself', () => {
        expect(modelOf('package P { action def A { action a; then flow f from a.x to b.y; then action c; } }').ends).toEqual(['a->f', 'a->c']);
        expect(sourceErrors('package P { action def A { then flow f from a.x to b.y; then action c; } }')).toHaveLength(2);
    });

    it.each(['in action b;', 'in item b;', 'private in item b;', 'out ref part b;'])('is a parameter that follows a then itself: %s', parameter => {
        expect(modelOf(`package P { action def A { action a; then ${parameter} then action c; } }`).ends).toEqual(['a->b', 'b->c']);
    });

    it.each([
        ['an accept', 'first start; then merge m; then accept S; then action b; then done;', ['start->m', 'm->accept', 'accept->b', 'b->done']],
        ['an accept before a named target', 'action a; then accept S; then b; action b; then action c;', ['start->a', 'a->accept', 'accept->b', 'b->c', 'c->done']],
        ['a terminate of the action itself, which ends it', 'action a; then action b; then terminate;', ['start->a', 'a->b', 'b->terminate']],
        ['a terminate of another action', 'action a; then terminate a;', ['start->a', 'a->terminate', 'terminate->done']],
        ['a part, which is no step', 'action a; part p; then action b; then action c;', ['b->c', 'c->done']],
        ['a part named as the target', 'action a; then p; part p;', []],
        ['an unguarded and a conditional succession', 'attribute g; action b; decide d; if g then t; else b; action t accept S;', ['start->d', 'd->t', 'd->b', 't->done', 'b->done']],
    ])('gives the flows of a chain with %s', (_, body, flows) => {
        expect(flowsOf(`package P { item def S; action def A { ${body} } }`)?.sort()).toEqual([...flows].sort());
    });

    it.each([
        ['then b;', 'action a; action b; first a; then include use case u; then b;'],
        ['if g then b;', 'attribute g; action b; include use case u; if g then b;'],
    ])('is an included use case for a shorthand that names its target: %s', (_, body) => {
        const { symbols, relationships } = modelOf(`package P { action def A { ${body} } }`);
        expect(relationships.at(-1)).toMatchObject({
            source: 'u', sourceId: named(symbols, 'u').symbolId, target: 'b', targetId: named(symbols, 'b').symbolId,
        });
    });

    it('takes an action reached by its path as the target, and the member after the then as the next source', () => {
        const text = 'package P { action def A { action a; then b.c; action b { action c; } then action d; } }';
        expect(modelOf(text).ends).toEqual(['a->b.c', 'b->d']);
    });
});

describe('then next to an action node with its own keyword (SysML 7.17.3, 7.17.4, 7.17.7 to 7.17.12)', () => {
    const inAction = (body: string) => `package P { item def S; part p; action def X; action def A { attribute g : Boolean; attribute v : Integer; ${body} } }`;

    it.each([
        ['accept s : S;', 'accept'],
        ['accept S via p;', 'accept'],
        ['action t accept s : S;', 't'],
        ['action t : X accept s : S;', 't'],
        ['private ref accept S;', 'accept'],
        ['send S() to p;', 'send'],
        ['action t send S() to p;', 't'],
        ['assign v := 1;', 'assign'],
        ['action t assign v := 1;', 't'],
        ['terminate;', 'terminate'],
        ['terminate a;', 'terminate'],
        ['if g { action w; }', 'if'],
        ['if g { action w; } else { action x; }', 'if'],
        ['if g { action w; } else if g { action x; } else { action y; }', 'if'],
        ['while g { action w; }', 'while'],
        ['while g { action w; } until g;', 'while'],
        ['loop { action w; }', 'loop'],
        ['action t loop { action w; }', 't'],
        ['for i in (1,2) { action w; }', 'for'],
        ['fork;', 'fork'],
        ['merge m;', 'm'],
        ['decide;', 'decide'],
        ['join;', 'join'],
        ['perform action q;', 'q'],
        ['include use case u;', 'u'],
        ['use case u;', 'u'],
        ['calc c;', 'c'],
        ['state c;', 'c'],
    ])('is its target, and its source for the next then: %s', (node, name) => {
        const text = inAction(`action a; then ${node} then action b;`);
        const { ends, relationships } = modelOf(text);
        expect(ends).toEqual([`a->${name}`, `${name}->b`]);
        expect(relationships[0].targetId).toBeDefined();
        expect(relationships[1].sourceId).toBe(relationships[0].targetId);
        expect(syntaxErrors(text)).toEqual([]);
        expect(sourceErrors(text)).toEqual([]);
        // The node is an action of the diagram, as the actions around it are.
        expect(flowsOf(text)).toEqual(expect.arrayContaining([`a->${name}`, `${name}->b`]));
    });

    it.each([
        ['accept S;', SysMLElementKind.AcceptActionUsage], ['send S() to p;', SysMLElementKind.SendActionUsage],
        ['assign v := 1;', SysMLElementKind.AssignmentActionUsage], ['terminate;', SysMLElementKind.TerminateActionUsage],
        ['if g { action w; }', SysMLElementKind.IfActionUsage], ['while g { action w; }', SysMLElementKind.WhileLoopActionUsage],
        ['loop { action w; }', SysMLElementKind.WhileLoopActionUsage], ['for i in (1,2) { action w; }', SysMLElementKind.ForLoopActionUsage],
    ])('has a symbol of its own kind, a member of the action: %s', (node, kind) => {
        const { symbols } = modelOf(inAction(node));
        const nodes = symbols.filter(s => s.kind === kind);
        expect(nodes).toHaveLength(1);
        expect(nodes[0].parentId).toBe(named(symbols, 'A').symbolId);
    });

    it('is told apart by ID from another one without a name', () => {
        const text = inAction('accept S; then accept S; then accept S;');
        const { symbols, relationships } = modelOf(text);
        const [first, second, third] = symbols.filter(s => s.kind === SysMLElementKind.AcceptActionUsage).map(s => s.symbolId);
        expect(new Set([first, second, third]).size).toBe(3);
        expect(relationships).toMatchObject([{ sourceId: first, targetId: second }, { sourceId: second, targetId: third }]);
        const flows = flowElementsOf(text)!;
        expect(flows).toContainEqual(expect.objectContaining({ fromId: first, toId: second }));
        expect(flows).toContainEqual(expect.objectContaining({ fromId: second, toId: third }));
    });

    it('does not take the name or type of what it accepts', () => {
        const { symbols } = modelOf(inAction('accept s : S;'));
        const accept = symbols.find(s => s.kind === SysMLElementKind.AcceptActionUsage)!;
        expect(accept.name).toBe('');
        expect(accept.typeName).toBeUndefined();
    });

    it('has the direction and modifiers of its own prefix, not the in of a for loop', () => {
        const { symbols } = modelOf(inAction('for i in (1,2) { action w; } action t for i in (1,2) { action x; } in accept S; ref while g { action y; }'));
        const prefixOf = (kind: SysMLElementKind) => symbols.filter(s => s.kind === kind).map(s => s.prefixKeywords ?? []);
        expect(prefixOf(SysMLElementKind.ForLoopActionUsage)).toEqual([[], []]);
        expect(prefixOf(SysMLElementKind.AcceptActionUsage)).toEqual([['in']]);
        expect(prefixOf(SysMLElementKind.WhileLoopActionUsage)).toEqual([['ref']]);
    });

    it('is a listed node of the diagram for each flow to or from it, two unnamed decisions included', () => {
        const diagram = diagramOf(inAction('action a; then decide; if g then b; else c; action b; action c; then decide; if g then e; action e;'), 'A')!;
        const nodeIds = diagram.actions.map(a => a.symbolId);
        const stepFlows = diagram.flows.filter(f => f.from !== 'start' && f.to !== 'done');
        expect(stepFlows.map(f => `${f.from}->${f.to}`)).toEqual(['a->decide', 'decide->b', 'decide->c', 'c->decide', 'decide->e']);
        for (const { fromId, toId } of stepFlows) {
            expect(nodeIds).toContain(fromId);
            expect(nodeIds).toContain(toId);
        }
        expect(diagram.actions.filter(a => a.type === 'decision')).toHaveLength(2);
        expect(diagram.decisions.map(d => [d.name, d.branches.map(b => b.target)])).toEqual([['decide', ['b', 'c']], ['decide', ['e']]]);
    });

    it.each([
        ['action x;', 'action'],
        ['action x accept G;', 'action'],
        ['decide x;', 'decision'],
        ['merge x;', 'merge'],
    ])('is a listed node of the diagram when it is inherited (SysML 7.17.2): %s', (inherited, type) => {
        const text = `package P { item def G; action def B { ${inherited} } action def A :> B { action a; then x; } }`;
        const diagram = diagramOf(text, 'A')!;
        const { symbolId } = named(modelOf(text).symbols, 'x');
        expect(diagram.actions.filter(a => a.name === 'x')).toMatchObject([{ type, symbolId }]);
        expect(diagram.flows.find(f => f.from === 'a')).toMatchObject({ to: 'x', toId: symbolId });
        expect(diagram.flows.find(f => f.from === 'x')).toMatchObject({ to: 'done', fromId: symbolId });
    });

    it.each([
        ['action a; then z; action b; alias z for b;', ['a->b', 'start->a', 'b->done']],
        ['action a; first a then z; action b; alias z for b;', ['a->b', 'start->a', 'b->done']],
        ['action a; alias z for a; first z; then b; action b;', ['a->b', 'start->a', 'b->done']],
        ["action a; then 'my z'; action b; alias 'my z' for b;", ['a->b', 'start->a', 'b->done']],
        ['action a { action n; } alias z for a; action b; first z.n then b;', ['n->b', 'start->a', 'b->done']],
        ['action a { action n; alias y for n; } action b; first a.y then b;', ['n->b', 'start->a', 'b->done']],
        ['part p; action a; then z; alias z for p;', []],
    ])('is the element of an alias that a succession names (SysML 7.5.2): %s', (body, expected) => {
        const diagram = diagramOf(`package P { action def A { ${body} } }`, 'A')!;
        expect(diagram.flows.map(f => `${f.from}->${f.to}`)).toEqual(expected);
        const nodes = new Map(diagram.actions.map(a => [a.symbolId, a.name]));
        for (const { from, fromId, to, toId } of diagram.flows) {
            if (from !== 'start') expect(nodes.get(fromId)).toBe(from);
            if (to !== 'done') expect(nodes.get(toId)).toBe(to);
        }
    });

    it('is the target of a decision branch that names its alias', () => {
        const diagram = diagramOf('package P { action def A { attribute g : ScalarValues::Boolean; action a; then decide; if g then z; else b; action b; alias z for a; } }', 'A')!;
        expect(diagram.decisions[0].branches).toEqual([{ condition: 'g', target: 'a' }, { condition: 'else', target: 'b' }]);
        expect(diagram.flows.map(f => `${f.from}->${f.to}`)).toEqual(['a->decide', 'decide->a', 'decide->b', 'b->done']);
    });

    it.each([
        ['action def E :> B { action c; then i; }', ['c->i', 'start->c']],
        ['action def E :> B { action c; then r; }', ['c->r', 'start->c', 'r->done']],
        ['action def E :> B { first r then s; action s; }', ['r->s', 's->done']],
        ['action def E :> B { action c; then action :>> i; }', ['c->i', 'start->c']],
        ['action def E :> B { action c; then action j :>> i; }', ['c->j', 'start->c']],
        ['action def M :> B { action :>> i; } action def E :> M { action c; then i; }', ['c->i', 'start->c']],
        ['action E : B { action c; then i; }', ['c->i', 'start->c']],
        ['part p { perform action E : B { action c; then i; } }', ['c->i', 'start->c']],
    ])('gets a start or done flow only if no inherited succession reaches or leaves it (SysML 7.17.2): %s', (extension, expected) => {
        expect(diagramOf(`package P { action def B { action i; then action r; } ${extension} }`, 'E')!.flows.map(f => `${f.from}->${f.to}`)).toEqual(expected);
    });

    it.each([
        'package',
        'library package',
    ])('gets no done flow when a succession inherited from an action of the same %s leaves it', keyword => {
        const text = `${keyword} P { action def B { action i; then action r; } action def E :> B { action c; then i; } }`;
        expect(diagramOf(text, 'E')!.flows.map(f => `${f.from}->${f.to}`)).toEqual(['c->i', 'start->c']);
    });

    it('keeps its done flow when the inherited succession leads to done', () => {
        const text = 'package P { action def B { action i; then done; } action def E :> B { action c; then i; } }';
        expect(diagramOf(text, 'E')!.flows.map(f => `${f.from}->${f.to}`)).toEqual(['c->i', 'start->c', 'i->done']);
    });

    it('ends for actions that specialize each other in a cycle', () => {
        const text = 'package P { action def X :> Z { action a; then b; } action def Y :> X { action b; then c; } action def Z :> Y { action c; then a; } }';
        expect(flowsOf(text)).toContain('a->b');
    });

    it.each([
        ['action k;', ['k->b', 'start->k', 'b->done']],
        ['state k;', ['k->b', 'start->k', 'b->done']],
        ['calc k;', ['k->b', 'start->k', 'b->done']],
        ['port k;', []],
    ])('is a node when a succession reaches it inside a part, which is none itself: %s', (member, expected) => {
        const diagram = diagramOf(`package P { action def A { part w { ${member} } action b; first w.k then b; } }`, 'A')!;
        expect(diagram.flows.map(f => `${f.from}->${f.to}`)).toEqual(expected);
        expect(diagram.actions.map(a => a.name)).not.toContain('w');
    });

    it('has the branches of an inherited decision that this action adds', () => {
        const diagram = diagramOf('package P { action def B { decide d; } action def A :> B { action a; then d; action c; first d if true then c; } }', 'A')!;
        expect(diagram.decisions).toMatchObject([{ name: 'd', branches: [{ condition: 'true', target: 'c' }] }]);
    });

    it('gives the action it is in a diagram, and has one for the actions in its own body', () => {
        expect(diagramOf('package P { item def S; action u { accept S; } }', 'u')?.actions.map(a => a.name)).toEqual(['accept']);
        const text = inAction('action t accept S { action x; then action y; }');
        expect(diagramOf(text, 't')?.flows.map(f => `${f.from}->${f.to}`)).toEqual(['x->y', 'start->x', 'y->done']);
        expect(diagramOf(text, 'A')?.actions.find(a => a.name === 't')?.children).toEqual(['x', 'y']);
    });

    it('is reached inside another action as an action is', () => {
        expect(diagramOf(inAction('action a { action n accept S; } action b; first a.n then b;'), 'A')?.flows.map(f => `${f.from}->${f.to}`)).toContain('n->b');
    });

    it.each(['action t;', 'action t accept S;'])('is one node with a perform action that names it: %s', action => {
        const diagram = diagramOf(`package P { item def S; part def D { action q { ${action} perform t; then action z; } } }`, 'q')!;
        const nodes = diagram.actions.filter(a => a.name === 't');
        expect(nodes).toHaveLength(1);
        expect(diagram.flows.find(f => f.from === 't')?.fromId).toBe(nodes[0].symbolId);
    });

    it('is an item of the call hierarchy when it has a name, else the action it is in is', () => {
        const text = inAction('action t accept S; send S() to p;');
        const { dm, uri } = parse(text);
        const itemAt = (word: string) => new CallHierarchyProvider(dm)
            .prepareCallHierarchy({ textDocument: { uri }, position: { line: 0, character: text.indexOf(word) } })?.map(item => item.name);
        expect(itemAt('t accept')).toEqual(['t']);
        expect(itemAt('send')).toEqual(['A']);
    });

    it('orders the actions in its own body', () => {
        expect(modelOf(inAction('action a; then while g { action w; then action x; } then action b;')).ends).toEqual(['a->while', 'w->x', 'while->b']);
    });

    it.each([['assign v := 0;', 'assign'], ['send S() to p;', 'send'], ['action t accept x : S;', 't']])('is the source as the entry action of a state: %s', (entry, name) => {
        expect(modelOf(`package P { item def S; part p; state def D { attribute v : Integer; entry ${entry} then state w; } }`).ends).toEqual([`${name}->w`]);
    });
});

describe('a then whose target has no semicolon yet', () => {
    it.each(['action a; action b; then b\n action c;', 'action a; then b\n action b;', 'action a; action b; then b'])('names its target, and declares no action: %s', body => {
        const text = `package P { action def A { ${body} } }`;
        const { dm, uri, symbols } = modelOf(text);
        expect(symbols.filter(s => s.kind === SysMLElementKind.SendActionUsage)).toEqual([]);
        named(symbols, 'b');
        expect(flowsOf(text)).toEqual([]);
        expect(syntaxErrors(text)).toHaveLength(1);
        expect(new SemanticValidator(dm).validate(uri).filter(d => d.code === 'ambiguous-namespace-name')).toEqual([]);
    });

    it('declares no action for a name that is not complete', () => {
        const { symbols, ends } = modelOf('package P { action def A { action a; then mon } }');
        expect(symbols.filter(s => s.name === 'mon')).toEqual([]);
        expect(ends).toEqual([]);
    });

    it('keeps the definition and the references of the target', () => {
        const text = 'package P { action def A { action a; action b; then b\n action c { perform b; } } }';
        const { dm, uri } = parse(text);
        const declaration = { line: 0, character: text.indexOf('b; then') };
        const target = { line: 0, character: text.indexOf('b\n') };
        expect(new DefinitionProvider(dm).provideDefinition({ textDocument: { uri }, position: target })?.range.start).toEqual(declaration);
        const references = new ReferencesProvider(dm).provideReferences({ textDocument: { uri }, position: declaration, context: { includeDeclaration: true } });
        expect(references.map(r => r.range.start)).toEqual(expect.arrayContaining([declaration, target]));
        expect(references).toHaveLength(3);
    });
});

describe('then over the lifetime of a document', () => {
    it('gives the same as a new document after a change, and after a close and a reopen at the same version', () => {
        const uri = 'test://succession-shorthand-lifetime.sysml';
        const texts = [
            'package P { action def A { action a; then b\n action b; } }',
            'package P { item def S; action def A { action a; then accept S; then action b; } }',
            'package P { action def A { action a; action c then action d; } }',
            'package P { action def A { then action d; } }',
        ];
        const resultOf = (dm: DocumentManager, version: number) => {
            const model = new SysMLModelProvider(dm).getModel(uri, version, ['elements', 'relationships', 'activityDiagrams']);
            return [model.elements, model.relationships, model.activityDiagrams, new SemanticValidator(dm).validate(uri)];
        };
        const fresh = texts.map(text => {
            const dm = new DocumentManager();
            dm.parse(TextDocument.create(uri, 'sysml', 1, text));
            return resultOf(dm, 1);
        });
        const dm = new DocumentManager();
        texts.forEach((text, i) => {
            dm.parse(TextDocument.create(uri, 'sysml', i + 1, text));
            expect(resultOf(dm, i + 1)).toEqual(fresh[i]);
        });
        texts.forEach((text, i) => {
            dm.remove(uri);
            dm.parse(TextDocument.create(uri, 'sysml', 1, text));
            expect(resultOf(dm, 1)).toEqual(fresh[i]);
        });
    });
});

describe('then after an item with a syntax error', () => {
    it.each([
        ['an action without its semicolon', 'action def A { action a; action c then action d; }'],
        ['an action without its type', 'action def A { action a; action c : ; then action d; }'],
        ['a part without its type', 'part def D { part a; part c : ; then part b; }'],
    ])('has an unknown source, not an earlier usage, and no error of its own: %s', (_, body) => {
        const text = `package P { ${body} }`;
        expect(modelOf(text).ends).toEqual([]);
        expect(sourceErrors(text)).toEqual([]);
        expect(syntaxErrors(text)).toHaveLength(1);
    });

    it.each(['attribute x : ;', 'attribute x = ;'])('skips an item that is an attribute, whatever its error: %s', attribute => {
        const text = `package P { part def D { part a; ${attribute} then part b; } }`;
        expect(modelOf(text).ends).toEqual(['a->b']);
        expect(syntaxErrors(text)).toHaveLength(1);
    });

    it('keeps a usage as the source when the error is inside its own body', () => {
        expect(modelOf('package P { action def A { action a; then action b { action } then action c; } }').ends).toEqual(['a->b', 'b->c']);
    });

    it.each(['then ref r;', 'then attribute r;', 'then succession s first p then q;'])('skips a then before a usage that is no occurrence usage: %s', invalid => {
        const text = `package P { action def A { action a; ${invalid} then action c; } }`;
        expect(modelOf(text).ends).toContain('a->c');
        expect(syntaxErrors(text).map(d => d.code)).toEqual(['then-without-occurrence-usage']);
    });

    it.each(['action', 'part'])('reports both errors when the only item before it is an invalid then: %s', kind => {
        const text = `package P { ${kind} def A { then attribute m; then ${kind} c; } }`;
        expect(syntaxErrors(text).map(d => d.code)).toEqual(['then-without-occurrence-usage']);
        expect(sourceErrors(text)).toHaveLength(1);
    });
});

describe('a variant outside a variation (SysML 7.6.7, 8.3.6.5)', () => {
    const variantErrors = (text: string) => {
        const { dm, uri } = parse(text);
        return new SemanticValidator(dm).validate(uri).filter(d => d.code === 'variant-outside-variation');
    };

    it.each([
        'action def A { action a; variant action v; then action c; }', 'part def V { variant part a; }', 'part def V { variant q; part q; }',
        'variation part def V { variant part a { variant attribute s; } }',
    ])('reports an error: %s', text => {
        const errors = variantErrors(`package P { ${text} }`);
        expect(errors).toHaveLength(1);
    });

    it.each([
        'variation part def V { variant part a; variant q; } part q;', 'part def W { variation part c { variant part d; } }',
        'variation action def A { variant action v; }', 'enum def E { enum a; b; }',
    ])('reports none: %s', text => {
        expect(variantErrors(`package P { ${text} }`)).toEqual([]);
    });
});

describe('then before a usage that is no occurrence usage (SysML 7.13.5)', () => {
    const bodies: [string, string][] = [['part def', 'part'], ['action def', 'action'], ['state def', 'state'], ['interface def', 'part'], ['use case def', 'action']];
    const usages = ['attribute z;', 'attribute z : T = 3 { doc /* d */ }', 'ref z;', 'enum z;', 'bind a = b;', 'binding x bind a = b;',
        'succession first a then b;', '[0..1] attribute z;', 'private attribute z;'];

    // A case body ends early at a multiplicity the parser rejects, also without a `then`: its own test below.
    const cases = bodies.flatMap(([owner, kind]) => usages.map(usage => [owner, kind, usage]))
        .filter(([owner, , usage]) => !(owner === 'use case def' && usage.startsWith('[')));

    it.each(cases)('reports one error in a %s (%s) for then %s', (owner, kind, usage) => {
        const text = `package P { ${owner} H { ${kind} a; ${kind} b; then ${usage} ${kind} last; } }`;
        const errors = syntaxErrors(text);
        expect(errors.map(d => d.code)).toEqual(['then-without-occurrence-usage']);
        expect(errors[0].range.start.character).toBe(text.indexOf('then'));
        const { symbols, successions } = modelOf(text);
        expect(named(symbols, 'last').kind.keyword).toBe(kind);
        expect(successions.filter(s => displayName(s) !== 'a→b')).toEqual([]);
    });

    it.each(['use case def', 'calc def'])('reports the error once for a then with a multiplicity in a %s, next to the brace of the body the parser ended early', owner => {
        const text = `package P { ${owner} H { action a; then [0..1] attribute z; action last; } }`;
        const errors = syntaxErrors(text);
        expect(errors.map(d => d.code)).toEqual(['then-without-occurrence-usage', undefined]);
        expect(errors[0].range.start.character).toBe(text.indexOf('then'));
        expect(errors[1].message).toContain("extraneous input '}'");
    });

    it.each(['part', 'ref part', 'port', 'event occurrence', 'state'])('accepts then %s', kind => {
        expect(syntaxErrors(`package P { part def H { part a; then ${kind} z; } }`)).toEqual([]);
    });

    it('accepts a then that names its target in an action body, and keeps other syntax errors', () => {
        expect(syntaxErrors('package P { action def A { action a; then b; action b; } }')).toEqual([]);
        const errors = syntaxErrors('package P { part def H { part a; then part z foo; } }');
        expect(errors.map(d => d.code)).toEqual([undefined]);
        expect(modelOf('package P { part def H { part a; then part z foo; } }').successions).toEqual([]);
    });

    it('leaves a KerML document to its own grammar', () => {
        const errors = syntaxErrors('package K { behavior B { step a; then step b; } }', 'kerml');
        expect(errors).toHaveLength(1);
        expect(errors[0].code).toBeUndefined();
    });
});

describe('then without an occurrence usage before it (SysML 7.13.5, 7.17.4)', () => {
    it.each([
        ['as the first item', 'part def D { then part b; }'],
        ['after members that are no occurrence usage', 'part def D { attribute z; then part b; }'],
        ['with one in the enclosing body', 'part def D { part a; part i { then part b; } }'],
        ['with an inherited one', 'part def C { part a; } part def D :> C { then part b; }'],
        ['in an action body', 'action def A { then action b; }'],
        ['after an item parameter', 'action def A { in item i; then action b; }'],
        ['after a return parameter', 'calc def K { return part r; then action b; }'],
        ['after a flow between two ends only', 'action def A { flow f from b.x to b.y; then action b; }'],
        ['after a parameter that is no occurrence usage', 'action def A { in attribute i; then action b; }'],
        ['in a use case body', 'use case def U { subject s; then action b; }'],
    ])('reports an error %s, and keeps the symbol', (_, body) => {
        const text = `package P { ${body} }`;
        const errors = sourceErrors(text);
        expect(errors).toHaveLength(1);
        expect(errors[0].range.start.character).toBe(text.indexOf('then'));
        const { successions, ends } = modelOf(text);
        expect(successions).toHaveLength(1);
        expect(ends).toEqual([]);
    });

    it('leaves a then after a syntax error to the error of the parser', () => {
        expect(sourceErrors('package P { action def A { action a then action b; } }')).toEqual([]);
        expect(syntaxErrors('package P { action def A { action a then action b; } }')).toHaveLength(1);
    });

    it.each([
        'action def A { first start; then action a; }',
        'state def S { entry; then off; state off; }',
        'state def S { entry; then state off; }',
        'use case def U { action a; then action b; }',
        'calc def K { action a; then action b; }',
        'action def A { accept s; then action b; }',
        'action def A { part p; then action b; }',
        'action def A { action a; then in action b; then action c; }',
    ])('reports none for %s', body => {
        expect(sourceErrors(`package P { ${body} }`)).toEqual([]);
    });
});
