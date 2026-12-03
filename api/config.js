import { neon } from "@neondatabase/serverless";

let sql;

function getSql() {
  if (!process.env.POSTGRES_URL) {
    throw new Error("POSTGRES_URL is not configured.");
  }
  if (!sql) sql = neon(process.env.POSTGRES_URL);
  return sql;
}

const treeStatuses = [
  {
    key: "clear",
    label: "No concerning signs reported",
    short: "Clear",
    color: "#3f8a5b",
    expression: "happy",
    description: "No concerning signs are currently on record. Keep watching.",
  },
  {
    key: "monitor",
    label: "Monitor",
    short: "Monitor",
    color: "#d3a23f",
    expression: "worried",
    description: "Some signs or an unresolved question warrant another look.",
  },
  {
    key: "warning",
    label: "Possible warning signs",
    short: "Warning",
    color: "#d8782f",
    expression: "worried",
    description: "Possible warning signs have been reported. This is not a diagnosis.",
  },
  {
    key: "inspection",
    label: "Professional attention",
    short: "Priority",
    color: "#bf4534",
    expression: "alert",
    description: "A professional inspection has been requested or prioritized.",
  },
];

const reportStatuses = [
  ["new_report", "New Report", "Saved in the professional queue and awaiting triage.", "blue"],
  ["pending_review", "Pending Review", "A professional is reviewing the photos and report details.", "amber"],
  ["inspection_needed", "Inspection Needed", "The report has been triaged and a site visit is required.", "orange"],
  ["under_investigation", "Under Investigation", "A field investigation is underway.", "red"],
  ["confirmed_eab", "Confirmed EAB", "A certified professional has confirmed emerald ash borer.", "red"],
  ["action_taken", "Action Taken", "Treatment, pruning, removal, or another action has been recorded.", "green"],
  ["resolved", "Resolved / Monitoring", "The immediate response is complete and the tree remains monitored.", "green"],
].map(([key, label, description, tone]) => ({ key, label, description, tone }));

const pointRules = [
  { action: "tree_registration", label: "Register a tree", points: 20 },
  { action: "photo_observation", label: "Submit a useful photograph", points: 15 },
  { action: "tree_revisit", label: "Revisit a tree on another day", points: 20 },
  { action: "mission_bonus", label: "Complete a monitoring mission", points: 25 },
  { action: "report_reviewed", label: "A professional review verifies your report", points: 25 },
  { action: "restoration_native", label: "Log a native tree planting", points: 40 },
  { action: "restoration_invasive", label: "Report an invasive species patch", points: 15 },
  { action: "growth_observation", label: "Monitor a newly planted tree", points: 15 },
  { action: "event_attendance", label: "Join a community restoration event", points: 10 },
];

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const organizations = await getSql()`
      SELECT id, name, kind, service_area, reports_enabled
      FROM organizations
      ORDER BY reports_enabled DESC, name
    `;
    const isLive = Boolean(process.env.GEMINI_API_KEY || process.env.AI_API_KEY);
    return res.status(200).json({
      aiMode: isLive ? "live" : "demo",
      aiStatus: isLive
        ? "Live vision screening is configured. Results remain preliminary."
        : "Demonstration mode: AI results are clearly labeled sample output, not real photo analysis.",
      organizations: organizations.map((org) => ({
        id: org.id,
        name: org.name,
        kind: org.kind,
        serviceArea: org.service_area,
        reportsEnabled: Boolean(org.reports_enabled),
      })),
      treeStatuses,
      reportStatuses,
      pointRules,
      pilotArea: {
        name: "West Metro pilot workspace",
        center: { lat: 44.976, lng: -93.292 },
        zoom: 14,
      },
      features: {
        camera: true,
        geolocation: true,
        inAppNotifications: true,
        drones: {
          status: "planned",
          label: "Aerial canopy surveys",
          description:
            "The tree and observation records are structured for future drone imagery and canopy-decline layers. Drone capture is not enabled in this build.",
        },
      },
      serverTime: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[AshGuard config] Neon query failed:", error?.name || "Error");
    return res.status(503).json({
      error: "Runtime configuration is unavailable.",
    });
  }
}
