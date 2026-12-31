import { SymbolKind } from 'vscode-languageserver/node';
import { KerMLElementKind, SysMLElementKind } from '../symbols/sysmlElements.js';

/**
 * Map a SysMLElementKind to the best-fit LSP SymbolKind.
 *
 * LSP defines a fixed set of ~26 symbol kinds; SysML v2 has far more
 * metaclasses. This mapping chooses the most semantically appropriate
 * LSP kind for each SysML element, so editors display meaningful icons.
 */
export function toSysMLSymbolKind(kind: SysMLElementKind | KerMLElementKind): SymbolKind {
    switch (kind) {
        // Structural definitions → Class (they *are* types)
        case SysMLElementKind.PartDef:
        case SysMLElementKind.OccurrenceDef:
            return SymbolKind.Class;

        // Structural usages → Field (instances / typed features)
        case SysMLElementKind.PartUsage:
        case SysMLElementKind.OccurrenceUsage:
        case SysMLElementKind.RefUsage:
            return SymbolKind.Field;

        // Attributes
        case SysMLElementKind.AttributeDef:
        case SysMLElementKind.AttributeUsage:
            return SymbolKind.Property;

        // Ports & Interfaces → Interface
        case SysMLElementKind.PortDef:
        case SysMLElementKind.PortUsage:
        case SysMLElementKind.InterfaceDef:
        case SysMLElementKind.InterfaceUsage:
            return SymbolKind.Interface;

        // Connections, and flow definitions (declared like connection definitions, 7.16.2)
        case SysMLElementKind.ConnectionDef:
        case SysMLElementKind.ConnectionUsage:
        case SysMLElementKind.BindingConnectorAsUsage:
        case SysMLElementKind.FlowDef:
            return SymbolKind.Interface;

        // Behavioral: actions → Method
        case SysMLElementKind.ActionDef:
        case SysMLElementKind.ActionUsage:
        case SysMLElementKind.PerformActionUsage:
        case SysMLElementKind.AcceptActionUsage:
        case SysMLElementKind.SendActionUsage:
        case SysMLElementKind.AssignmentActionUsage:
        case SysMLElementKind.TerminateActionUsage:
        case SysMLElementKind.IfActionUsage:
        case SysMLElementKind.WhileLoopActionUsage:
        case SysMLElementKind.ForLoopActionUsage:
            return SymbolKind.Method;

        // Control-flow nodes (fork/join/merge/decide) → Event
        case SysMLElementKind.ForkNode:
        case SysMLElementKind.JoinNode:
        case SysMLElementKind.MergeNode:
        case SysMLElementKind.DecisionNode:
            return SymbolKind.Event;

        // Behavioral: states → Event (better semantic fit than Enum)
        case SysMLElementKind.StateDef:
        case SysMLElementKind.StateUsage:
        case SysMLElementKind.ExhibitStateUsage:
            return SymbolKind.Event;

        // Transitions → Event
        case SysMLElementKind.TransitionUsage:
            return SymbolKind.Event;

        // Event occurrences → Event (an occurrence occurring within another, 7.9.5)
        case SysMLElementKind.EventOccurrenceUsage:
            return SymbolKind.Event;

        // Requirements → Object
        case SysMLElementKind.RequirementDef:
        case SysMLElementKind.RequirementUsage:
        case SysMLElementKind.SatisfyRequirementUsage:
        case SysMLElementKind.ObjectiveRequirementUsage:
        case SysMLElementKind.VerifyRequirementUsage:
        case SysMLElementKind.ConcernDef:
        case SysMLElementKind.ConcernUsage:
        case SysMLElementKind.ActorUsage:
        case SysMLElementKind.SubjectUsage:
        case SysMLElementKind.StakeholderUsage:
            return SymbolKind.Object;

        // Constraints → Constant (boolean-valued)
        case SysMLElementKind.ConstraintDef:
        case SysMLElementKind.ConstraintUsage:
        case SysMLElementKind.AssertConstraintUsage:
        case SysMLElementKind.RequirementConstraintUsage:
            return SymbolKind.Constant;

        // Items → Struct (physical things, data)
        case SysMLElementKind.ItemDef:
        case SysMLElementKind.ItemUsage:
            return SymbolKind.Struct;

        // Allocations → TypeParameter (cross-concern mapping)
        case SysMLElementKind.AllocationDef:
        case SysMLElementKind.AllocationUsage:
            return SymbolKind.TypeParameter;

        // Enumerations
        case SysMLElementKind.EnumDef:
            return SymbolKind.Enum;
        case SysMLElementKind.EnumUsage:
            return SymbolKind.EnumMember;

        // Calculations and cases → Function (a case is a kind of calculation, SysML 7.22.2)
        case SysMLElementKind.CalcDef:
        case SysMLElementKind.CalcUsage:
        case SysMLElementKind.CaseDef:
        case SysMLElementKind.CaseUsage:
        case SysMLElementKind.AnalysisCaseDef:
        case SysMLElementKind.VerificationCaseDef:
            return SymbolKind.Function;

        // Use cases → Event
        case SysMLElementKind.UseCaseDef:
        case SysMLElementKind.UseCaseUsage:
        case SysMLElementKind.IncludeUseCaseUsage:
            return SymbolKind.Event;

        // Views → Namespace
        case SysMLElementKind.ViewDef:
        case SysMLElementKind.ViewUsage:
        case SysMLElementKind.ViewpointDef:
        case SysMLElementKind.ViewpointUsage:
        case SysMLElementKind.RenderingDef:
        case SysMLElementKind.RenderingUsage:
            return SymbolKind.Namespace;

        // Metadata → TypeParameter
        case SysMLElementKind.MetadataDef:
        case SysMLElementKind.MetadataUsage:
            return SymbolKind.TypeParameter;

        // Package
        case KerMLElementKind.Package:
            return SymbolKind.Package;

        // Comments / docs / textual representations (annotating elements, KerML 8.2.3.3)
        case KerMLElementKind.Comment:
        case KerMLElementKind.Doc:
        case KerMLElementKind.TextualRepresentation:
            return SymbolKind.String;

        // Import / Alias
        case KerMLElementKind.Import:
        case KerMLElementKind.Alias:
            return SymbolKind.Module;

        default:
            return SymbolKind.Variable;
    }
}
