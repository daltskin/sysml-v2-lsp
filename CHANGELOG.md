# Changelog

## [Unreleased]

## [0.55.0]

### Changed

- The standard library model (`sysml.library/.sysml-library-model.json`, now version 2) also has the unnamed elements the library's text declares, and those declared in expression bodies, with their standard IDs, owners and positions.

### Fixed

- `sysml/model` for an open standard library document has the elements and relationships the document declares, by their standard IDs (KerML 9.1, SysML 9.1); it was empty. It is always read from the library's own text, in the library's own language, whatever the text is edited to and whatever `languageId` the client gives.
- The outline of an open standard library document has its unnamed elements too, such as result parameters, bindings, successions and assert constraints, and the parameters of expression bodies.
- In an open standard library document, the name of a redefined feature that names the redefining one (`:>> accepter`, `:>> ownedPerformances::this`) is a reference to the redefined feature, as in a workspace document (KerML 8.3.3.3.4): go to definition stayed at the redefining one.
- A parameter of a behavior or step without a written redefinition redefines the one at its position in each behavior or step it specializes, whose inherited parameters count after its own, so that one is no longer inherited (KerML 7.4.7.2, 7.4.7.3). It is used for name resolution only; `sysml/model` reports no relationship for it.
- Hover on an unnamed standard library element shows its metaclass, declaration and package. Hover on a parameter of an expression body in the library shows its name, as it has no qualified name (KerML 8.3.2.1.2).

## [0.54.0]

### Added

- `unresolved-redefinition` error, in the editor and in `sysml/model`, when the feature a perform, exhibit or include usage is named after is not defined or is ambiguous (`perform action :>> a14;` where no general has `a14`); the usage stays anonymous (KerML 8.2.3.5.1, 8.3.3.3.4).
- Error `then-without-occurrence-usage` for a `then` before a usage that is no occurrence usage, in place of the parser's generic syntax message (SysML 7.13.5).
- Error `succession-without-source` for a `then` with no source before it in its body (SysML 7.13.5, 7.17.4).
- Error `variant-outside-variation` for a `variant` whose owner is no variation (SysML 7.6.7, 8.3.6.5).
- Symbols, and elements in `sysml/model`, for send, accept, assignment, terminate, if, while, loop and for actions, of types `send`, `accept`, `assign`, `terminate`, `if`, `while` and `for` (SysML 7.17.7 to 7.17.12). They are action nodes in `activityDiagrams`; one without a name is shown by its keyword.

- A metadata usage (`metadata m : MD { ... }`, `@MD { ... }`) is an element of the new kind `metadata`, in `sysml/model` and the outline, with its typing, the features its body redefines and the imports of its body (SysML 7.27.2, 8.2.2.27). An anonymous one is shown as `@MD`.
- A metadata usage typed by an element that is no metadata definition is an error, diagnostic `invalid-metadata-type` (SysML 8.3.27.3).
- A metadata usage has an `annotation` relationship in `sysml/model` to each element it annotates, by `sourceId` and `targetId`: the elements of its `about` list, else its owner (SysML 7.27.2, KerML 8.3.2.3). The one to the owner is not in the text and has the new field `isImplied: true` (KerML 8.3.2.1.3). An `about` name that resolves to no element gives none, and so does a malformed `about` list, or a usage without `about` in a construct that is no element in `sysml/model`, such as an unrepresented structured action-body namespace.
- A KerML metadata feature has a `typing` relationship in `sysml/model` to its metaclass (KerML 8.2.5.12).

- Standard library elements and relationships have their standard IDs (KerML 9.1, SysML 9.1), as the release's XMI gives them; a relationship or end path hop resolving to one reports it as `targetId` (SysML 7.6.6). Workspace IDs are unchanged.
- `sysml/model` has a new relationship type `alias`, from an alias to the element it is for (KerML 7.2.5.2), without a `targetId` when it has none. The alias also stays an element.
- Diagnostics `ambiguous-alias`, for an alias whose target is the name of more than one member of a namespace, such as a name imported from two packages (KerML 8.3.2.4.5), `circular-alias`, for an alias that leads back to an alias, its own name included, and `alias-too-deep`, for one that goes through more than five aliases. Such an alias is not resolved. KerML 7.2.5.2 doesn't limit the number of aliases.
- Hovering an alias shows the element it is for, or that it is ambiguous or not resolved.
- `sysml.library/.sysml-library-model.json`: the standard library elaborated by ID from the release's XMI, built by `make update-library` and `make library-model`, read at start-up. Without it, standard library names are unresolved.

### Changed

- Standard library names resolve by ID only where visible (SysML 7.5.5), no longer by text matching: `Real` without `ScalarValues::` or an import is an `unresolved-type` warning. A workspace top-level element hides a standard library package of its name (KerML 8.2.3.5.4). The examples now name the standard library's namespace: they import `ScalarValues::*`, and call `SequenceFunctions::size`.
- Hover and go to definition follow the standard library element a name resolves to, by ID. Rename is not offered for a standard library element. A name that resolves to no element where it is written has no definition (SysML 7.5.5): go to definition no longer jumps to an element of that name declared elsewhere.
- A name in a constraint body resolves through the namespaces, so a qualified one (`engine::cylinders`) is found; a reserved word there (`in`) is not taken for a reference.
- An opened standard library document is not part of the workspace and gets no diagnostics; its outline and navigation are the library's elements by ID. The server cannot keep it from being edited: a client should open the standard library's `.sysml` and `.kerml` documents read-only.
- The server reads the elaborated standard library at start-up in place of parsing its text, and an edit resolves none of it.

### Fixed

- A perform action, exhibit state or include use case usage without a name or reference (`perform action :>> a5;`) is named after the feature it redefines, resolved from the owner's generals, the global namespace or, in a package, as any name (SysML 8.3.17.14, KerML 8.2.3.5.1, 8.3.3.3.4). It was anonymous; its `symbolId` is unchanged.
- A redefinition of any usage or feature whose owner has no explicit general resolves to a top-level feature, through the global namespace where the search from every general ends (KerML 8.2.3.5.4, 8.3.3.1.10); it was unresolved. A usage without a name of its own that redefines an alias is named after the alias's member element (KerML 7.2.5.2), so its `symbolId` changes. A feature never redefines itself, also in a type that specializes itself; it was its own redefined feature, with `circular-naming`.
- A qualified name, import or feature chain that goes through an alias continues in the element the alias is for (KerML 8.2.3.5.1, SysML 7.5.3).
- A feature redefined through an alias is no longer inherited, nor is an alias for a redefined feature (KerML 8.3.3.1.10).
- An alias whose target doesn't exist gets an `unresolved-type` diagnostic, also when the target is unqualified. It is not reported when the target may be an element the server doesn't know: one that has no symbol, such as a comment or an accept action, one that a view exposes, or one that a type may inherit by an implied specialization, when a type of the standard library has a member of that name (SysML 8.4.1).
- A usage that subsets or redefines a feature whose name starts with an uppercase letter no longer gets an `unresolved-type` diagnostic for it when the relationship has a target: `part x :>> Alias;`, where the redefined feature is no longer inherited (KerML 8.2.3.5.1, 8.3.3.1.10).
- An alias that shares its name with another member of its namespace is compared by the kind of the element it is for (KerML 8.3.2.4.3): `ambiguous-namespace-name` for an indistinguishable kind (`part def A; part def B; alias B for A;`), which was a `duplicate-definition` warning, and that warning for a distinguishable one, which was an error between two aliases.
- `circular-specialization` follows the resolved elements in SysML too, no longer names: a cycle through an alias or a qualified name is found, and `calc def '*' :> DataFunctions::'*'` is not reported.
- A `then` before an occurrence usage outside an action body, or before a part, event or other structure usage in one, gets a `succession` symbol and relationship (SysML 7.13.5).
- A `then` that names a state after an entry action gets a `succession` symbol and relationship (SysML 7.18.2).
- The `succession` relationship of a `then`, before a declaration or before a name, has the `sourceId` and `targetId` of its ends, in action bodies too.
- The source of a `then` in an action body is the nearest occurrence usage before it, also when that is no action (SysML 7.17.4). Departure: parameters, transitions, and flows with a source and a target, are skipped.
- A `then` after an item with a syntax error that may declare its source gets no relationship, instead of one from an earlier usage.
- `activityDiagrams` has flows only between action and control nodes, so none from or to a part or its port; an action whose succession leads to another usage gets no start or done flow in its place.
- `activityDiagrams` lists an inherited action that a succession reaches, and its flows have its ID (SysML 7.17.2).
- An end of a flow in `activityDiagrams` that is written as an alias is the action it is for (SysML 7.5.2).
- An inherited action in `activityDiagrams` gets no start or done flow when an inherited succession reaches or leaves it (SysML 7.17.2).
- An unnamed decision in `activityDiagrams` has its `symbolId` and its own range, and each one its own node and branches.
- The MCP action flow view (diagram type `activity`) draws each action that a succession relates once, told apart by its ID: also one without a name, named by an alias, or inside another action. A step of two usages of one type is drawn for each.
- What an accept or send action declares, such as its payload, belongs to that action, no longer to the action around it.
- The general Mermaid diagram no longer draws a succession as a class.
- The MCP `preview` tool counts the new action nodes when it picks a diagram type, but not the entry, do and exit actions of a state that have no steps of their own.
- A succession shorthand in the body of a private or protected action no longer reports that action's `visibility` as its own.
- Default metadata in a structured action-body namespace is omitted until that body is represented as its own action (SysML 8.2.2.17.7), rather than annotating its enclosing if/loop node (KerML 8.3.2.3.2). Explicit `about` targets and metadata on represented nested elements remain supported.
- SysML's `metadata def MD`, with or without a body, in a KerML document, a syntax error there, no longer gives a metadata feature typed by `def`, nor elements from its body. A metadata feature typed by or named `def`, which is a name in KerML, is unchanged (KerML 8.2.5.12).
- The qualified target of a keyword subsetting, redefinition, reference subsetting or alias (`subsets Parts::parts`, `redefines Q::Big::inner`, `alias R for ScalarValues::Real`) is no longer reported as an `unresolved-type` by its last names. Such a target that resolves to no element, and a global `$::` one, is reported by its name (KerML 8.2.3.4.1, 7.2.5.1).
- `sysml/model` no longer reports that target as an element's `partType` or `portType`, nor hover as its `Type:`: only a typing (`:`, `defined by`) gives a usage its type (SysML 8.2.2.6.2). The text of the declaration had been read as the type (`part rb redefines 'Chassis Assembly'::rb`, `alias Torque for ISQ::TorqueValue`), so `stats.resolvedElements` falls and `unresolvedElements` rises by the elements concerned.
- `sysml/model` marks a negated element with the attribute `isNegated: true` (KerML 8.3.4.7.5 `Invariant::isNegated`): an assert constraint usage (`assert not c;`, SysML 7.20.3) or a satisfy requirement usage (`not satisfy r;`, `assert not satisfy r;`, SysML 7.21.4) declared with `not`, and a KerML invariant declared with `false` (`inv false {...}`, KerML 8.2.5.7.4). An element that is not negated does not have the attribute.
- `sysml/model` reports the result expression of a constraint, calculation, case or KerML function or expression as its `resultExpression` attribute, as written (SysML 8.2.2.19, 8.2.2.20, 8.2.2.22; KerML 8.2.5.7.1).
- A result parameter with a direction other than `out` (`return in r : Mass;`) is reported as an error, `invalid-parameter-direction`, in SysML and KerML (KerML 8.3.4.6.4, 8.3.4.7.8).
- `sysml/model` reports a KerML result parameter, also one in an expression body in a SysML model, with `isReturn: true` and `direction: 'out'`, as in SysML (KerML 8.2.5.7.1, 8.3.4.7.8).

## [0.53.1]

### Fixed

- Limit scheduled standard-library proposals to the approved formal-compatible release (`2026-04`), rather than selecting newer development libraries. Keep `RELEASE_TOKEN` authentication and report its required repository permissions when PR creation fails.
- Use the TypeScript 7 native compiler for builds and benchmark type checks while retaining the TypeScript 6 API required by ESLint, without bypassing dependency peer checks.
- Isolate the invalid provider benchmark fixture in its own document manager so its duplicate definitions do not make the valid model's hover and definition targets ambiguous during `make bench`.

## [0.53.0]

### Fixed

- Ship the SysML 2.0 and KerML 1.0 libraries from the SysML v2 2026-04 release, with the XMI-derived element ID list missing from the 0.52.0 package. Run `make update-library TAG=2026-04` to reproduce this copy; without `TAG`, the update selects the latest release, which may contain development libraries.

## [0.52.0]

### Added

- `sysml/model` relationships of connections, bindings, successions and flows give each end's feature chain, hop by hop, as `sourcePath` and `targetPath` (SysML 7.6.6): one hop per feature, with its text and range as written, its `status` (`resolved`, `unresolved` or `ambiguous`) and, resolved, the `targetId` of the declaration it resolves to. A hop that is unresolved or ambiguous never has a `targetId`, and every hop after it is unresolved; a hop resolving to a standard library element has none, as it has no `symbolId`. A flow end's flow feature is its last hop (`a.b.out`), resolved to the feature it redefines (KerML 8.2.5.9.2); a message end's is the event it references (SysML 8.2.2.16). A hop naming an alias resolves to the element the alias is for (KerML 7.2.5.2), and one naming an element that is not a feature, such as a definition, is unresolved (KerML 7.3.4.6). The paths are absent where an end is not written as a reference (a succession shorthand), and where the ends a connection's text gives are not those parsed. The fields are additive: `source`, `target` and every other field are unchanged.
- The `ambiguous-namespace-name` diagnostic, and its `sysml/model` counterpart, carry `clashNames` in their data: the names the element clashes on, its name, its short name or both (KerML 8.3.2.4.5).
- `sysml/model` reports each element's `qualifiedName` (KerML 8.3.2.1.2 `Element::qualifiedName`), escaped as the textual notation writes it, as `resolvedTypes` and `sysml/elementLookup` already report it: `P::A::'frame'` in SysML, where `frame` is a keyword, and `P::frame` in KerML. An element declared with only a short name is named by it (`P::'X-1'`). It is `null` for an element without one: an anonymous element, a later owned member with the name of an earlier member of its namespace, whatever its kind (`package P { part def X; attribute def X; }`'s `attribute def`), or any member of one of these. The declarations of a reopened package are one element and keep its name, and their members are compared across them: a departure from KerML, where each declaration is a namespace of its own, as the element registry already treats them. The field is additive: existing fields keep their names, types and order.
- An assert constraint usage, a requirement's assumed or required constraint, and a satisfy requirement usage are elements of their own kinds in `sysml/model` (`assert constraint`, `constraint`, `satisfy requirement`), with their names, typings and body members (SysML 7.20.3, 7.21.2, 7.21.4).
- An assumed or required constraint of a requirement has a `requirementKind` attribute in `sysml/model`: `assumption` (`assume`) or `requirement` (`require`) (SysML 8.3.21.6, 8.3.21.7).
- The objective of a verification case and its verify usages are bound to a subject: a `binding` relationship from each to the subject it declares, else (a verify usage) its objective's subject, else the case's subject (SysML 7.22.2, 7.24.2). A verification usage with no subject of its own is bound to the subject its verification definition declares, else the subject of a type that definition or the usage specializes (typing, `:>`, subsetting), in the same document or in another one. The search stops at the elements of a library package, so a subject the standard library declares is not bound. A specialization that names more than one element (a name two imports share) gives no binding, as it is not known which type is inherited from. A verification case with no subject has none.
- The `unverified-requirement` message suggests `verify X;` in an objective of a verification case (SysML 7.24.2), in place of `verify X by <VerificationCase>;`, which the grammar does not accept.
- A verify requirement usage outside the objective of a verification case, such as one in a requirement body or in an objective of an analysis case, is reported as an error, `verify-outside-objective` (SysML 8.3.21.9, 8.4.20.1). The grammar accepts it (SysML 8.2.2.21). A `verify` placed directly in a verification case body, which the grammar rejects (SysML 8.2.2.22, 8.2.2.24), gets the same error, in place of the parser's generic syntax message.
- A `by` clause on a verify usage, `verify X by Y;`, which the grammar does not have (SysML 8.2.2.24), is reported as an error, `invalid-verify-by-clause`, in place of the parser's generic syntax message.
- A satisfy or verify requirement usage whose shorthand reference names no requirement (`satisfy r by p;`, `verify r;`) is reported as an error, `unresolved-requirement` (SysML 7.21.4, 7.24.2). A typed usage's undefined typing is reported by the unresolved type check, as before.
- A satisfy requirement usage declared without `assert` (`satisfy r by p;`) gets a `satisfy-without-assert` warning (SysML 8.2.2.21.2).
- An objective of a verification case is an element of its own kind, `objective`, owned by its case, with its name, typing and body members (SysML 7.22.1, 7.22.2).
- A requirement verification usage (`verify requirement q : Q;`, `verify Q;`) is an element of its own kind, `verify requirement`, owned by its objective, with its requirement as typing or reference and its body members (SysML 7.24.2).
- An action node in `activityDiagrams` has an optional `symbolId`, the ID of the element it is, when it is a declared element; the start and done nodes and the anonymous decision node have none. A flow has optional `fromId` and `toId`, the IDs of the elements its ends are (SysML 7.6.1). Both are additive: existing fields keep their names and types.
- The payload of a flow, succession flow or message, declared by `of`, is an element of its own in `sysml/model` and the outline, of type `payload feature`, a child of its flow, in SysML and KerML. It has its own `name`, `shortName`, `multiplicity` and its relationships of each kind of specialization: `typing`, `subsetting`, `redefinition`, `referenceSubsetting`, `crossSubsetting` (SysML 8.2.2.16, KerML 8.2.5.9.2, 8.3.4.9.5). `itemType` on the flow is unchanged. Inside its flow, the payload's name hides an outer feature of that name; a body member of the same name keeps its ID and its name. A typing of that name still names the body member; the payload hides a member of that name the flow inherits (KerML 7.2.5.4), so a typing or a subsetting names the payload.
- Each port definition has its conjugated port definition `~P`, named `~` plus its name, owned by it (SysML 7.12.3, 8.3.12.2). It is reported in `sysml/model` as an element of kind `conjugated`, at the original's source range, and is no outline entry.
- The conjugated port definition has the original's features with directions conjugated (`in` and `out` reversed, `inout` unchanged), with their types and specializations, nested features included (SysML 8.3.12.2, 8.3.12.4). It inherits the features of the original's general port definitions, conjugated too, so a feature reference to such a feature resolves.
- A conjugated port typing in `sysml/model` has `isConjugatedPort: true`, and `portDefinitionId`, the `symbolId` of the port definition it is conjugated from, when its target resolves (SysML 7.12.3, 8.3.12.3).
- `sysml.library/.element-ids.json` lists the `elementId` of each library element that has a qualified name, as the release's XMI files give it, with the name space identifier and name it is constructed from (KerML 9.1, SysML 9.1), and the library's aliases. A reserved word is not quoted in these names, as in the release's IDs (`BaseFunctions::all`). `make update-library` extracts it, with the library.
- A scheduled workflow opens a pull request when a newer SysML v2 library release exists; merging it releases the next minor version.

### Changed

- The standard library is that of SysML v2 release 2026-10, recorded in `sysml.library/.element-ids.json`; `make update-library` takes a release tag (`TAG=`, default the latest), never a branch.
- Two members of a namespace with a common name, or short name, are a name clash when one's kind conforms to the other's (KerML 8.3.2.4.3, 8.3.2.4.5): a part and an item, a definition and a definition of a conforming kind, a state and an action. Each clashing declaration gets one `ambiguous-namespace-name` error per name it clashes on.
- Two definitions or usages of one kind sharing a name are reported as `ambiguous-namespace-name`, as a clash of conforming kinds now is (KerML 8.3.2.4.3, 8.3.2.4.5).
- The `duplicate-definition` warning is limited to two or more distinguishable declarations sharing a name in one namespace, such as a `part def X` and an `attribute def X` (KerML 8.3.2.4.3). It is not reported for a declaration that is itself an `ambiguous-namespace-name` on that name; a declaration of another kind sharing the name still is.

### Fixed

- `sysml/model` reads the ends of a `connection` relationship from the parse tree, not from the text (SysML 8.2.2.13.1). `connect a.p to b . p` gave the target `b`, and a connection with a quoted name (`'CSC-05'.p`), a global name, a named end or an end multiplicity gave no relationship. `allocate a to b` now gives its `allocation` relationship (SysML 8.2.2.15), and a `connect` in a body's documentation gives none.
- A metadata-prefixed usage's declared name, such as `end #cause cause1 : A;`, is no longer mistaken for a misspelled keyword in worker or main-thread diagnostics (SysML 8.2.2.27).
- An `import` in the body of an interface, action, state, calculation, constraint, requirement, concern, viewpoint, use case, analysis, verification or view (definition or usage), or of a KerML function, predicate, expression, boolean expression or invariant, makes the imported names visible to that element's members: they are no longer reported as `unresolved-type` (SysML 7.5.1, 8.2.2; KerML 8.2.5.7.1).
- The body members of an assert constraint, an assumed or required constraint and a satisfy requirement are members of that element, not of the element around it: a redefinition there no longer makes its owner ambiguous (SysML 7.20.3, 7.21.2).
- A satisfy requirement usage is a `satisfy` relationship from its parse tree: its requirement is the typing of its declaration (`satisfy requirement x : R`) or its shorthand reference, its source the `by` subject, else its owner (SysML 7.21.4, 7.26.2). It is reported once, and never for a usage without a requirement.
- A negated satisfy requirement usage (`not satisfy`, `assert not satisfy`) is no `satisfy` relationship, and satisfies nothing: its requirement is reported as not satisfied (SysML 7.21.4, 7.20.3).
- A `by` subject that names an element gives its `satisfy` relationship that element's `sourceId`, as the owner does (SysML 7.21.4).
- A requirement usage nested in another requirement usage, or inside a satisfy block, is reported as `unsatisfied-requirement` when no satisfy names it, and as `unverified-requirement` when no verify names it (SysML 7.21.1, 7.21.4, 7.24.2).
- The MCP `validate` tool reports unsatisfied and unverified requirements of the validated document only. Satisfy statements in other documents still count.
- A requirement is satisfied when a satisfy requirement usage resolves to it, by element ID (SysML 7.21.4). A satisfy by a feature chain (`top.child`, `p.'r.x'`) satisfies the element the chain ends in, and a satisfy of a same-named requirement in another package no longer satisfies this one.
- A satisfy requirement usage whose `by` subject names no element satisfies nothing, so its requirement is reported as not satisfied (SysML 7.21.4). The `by` subject's source is resolved by element ID, as the requirement is.
- A portion usage (`timeslice p;`, `snapshot s;`, also with `individual`, SysML 7.9.3, 8.2.2.9.2) has a symbol of kind `occurrence`, in the outline and `sysml/model`, and owns its body members, so references to it and its members resolve. A usage without a name is named after the feature it redefines (KerML 8.3.3.3.4).
- `sysml/model` reports a portion kind written in an element's own prefix (`timeslice`, `snapshot`) in `modifier`, in written order and with `individual` (SysML 8.2.2.9 PortionKind), and the KerML-only prefixes of a SysML feature (`composite`, `portion`, `var`, `const`; KerML 8.2.4.3.1). A keyword spelled as a name is not reported.
- A verify requirement usage is a `verify` relationship from its parse tree: its source the verification case its objective is in, its target the requirement it verifies, by element ID (SysML 7.24.2). That is the requirement its `references` clause or shorthand reference names, else the usage itself, never its typing (SysML 8.3.21.7). A usage with a typing and only subsetting, `:>` or redefinition verifies itself. A requirement is verified when a verify usage resolves to it by ID, so one verified in another document is found, and one verified under another name is not.
- A `verify` relationship is no longer read from the text. For `verify X by Y`, which the grammar does not accept, the relationship is the verify usage before the `by` clause, its source the verification case, not `Y` (SysML 7.24.2).
- A verify usage outside the objective of a verification case verifies nothing (SysML 8.3.24.2): its requirement is reported as unverified, and it gives no verify relationship. Before, the requirement counted as verified and the relationship named the owner as its source.
- An anonymous verify usage is named by its requirement, unquoted and without any clause the parser recovered: `verify 'my req';` shows `my req`, and `verify req1 by Vehicle;` shows `req1`, in place of the declaration text.
- A SysML binding (`bind a = b`, with or without `binding` and a name; SysML v2 7.13.3, 8.2.2.13.2) now gets an element of kind `BindingConnectorAsUsage` in `documentSymbol` and `sysml/model`, with its declaration, its two ends and a `binding` relationship between them.
- A succession usage's declared type is checked like any usage's type: an undefined type gives the "not defined" warning, named or anonymous (SysML 8.2.2.13.3, 8.3.13.6).
- Definition and hover resolve names inside the body of a shorthand succession that declares its target (`then action x { … }`), as they do in the body of any action. Before, the succession took the name lookup away from the action it declares.
- A `perform action` that only names an action of the diagram (`perform action a;`) is one node of the owner's diagram, not two (SysML 7.17.2).
- An unresolved type of a flow's payload (`message m of x : Missing from a.e to b.e;`) is reported as `unresolved-type`.
- A conjugated typing `P::'~P'` no longer reports `unresolved-type`: it resolves to the conjugated port definition of `P` (SysML 7.12.3, 8.2.2.12 Note 2). `~P` and `P::'~P'` are the same typing.
- A `~X` naming a part, action or item definition in scope is reported as `unresolved-type`, since only a port definition has a conjugate (SysML 7.12.3, 8.3.12.3). It was accepted silently before.
- An analysis case usage and a verification case usage have their own metaclass, `AnalysisCaseUsage` and `VerificationCaseUsage` (SysML 8.3), not `Element`, in `sysml/model`, the outline and hovers.
- A name resolving to indistinguishable members of conforming kinds (a part and an item of one name, for example) is unresolved, without a `targetId`, as it is for members of one kind.
- A usage and a feature of one name in one namespace, in one document or in two, are indistinguishable and clash, as a usage is a feature (SysML 8.3.6.4). Usages, connector usages and control nodes conform to the kinds they specialize through the abstract general classes of usages, connector usages and control nodes, which were missing.
- A part usage's type is narrowed to the part definitions among the types of its name (SysML 8.3.11.3), so `part y : E` with a part definition and an attribute definition `E` is typed by the part definition.
- A `satisfy`, `verify`, subsetting, redefinition or reference subsetting that names an alias targets the element the alias is for, as a typing does (KerML 7.2.5.2, 8.2.3.5.1). `sysml/model` gave the alias's own `symbolId`, the requirement did not count as satisfied or verified, and nothing was inherited through the alias. An alias that leads to no element gives no target.

### Changed

- The satisfied and verified requirements are cached by element ID in the symbol table, rebuilt with its symbols, instead of in a cache of the validator. After a projectId change they follow the requirements' new IDs. The results are unchanged.
- The kinds of verification cases are labelled with the keywords the standard declares: `verification def` and `verification` (SysML 7.24.2), in place of `verification case def` and `verification case`. This changes their kind in the outline and in `sysml/model`.
- The unsatisfied-requirement check reads its satisfy usages from the parse tree on the MCP `validate` path, as it does in the workspace. A requirement satisfied in another document is therefore no longer reported by `validate`, and a satisfy block in another document no longer hides a requirement there (SysML 7.21.4).
- The body members of an assert constraint, an assumed or required constraint and a satisfy requirement have that element as their `parentId` in `sysml/model`, not the element around it (SysML 7.20.3, 7.21.2, 7.21.4). Consumers that rebuilt the tree from `parentId` see them under the constraint or satisfy usage.
- An anonymous succession, SysML or KerML, has no name in `sysml/model` (KerML 8.3.2.1.2): its `displayName` is its ends (`a→b`), or, for a KerML succession with a type, its type; a succession that does not name its ends is shown by its declaration without the body. Before, its name was its ends, and the display name could contain the body.
- A typing `~P` in `sysml/model` targets the conjugated port definition `P::'~P'`, with its own `symbolId`. It targeted the port definition `P` before; a consumer reads the original from the typing's `portDefinitionId`.

## [0.51.0]

### Added

- An assert constraint usage, a requirement's assumed or required constraint, and a satisfy requirement usage are elements of their own kinds in `sysml/model` (`assert constraint`, `constraint`, `satisfy requirement`), with their names, typings and body members (SysML 7.20.3, 7.21.2, 7.21.4).
- An assumed or required constraint of a requirement has a `requirementKind` attribute in `sysml/model`: `assumption` (`assume`) or `requirement` (`require`) (SysML 8.3.21.6, 8.3.21.7).
- A satisfy requirement usage declared without `assert` (`satisfy r by p;`) gets a `satisfy-without-assert` warning (SysML 8.2.2.21.2).

### Fixed

- A succession shorthand in an action body (`then b;`, `if g then c;`, `else a;`, SysML 7.17.4, 7.17.5) has a symbol of element kind `succession` with no name (see Changed), and a `succession` relationship with language `sysml` from the action before it (or, for a conditional or default one, the source of its group) to the action it names.
- A succession usage (`succession s first a then b;`, or anonymous `first a then b;`, SysML 8.2.2.13.3) has a symbol, in the outline and `sysml/model`, of element kind `succession` (metaclass `SuccessionAsUsage`), named by its declaration, and an anonymous one has no name (see Changed). Its two ends are a `succession` relationship with language `sysml` (SysML 8.3.13.6), in `sysml/model`'s relationships and its element's. Before, it had no symbol and no relationship; `activityDiagrams` is unchanged. KerML's succession (KerML 8.2.5.5.3) is unchanged: it keeps its own kind and relationship. Both are reported with type `succession`, told apart by `language` (`sysml` or `kerml`).
- An action's `activityDiagrams` flows come from the parse tree, not the source text: successions and shorthands (`first a; then b;`, `if g then c;`, `else a;`, SysML 7.17.4, 7.17.5), explicit `succession` usages and `succession flow from a to b;` (SysML 8.2.2.13.3, 8.3.13.6), decisions (`decide;`, `decide d;`) with their branches, and merges (`merge m;`). A chain written on one line, as shorthands or as explicit successions (`succession first a then b;`), gives the same flows as the same chain over several lines, with `start` and `done` (SysML 7.17.4); each action with no successor ends in `done`. A word in a comment no longer creates a flow.
- A `then` with no source before a decision, merge or action in an action body (`then decide d;`, `then decide;`, `then merge m;`, SysML 7.17.3, 7.17.4) is a succession from the action before it to that node. The standard shows it (SysML 7.17.3, 7.17.4), and the textual grammar (SysML 8.2.2.17) accepts it.
- A `perform action` with successions in its body has its own activity diagram, and is a node of its owner's diagram, as an action usage is (SysML 7.17.2). A perform action without successions gets no diagram of its own, and a nested one gets its own.
- A succession end that is a qualified name or feature chain (`first p.q then a2;`, SysML 7.6.1) is the action it reaches, as a flow node with its ID. An action reached outside the owner's own actions is added to the owner's diagram. A succession end that reaches a port is its part (SysML 8.2.2.13.3).
- Names of succession ends, shorthand targets and first actions are read without their quotes: `first 'a b' then c;` gives `a b` (KerML 8.2.2.3), in `activityDiagrams` and in the succession relationship.
- The body members of an assert constraint, an assumed or required constraint and a satisfy requirement are members of that element, not of the element around it: a redefinition there no longer makes its owner ambiguous (SysML 7.20.3, 7.21.2).
- A satisfy requirement usage is a `satisfy` relationship from its parse tree: its requirement is the typing of its declaration (`satisfy requirement x : R`) or its shorthand reference, its source the `by` subject, else its owner (SysML 7.21.4, 7.26.2). It is reported once, and never for a usage without a requirement.
- A negated satisfy requirement usage (`not satisfy`, `assert not satisfy`) is no `satisfy` relationship, and satisfies nothing: its requirement is reported as not satisfied (SysML 7.21.4, 7.20.3).
- A `by` subject that names an element gives its `satisfy` relationship that element's `sourceId`, as the owner does (SysML 7.21.4).
- A requirement usage nested in another requirement usage, or inside a satisfy block, is reported as `unsatisfied-requirement` when no satisfy names it, and as `unverified-requirement` when no verify names it (SysML 7.21.1, 7.21.4, 7.24.2).
- The MCP `validate` tool reports unsatisfied and unverified requirements of the validated document only. Satisfy statements in other documents still count.
- A requirement is satisfied when a satisfy requirement usage resolves to it, by element ID (SysML 7.21.4). A satisfy by a feature chain (`top.child`, `p.'r.x'`) satisfies the element the chain ends in, and a satisfy of a same-named requirement in another package no longer satisfies this one.
- A satisfy requirement usage whose `by` subject names no element satisfies nothing, so its requirement is reported as not satisfied (SysML 7.21.4). The `by` subject's source is resolved by element ID, as the requirement is.
- A portion usage (`timeslice p;`, `snapshot s;`, also with `individual`, SysML 7.9.3, 8.2.2.9.2) has a symbol of kind `occurrence`, in the outline and `sysml/model`, and owns its body members, so references to it and its members resolve. A usage without a name is named after the feature it redefines (KerML 8.3.3.3.4).
- `sysml/model` reports a portion kind written in an element's own prefix (`timeslice`, `snapshot`) in `modifier`, in written order and with `individual` (SysML 8.2.2.9 PortionKind), and the KerML-only prefixes of a SysML feature (`composite`, `portion`, `var`, `const`; KerML 8.2.4.3.1). A keyword spelled as a name is not reported.

### Changed

- Pin grammar v2026.10.0, regenerated from OMG release 2026-10, and refresh both parser DFA caches. The four grammar files are unchanged from v2026.09.3, so this refresh introduces no language or model API changes.
- The unsatisfied-requirement check reads its satisfy usages from the parse tree on the MCP `validate` path, as it does in the workspace. A requirement satisfied in another document is therefore no longer reported by `validate`, and a satisfy block in another document no longer hides a requirement there (SysML 7.21.4).
- The body members of an assert constraint, an assumed or required constraint and a satisfy requirement have that element as their `parentId` in `sysml/model`, not the element around it (SysML 7.20.3, 7.21.2, 7.21.4). Consumers that rebuilt the tree from `parentId` see them under the constraint or satisfy usage.

## [0.50.0]

### Added

- Element kind `event occurrence` (metaclass `EventOccurrenceUsage`) for `sysml/model` and document symbols.
- `sysml/model` reports a KerML type's and feature's prefix as for a SysML element: `direction`, and in `modifier` the other words as written (`abstract`, `derived`, `composite`, `portion`, `var`, `const`, `end`; KerML 8.2.4.1.1 `TypePrefix`, 8.2.4.3.1 `BasicFeaturePrefix`, `EndFeaturePrefix`). An end feature's owned cross feature keeps its prefix to itself. A KerML connector's, binding's and succession's `ordered` and `nonunique` are reported also when it has ends.
- A KerML connector's, binding connector's and succession's two ends are a `connection`, `binding` or `succession` relationship (KerML 8.2.5.5), and give an anonymous one its display name (`a→b`, `a-b-c`). An n-ary connector gives no relationship, as a SysML one doesn't.
- A KerML flow and succession flow get `flowSource`, `flowTarget`, `itemType` and `flowType`, and a `flow` or `succession` relationship, as a SysML flow does (KerML 8.2.5.9.2). A KerML flow's own typing stays in `partType`. An anonymous KerML flow is shown by its ends (`a.e1→b.e2`), as a SysML one is.

### Fixed

- Update to grammar v2026.09.3 and regenerate both parsers and DFA caches. Read bracketed SysML multiplicities from `MultiplicityRange` without changing KerML's `MultiplicityBounds`, and read `end` from usage prefixes without attributing an owned cross feature's name, type, multiplicity or modifiers to the end (SysML 7.13.2, 8.2.2.6.2, 8.2.2.6.6). Restore nested aliases through the upstream grammar and align reserved-name handling with SysML 8.2.2.1.2.
- A rendering usage (`rendering`, SysML 7.26.4, 8.2.2.26) is an element of kind `rendering`, in `sysml/model`, document symbols and the MCP tools, with typing, specializations, documentation and members. So is the rendering usage of a view's `render` member: declared (`render rendering r : R;`), or anonymous with a reference subsetting of the rendering it names (`render asTable;`, 8.3.26.10).
- A view's rendering (`viewRendering` in `sysml/model`) is the rendering its `render` member references (SysML 8.3.26.10 `referencedRendering`): the one it names, as a reference is written (`render 'my r';` gives `'my r'`, `render Q :: R;` gives `Q::R`), or the rendering usage it declares, by its name or short name (`render rendering r : R;` gives `r`; an anonymous one has none, and its view inherits none). Before, it was the member's text without whitespace and quotes (`renderingr:R`).
- A case definition and a case usage (`case def`, `case`, SysML 7.22, 8.2.2.22) are elements of kinds `case def` and `case`, in `sysml/model`, document symbols and the MCP tools, with typing, specializations, documentation and members. Before, they got no symbol, and their members (subject, actors) were reported as members of the case's owner.
- An individual definition or usage declared with `individual` in place of its kind keyword (`individual def D;`, `individual u : D;`, also as a variant: `variant individual v;`, SysML 7.9.4, 8.2.2.6.1, 8.2.2.9.1, 8.2.2.9.2) has a symbol, in the outline and `sysml/model`, and owns its body members, so references to it resolve. Like `individual occurrence def` / `individual occurrence`, it is reported with type `occurrence def` / `occurrence` and `individual` in `modifier`. Diagnostics follow: an unknown type on one is `unresolved-type`.
- An event occurrence usage (`event occurrence e;`, `event a.b;`, SysML 7.9.5, 8.2.2.9.2) has a symbol, in the outline and `sysml/model`, and owns its body members, so a message's `from`/`to` events resolve. The short form `event a.b[*];` has no name (7.9.5), is shown as `a.b[*]` and reports `a.b` as its reference subsetting. Diagnostics follow: an unknown type on one is `unresolved-type`, and a definition used as its type is no longer unused.

## [0.49.0]

### Added

- KerML as a language of its own: a document with `languageId` `kerml`, else a `.kerml` file, is parsed with the KerML grammar from `sysml-v2-grammar` (release v2026.09.2, pinned in the `Makefile`), with KerML's keywords for diagnostics, highlighting and completion (`part` is a name there).
- `sysml/model` element kinds for KerML's declarations (KerML 8.3), and a `language` field (`kerml`, `sysml`) on every element and relationship, so KerML's `flow` and SysML's flow usage differ. An anonymous KerML element is labelled by its specialization part (`:> C`).
- A specialization, typing, subsetting or redefinition declared on its own (`subclassifier B :> A;`, KerML 8.2.4) is a relationship with `sourceId` and `targetId`. Its namespace owns it, so the specific inherits nothing through it (KerML 7.3.2.3), but a redefinition removes the redefined feature from the inherited members (8.3.3.1.10). The specific is resolved as a general is; one naming more than one type, or that can't be resolved consistently, is reported as ambiguous.
- SysML's checks for KerML types, classifiers and features (SysML 8.3.6): specialization cycles, duplicate names and redefinition multiplicities, the latter through resolved and inherited redefinitions (KerML 8.3.3.1). `unused-definition` counts relationships declared on their own.
- MCP tools, backward compatible: `.kerml` code is parsed as KerML; `getSymbols` takes an optional `language` filter and reports `language`; `getModelSummary` adds `elementsByLanguage`; `getElementKinds` lists KerML's kinds under `other`.
- `sysml/elementLookup` reads a query's `name` and `scope` as SysML, then as KerML, so a qualified name reported for an element of a KerML document (`P::part`) finds it again. A query takes an optional `documentLanguage` (`kerml`, `sysml`): only elements declared in documents read in that language match, and `name` and `scope` are read in its notation. It is the language of the element's document, not `language`, that of the element's kind. Any other value fails the request with `InvalidParams`.
- A DFA snapshot for the KerML parser, so the first `.kerml` document skips the ANTLR4 cold start (~2 s).

### Changed

- The MCP tool `preview` and its aliases (`visualise`, `visualiseFile`, `visualiseThisFile`, … ) draw SysML only: a KerML document, given by a `.kerml` `uri` or the session's latest document, is rejected with an `error`, instead of being read as SysML.
- A textual representation (`rep … language "…" /* … */`, SysML 8.2.2.4) is an element of kind `rep`, in `sysml/model`, document symbols and the MCP tools. Its range ends with its body, its body is never read as notation, and an anonymous one is named by its declaration without the body.

### Fixed

- A file changed on disk while closed, after it was read from disk once (closed in the client, or found by the workspace scan), gets its new text's symbols. Before, its parse and its symbols in the workspace were kept, as a file read from disk always has version 0.
- Apply the dependency updates from #192 and #193 on top of the `cross-spawn` security fix from #195, which resolves both PRs' failed CI security audits.
- Update `minimatch` to 11.0.10 and raise its override minimum to fix GHSA-3924-r96c-gp9w.

## [0.48.0]

### Fixed

- Sequence diagrams report each owned message once, in source order, instead of duplicating messages or including those from nested containers (#190). Messages use their parsed flow symbols (SysML 8.2.2.16 `Message : FlowUsage`).

## [0.47.0]

### Changed

- A specialization cycle (`part def A :> B; part def B :> A;`) is reported as a `circular-specialization` warning instead of an error. A cycle is valid (KerML 7.3.2.3, 8.2.3.5.1), but makes all types in it have the same instances, which is seldom intended.

### Fixed

- A `duplicate-definition` or `ambiguous-namespace-name` of a clash on a short name (KerML 8.3.2.4.3) has the short name's range and says `short name` in the diagnostic message.
- `ambiguous-namespace-name` is reported once per clashing name.

## [0.46.0]

### Added

- `sysml/model` reports each element's `declaredName` and `declaredShortName`, the name and short name written in its own declaration (KerML 8.3.2.1.2), or `null`. A usage without a name or short name of its own, such as one written as `part :>> wheels;`, `perform a;` or `variant part1;`, declares neither: its `name` and `shortName` remain those of the feature it is named after (KerML 8.3.3.3.4 `effectiveName()`, `effectiveShortName()`).

## [0.45.0]

### Added

- `sysml/model` reports `targetId`, the `symbolId` of the element a specialization's target resolves to. It is absent when the target is unresolved, resolves to more than one element, is a conjugated port typing (`~P`) or is in the standard library.
- A package declared more than once has one `symbolId` in `sysml/model`, and lists its `declarations`.
- The `initialize` result reports how symbol IDs are derived, as `sysml.symbolIdScheme` (`element-registry/1`; IDs are unchanged).

### Fixed

- Semantic tokens: `::>`, `=>`, `:=`, `..`, `===`, `<=`, `>=`, `??`, `@@`, `.?`, `%`, `?`, `@`, `$` and `#` get the `operator` token, like `:>`, `:>>`, `=` and `==` (SysML 8.2.2.1.2, KerML 8.2.2.7). The operator and punctuation symbols are defined once, for the semantic tokens provider and the parse worker alike.
- `sysml/model` marks a result parameter, declared with `return` in a calculation, constraint or case body (SysML 7.19.2, 8.2.2.19 `ReturnParameterMember`, 8.2.2.20), with `isReturn: true` and `direction: 'out'`, in `elements` and in `resolvedTypes` features. A result parameter in a case body, which the grammar allows as in SysML 7.23.2 and 7.24.2, is marked too. Its direction is `out` whatever direction is written after `return` (KerML 8.3.4.7.8). Other parameters keep the direction they are declared with, and a member of a result parameter's body is not marked.
- A top-level import applies to the top-level elements of every document (SysML 7.5.5); it was ignored.
- Each of two same-named declarations in one namespace keeps its own imports and members; they were pooled or lost.
- A qualified name through a package and a same-named definition resolves through each, and a general naming both is the definition (KerML 8.3.3.1.8).
- Go to definition, hover and references resolve names as `sysml/model` does.
- The duplicate definition check counts a namespace's definitions in every document declaring it, not only in one.
- A feature chain through a feature that only redefines, and a redefinition owned by a package, resolve.
- A view inherits the filter conditions and rendering of the view definitions it specializes (SysML 7.26.2) in any document and document order, resolved by ID, and follows edits and closes of the document declaring them. Every view definition on a specialization cycle (KerML 8.2.3.5.1) has the filter conditions of the whole cycle, in any declaration order.
- A document closed and opened again at the same version gets its unsatisfied and unverified requirement warnings again, and the semantic tokens of its new text; the satisfy and verify data and the tokens of its earlier text were reused.
- A filtered import at the top level of a document imports only the members its filter selects (SysML 7.5.4).
- An owned or inherited member hides an imported member of the same name or short name (KerML 7.2.5.4, 7.3.2.1), so a typing of the owned member gets its `targetId`. Hiding is by name whatever the kinds of the two members, as 7.2.5.4 states; KerML 8.3.2.4.5 `importedMemberships` would exclude only memberships that aren't distinguishable.
- Semantic tokens: the target of a specialization gets its token from the production it is written in (SysML 8.2.2.6.5), not from the symbol before it. A subsetted, referenced, crossed or redefined feature and each feature of a feature chain are a `variable` (`:> f` in a usage, `:>> g`, `:> y.f`); a superclassifier, a type and the port definition of a conjugated port typing (`: ~P`) are a `type`, also when qualified (`: T::A`), in a list (`: A, B`), or typing metadata (`#K`, `@K`). A target named like a keyword is classified like any other name.
## [0.44.0]

### Fixed

- Calculation usages (`calc`) now own their body parameters. Parameters with the same name in separate calculation bodies no longer report `ambiguous-namespace-name`; duplicate declarations in one body still report an error (#178). This follows SysML 2.0 clauses 7.19.2 and 8.2.2.19, and KerML 1.0 clause 8.3.2.4.5 (`validateNamespaceDistinguishibility`).

### Security

- Updated `@hono/node-server` to 2.1.8 and raised its override to address CVE-2026-126210 and CVE-2026-126343.
- Updated transitive `hono` to 4.13.18 to address CVE-2026-126355, CVE-2026-126356, CVE-2026-126357, CVE-2026-126358, and CVE-2026-126359.

## [0.43.0]

### Added

- `sysml/model` marks a flow usage declared as a message with the attribute `isMessage: true` (SysML 8.2.2.16 `Message`), told apart by the production it was parsed from. Its `type` stays `flow`; a flow and a succession flow are unchanged.

### Fixed

- `sysml/model` writes names that aren't basic names quoted, as KerML `escapedName()` does (KerML 8.3.2.1.2), in specialization targets, `resolvedTypes` and hotspot qualified names (`~'P-1'`, `Q::'Part Def'`). Reserved keywords are taken from the grammar, which departs from SysML 8.2.2.1.2 for `language`, `locale`, `crosses` and KerML-only keywords.
- `sysml/elementLookup` reports qualified names in the same form. A query whose `name` or `scope` isn't a string no longer fails the whole request.

### Changed

- `sysml/elementLookup` reads `name` and `scope` as qualified names in the notation (KerML 8.2.3.5.1), so quoted and unquoted spellings match; the former unquoted form of a name that isn't a basic name (`Q::P-1`) no longer does. Without `kind`, a `name` that is global, has several names, or isn't written exactly as its one name (quoted, or with surrounding whitespace) is a qualified name. A global name (`$::`, KerML 7.2.5.1) matches only from the root.
- Symbol IDs are derived from names written as `sysml/model` reports them: an element named like an unreserved keyword (`type`, `feature`, ...), and its members, get a new symbol ID.

## [0.42.0]

### Security

- Override `minimatch` used by `@typescript-eslint/typescript-estree` to version 11.0.1 or later to fix CVE-2026-118764, without downgrading `typescript-eslint`.

### Fixed

- `sysml/model` reports an element's short name, `shortName`, next to its `name` (KerML 8.3.2.1.2): in `elements`, as a node of `activityDiagrams` and `sequenceDiagrams`, and in `resolvedTypes`. A relationship that is itself an element (a connection, flow, allocation or transition) keeps its label as `name` and is identified by its `symbolId`, from which its names are read. An element declared with only a short name has an empty `name` instead of its short name; it stays named, keeps its qualified name and is still referenced, completed and checked by its short name. A message or flow without a payload no longer reports its short name as its payload.
- An element's short name comes only from its own declaration (KerML 8.2.3.1): a member's short name no longer names its owner. A transition (SysML 8.2.2.18.3) and an alias (SysML 8.2.2.5.1) report their own name and short name instead of joining them or taking the short name as the name; an alias is selected, and go to definition goes to it, by its name, else its short name.
- A usage without a name or short name of its own that redefines a feature takes that feature's name and short name (KerML 8.3.3.3.4 `namingFeature()`), and go to definition on the reference goes to that feature. A redefined feature chain is named after the feature the chain ends at, the one go to definition finds, its features resolved from the owner (KerML 8.2.3.5.1); this departs from a strict reading of KerML, in which a chain has no naming feature and the usage no name.
- A `perform`, `exhibit`, `include` or `variant` usage written as a reference has the features of the feature it references, as for any subsetting (KerML 8.3.3.3.9 `ReferenceSubsetting`, SysML 8.3.17.14): a redefinition in its body, and a chain through a sibling usage named after the same feature, are named after the referenced feature's feature. The reference is resolved from the namespace owning the usage, never to the usage itself (KerML 8.2.3.5.2).
- A resolved reference is identified by its symbol ID: it is no longer swapped for another element of a different kind that shares its qualified name.
- A clash through a short name (KerML 8.3.2.4.3) is reported by the name the declarations clash on, both as an ambiguous name and as a duplicate definition.
- A reference by the short name of an element that also has a name counts like one by its name in `satisfy` and `verify`, and completion offers each of an element's names.
- A diagnostic about one element identifies it by its symbol ID: `symbolId` in the editor diagnostics' data, `id` in `sysml/model` diagnostics. Their name fields are unchanged.

### Changed

- Display text (outline, workspace symbols, hover, messages, `displayName`, Mermaid class labels) shows an element's short name and name as declared, as in the graphical name compartment (SysML 8.2.3, Table 4). MCP tool output reports `shortName` next to `name`, which is unchanged.
- An activity action in `sysml/model` identifies its owner by ID, `parentId` (KerML 8.3.2.1.2 `owner`), also when it is a sub-action, next to `parent`, its owner's name as before.

### Deprecated

- An activity action's `children`, its sub-actions' names (or short names): it can't tell a short name from a name. Use `subActions`, which lists the same sub-actions in the same order with their names and short names.

## [0.41.0]

### Changed

- Update the pinned grammar to `v2026.09.1` (OMG release `2026-09.1`) and refresh the parser and DFA snapshot with `make update-grammar`. The lexer and parser grammars are unchanged from `v2026.09.0`; this introduces no language behavior changes.

### Fixed

- `sysml/model` reports an element's prefix from its own prefix and multiplicity productions (SysML 8.2.2.6.2 `RefPrefix`, `BasicUsagePrefix`, `EndUsagePrefix`, 8.2.2.6.6 `MultiplicityPart`): `modifier` now includes `ref`, `constant` and `end`, in written order; `direction` is reported for every usage, not only ports; `ordered: true` and `nonunique: true` when written. A keyword in a member's or an owned feature's declaration (e.g. a transition's trigger payload or guard), in a name or reference spelled like a keyword (`var`), or in a comment is no longer credited to the element.
- `readonly`, which is not a keyword in the SysML v2 grammar (KERML_-57 renamed it to `constant`), is no longer reported in `modifier` when written; completion offers `constant` instead. Resolved features have `isConstant`.
- `sysml/model` reports the value of every kind of usage, not only attributes, read from its own `ValuePart` (SysML 8.2.2.6.2): the expression after `=`, `:=` or `default`, with `isDefault` and `isInitial` for a default and an initial value (SysML 7.13.4). A cross subsetting (`=> x`) is no longer reported as a value.
- `sysml/model` reports an element's specializations from its own declaration only (SysML 8.2.2.6.1, 8.2.2.6.2), one relationship per target with its `notation`: a usage's `:>` as `subsetting` (not `specializes`), every `:>>` target as `redefinition`, and new `referenceSubsetting` (`::>`, `perform a`) and `crossSubsetting` (`=>`). A definition's `:>`, an anonymous redefinition and a transition's trigger payload are no longer reported as typings, a target keeps `$::` and a conjugated port typing's `~`, and `resolvedTypes` covers each usage with specializations of its own, its `specializes` listing the same targets.

### Deprecated

- The resolved features' `isReadonly`: use `isConstant` instead, which it always equals. It will be removed in a future release.

## [0.40.0]

### Security

- Update transitive `body-parser` to 2.4.0 (CVE-2026-111181) and `ip-address` to 10.7.5 (CVE-2026-111997) to address denial-of-service advisories.

### Fixed

- Update the pinned grammar to `v2026.09.0` and regenerate the parser and DFA snapshot. Typed ends such as `end occurrence source : Occurrence;` now parse in shared behavior bodies, including September's `Flows::messages`. This adopts [upstream Fix 54](https://github.com/daltskin/sysml-v2-grammar/blob/v2026.09.0/grammar/PATCHES.md#fix-54-allow-typed-ends-in-shared-non-behavior-body-items), an intentional compatibility extension to formal SysML 2.0 8.2.2.6.2, 8.2.2.9.2 and 8.2.2.17, which omit that typed-end route.
- Make `npm run update-grammar` use the same pinned parser/DFA refresh workflow as `make update-grammar`, rather than downloading the moving upstream main branch.
- Preserve syntax errors beside expressions, quoted names and notes in editor diagnostics and `sysml/validateText`, removing obsolete block-wide grammar-limitation suppression (#154). Valid arithmetic is already supported by the grammar's `ownedExpression` production.
- A flow definition (`flow def`) gets a symbol, owning its members, so a flow usage typed by it is no longer reported as `unresolved-type`.
- A message (`message`) gets a flow usage symbol, with its payload and `from`/`to` events (8.2.2.16 `Message : FlowUsage`).
- The payload type of a flow, succession flow or message written without a payload name (`flow of Fuel ...`, `flow of [2] Fuel ...`) is a `type` semantic token, not a `variable`.
- A flow payload's type is read from its typing only and as written: a payload subsetting a feature (`of p :> a.b`) has no type, and a qualified one (`of P::Fuel`) keeps its qualification.
- A single-quoted (unrestricted) name (`'my part'`) gets the same semantic token as a basic name (type, variable, …), not a `string` token; only a double-quoted literal is a `string` (KerML 8.2.2.3, 8.2.2.5).
- The type after `specializes`, `defined by` or `typed by` is a `type` semantic token, as after `:>` or `:`, not a `variable`.
- A keyword in the wrong place (`attribute` after a missing `;`, `def` after `succession flow`, a repeated `in` before a name) is now reported with the parser's own syntax error, not as "a reserved SysML keyword and cannot be used as a name".
- A definition's or usage's members include the ones it inherits (KerML 7.3.2.1, 8.2.3.5.3, 8.3.3.1.10 `Type::inheritedMemberships`): the public and protected members of the types it specializes by typing, subclassification, subsetting or redefinition, less the features redefined there. An owned member comes first, an imported one after the inherited ones.
- A redefined feature named after `:>>` or `redefines` is resolved from the types the redefining feature's owner specializes (KerML 8.2.3.5.1). `part part2R :>> part2;` inside `part part1S :> part1` now resolves to `part1`'s `part2` in go-to-definition, references and rename, rather than to an unrelated element of the same name elsewhere.
- A usage declared without a kind keyword (`x : A;`, `in p : A;`, `:>> x = 1;`, `return : Real;`) gets a reference usage symbol, like one with `ref` (7.6.4), so parameters are no longer missing and an unknown type on one is reported as `unresolved-type`.
- An empty declaration (`{ part w : A; }`, a lone `;`) is an anonymous reference usage, owning the members of its body.
- A variant naming a separately declared usage (`variant part1;`) is a reference usage owned by its variation, with that usage's name and short name, whichever of them it is referenced by (7.6.7, 8.3.6.4). Go to definition and rename on its name, and on `perform a;`, resolve it in its owning namespace, including that namespace's imports, to the usage it references rather than to itself.
- The outline and `sysml/model` name such a variant after a usage in another document, and name it again when that usage is renamed. A chain of variants each naming the one before it is named through to its end, however long. A variant named after itself through other variants is reported as `circular-naming`. One whose name does not settle within the budget of rounds of name resolution is reported as `naming-resolution-limit`.

### Deprecated

- `caches.symbolTables` in the `sysml/serverStats` result, and `symbolTables` in the `sysml/clearCache` result, are always 0 and will be removed in a future release: the server keeps a single workspace symbol table, built incrementally with the documents.

## [0.39.0]

### Fixed

- A short name that clashes with a sibling's name or short name (`part def <A> Alpha; part def A;`) is reported as `ambiguous-namespace-name` (KerML 7.2.5.2), and a reference by the name they clash on (`A`) is left unresolved rather than taken for either.
- Keep ambiguous names unresolved in navigation, hover, references, rename,
  linked editing and hierarchy preparation, including qualified and feature paths.
  Retain every conflicting declaration when both names of an element clash.

## [0.38.0]

### Added

- Experimental LSP request `sysml/validateText`: validates texts against the workspace model without opening or publishing anything. Disabled by default. Enabled by `sysml.experimental.validateText.enabled`, limited by `maxDocuments` (5), `maxLines` (200), `maxCharacters` (8,192 per document), and `maxTotalCharacters` (16,384 per request). Character limits use UTF-16 code units and are checked before parsing.
- Benchmark suite for `sysml/validateText`.

### Fixed

- Keep temporary validation versions outside the LSP integer range so they
  cannot reuse a real document's version or its cached diagnostics.

## [0.37.0]

### Fixed

- A quoted name in a feature value (`:>> referenceUnit = 'Ω'`) is no longer read as the feature's type and reported as `unresolved-type`.
- The standard-library index finds quoted short names (`<'Ω'>`, `<'A > B'>`) and quoted names with spaces (`'circular mil'`) by the name inside the quotes.
- Support Unicode unrestricted names throughout navigation, hover, references,
  rename, completion, quick fixes, hierarchy, import links, selection and semantic validation.
  Decode standard name escapes consistently, preserve qualified-name segments,
  and use UTF-16 editor positions after astral characters in interactive, batch
  and worker parsing. Rename operates on resolved name tokens across files and
  leaves comments, strings, usage names and unrelated declarations unchanged (#120).

## [0.36.0]

### Fixed

- `incompatible-port-types` resolves each end of a `connect` through the features its path names (`a.p.q`), not by the port's name alone. Feature types and their supertypes are resolved in their declaring namespace, so unrelated same-named definitions cannot hide a real mismatch. When two parts each had a port of the same name, the first one declared stood in for both, causing false warnings or missed mismatches. An unresolved path still falls back to the name when only one port has it (#135).
- A colon, `:>`, `{` or keyword inside a quoted name is no longer read as part of a declaration: `package 'Structure: System Context'` was typed `System` and reported as `unresolved-type`, and `part def 'Unit: Main'` was typed `Main`. Type and specialization fallback extraction masks the declaration's lexer `STRING` tokens, without scanning documentation or nested members, avoiding quadratic regex backtracking on quote-heavy comments (#134).
- Visit each specialization ancestor only once when resolving inherited constraint features, preventing exponential queue growth through layered diamond inheritance (#127).
- Hide implicitly redefined requirement subjects according to the declaring requirement's specialization ancestors, including redundant direct bases in multiple inheritance, while preserving subjects from unrelated branches.
- Display decoded filesystem paths in workspace-folder logs and clarify that
  element ID namespaces are used locally, without network access. Emit this
  internal namespace information at debug level instead of info.

## [0.35.0]

### Added

- Add Copilot guidance to check generated and upstream-managed files during changes and reviews, fix their source of truth rather than editing overwritten artifacts, and validate fixes after regeneration.
- A projectId per workspace folder: before scanning a folder, the server asks the client for its `sysml.project` setting (`workspace/configuration`, scoped to the folder), `{ projectId }`. A top-level element of a document in that folder (the innermost one, if nested) gets the URL `urn:uuid:<projectId>/<name>`, so the same name in two folders with different projectIds gives two symbol IDs (KerML 9.1). A folder without one uses an enclosing folder's projectId, else `initializationOptions.projectId`; one whose `projectId` isn't a UUID is reported and left out. The projectIds are asked for again on `workspace/didChangeConfiguration`, and documents already indexed under another projectId get new symbol IDs. Each folder's prefix, and where it comes from, is logged when it changes (`Folder <uri>: top-level elements' URLs start with urn:uuid:<projectId>/ (its projectId)`).
- Follow workspace folders added or removed while running (`workspace/didChangeWorkspaceFolders`, now requested): an added folder is scanned, as at start, and the documents scanned from a removed folder are dropped.

### Changed

- `sysml/model` and `sysml/elementLookup` answer only once the server's `initialized` phase is done (settings and each folder's projectId pulled from the client, library indexed, DFA loaded). A request sent earlier now waits, instead of being answered with symbol IDs that might change once the projectIds arrive. A client that declares the `workspace/configuration` capability must answer those requests.

### Fixed

- A transition is typed by the payload its trigger accepts, read from the parse tree. The payload type ran into whatever followed it in the whitespace-free text (`accept cmd : Command if cmd.code == 0 then busy` gave `Commandifcmd`, `accept cmd : Command then busy` gave `Commandthenbusy`), reported as `unresolved-type`.
- A state's `entry`, `do` and `exit` actions (`exit action leave : WriteSafeState;`, `exit leave;`) get a symbol, as a `perform action` (the `StatePerformActionUsage` production). They had none, so they were missing from the outline, and an action definition that only typed one was reported as `unused-definition`.
- Concern definitions and usages (`concern def H { ... }`, `concern c : H { ... }`, and a requirement's framed concerns, `frame concern c : H { ... }`) get a symbol, of the new kinds `concern def` and `concern` (metaclasses `ConcernDefinition`, `ConcernUsage`). They had none, so their members were attributed to the enclosing namespace: two concerns, or two framed concerns of one requirement, that each declared `attribute limit` were reported as `ambiguous-namespace-name`, and concerns were missing from the outline and `sysml/model`.

## [0.34.0]

### Added

- Add `.github/copilot-instructions.md` requiring language-affecting changes to be validated against the latest OMG SysML and KerML specifications, with cited clauses or grammar productions and a regression test.

### Fixed

- Report only an element's own multiplicity: a definition or usage no longer takes the multiplicity of a nested element (`part def Car { part : Engine[2]; }` gave `Car` the multiplicity `2`), and a unit in a default value (`default 0 [kg]`) is no longer reported as a multiplicity. SysML definitions cannot declare a multiplicity (`DefinitionDeclaration`); a usage's comes from its own `FeatureSpecializationPart`. `sysml/model` now reads multiplicity from the parse tree, so a usage whose multiplicity follows a specialization (`item :>> edges [3..4]`) reports it correctly.
- A connection or interface no longer reports the multiplicity of one of its ends (`connection c connect [2] a.p to [1] b.p;`): a `ConnectorEnd`'s cross multiplicity belongs to the end, not the connector.
- Elements named with an unreserved KerML keyword (`step`, `function`, `type`, `member`, `feature`, `behavior`, `var`, `multiplicity`, ...) keep their name, which the grammar allows (`name : IDENTIFIER | STRING | unreservedKeyword`). They were reported as anonymous, e.g. `perform action step[2];` was shown as `[2]`, and `alias multiplicity for degeneracy;` was named after its target.

## [0.33.0]

### Added

- Add a benchmark history report for stable folder-load and workspace-build metrics, with a summary table, Mermaid trend charts, per-commit run ranges, and plain-language faster/slower/no-clear-change verdicts.
- Add a pull request `performance` CI job that benchmarks base and head on the same runner, reports a comparison table in the job summary, warns above 15% and fails above 35% slowdown, and uploads raw reports as artifacts.
- Add `make bench`, `make bench-baseline`, `make bench-compare`, and `make bench-history` targets.
- Type-check and lint the benchmark sources in CI.
- Project item flows into the symbol table and `sysml/model`, including payload forms such as `flow of Signal` and `flow f : F of i : I`. Flow elements expose `flowType`, `itemType`, `flowSource`, and `flowTarget` attributes plus `flow` relationships, and sequence diagrams include payload-carrying flows (#122).
- Project `succession flow` usages as `SuccessionFlowUsage` elements with `succession` relationships (#122).
- Build the package automatically when installed from Git (`npm install github:daltskin/sysml-v2-lsp`) via a `prepare` script (#122).

### Changed

- Use the same verdict wording, thresholds, legend, and Mermaid charts across the per-run benchmark report, PR comparison summary, and history report.
- Validate parse, throughput, and symbol-table correctness with stale-DFA recovery, isolate parser DFA state between suites, point provider probes at real type references, and batch cached provider measurements. Earlier benchmark results are not comparable and should be discarded; the baseline has been regenerated.
- Make the benchmark TypeScript project independently type-checkable and document each suite's measurement boundary and limitations.
- Pin `tsx` as a dev dependency and consolidate benchmark scripts to `bench`, `bench:compare`, and `bench:history`; use `npm run bench -- --suite <name>`, `--baseline`, or `--compare` in place of the removed `bench:parse`, `bench:providers`, `bench:baseline`, and `bench:regression` aliases.
- Every declared element (package, definition or usage) has a `symbolId`: a version 5 UUID derived from the project ID and its name, or, without one, its declaration (KerML 9.1). Not the KerML `elementId`: a rename gives a new one.
- A `symbolId` is stable across reloads while the set of declarations is unchanged: when another document adds or removes a declaration with the same qualified name, the declarations are renumbered by document and position, and the `symbolId`s after it change (a package keeps its own).
- `sysml/model` elements report a `displayName`: the text to show, as in the outline: the name, or for an anonymous element its declaration without a name (`: Engine`) or what it connects (`a.p→b.p`). MCP symbols report it too, and an anonymous element's `declaration` as written.
- Every declared element links to its owner by `SysMLSymbol.parentId` (the owner's `symbolId`); `SysMLSymbol.parentQualifiedName` is removed, and `SysMLSymbol.qualifiedName` is optional (absent for an anonymous element and its members).
- Add `initializationOptions.projectId` (MCP server: `SYSML_PROJECT_ID`): a project's UUID, making its top-level elements' URLs `urn:uuid:<projectId>/<name>`, so symbol IDs are unique across projects (KerML 9.1). Without it, symbol IDs are unique only within one workspace.
- `sysml/model`, element lookup, the complexity report and MCP symbols report `symbolId`, and `qualifiedName: null` where an element has none (as in the SysML v2 API); relationships report `sourceId` or `symbolId`. Breaking for MCP: symbols report `parentId` (the owner's `symbolId`) instead of `parent`.

### Fixed

- Sequence diagrams no longer show `succession flow` usages as messages (#122).
- A definition or usage without a declared name (`part : P;`, `port :> p0;`, `connect a.p to b.p;`, `decide;`) is anonymous: it has no name or qualified name, instead of one taken from its type, a subsetted feature or its first end. A redefinition or `perform`/`exhibit`/`include` keeps the referenced name (7.6.5).
- Anonymous elements are shown by their declaration without a name, as in the standard's graphical notation (`: Engine`, `:> p0`), else by what they connect (`a.p→b.p`, `s1→s2`), in the outline, workspace symbols, hierarchies, messages and MCP previews. `sysml/model` reports an empty `name` and `isAnonymous: true`.
- An anonymous element is selected by its first token (`connect`): hover, go to definition and rename on `a` in `connect a.p to b.p;` now apply to `a`, not to the connection. Rename, find references and linked editing do nothing on an anonymous element, which has no name.
- `sysml/model` reports the `if ... then`/`else` statements following a decision node as its branches, for a named decision too. Diagnostics no longer report an anonymous requirement as unsatisfied or unverified, or anonymous definitions as duplicates.
- MCP preview diagrams give each anonymous element its own node, identified by its `symbolId`, so anonymous parts of one type no longer share a sequence lifeline; named participants are identified by qualified name, as in the other views. An anonymous actor is labelled by its type (`: User`).
- A typed transition without a source state (`transition : T then s2;`) is an anonymous element like any other, owned by and listed among the members of its owner.
- Report an empty quoted name (`''`) as an error (`empty-name`): SysML v2 requires a name in single quotes to contain at least one character (7.2.2). An element declared with it is treated as anonymous.

## [0.32.0]

### Fixed

- Fix false positive diagnostic `ambiguous-namespace-name`: normalize a `file:` URI's drive letter (lower-case letter and `%3A`/`%3a` decoded to `:`), so `file:///c%3A/...` and `file:///C:/...` identify the same document and it no longer reports each of its declarations as a conflict with itself. The rest of the URI stays case-sensitive.
- Revalidate other open documents when a document is closed, so an `ambiguous-namespace-name` conflict it caused (e.g. after deleting it or dropping an unsaved edit) no longer stays visible.
- fixed false positive on `ambiguous-namespace-name`: an anonymous interface usage (e.g., `interface a.p to b.p;`, no declared name) no longer takes the name of its first endpoint reference.
- anonymous connections, interfaces, allocations and transitions get a generated name (`a.p-b.q`), are marked `isAnonymous`, get an `elementId` (their declaration site, `uri:line:col`) and a qualified name ending in it (`…#uri:line:col`), and are excluded from name lookup and duplicate checks. Their members link to them by `parentElementId`, and each is its own namespace for name resolution, so neither `sysml/model` nor name lookup merges their members with those of a declared element quoted like their qualified name.
- Updated transitive dependencies to patched releases for `brace-expansion`, `fast-uri`, and `ip-address` security advisories.

## [0.31.0]

### Changed

- Improve the `ambiguous-namespace-name` diagnostic to identify the conflicting document and number of occurrences.

### Fixed

- Upgrade the generated parser and DFA snapshot to `sysml-v2-grammar` v2026.08.1 and migrate bundled examples to the release's required explicit import visibility.

## [0.30.0]

### Fixed

- Update the generated parser and DFA snapshot from `sysml-v2-grammar` commit `062b459` (OMG 2026-08), correcting expression precedence, right-associative exponentiation, conditional operands, and primary-expression boundaries.
- Preserve metadata filters and parenthesized boolean groups with the updated expression grammar; add downstream parser and filter regressions.
- Return the current document version from `sysml/model` after unsaved edits, allowing source-backed editors to refresh without persistent stale-model errors.

## [0.29.0]

### Added

- `sysml.validation.disabledCodes` filters published diagnostics by code and revalidates open documents when settings change (daltskin/VSCode_SysML_Extension#97).

### Fixed

- Load startup configuration before workspace scanning and honor `sysml.workspace.preloadOnOpen` (`always`, `workspaceOnly`, or `never`) for nested unopened SysML and KerML files (daltskin/VSCode_SysML_Extension#96).

## [0.28.0]

### Added

- Custom LSP request `sysml/elementLookup` for batched, exact-match element lookup by declared name, short-name alias, or qualified name, with optional namespace scoping and an `indexingComplete` flag.
- Import filtering (SysML v2 §7.5.4), e.g., `import Pkg::**[@Approval and not @Deprecated];` and inline filter conditions on individual imports now restrict which members are brought into scope based on their metadata annotations.
- A new `ambiguous-namespace-name` diagnostic flags two same-kind declarations (e.g. two `part def A`) sharing a qualified name in the workspace; a package legitimately reopened across files, or a package and an unrelated definition sharing a name, are not flagged (KerML `Membership.isDistinguishableFrom`, §8.3.2.4.4).

### Fixed

- Element lookup now returns one match per reopened package qualified name, retaining a matching fragment's location without hiding distinct non-package declarations or aliases on later fragments (#106).
- Editing an open document to resolve (or introduce) a name collision with another open document now re-validates that other document too, instead of leaving it with a stale `ambiguous-namespace-name` / cascaded `unresolved-type` diagnostic until closed and reopened.
- Cross-file diagnostic regression coverage now waits for semantic publications, so transient syntax-only results cannot falsely confirm that a conflict has cleared.
- Short-name lookup no longer attributes a nested declaration's alias to its enclosing package, definition, or usage.
- Element lookup now reflects unsaved edits immediately, before debounced validation runs, including renamed and deleted declarations.
- The `unresolved-type` diagnostic, and equivalent `sysml/model` resolution, now respects package/namespace visibility instead of matching any name anywhere in the workspace, so two unrelated packages reusing the same short name no longer mask a genuine unresolved reference.
- Improved robustness of namespace resolution against stack overflows, guarding against recursive/mutually re-exported package import cycles and protected-member visibility checks through a self-referential specialization chain.
- A nested package's own imports are no longer attributed to its enclosing definition, replacing the definition's own imports; import extraction is now restricted to the owning namespace's body.

## [0.27.0]

### Fixed

- Removed the type-dependency cycle heuristic that reported false `circular-containment` errors for valid referential usages and recursive composite type structures (#101). Feature typing does not establish ownership or an instance-composition cycle (SysML v2.0 sections 7.6.3 and 8.3.6.4). Circular-specialization validation remains enabled.
- Updated vulnerable dependencies to Vitest/mocker 4.1.11, Hono 4.13.7, and js-yaml 4.3.2, addressing reported Dependabot alerts and newly discovered npm advisories.

## [0.26.0]

### Fixed

- **Anonymous binary connections no longer overwrite their source part usage** ([daltskin/VSCode_SysML_Extension#80](https://github.com/daltskin/VSCode_SysML_Extension/issues/80)) — shorthand connections such as `connect a.outP to b.inP;` now remain anonymous instead of being assigned the source endpoint name. This preserves the source usage's type reference and prevents false-positive `unused-definition` diagnostics, while explicitly named connection usages retain their declared names.
- **Visibility is now derived from the parsed membership prefix** ([daltskin/VSCode_SysML_Extension#82](https://github.com/daltskin/VSCode_SysML_Extension/issues/82)) — words such as `protected`, `private`, or `public` inside documentation and element bodies no longer assign a false visibility modifier. Explicit visibility declarations remain available to model consumers.
- **Documentation extraction now respects element ownership and KerML comment processing** ([daltskin/VSCode_SysML_Extension#83](https://github.com/daltskin/VSCode_SysML_Extension/issues/83)) — documentation on a nested member no longer leaks to its package or another ancestor, and multiline block-comment indentation, `*` gutters, and the following single space are removed according to KerML 8.2.3.3.2. Named documentation declarations are also extracted correctly.
- **State transitions now retain their parsed source, target, and accepter** ([daltskin/VSCode_SysML_Extension#84](https://github.com/daltskin/VSCode_SysML_Extension/issues/84)) — anonymous transitions receive collision-free synthetic names instead of overwriting their source state, `getSymbols` exposes endpoint metadata, `sysml/model` emits transition relationships, and MCP state previews render nested states with their transition edges.
- **Activity diagrams now follow declared successions instead of declaration order** ([daltskin/VSCode_SysML_Extension#85](https://github.com/daltskin/VSCode_SysML_Extension/issues/85)) — action symbols retain grammar-derived `first`/`then` control-flow edges, including branches and explicit `start`/`done` links. MCP activity previews render those edges and no longer fabricate a linear chain between adjacent declarations; activity DTO extraction retains compatibility with shorthand succession forms.
- **Resolved feature kinds now use canonical metaclass names** ([daltskin/VSCode_SysML_Extension#86](https://github.com/daltskin/VSCode_SysML_Extension/issues/86)) — `resolvedTypes` distinguishes parts, ports, attributes, references, actions, performed actions, states, exhibited states, and other usage kinds instead of collapsing most features to `reference`. Feature payloads now also retain available multiplicity, direction, visibility, derived, and readonly metadata.
- **Dependency security updates** — refreshed the root lockfile to use `fast-uri` 3.1.7, `qs` 6.16.0, and `side-channel` 1.1.1, resolving all known npm audit findings. The root, server, and VS Code client dependency trees now report zero vulnerabilities.

### Changed

- **MCP tools now return native `structuredContent` payloads** ([daltskin/VSCode_SysML_Extension#81](https://github.com/daltskin/VSCode_SysML_Extension/issues/81)) — every tool result also retains an equivalent serialized JSON text block for compatibility with older MCP clients.
- **Copilot-specific MCP instructions are now opt-in** — standalone stdio clients receive host-neutral initialization, tool descriptions, and preview responses by default. Setting `SYSML_MCP_COPILOT_MODE=1` retains the `renderMermaidDiagram` workflow required by the bundled VS Code integration.

## [0.25.0]

### Changed

- Reduced development dependency exposure by running pinned `@vscode/vsce` on demand, relying on Vitest's Vite dependency, and removing the unused `antlr4-c3` package.
- Standardized build, debug, lint, and test configuration on the canonical VS Code client under `clients/vscode/`.
- Removed the stale `test:e2e` npm script and Make target, which referenced an untracked test runner that does not exist.
- Refreshed npm lockfiles with compatible security fixes; root, server, and VS Code client audits are clean.

## [0.24.0]

### Added

- **Control-node support for action flows** ([daltskin/VSCode_SysML_Extension#62](https://github.com/daltskin/VSCode_SysML_Extension/issues/62)) — `fork`, `join`, `merge` and `decide` control nodes are now extracted as first-class symbols with their own element kinds (`ForkNode`, `JoinNode`, `MergeNode`, `DecisionNode`) and SysML v2 metaclass names, instead of being silently dropped. Downstream consumers can now distinguish a `join` (synchronization bar) from a `merge`/`decide` (diamond) authoritatively rather than guessing from node names.
  - The `sysml/model` activity-diagram output now emits these control nodes with the correct `type`/`kind`.
  - The activity (Action Flow) Mermaid preview renders `fork`/`join` as synchronization bars and `merge`/`decide` as diamonds.

### Changed

- **Updated the ANTLR grammar to the latest OMG SysML v2 release** — pulled the refreshed grammar from `daltskin/sysml-v2-grammar` and regenerated the parser and DFA snapshot. Refinements include a tightened `payloadFeature`, a `memberPrefix` on `annotatingMember`, `framedConcernUsage` now using `requirementBody`/`constraintUsageDeclaration`, and removal of obsolete stub rules (`filterPackageImport`, `calculationUsageDeclaration`).
- Folded in Dependabot dependency bumps: `@types/node` 25 → 26, `vite` → 8.1.5, `vitest` → 4.1.10, `vscode-languageserver` → 10.1.0, `eslint` → 9.39.5, `typescript-eslint` → 8.65.0, `brace-expansion` → 1.1.16/5.0.8 ([#67](https://github.com/daltskin/sysml-v2-lsp/pull/67), [#69](https://github.com/daltskin/sysml-v2-lsp/pull/69), [#71](https://github.com/daltskin/sysml-v2-lsp/pull/71), [#72](https://github.com/daltskin/sysml-v2-lsp/pull/72)).
- Bumped `actions/setup-node` from v6 to v7 in the release and setup workflows ([#70](https://github.com/daltskin/sysml-v2-lsp/pull/70)).
- Pinned `@hono/node-server` to `^2.0.9` via `overrides` to clear a transitive advisory in the (stdio-only, unreachable) HTTP transport of `@modelcontextprotocol/sdk`; `npm audit` is now clean.

### Fixed

- Corrected the stale `update-grammar` npm script to fetch from `daltskin/sysml-v2-grammar` (matching the Makefile) instead of the old `daltskin/grammars-v4` path.
- Made the test suite reliable under parallel load by raising Vitest's `hookTimeout` to match `testTimeout`, fixing intermittent DFA-snapshot load timeouts in `beforeAll`.

## [0.23.0]

### Fixed

- Removed a stale `import/no-unresolved` eslint-disable directive (the `import` plugin is not configured, so the rule was undefined and `npm run lint` errored) and three unused `@typescript-eslint/no-unused-vars` disable directives in the browser platform shims; `npm run lint` is now clean

### Changed

- Bumped dependencies: `esbuild` 0.28.0 → 0.28.1, `vite` 8.0.16 → 8.1.2, `vitest` 4.1.8 → 4.1.9, `vscode-languageserver` 10.0.0 → 10.0.1 ([#64](https://github.com/daltskin/sysml-v2-lsp/pull/64), [#58](https://github.com/daltskin/sysml-v2-lsp/pull/58))
- Bumped dev dependencies: `typescript-eslint` 8.60.1 → 8.62.1 ([#56](https://github.com/daltskin/sysml-v2-lsp/pull/56))
- Bumped dependencies: `hono` 4.12.23 → 4.12.27 ([#60](https://github.com/daltskin/sysml-v2-lsp/pull/60)), `undici` 7.27.2 → 7.28.0 ([#61](https://github.com/daltskin/sysml-v2-lsp/pull/61)), `form-data` 4.0.5 → 4.0.6 ([#62](https://github.com/daltskin/sysml-v2-lsp/pull/62))
- Bumped `actions/checkout` GitHub Action from v6 to v7 in CI and release workflows ([#63](https://github.com/daltskin/sysml-v2-lsp/pull/63))

## [0.22.0]

### Fixed

- Browser build no longer attempts to spawn a `worker_threads` parse worker (unavailable in the Web Worker runtime); parsing now runs inline, guarded by a new `__SYSML_BROWSER_SERVER__` compile-time flag injected via esbuild's `define`, avoiding a misleading worker-failure log
- Go-to-Definition into bundled `sysml-stdlib:` documents now resolves regardless of URI spelling: library content is additionally keyed by a canonical form so triple-slash/single-slash authority variants and differing percent-encoding (`vscode.Uri` vs `encodeURIComponent`) all map to the same file

## [0.21.0]

## [0.20.0]

### Added

- **Web extension support**: the language server now runs inside a browser Web Worker on vscode.dev / github.dev, where there is no Node.js runtime or filesystem. A dedicated `dist/server/browserServerMain.js` bundle is produced by esbuild (IIFE, `browser` platform) alongside the existing Node build, and exposed as `browserServerPath` from `index.cjs`
- Platform abstraction layer (`server/src/platform/`) selecting the LSP transport and standard-library loader per runtime: Node variants use IPC/stdio and the filesystem, while `.browser.ts` variants use the Web Worker `postMessage` channel and an in-memory bundled library. esbuild swaps the modules via a resolver plugin and Node built-in shims (`fs`, `path`, `url`, `worker_threads`)
- Standard library bundling: `scripts/bundle-library.mjs` embeds every `.sysml` / `.kerml` file into a generated `bundledLibrary.generated.ts` so the library is available in the browser build (run automatically during `build` / `build:production`; the generated file is git-ignored)
- `sysml/libraryContent` LSP request returns the raw text of a bundled standard-library file by URI, enabling Go-to-Definition into `sysml-stdlib:` documents in the browser build where the library lives only in memory
- Sequence diagram extraction now parses `flow` and `message` statements inside part/item/interface containers, synthesising lifelines from the container's parts/items and arrows from the statement endpoints ([#44](https://github.com/daltskin/sysml-v2-lsp/issues/44))
- Dotted message endpoints (e.g. `producer.publish_source_event`) are reduced to their root participant name so arrows render correctly between lifelines

### Changed

- Library indexing refactored to be platform-agnostic: file scanning is split from indexing so the index is built from in-memory `{ uri, content }` files, with raw library content cached for hover and Go-to-Definition instead of re-reading from disk
- `sysml/serverStats` guards `process.memoryUsage()` so it degrades gracefully in the browser worker where `process` is unavailable
- Bumped `qs` from 6.15.1 to 6.15.2 ([#45](https://github.com/daltskin/sysml-v2-lsp/pull/45))

## [0.19.0]

### Changed

- Bumped dev dependencies: `@types/node` 25.6.2 → 25.7.0, `vite` 8.0.11 → 8.0.12, `vitest` 4.1.5 → 4.1.6 ([#43](https://github.com/daltskin/sysml-v2-lsp/pull/43))
- Bumped dev dependencies: `typescript-eslint` 8.59.2 → 8.59.3 ([#42](https://github.com/daltskin/sysml-v2-lsp/pull/42))
- Updated to OMG 2026-04 release

## [0.18.0]

### Added

- `specializationNames` field on `SysMLSymbol` to explicitly track names referenced via specialization relationships (`:>`, `:>>`, `specializes`, `subsets`, `subclassification`), distinct from feature typing

### Security

- Updated `fast-uri` to 3.1.2 — fixes path traversal via percent-encoded dot segments (GHSA-q3j6-qgpj-74h6) and host confusion via percent-encoded authority delimiters (GHSA-v39h-62p7-jpjc)
- Updated `hono` to 4.12.18 — fixes cache middleware cross-user leakage (GHSA-p77w-8qqv-26rm), CSS declaration injection in JSX SSR (GHSA-qp7p-654g-cw7p), JWT NumericDate claim bypass (GHSA-hm8q-7f3q-5f36), bodyLimit bypass for chunked requests (GHSA-9vqf-7f2p-gf9v), and unvalidated JSX tag names (GHSA-69xw-7hcm-h432)
- Updated `ip-address` to 10.2.0 and `express-rate-limit` to 8.5.1 — fixes XSS in Address6 HTML-emitting methods (GHSA-v2v4-37r5-5v8g)
- `specializes` key in `formatSymbol` MCP output, surfacing specialization names separately from `type`
- Regex fallback in specialization extraction now covers the `subsets` keyword (previously only `specializes`, `:>`, `:>>` were matched)

### Changed

- **MCP API surface change**: the `type` field in `formatSymbol` output now contains feature-typing names only and excludes specialization names (which are surfaced via the new `specializes` key). Downstream MCP clients that previously read specialization targets from `type` should switch to reading the `specializes` field.

## [0.17.0]

### Added

- Clear error messages when SysML keywords are used as identifiers
- Prepare Release workflow with manual gate, dry-run, and changelog stamping
- Composite GitHub Action for shared CI setup steps

### Changed

- DFA snapshot pre-seeded for SLL fast-path parsing (~60% warm, ~27% cold improvement)
- CI, Release, and Prepare Release workflows deduplicated via composite action
- Release checklist updated for automated workflow

### Fixed

- "Go to References" now finds anonymous typed usages like `interface : PwrHeaterIface connect ...` ([#34](https://github.com/daltskin/VSCode_SysML_Extension/issues/34))
- DFA error-retry fires correctly when stale pre-seeded states persist after a previous successful parse

## [0.16.0]

### Added

- Complex SysML v2 example files: smart home, DFA coverage advanced, and multiplicity examples
- Warm-up text expanded with directional ports (`in`, `out`, `inout`), nested action definitions, and prefix metadata annotations (`#Safety`, `#Security`)

### Changed

- Semantic validator: `require constraint` with documentation-only body no longer raises a false positive inside viewpoint definitions
- DFA snapshot regenerated with updated warm-up coverage

## [0.15.0]

### Added

- View filter, rendering, and expose target extraction in the symbol table
- View specialization chain resolution — views inherit filters, rendering, and expose targets from parent view defs
- Viewpoint satisfaction validation rule: warns when a view has no expose or filter directives
- Standard library view types (`GeneralView`, `InterconnectionView`, `TabularRendering`, etc.) recognised by the semantic validator
- Grammar: metadata cast expression `(as MetadataType)` in `baseExpression`
- `viewFilters` and `viewRendering` attributes surfaced in the model DTO

### Changed

- Unused-definition rule now considers expose targets as references
- Keyword-truncation regex in type-name extraction requires uppercase boundary to avoid false matches inside identifiers like `InterconnectionView`
- Lint fixes: replaced `any` casts with proper types, removed unused imports and variables

## [0.14.0]

### Added

- Expose target extraction for view usages and view definitions in the symbol table
- Markdown benchmark reporter for human-readable result summaries
- Expose targets surfaced as element attributes in the model DTO

### Changed

- CI skips runs on markdown-only changes (`paths-ignore: '**/*.md'`)
- Keyword-truncation regex uses negative lookbehind to avoid matching mid-identifier

## [0.13.0]

### Added

- Comprehensive benchmark framework (`benchmarks/`) with 6 suites: parse, symbolTable, providers, memory, throughput, folderLoad — includes CLI runner, JSON baselines, and regression detection
- Dependabot configuration for weekly npm and GitHub Actions dependency updates
- Security audit step (`npm audit --audit-level=high`) in CI pipeline
- Configurable `sysml.scan.skipDirectories` setting for workspace scanning

### Changed

- Symbol table: O(1) `inferKind()` via `ruleIndex` lookup maps, binary-search `findSymbolAtPosition()`, reverse-index `findReferences()`, cached `getAllSymbols()`
- Batch parsing with shared lexer/parser singletons; token stream reuse on SLL→LL fallback
- Workspace scanning redesigned as 3-phase async pipeline: concurrent discovery → batched file I/O → sequential batch parse
- Provider caching: SemanticTokens (URI+version), DiagnosticsProvider (grammar ranges), CompletionProvider (array identity), SemanticValidator (symbol names, library names, line-offset binary search)
- HoverProvider uses cached diagnostics only — no longer triggers full validation on hover
- Parse worker builds visible token array once, shared across all post-parse analysis
- Removed dead `scanWorkspaceFolder` function and superseded `scripts/benchmark-parse.ts`
- Security: updated `hono` to fix HTML injection via JSX attribute names (GHSA-458j-xx4x-4375)
- Enforced consistent LF line endings via `.gitattributes`
- Build artifacts and Python cache excluded from version control

## [0.12.0]

### Added

- Parse performance benchmark script (`scripts/benchmark-parse.ts`) for cold vs DFA-pre-seeded comparisons
- Async workspace scanning with post-scan revalidation of open documents

### Changed

- Workspace file scanning now only runs for `.code-workspace` projects, avoiding wasteful scans in single-file mode
- Completion provider caches definition completions per document version
- Hover provider shares the server-level semantic validator to reuse cached indexes
- Semantic validator caches symbol indexes across validation runs
- Parse worker improved DFA snapshot retry and re-parse logic
- Diagnostics line numbers clamped to prevent negative values from error listener
- Workspace scan skips `temp`, `test`, `dist`, `build`, and similar non-project directories

## [0.11.0]

### Added

- Cross-file requirement diagnostics: `satisfy` and `verify` checks now use workspace-wide model relationships instead of per-file text scanning (#10)
- Narrowed diagnostics suppression: syntax errors are only suppressed in blocks containing expression operators the grammar cannot parse (#8)
- Integration test suite covering keyword derivation, suppression narrowing, and end-to-end provider pipeline (#8)
- Regression tests for cross-file shorthand `satisfy`/`verify` (#10)

### Changed

- `stripComments()` consolidated into shared `identUtils.ts` — removed duplicates from model provider and semantic validator
- Keyword set derived from generated ANTLR lexer at runtime, replacing hardcoded list in symbol table (#8)
- `RelationshipDTO.source` is now optional for shorthand `satisfy`/`verify` without `by` clause
- Satisfy/verify caches populated in a single workspace scan instead of redundant passes
- Grammar and DFA snapshot updated
- Cascading `}` error suppression scoped to closing line of suppressed blocks only (#8)

### Fixed

- False `unsatisfied-requirement` / `unverified-requirement` warnings when models are split across files (#10)
- Expression operators inside comments no longer falsely trigger diagnostics suppression
- Security: updated dependencies to resolve 7 CVEs (lodash, vite, hono, path-to-regexp, picomatch, brace-expansion)

## [0.10.0]

### Added

- Off-main-thread parsing via worker thread — diagnostics arrive faster while hover/completion stay responsive
- Early-open document queue: files opened before server initialisation are re-validated once the DFA is ready
- Enum value recognition (`enum red;` and bare `red;`) modelled as `EnumUsage` children in the symbol table
- DFA loader module for worker-side snapshot hydration
- Expanded warm-up text with `import` and `import all` variants

### Changed

- Parse-retry comment trimmed to a concise one-liner
- `empty-enum` diagnostic no longer fires when the enum body contains explicit or implicit values

### Fixed

- False-positive syntax errors on `import` statements inside package bodies

## [0.9.0]

### Added

- Semantic rules: circular specialization, circular containment, unsatisfied requirements, unverified requirements
- Syntax error suppression for known grammar limitation zones (constraint bodies, calc/analysis expressions)
- Workspace file scanning improvements
- Document formatting provider

### Changed

- Parser self-healing DFA: SLL→LL fallback builds correct DFA states in-place instead of clearing the entire snapshot
- Library index handles `<shortName>` and quoted long-name syntax
- Satisfy/verify caches on `SemanticValidator` avoid redundant workspace scans
- Type-name extraction strips leaked keyword concatenations from `getText()`

## [0.8.0]

### Added

- Update grammar files with Full OMG SysML v2 spec conformance: grammar now passes all official training, validation, and example files (309 .sysml files across 4 suites)
- `make update-grammar` now automatically rebuilds parser and regenerates DFA snapshot
- Standard library smoke test retained in LSP repo (`test/unit/conformance.test.ts`)

### Changed

- Grammar updated with conformance fixes: `endOccurrenceUsageElement` named ends, `unreservedKeyword` for 14 keywords used as names in OMG standard library, `//*..*/` block comment support, `REF` in body expressions, prefix metadata on enum members, `send` without inline payload, `actionNodeMember` reordering, `REGULAR_COMMENT` in expressions, `definitionBodyItem` in `functionBodyPart`
- `update-grammar` Makefile target now sources grammar from `daltskin/sysml-v2-grammar` (was `daltskin/grammars-v4`)

## [0.7.0]

### Added

- Workspace-wide semantic validation with cross-file symbol indexes (byName, byParent, byQualifiedName, definitionsByName, portsByName)
- Three new validation rules: redefinition multiplicity, port type compatibility, constraint body references
- Quick-fix code actions for all three new rules (align multiplicity, switch port endpoint, suggest nearest member)
- Context-aware completions: port endpoints in `connect` blocks, type annotation filtering, workspace definition symbols
- Semantic feedback in hover tooltips — shows diagnostics and repair hints at the hovered position
- Cached semantic diagnostics per document version to avoid redundant revalidation
- MCP preview tool falls back to cached/loaded documents when `code` parameter is omitted

### Changed

- Unused-definition rule narrowed to PartDef/ActionDef, excludes types with base types, promoted from Hint to Warning, now workspace-scoped
- Grammar updated to OMG "2026-02 - SysML v2 Release" — removed local `end <keyword>` patch in favour of upstream `endFeatureUsage` rule
- MCP non-visual tools annotated with explicit "NOT Visualization" routing guidance
- MCP preview response stripped to minimal render data (mermaidMarkup + title)
- MCP tool routing guidance and aliases expanded for diagnostics, validation, and file-focused preview requests

### Fixed

- Semantic validator signal quality: reduced specialization false positives and downgraded low-value unused-definition reports to warnings
- Document-close diagnostics race: pending validation timers are cancelled and diagnostics publishing is guarded for closed documents

## [0.6.0]

### Added

- Shared utilities: `identUtils.ts` for identifier handling, `symbolKindMapping.ts` for LSP SymbolKind mapping
- Keywords now derived from ANTLR grammar at runtime — no manual list to maintain
- Grammar support for `end` keyword syntax in interface/connection definitions
- DFA snapshot infrastructure for parser serialisation

### Changed

- Code actions use structured diagnostic data instead of message parsing
- Semantic tokens provider integrates lexer token types for operators/punctuation
- Library indexing supports qualified name resolution
- Parser retries with cleared DFA on error
- Refactored providers to use shared utility modules

### Removed

- Hand-maintained keyword list (replaced by grammar-derived extraction)

## [0.5.1]

### Changed

- Semantic validator: library type and feature reference checks
- Symbol table: improved keyword and redefinition pattern handling

## [0.5.0]

### Changed

- Symbol table uses `ruleIndex` instead of `constructor.name` for minification safety
- Removed committed dist/ build artefacts from repository

## [0.4.1]

### Fixed

- Web client graceful shutdown
- Release pipeline fix

## [0.4.0]

### Added

- Web client: browser-based SysML editor (`clients/web/`)
- Python LSP client: Jupyter notebook demo

### Changed

- Library index, MCP server, and symbol table improvements

## [0.3.1]

### Fixed

- esbuild: added `keepNames` for debugging
- Removed committed dist/ build artefacts

## [0.3.0]

### Added

- Mermaid diagram preview with 6 diagram types, focus mode, and diff mode
- Complexity analyser: structural metrics with composite 0–100 index
- Semantic validator: unresolved types, invalid multiplicity, duplicate definitions
- MCP tools: `preview`, `getDiagnostics`, `getComplexity`
- Code action quick-fixes: naming conventions, doc stubs, empty enum placeholders
- Library type-level indexing with Go-to-Definition into standard library
- Multiplicity and documentation extraction from parse tree
- LSP `sysml/serverStats`, `sysml/clearCache`, `sysml/status` requests

### Changed

- MCP `validate` response: `syntaxErrors` + `semanticIssues` (was `errors` + `errorCount`)
- Symbol `typeName` → `typeNames` (array)
- Diagnostics computed synchronously (removed background worker)
- Parser simplified to single-pass (removed SLL/LL fallback)
- esbuild output changed from ESM to CJS

### Removed

- Background parse worker thread and DFA warm-up
- Text-scanning reference finder (replaced by symbol-table lookups)

## [0.2.0]

### Added

- Custom LSP request `sysml/model` for full semantic model with scoped queries
- MCP server (`sysml-mcp` CLI): 7 tools, 3 resources, 3 prompts
- Standard library: 94 bundled SysML v2 / KerML files
- LSP providers: inlay hints, call/type hierarchy, signature help, code lens, document links, workspace symbols, linked editing, selection ranges, code actions, formatting
- Keyword validation with "did you mean?" suggestions
- npm package, Python LSP client, background parse worker
- `make update-library`, `make package-server`, `make test-package`

### Changed

- Go-to-definition falls back to standard library
- Element kind enum expanded to 55 kinds

## [0.1.7]

### Changed

- Keyword validator: expanded SysML element coverage
- New parser, symbol table, and provider tests

## [0.1.6]

### Fixed

- Keyword validation diagnostic messages
- Python LSP client diagnostics handling

## [0.1.5]

### Added

- Inlay hints, call hierarchy improvements
- Python LSP client with README
- Client restructured under `clients/vscode/`

## [0.1.4]

### Added

- MCP core module extracted from MCP server
- Constraint parsing tests, grammar refinements

## [0.1.3]

### Fixed

- `constructor.name` minification breaking code lens
- ESM bundles renamed to `.mjs` for Node 20 compatibility
- Bundled deps moved to devDependencies (zero runtime deps)

## [0.1.2]

### Fixed

- Removed unused `antlr4-c3` dependency

## [0.1.1]

### Fixed

- Dropped Node 18 from CI (Vite 7 requires Node 20+)
- Release pipeline and trusted publishing fixes

## [0.1.0]

### Added

- Initial LSP server with ANTLR4-based SysML v2 parser
- LSP providers: diagnostics, document symbols, hover, go-to-definition, find references, completion, semantic tokens, folding, rename
- VS Code Language Client extension
- vitest unit tests, GitHub Actions CI/CD, Dev Container
