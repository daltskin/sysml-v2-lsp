/**
 * The element kind (`SysMLElementKind`, `KerMLElementKind`) of an element of the standard library's model,
 * from its metaclass as the release's XMI gives it.
 */
import { KerMLElementKind, SysMLElementKind } from '../symbols/sysmlElements.js';

/** An element kind, of either language. */
type ElementKind = KerMLElementKind | SysMLElementKind;

/**
 * The metaclasses the server has no element kind of its own for, with the metaclass each specializes: the
 * action usages (SysML 8.3.17.2, 8.3.17.5, 8.3.17.9, 8.3.17.10, 8.3.17.12, 8.3.17.15, 8.3.17.16, 8.3.17.19),
 * which a document's parse gives no kind of their own either, and the multiplicity range. Such an element is of
 * that metaclass's kind.
 */
const GENERAL_METACLASSES: Record<string, string> = {
    AcceptActionUsage: 'ActionUsage',
    AssignmentActionUsage: 'ActionUsage',
    IfActionUsage: 'ActionUsage',
    LoopActionUsage: 'ActionUsage',
    WhileLoopActionUsage: 'ActionUsage',
    ForLoopActionUsage: 'ActionUsage',
    SendActionUsage: 'ActionUsage',
    TerminateActionUsage: 'ActionUsage',
    // A multiplicity range is a multiplicity (KerML 8.3.4.11.2).
    MultiplicityRange: 'Multiplicity',
};

/** Each kind by its metaclass; a metaclass several kinds share (`RequirementUsage`) gives the first, its own. */
const KIND_BY_METACLASS = new Map<string, ElementKind>();
for (const kind of [...Object.values(SysMLElementKind), ...Object.values(KerMLElementKind)]) {
    if (!KIND_BY_METACLASS.has(kind.metaclass)) KIND_BY_METACLASS.set(kind.metaclass, kind);
}
// A library package is a package (KerML 8.3.4.13.3), an alias the server's own kind of element.
KIND_BY_METACLASS.set('LibraryPackage', KerMLElementKind.Package);
KIND_BY_METACLASS.set('Alias', KerMLElementKind.Alias);

/**
 * The element kind of a library element of metaclass `metaclass`, owned through a membership of metaclass
 * `membership`: a requirement usage owned through an objective membership is an objective (SysML 8.3.22.4),
 * through a requirement verification membership a verified requirement (8.3.24.2); a reference usage owned
 * through a subject membership is a subject (8.3.21.11); a constraint usage owned through a requirement constraint
 * membership a required or assumed constraint (8.3.21.7). None for a metaclass the server has no kind for.
 */
export function elementKindOf(metaclass: string, membership?: string): ElementKind | undefined {
    if (metaclass === 'RequirementUsage' && membership === 'ObjectiveMembership') return SysMLElementKind.ObjectiveRequirementUsage;
    if (metaclass === 'RequirementUsage' && membership === 'RequirementVerificationMembership') return SysMLElementKind.VerifyRequirementUsage;
    if (metaclass === 'ReferenceUsage' && membership === 'SubjectMembership') return SysMLElementKind.SubjectUsage;
    if (metaclass === 'ConstraintUsage' && membership === 'RequirementConstraintMembership') return SysMLElementKind.RequirementConstraintUsage;
    return KIND_BY_METACLASS.get(metaclass) ?? KIND_BY_METACLASS.get(GENERAL_METACLASSES[metaclass] ?? '');
}
