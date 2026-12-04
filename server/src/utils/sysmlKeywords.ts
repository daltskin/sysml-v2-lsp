/**
 * The SysML v2 keyword lists, derived from the SysML grammar's lexer and its
 * `name` rule by the SysML language definition, so they never drift from the
 * grammar.
 */

import { SYSML_LANGUAGE } from '../language/languages.js';

/** All keywords extracted from the generated lexer (alphabetically sorted). */
export const SYSML_KEYWORDS_ARRAY: readonly string[] = SYSML_LANGUAGE.keywords;

/** Fast O(1) keyword lookup. */
export const SYSML_KEYWORDS: ReadonlySet<string> = SYSML_LANGUAGE.keywordSet;

/**
 * The reserved keywords (SysML v2 7.2.2, 8.2.2.1.2), which can't be basic names: as the grammar
 * defines them, every lexer keyword its `name` rule doesn't accept as a name. This departs from
 * SysML 8.2.2.1.2 where the grammar does: it accepts some reserved keywords as names, and rejects
 * KerML keywords that SysML doesn't reserve.
 */
export const SYSML_RESERVED_KEYWORDS: ReadonlySet<string> = SYSML_LANGUAGE.reservedKeywords;
