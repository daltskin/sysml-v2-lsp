import { CommonTokenStream, ParserRuleContext, Token } from 'antlr4ng';
import { Diagnostic, DiagnosticSeverity } from 'vscode-languageserver/node';
import { DocumentManager } from '../documentManager.js';
import { SyntaxError } from '../parser/errorListener.js';
import { type GrammarBinding } from '../language/grammarBinding.js';
import { keywordAsNameMessage } from '../parser/keywordAsName.js';
import { tokenToRange } from '../parser/positionUtils.js';
import { rejectedThen, THEN_BEFORE_NON_OCCURRENCE_CODE } from '../parser/thenShorthand.js';
import { verifyRejection } from '../parser/verifyPlacement.js';

/**
 * Provides diagnostics (errors/warnings) for SysML documents.
 * Converts ANTLR parse errors into LSP Diagnostic objects.
 */
export class DiagnosticsProvider {
    constructor(private documentManager: DocumentManager) { }

    /**
     * Get diagnostics for a parsed document.
     */
    getDiagnostics(uri: string): Diagnostic[] {
        const result = this.documentManager.get(uri);
        if (!result) {
            return [];
        }

        // A `then` before a usage that is no occurrence usage gets one error, whatever errors its item gave (SysML 7.13.5).
        const reported = new Set<Token>();
        return result.errors.flatMap(error => {
            const { tokenStream, language: { grammar }, tree } = result;
            const rejected = error.offendingSymbol && rejectedThen(grammar, tokenStream, error.offendingSymbol.tokenIndex);
            if (!rejected) return [this.syntaxErrorToDiagnostic(error, tokenStream, grammar, tree)];
            if (reported.has(rejected.then)) return [];
            reported.add(rejected.then);
            return [{
                severity: DiagnosticSeverity.Error,
                range: tokenToRange(rejected.then),
                message: rejected.message,
                source: 'sysml',
                code: THEN_BEFORE_NON_OCCURRENCE_CODE,
            }];
        });
    }

    private syntaxErrorToDiagnostic(error: SyntaxError, tokenStream: CommonTokenStream, grammar: GrammarBinding, tree: ParserRuleContext | null): Diagnostic {
        // A reserved keyword used as a name gets a clear message; any other
        // misplaced keyword keeps the parser's own message.
        // A `verify` the grammar rejects is a verification outside an objective, and
        // a `by` in a verify usage is a clause the grammar does not have (SysML 8.2.2.24).
        const token = error.offendingSymbol;
        const keywordMessage = token && keywordAsNameMessage(
            grammar,
            this.visibleNeighbour(tokenStream, token.tokenIndex, -1),
            token,
            this.visibleNeighbour(tokenStream, token.tokenIndex, 1),
        );
        const verify = keywordMessage === undefined ? verifyRejection(grammar, tree, token) : undefined;

        return {
            severity: DiagnosticSeverity.Error,
            range: {
                start: { line: error.line, character: error.column },
                end: { line: error.line, character: error.column + error.length },
            },
            message: keywordMessage ?? verify?.message ?? error.message,
            source: 'sysml',
            ...(verify ? { code: verify.code } : {}),
        };
    }

    /** The nearest default-channel token before (`step` -1) or after (`step` 1) `index`. */
    private visibleNeighbour(tokenStream: CommonTokenStream, index: number, step: -1 | 1): Token | undefined {
        const tokens = tokenStream.getTokens();
        for (let i = index + step; i >= 0 && i < tokens.length; i += step) {
            if (tokens[i].channel === Token.DEFAULT_CHANNEL) return tokens[i];
        }
        return undefined;
    }
}
