import { describe, expect, it } from 'vitest';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentManager } from '../../server/src/documentManager.js';
import { generateMermaidDiagram } from '../../server/src/mcp/mermaidGenerator.js';
import { SysMLModelProvider } from '../../server/src/model/sysmlModelProvider.js';
import { DiagnosticsProvider } from '../../server/src/providers/diagnosticsProvider.js';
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

    it('leaves the activity diagram as it is', () => {
        const flowsOf = (then: string) => {
            const { dm, uri } = parse(`package P { action def A { action a; then action b; part p; ${then} part q; } }`);
            return new SysMLModelProvider(dm).getModel(uri, 1, ['activityDiagrams']).activityDiagrams?.[0].flows.map(f => `${f.from}->${f.to}`);
        };
        expect(flowsOf('then')).toEqual(flowsOf(''));
    });
});

describe('the source of a then in an action body (SysML 7.17.4)', () => {
    const flowsOf = (text: string) => {
        const { dm, uri } = parse(text);
        return new SysMLModelProvider(dm).getModel(uri, 1, ['activityDiagrams']).activityDiagrams?.[0].flows.map(f => `${f.from}->${f.to}`);
    };

    it.each([
        ['a part', 'action a; part p; then action b;', 'p->b'],
        ['a message', 'action a; message m from a.x to a.y; then action b;', 'm->b'],
        ['a connection', 'part p; part q; connection k connect p to q; then action b;', 'k->b'],
        ['a part with a parameter in its body', 'action a; part p { in item i; } then action b;', 'p->b'],
    ])('is %s when that is the nearest occurrence usage, which gives no flow in the activity diagram', (_, body, end) => {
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
        ['an accept', 'first start; then merge m; then accept S; then action b; then done;', ['start->m', 'b->done']],
        ['an accept before a named target', 'action a; then accept S; then b; action b; then action c;', ['b->c', 'c->done']],
        ['a terminate', 'action a; then action b; then terminate;', ['a->b', 'start->a']],
        ['a part', 'action a; part p; then action b; then action c;', ['b->c', 'c->done']],
    ])('gives an action next to %s no start or done flow of its own', (_, body, flows) => {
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

    it.each([
        ['a loop', 'action a; while g { action w; } then action b;'],
        ['a terminate action', 'action a; terminate; then action b;'],
        ['an accept action', 'action a; accept s; then action b;'],
    ])('is not an earlier or nested action when %s, which has no symbol, is nearer', (_, body) => {
        const text = `package P { action def A { ${body} } }`;
        expect(modelOf(text).ends).toEqual([]);
        expect(sourceErrors(text)).toEqual([]);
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
