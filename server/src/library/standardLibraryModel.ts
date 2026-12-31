/**
 * The standard library's model (`sysml.library/.sysml-library-model.json`): its file, schema version and
 * types. It holds every element of the standard library the server resolves names to or that its text declares, by its standard ID
 * (KerML 9.1, SysML 9.1), with its memberships and the targets of its relationships as IDs, as the
 * release's XMI gives them. Written offline by `scripts/library-model.ts` (`make library-model`); read by
 * the server.
 */

/** The version of this schema; raised by every change of it, so a model of another version is refused. */
export const STANDARD_LIBRARY_MODEL_VERSION = 2;

/** The model's file, in the standard library's directory. */
export const STANDARD_LIBRARY_MODEL_FILE = '.sysml-library-model.json';

/** A range in a document of the textual library: start line and character, end line and character, 0-based. */
export type StandardLibraryRange = [number, number, number, number];

/** The standard library's model. */
export interface StandardLibraryModel {
    /** The version of the model's schema, {@link STANDARD_LIBRARY_MODEL_VERSION}. */
    version: number;
    /** The release of the library (`library.release` of `.element-ids.json`). */
    release: string;
    /** The documents of the textual library, relative to the library's directory, `/`-separated. */
    files: string[];
    /** The elements, each owner before its members, in document order. */
    elements: StandardLibraryModelElement[];
}

/** An element of the standard library, or an alias (a membership with a name, KerML 7.2.5.2). */
export interface StandardLibraryModelElement {
    /** Its `elementId`. */
    id: string;
    /** Its metaclass (`PartDefinition`, `LibraryPackage`); `Alias` for an alias. */
    metaclass: string;
    /** The metaclass of its owning membership, unless an `OwningMembership` or `FeatureMembership` (`ParameterMembership`). */
    membership?: string;
    /** Its effective name (KerML 8.3.2.1.2, 8.3.3.3.4; SysML 8.3.6.4, 8.3.17.14); none when it has none. */
    name?: string;
    /** Its effective short name. */
    shortName?: string;
    /**
     * Its owner's ID; none for a top-level package. For an element declared in an expression (a parameter of an expression
     * body), the nearest element of the model around it, which does not have it in its `members`.
     */
    owner?: string;
    /** The visibility of its owning membership, unless public. */
    visibility?: 'private' | 'protected';
    /** Its properties as the XMI gives them (`isAbstract`, `direction`), unless their defaults. */
    properties?: Record<string, string | boolean>;
    /** Its documentation, the bodies of its `doc` comments. */
    documentation?: string;
    /** Its document (an index into `files`) and range there; none when the textual library has no declaration of it. */
    file?: number;
    range?: StandardLibraryRange;
    /** The range of its name in its declaration. */
    selectionRange?: StandardLibraryRange;
    /** Its members' IDs, in order: owned elements and aliases. */
    members?: string[];
    /** Its owned specializations, and the relationships declared on their own in it (with `specific`). */
    relationships?: StandardLibraryModelRelationship[];
    /** Its imports. */
    imports?: StandardLibraryModelImport[];
    /** For an alias: the ID of the element it is for. */
    target?: string;
}

/** The kinds of specialization the model records (`OwnedSpecialization.kind`), and a port conjugation. */
export type StandardLibraryRelationshipKind = 'typing' | 'specializes' | 'subsetting' | 'referenceSubsetting' | 'crossSubsetting' | 'redefinition' | 'conjugation';

/** A specialization of an element (SysML 7.6, KerML 8.3.3.1.8), its target by ID. */
export interface StandardLibraryModelRelationship {
    id: string;
    kind: StandardLibraryRelationshipKind;
    /** Its general's ID; for a feature chain, its last feature's. */
    target: string;
    /** For a feature chain as general (KerML 7.3.4.6): the ID of each chained feature, in order. */
    chain?: string[];
    /** For a relationship declared on its own (KerML 8.2.4.1.2): the ID of its specific. */
    specific?: string;
    /**
     * For a relationship declared on its own whose specific is a feature chain: the ID of each chained feature,
     * in order. The chain denotes a feature of its own (KerML 7.3.4.6), so no element of the model is its specific.
     */
    specificChain?: string[];
}

/** An import (SysML 7.5.3), its target by ID. */
export interface StandardLibraryModelImport {
    id: string;
    kind: 'membership' | 'membership-deep' | 'namespace-shallow' | 'namespace-deep';
    /** The imported element's ID (a membership import), or the imported namespace's. */
    target: string;
    visibility: 'public' | 'private' | 'protected';
}
