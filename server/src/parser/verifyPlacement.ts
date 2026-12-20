import { ParseTree, ParserRuleContext, Token } from 'antlr4ng';
import { SysMLv2Lexer } from '../generated/SysMLv2Lexer.js';
import { SysMLv2Parser } from '../generated/SysMLv2Parser.js';
import { type GrammarBinding, SYSML_GRAMMAR } from '../language/grammarBinding.js';

/** The diagnostic code of a requirement verification outside the objective of a verification case. */
export const VERIFY_OUTSIDE_OBJECTIVE_CODE = 'verify-outside-objective';

/** The message of a requirement verification outside the objective of a verification case (SysML 8.3.21.9, 8.4.20.1). */
export const VERIFY_OUTSIDE_OBJECTIVE_MESSAGE = 'A requirement verification must be in the objective of a verification case (SysML 8.3.21.9, 8.4.20.1)';

/** The diagnostic code of a `by` clause on a requirement verification. */
export const VERIFY_BY_CLAUSE_CODE = 'invalid-verify-by-clause';

/** The message of a `by` clause on a requirement verification (SysML 8.2.2.24). */
export const VERIFY_BY_CLAUSE_MESSAGE = "A verify usage has no 'by' clause (SysML 8.2.2.24): write 'verify X;' in the objective of the verification case";

/** A diagnostic of a rejected token in a requirement verification. */
export interface VerifyRejection {
    code: string;
    message: string;
}

/**
 * The diagnostic of a token the parser rejected in a SysML document, where the
 * token is a `verify` or a `by` of a requirement verification (SysML 8.2.2.24).
 * A rejected `verify` is a verification outside the objective of a case
 * (SysML 8.2.2.22, 8.2.2.24); a rejected `by` inside a verify usage is a `by`
 * clause, which the grammar does not have. Undefined for any other token, and in
 * a KerML document, where `verify` and `by` belong to the KerML grammar.
 */
export function verifyRejection(grammar: GrammarBinding, tree: ParserRuleContext | null, token: Token | undefined): VerifyRejection | undefined {
    if (grammar !== SYSML_GRAMMAR || !token) return undefined;
    if (token.type === SysMLv2Lexer.VERIFY) {
        return { code: VERIFY_OUTSIDE_OBJECTIVE_CODE, message: VERIFY_OUTSIDE_OBJECTIVE_MESSAGE };
    }
    if (token.type === SysMLv2Lexer.BY && tree && enclosingRules(tree, token.tokenIndex).includes(SysMLv2Parser.RULE_requirementVerificationUsage)) {
        return { code: VERIFY_BY_CLAUSE_CODE, message: VERIFY_BY_CLAUSE_MESSAGE };
    }
    return undefined;
}

/** The rule indexes of the rule contexts that cover the token `index`, from `node` down to the innermost. */
function enclosingRules(node: ParseTree, index: number): number[] {
    const rules: number[] = [];
    let current: ParseTree | undefined = node;
    while (current instanceof ParserRuleContext && current.start && current.stop) {
        rules.push(current.ruleIndex);
        current = current.children?.find(child => child instanceof ParserRuleContext && child.start && child.stop
            && child.start.tokenIndex <= index && index <= child.stop.tokenIndex);
    }
    return rules;
}
