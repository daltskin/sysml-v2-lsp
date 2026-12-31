import { ErrorNode, ParserRuleContext, ParseTree, TerminalNode, Token } from 'antlr4ng';
import { KerMLLexer } from '../generated/KerMLLexer.js';
import { KerMLParser } from '../generated/KerMLParser.js';
import { SysMLv2Parser } from '../generated/SysMLv2Parser.js';
import { type GrammarBinding, RuleSet } from '../language/grammarBinding.js';
import { nonOccurrenceUsageIn } from '../parser/thenShorthand.js';

/*
 * How a succession shorthand gets its source (SysML 7.13.5, 7.17.4). One search serves every shorthand (`then` before
 * a declaration, `then`, `if ... then` and `else` before a name) in every body. It goes back over the items of the body
 * and stops at the first that is one of these:
 *   - an occurrence usage, or the action a `first` item names: the source;
 *   - an item the parser could not read, which may declare one: the source is unknown (`UNREAD`).
 * It skips every other item. Without a stop, the shorthand has no source.
 */

/** The body items that may start with a `then` without a written source (SysML 8.2.2 `SourceSuccessionMember`). */
const THEN_ITEM_RULES = new RuleSet({
    sysml: [
        SysMLv2Parser.RULE_definitionBodyItem,
        SysMLv2Parser.RULE_interfaceBodyItem,
        SysMLv2Parser.RULE_nonBehaviorBodyItem,
        SysMLv2Parser.RULE_stateBodyItem,
        SysMLv2Parser.RULE_actionBodyItem,
    ],
});

/**
 * The successions that write only their target: in an action body (SysML 8.2.2.17.8 `ActionTargetSuccession`), and
 * after a state's entry action (SysML 8.2.2.18.1 `EntryTransitionMember`).
 */
const TARGET_SUCCESSION_RULES = new RuleSet({
    sysml: [SysMLv2Parser.RULE_actionTargetSuccession, SysMLv2Parser.RULE_entryTransitionMember],
});

/** The items of a body, and the items they are wrapped in. */
const BODY_ITEM_RULES = RuleSet.matching(ruleName => ruleName.endsWith('BodyItem'));

/** The rules between a body item and the usage it declares: its member, and the alternatives of a usage element. */
const USAGE_WRAPPER_RULES = RuleSet.matching(ruleName => /(BodyItem|BodyItemContent|Member|[uU]sageElement)$/.test(ruleName)
    || ruleName === 'actionNode' || ruleName === 'controlNode');

/**
 * Members of a body item that declare no occurrence usage: a subject is a reference usage (SysML 8.2.2.21), and a
 * succession is none. A transition, written out or after a usage, is a conditional succession (SysML 7.17.4, 7.17.5).
 */
const NON_OCCURRENCE_MEMBER_RULES = RuleSet.matching(ruleName => ['subjectMember', 'sourceSuccessionMember',
    'targetTransitionUsageMember', 'entryTransitionMember', 'actionTargetSuccessionMember', 'guardedSuccessionMember',
    'definitionMember', 'aliasMember', 'elementFilterMember'].includes(ruleName));

/** The members and usages that are parameters without a direction written (SysML 7.17.2, 8.3.21.2, 8.3.21.12). */
const PARAMETER_RULES = RuleSet.matching(ruleName => ['returnParameterMember', 'actorUsage', 'stakeholderUsage'].includes(ruleName));

/** The prefixes of a usage, which hold its direction. */
const PREFIX_RULES = RuleSet.matching(ruleName => ruleName.endsWith('Prefix'));

/** The occurrence usages (SysML 8.2.2.6.4 `OccurrenceUsageElement`, 8.2.2.17 `ActionNode`), and the usages of members that hold one kind only. */
const OCCURRENCE_USAGE_RULES = RuleSet.matching(ruleName => [
    'occurrenceUsage', 'individualUsage', 'portionUsage', 'eventOccurrenceUsage', 'itemUsage', 'partUsage', 'viewUsage',
    'renderingUsage', 'portUsage', 'connectionUsage', 'interfaceUsage', 'allocationUsage', 'message', 'flowUsage',
    'successionFlowUsage', 'actionUsage', 'calculationUsage', 'stateUsage', 'constraintUsage', 'requirementUsage',
    'concernUsage', 'caseUsage', 'analysisCaseUsage', 'verificationCaseUsage', 'useCaseUsage', 'viewpointUsage',
    'performActionUsage', 'exhibitStateUsage', 'includeUseCaseUsage', 'assertConstraintUsage', 'satisfyRequirementUsage',
    'defaultInterfaceEnd', 'stateActionUsage', 'objectiveRequirementUsage', 'requirementConstraintUsage',
    'framedConcernUsage', 'requirementVerificationUsage', 'viewRenderingUsage', 'actorUsage', 'stakeholderUsage',
    'mergeNode', 'decisionNode', 'joinNode', 'forkNode', 'sendNode', 'acceptNode', 'assignmentNode', 'terminateNode',
    'ifNode', 'whileLoopNode', 'forLoopNode',
].includes(ruleName));

/** The bodies of a usage, whose items and syntax errors are not those of its declaration. */
const USAGE_BODY_RULES = RuleSet.matching(ruleName => ruleName.endsWith('Body') || ruleName === 'actionBodyParameterMember');

/** The source of a `then` shorthand: the usage declared before it, or the name an action body's `first` item gives. */
export type ShorthandSource = { usage: ParserRuleContext } | { reference: ParserRuleContext };

/** The source is unknown: the parser could not read the item that may declare it. */
export const UNREAD = 'unread';

/**
 * Whether a body item starts with a `then` without a written source, by its parse tree alone
 * (SysML 7.13.5, 7.17.3, 7.17.4). A source end holds no name, only an optional multiplicity.
 */
export function startsWithBareThen(grammar: GrammarBinding, item: ParserRuleContext): boolean {
    if (!THEN_ITEM_RULES.has(grammar, item.ruleIndex)) return false;
    const sourceMember = grammar.sysmlRule(SysMLv2Parser.RULE_sourceSuccessionMember);
    const first = item.getChild(0);
    if (first instanceof ParserRuleContext) return first.ruleIndex === sourceMember;
    return first instanceof TerminalNode && first.symbol.type === grammar.kermlToken(KerMLLexer.THEN);
}

/** Whether `node` is a succession that names its target and takes its source from the order of its body (SysML 7.17.4, 7.18.2). */
export function isTargetSuccession(grammar: GrammarBinding, node: ParserRuleContext): boolean {
    return TARGET_SUCCESSION_RULES.has(grammar, node.ruleIndex);
}

/** The occurrence usage a body item declares; undefined for an item that declares none. */
export function occurrenceUsageOf(grammar: GrammarBinding, item: ParserRuleContext): ParserRuleContext | undefined {
    let node: ParserRuleContext | undefined = item;
    while (node && USAGE_WRAPPER_RULES.has(grammar, node.ruleIndex)) {
        node = childContexts(node).find(child => !NON_OCCURRENCE_MEMBER_RULES.has(grammar, child.ruleIndex)
            && (USAGE_WRAPPER_RULES.has(grammar, child.ruleIndex) || OCCURRENCE_USAGE_RULES.has(grammar, child.ruleIndex)));
    }
    return node;
}

/**
 * Whether the parser read the declaration of `usage` as it is written, up to its body: every usage ends with its body,
 * or a loop with a semicolon. One it gave up on, or added a keyword to, may be another kind that starts alike.
 * A syntax error in its body leaves the usage what it is.
 */
export function isReadUsage(grammar: GrammarBinding, usage: ParserRuleContext): boolean {
    let last: ParseTree | undefined = usage;
    while (last instanceof ParserRuleContext && !USAGE_BODY_RULES.has(grammar, last.ruleIndex)) last = last.children.at(-1);
    const isComplete = last instanceof ParserRuleContext
        || (last instanceof TerminalNode && last.symbol.type === grammar.kermlToken(KerMLLexer.SEMI));
    return isComplete && !hasDeclarationError(grammar, usage);
}

/** Whether the parser's error recovery left an error in `node`, other than in the body of a usage. */
export function hasDeclarationError(grammar: GrammarBinding, node: ParserRuleContext): boolean {
    const pending = [node];
    for (const current of pending) {
        for (const child of current.children) {
            if (child instanceof ErrorNode) return true;
            if (child instanceof ParserRuleContext && !USAGE_BODY_RULES.has(grammar, child.ruleIndex)) pending.push(child);
        }
    }
    return false;
}

/** The source of the shorthand a body item starts with: what the search described above finds. */
export function shorthandSourceOf(grammar: GrammarBinding, item: ParserRuleContext): ShorthandSource | typeof UNREAD | undefined {
    for (const sibling of siblingsBefore(grammar, item)) {
        if (sibling instanceof ErrorNode && !isLoneThen(grammar, sibling)) return UNREAD;
        if (!(sibling instanceof ParserRuleContext) || !BODY_ITEM_RULES.has(grammar, sibling.ruleIndex)) continue;
        const source = itemSourceOf(grammar, sibling);
        if (source) return source;
    }
    return undefined;
}

/** What is written before `item` in the body that lists it, the nearest first. */
function siblingsBefore(grammar: GrammarBinding, item: ParserRuleContext): ParseTree[] {
    const listed = listedItem(grammar, item);
    const body = listed.parent;
    return body instanceof ParserRuleContext ? body.children.slice(0, body.children.indexOf(listed)).reverse() : [];
}

/** The body item `node` is in, or is itself: the nearest one. */
export function bodyItemOf(grammar: GrammarBinding, node: ParserRuleContext): ParserRuleContext | undefined {
    let item: ParserRuleContext | null = node;
    while (item && !BODY_ITEM_RULES.has(grammar, item.ruleIndex)) item = item.parent;
    return item ?? undefined;
}

/** The body that lists `item`. */
export function bodyOf(grammar: GrammarBinding, item: ParserRuleContext): ParserRuleContext | undefined {
    const body = listedItem(grammar, item).parent;
    return body instanceof ParserRuleContext ? body : undefined;
}

/** `item` as its body lists it: a case, calculation, requirement, view or state body wraps the items of another body. */
function listedItem(grammar: GrammarBinding, item: ParserRuleContext): ParserRuleContext {
    let listed = item;
    while (listed.parent instanceof ParserRuleContext && BODY_ITEM_RULES.has(grammar, listed.parent.ruleIndex)) listed = listed.parent;
    return listed;
}

/**
 * What a body item gives as a source to the shorthands after it: the action its `first` names, or the occurrence usage
 * it declares. Two occurrence usages give none, as neither is a step in the order of its body: a flow between two
 * ends, also after a `then`, as it can be ongoing while its target is performed (SysML 7.17.1), and a parameter
 * (SysML 7.17.2), unless a `then` before it puts it in that order.
 */
export function itemSourceOf(grammar: GrammarBinding, item: ParserRuleContext): ShorthandSource | typeof UNREAD | undefined {
    if (isUnreadItem(grammar, item)) return UNREAD;
    const reference = initialNodeReference(grammar, item);
    if (reference) return { reference };
    const usage = occurrenceUsageOf(grammar, item);
    if (!usage) return undefined;
    if (!isReadUsage(grammar, usage)) {
        // A `then` before another usage is read as an occurrence usage with a keyword added: its tokens tell what it is.
        return holdsBareThen(grammar, item) && nonOccurrenceUsageIn(grammar, writtenTokens(item).slice(1)) ? undefined : UNREAD;
    }
    if (isFlowBetweenEnds(grammar, usage)) return undefined;
    return isParameter(grammar, usage) && !holdsBareThen(grammar, item) ? undefined : { usage };
}

/**
 * Whether the parser left tokens of a body item unread before it recognized a usage or another member in it. An error
 * in a target succession written after the usage is not one of the usage.
 */
function isUnreadItem(grammar: GrammarBinding, item: ParserRuleContext): boolean {
    const pending = [item];
    for (const node of pending) {
        for (const child of node.children) {
            if (child instanceof ErrorNode && !isLoneThen(grammar, child)) return true;
            if (child instanceof ParserRuleContext && USAGE_WRAPPER_RULES.has(grammar, child.ruleIndex)
                && !isTargetSuccession(grammar, child)) pending.push(child);
        }
    }
    return false;
}

/** Whether an unread token is a `then`: the usage it was written before is read as an item of its own. */
function isLoneThen(grammar: GrammarBinding, node: ErrorNode): boolean {
    return node.symbol.type === grammar.kermlToken(KerMLLexer.THEN);
}

/** The tokens of `node` that the document holds, in order: not one the parser added to recover from an error. */
function writtenTokens(node: ParserRuleContext): Token[] {
    const tokens: Token[] = [];
    const pending: ParseTree[] = [node];
    for (let next = pending.pop(); next; next = pending.pop()) {
        if (next instanceof TerminalNode) {
            if (next.symbol.tokenIndex >= 0) tokens.push(next.symbol);
        } else if (next instanceof ParserRuleContext) pending.push(...[...next.children].reverse());
    }
    return tokens;
}

/** Whether a body item, or an item it wraps, starts with a bare `then`: an action body wraps the items of its structure usages. */
function holdsBareThen(grammar: GrammarBinding, item: ParserRuleContext): boolean {
    let node: ParserRuleContext | undefined = item;
    while (node) {
        if (startsWithBareThen(grammar, node)) return true;
        node = childContexts(node).find(child => BODY_ITEM_RULES.has(grammar, child.ruleIndex));
    }
    return false;
}

/** Whether `usage` is a parameter: a directed usage, a `return`, an actor or a stakeholder (SysML 7.17.2). */
function isParameter(grammar: GrammarBinding, usage: ParserRuleContext): boolean {
    for (let node: ParserRuleContext | null = usage; node && !BODY_ITEM_RULES.has(grammar, node.ruleIndex); node = node.parent) {
        if (PARAMETER_RULES.has(grammar, node.ruleIndex)) return true;
    }
    let prefix: ParserRuleContext | undefined = usage;
    while (prefix) {
        const children = childContexts(prefix);
        if (children.some(child => child.ruleIndex === grammar.kermlRule(KerMLParser.RULE_featureDirection))) return true;
        prefix = children.find(child => PREFIX_RULES.has(grammar, child.ruleIndex));
    }
    return false;
}

/** Whether `usage` is a flow or succession flow with a source and a target written (SysML 7.16.2); a message is none. */
function isFlowBetweenEnds(grammar: GrammarBinding, usage: ParserRuleContext): boolean {
    const declaration = childContexts(usage).find(child => child.ruleIndex === grammar.kermlRule(KerMLParser.RULE_flowDeclaration));
    return declaration !== undefined
        && childContexts(declaration).some(child => child.ruleIndex === grammar.kermlRule(KerMLParser.RULE_flowEndMember));
}

/** The name an action body's `first` item gives (SysML 7.17.4 `InitialNodeMember`), if `item` is one. */
function initialNodeReference(grammar: GrammarBinding, item: ParserRuleContext): ParserRuleContext | undefined {
    let node: ParserRuleContext | undefined = item;
    while (node && BODY_ITEM_RULES.has(grammar, node.ruleIndex)) {
        const member: ParserRuleContext | undefined = childContexts(node)
            .find(child => child.ruleIndex === grammar.sysmlRule(SysMLv2Parser.RULE_initialNodeMember));
        if (member) return childContexts(member).find(child => child.ruleIndex === grammar.kermlRule(KerMLParser.RULE_qualifiedName));
        node = childContexts(node).find(child => BODY_ITEM_RULES.has(grammar, child.ruleIndex));
    }
    return undefined;
}

function childContexts(node: ParserRuleContext): ParserRuleContext[] {
    return node.children.filter((child): child is ParserRuleContext => child instanceof ParserRuleContext);
}
