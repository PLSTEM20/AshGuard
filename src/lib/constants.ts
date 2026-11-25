import type { Expression, TreeStatus } from "../types";

export const TREE_STATUS_META: Record<
  TreeStatus,
  { label: string; short: string; color: string; soft: string; expression: Expression; description: string }
> = {
  clear: {
    label: "No concerning signs reported",
    short: "Clear",
    color: "#3f8a5b",
    soft: "#e7f2e9",
    expression: "happy",
    description: "No concerning signs are currently on record. Keep watching.",
  },
  monitor: {
    label: "Monitor",
    short: "Monitor",
    color: "#c79a33",
    soft: "#faf1d8",
    expression: "worried",
    description: "Some signs or an unresolved question warrant another look.",
  },
  warning: {
    label: "Possible warning signs",
    short: "Warning",
    color: "#d8782f",
    soft: "#fbebdd",
    expression: "worried",
    description: "Possible warning signs have been reported. This is not a diagnosis.",
  },
  inspection: {
    label: "Professional attention",
    short: "Priority",
    color: "#bf4534",
    soft: "#f8e4df",
    expression: "alert",
    description: "A professional inspection has been requested or prioritized.",
  },
};

export const REPORT_STATUS_META: Record<
  string,
  { label: string; description: string; tone: string }
> = {
  new_report: {
    label: "New Report",
    description: "Saved in the professional queue and awaiting triage.",
    tone: "blue",
  },
  pending_review: {
    label: "Pending Review",
    description: "A professional is reviewing the photos and report details.",
    tone: "amber",
  },
  inspection_needed: {
    label: "Inspection Needed",
    description: "The report has been triaged and a site visit is required.",
    tone: "orange",
  },
  under_investigation: {
    label: "Under Investigation",
    description: "A field investigation is underway.",
    tone: "red",
  },
  confirmed_eab: {
    label: "Confirmed EAB",
    description: "A certified professional has confirmed emerald ash borer.",
    tone: "red",
  },
  action_taken: {
    label: "Action Taken",
    description: "Treatment, pruning, removal, or another action has been recorded.",
    tone: "green",
  },
  resolved: {
    label: "Resolved / Monitoring",
    description: "The immediate response is complete and the tree remains monitored.",
    tone: "green",
  },
};

export const TREE_REVIEW_STATUS_META: Record<
  string,
  { label: string; description: string }
> = {
  none: {
    label: "Not submitted",
    description: "No professional review has been requested for this tree.",
  },
  awaiting_review: {
    label: "Awaiting professional review",
    description: "A report is in the responding organization's queue and has not been triaged yet.",
  },
  inspection_needed: {
    label: "Inspection needed",
    description: "A professional has prioritized a site visit for this tree.",
  },
  under_investigation: {
    label: "Under investigation",
    description: "A field investigation is underway and findings are not final.",
  },
  confirmed: {
    label: "EAB confirmed",
    description: "A certified professional has confirmed emerald ash borer on this tree.",
  },
  action_taken: {
    label: "Action taken",
    description: "A professional response has been recorded; the tree remains monitored.",
  },
  resolved: {
    label: "Resolved / monitoring",
    description: "The immediate professional response is complete and monitoring continues.",
  },
};

export const REPORT_FLOW = [
  { key: "new_report", label: "New Report" },
  { key: "pending_review", label: "Review" },
  { key: "inspection_needed", label: "Inspection" },
  { key: "under_investigation", label: "Investigation" },
  { key: "outcome", label: "Outcome" },
  { key: "resolved", label: "Monitoring" },
];

export const PRIORITY_META: Record<string, { label: string; tone: string }> = {
  low: { label: "Low", tone: "neutral" },
  normal: { label: "Normal", tone: "blue" },
  high: { label: "High", tone: "orange" },
  urgent: { label: "Urgent", tone: "red" },
};

export const ASH_SPECIES = [
  { value: "Fraxinus pennsylvanica", label: "Green ash", scientific: "Fraxinus pennsylvanica" },
  { value: "Fraxinus americana", label: "White ash", scientific: "Fraxinus americana" },
  { value: "Fraxinus nigra", label: "Black ash", scientific: "Fraxinus nigra" },
  { value: "Fraxinus quadrangulata", label: "Blue ash", scientific: "Fraxinus quadrangulata" },
  { value: "Fraxinus species", label: "Ash · species not confirmed", scientific: "Fraxinus species" },
];

export const RESTORATION_KIND_META: Record<
  string,
  { label: string; shortLabel: string; color: string; description: string }
> = {
  native_planting: {
    label: "Native tree planting",
    shortLabel: "Planting",
    color: "#3f8a5b",
    description: "Native canopy and understory plantings tracked over time.",
  },
  buckthorn: {
    label: "Buckthorn report",
    shortLabel: "Buckthorn",
    color: "#8a6f47",
    description: "Common buckthorn crowds out native understory and regenerating trees.",
  },
  garlic_mustard: {
    label: "Garlic mustard report",
    shortLabel: "Garlic mustard",
    color: "#7c9440",
    description: "Garlic mustard is a shade-tolerant invasive plant that spreads quickly.",
  },
};

export const DEMO_ACCOUNTS = {
  community: {
    label: "Community demo",
    name: "Maya Chen",
    email: "maya@ashguard.app",
    password: "AshGuard123!",
    role: "Neighborhood tree steward",
  },
  professional: {
    label: "Professional demo",
    name: "Dr. Elena Reyes",
    email: "elena@hennepinforest.org",
    password: "AshGuardPro123!",
    role: "Forest Health Lead · Hennepin Urban Forest Alliance",
  },
};
