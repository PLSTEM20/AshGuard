import crypto from "node:crypto";
import { db, nowIso } from "./db.js";

export const REPORT_STATUSES = {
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

export const TREE_STATUSES = {
  clear: {
    label: "No concerning signs reported",
    short: "Clear",
    color: "#3f8a5b",
    expression: "happy",
    description: "No concerning signs are currently on record. Keep watching.",
  },
  monitor: {
    label: "Monitor",
    short: "Monitor",
    color: "#d3a23f",
    expression: "worried",
    description: "Some signs or an unresolved question warrant another look.",
  },
  warning: {
    label: "Possible warning signs",
    short: "Warning",
    color: "#d8782f",
    expression: "worried",
    description: "Possible warning signs have been reported. This is not a diagnosis.",
  },
  inspection: {
    label: "Professional attention",
    short: "Priority",
    color: "#bf4534",
    expression: "alert",
    description: "A professional inspection has been requested or prioritized.",
  },
};

export const PRIORITIES = {
  low: { label: "Low", rank: 1 },
  normal: { label: "Normal", rank: 2 },
  high: { label: "High", rank: 3 },
  urgent: { label: "Urgent", rank: 4 },
};

export const POINT_RULES = [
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

const REVIEWED_STATUSES = new Set([
  "inspection_needed",
  "under_investigation",
  "confirmed_eab",
  "action_taken",
  "resolved",
]);

export function parseJson(value, fallback = null) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function distanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export async function routeToOrganization(lat, lng) {
  const rows = await db.prepare("SELECT * FROM organizations WHERE reports_enabled = 1").all();
  const candidates = rows
    .map((org) => ({
      org,
      distance: distanceKm(lat, lng, org.center_lat, org.center_lng),
    }))
    .filter(({ org, distance }) => distance <= org.radius_km)
    .sort((a, b) => a.distance - b.distance);
  return candidates[0] || null;
}

export async function nextTreeCode() {
  const row = await db.prepare("SELECT COUNT(*) AS count FROM trees").get();
  let candidate = 1101 + Number(row.count);
  for (let i = 0; i < 100; i += 1) {
    const code = `ASH-${candidate + i}`;
    const exists = await db.prepare("SELECT 1 FROM trees WHERE code = ?").get(code);
    if (!exists) return code;
  }
  return `ASH-${Date.now().toString().slice(-6)}`;
}

export async function nextTicket() {
  const year = new Date().getFullYear();
  const row = await db.prepare("SELECT COUNT(*) AS count FROM reports").get();
  let candidate = 100 + Number(row.count);
  for (let i = 0; i < 1000; i += 1) {
    const ticket = `RPT-${year}-${String(candidate + i).padStart(4, "0")}`;
    const exists = await db.prepare("SELECT 1 FROM reports WHERE ticket = ?").get(ticket);
    if (!exists) return ticket;
  }
  return `RPT-${year}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function notify(userId, category, kind, title, body, link) {
  if (!userId) return;
  const user = db
    .prepare("SELECT notify_reports, notify_missions, notify_community FROM users WHERE id = ?")
    .get(userId);
  const currentUser = await user;
  if (!currentUser) return;
  if (category === "missions" && !currentUser.notify_missions) return;
  if (category === "community" && !currentUser.notify_community) return;
  if (category === "reports" && !currentUser.notify_reports) return;
  await db.prepare(
    `INSERT INTO notifications (user_id, category, kind, title, body, link, read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(userId, category, kind, title, body, link, nowIso());
}

export async function notifyOrganization(orgId, category, kind, title, body, link) {
  const pros = db
    .prepare("SELECT id FROM users WHERE role = 'professional' AND organization_id = ?")
    .all(orgId);
  for (const pro of await pros) {
    await notify(pro.id, category, kind, title, body, link);
  }
}

export async function notifyFollowers(treeId, reporterId, kind, title, body, link) {
  const followers = db
    .prepare(
      `SELECT tf.user_id FROM tree_follows tf
       JOIN users u ON u.id = tf.user_id
       WHERE tf.tree_id = ? AND tf.user_id != ? AND u.role = 'community'`,
    )
    .all(treeId, reporterId || 0);
  for (const follower of await followers) {
    await notify(follower.user_id, "reports", kind, title, body, link);
  }
}

export async function awardPoints(userId, action, label, points, refType = null, refId = null) {
  await db.prepare(
    `INSERT INTO points_ledger (user_id, action, label, points, ref_type, ref_id, verified, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
  ).run(userId, action, label, points, refType, refId == null ? null : String(refId), nowIso());
  await db.prepare("UPDATE users SET points = points + ? WHERE id = ?").run(points, userId);
  return (await db.prepare("SELECT points FROM users WHERE id = ?").get(userId))?.points ?? 0;
}

export async function addMissionProgress(userId, actionKey, amount = 1) {
  const missions = db
    .prepare("SELECT * FROM missions WHERE action_key = ? AND active = 1")
    .all(actionKey);
  const completed = [];
  for (const mission of await missions) {
    let progressRow = db
      .prepare("SELECT * FROM mission_progress WHERE user_id = ? AND mission_id = ?")
      .get(userId, mission.id);
    progressRow = await progressRow;
    if (progressRow?.completed_at) continue;
    if (!progressRow) {
      await db.prepare(
        "INSERT INTO mission_progress (user_id, mission_id, progress, completed_at) VALUES (?, ?, 0, NULL)",
      ).run(userId, mission.id);
      progressRow = { progress: 0, completed_at: null };
    }
    const nextProgress = Math.min(mission.target, Number(progressRow.progress) + amount);
    if (nextProgress >= mission.target) {
      await db.prepare(
        "UPDATE mission_progress SET progress = ?, completed_at = ? WHERE user_id = ? AND mission_id = ?",
      ).run(mission.target, nowIso(), userId, mission.id);
      if (mission.points > 0) {
        await awardPoints(
          userId,
          "mission_bonus",
          `Mission complete · ${mission.title}`,
          mission.points,
          "mission",
          mission.key,
        );
      }
      await notify(
        userId,
        "missions",
        "mission",
        `${mission.title} mission complete`,
        `You earned ${mission.points} bonus points. ${mission.description}`,
        "/rewards",
      );
      completed.push({ key: mission.key, title: mission.title, points: mission.points });
    } else {
      await db.prepare(
        "UPDATE mission_progress SET progress = ? WHERE user_id = ? AND mission_id = ?",
      ).run(nextProgress, userId, mission.id);
    }
  }
  return completed;
}

const BADGE_CHECKS = {
  explorer: async (userId) => {
    const row = await db
      .prepare("SELECT COUNT(*) AS count FROM trees WHERE registered_by = ?")
      .get(userId);
    return row.count >= 1;
  },
  detective: async (userId) => {
    const row = await db
      .prepare(
        "SELECT COUNT(*) AS count FROM reports WHERE user_id = ? AND status IN ('inspection_needed','under_investigation','confirmed_eab','action_taken','resolved')",
      )
      .get(userId);
    return row.count >= 1;
  },
  guardian: async (userId) => {
    const row = await db
      .prepare("SELECT COUNT(*) AS count FROM observations WHERE user_id = ? AND photo_url IS NOT NULL")
      .get(userId);
    return row.count >= 5;
  },
  protector: async (userId) => {
    const row = await db
      .prepare("SELECT COUNT(DISTINCT tree_id) AS count FROM observations WHERE user_id = ?")
      .get(userId);
    return row.count >= 5;
  },
  biodiversity: async (userId) => {
    const sites = (await db
      .prepare("SELECT COUNT(*) AS count FROM restoration_sites WHERE created_by = ?")
      .get(userId)).count;
    const growth = (await db
      .prepare("SELECT COUNT(*) AS count FROM restoration_observations WHERE user_id = ?")
      .get(userId)).count;
    const rsvps = (await db
      .prepare("SELECT COUNT(*) AS count FROM event_rsvps WHERE user_id = ?")
      .get(userId)).count;
    return sites + growth + rsvps >= 1;
  },
};

export async function checkAndAwardBadges(userId) {
  const badges = await db.prepare("SELECT * FROM badges ORDER BY sort_order").all();
  const owned = new Set(
    (await db
      .prepare("SELECT badge_id FROM user_badges WHERE user_id = ?")
      .all(userId)
    ).map((row) => row.badge_id),
  );
  const newlyAwarded = [];
  for (const badge of badges) {
    if (owned.has(badge.id)) continue;
    const check = BADGE_CHECKS[badge.key];
    if (!check) continue;
    if (await check(userId)) {
      await db.prepare(
        "INSERT OR IGNORE INTO user_badges (user_id, badge_id, awarded_at) VALUES (?, ?, ?)",
      ).run(userId, badge.id, nowIso());
      await notify(
        userId,
        "missions",
        "badge",
        `${badge.name} badge earned`,
        badge.description,
        "/rewards",
      );
      newlyAwarded.push({ key: badge.key, name: badge.name });
    }
  }
  return newlyAwarded;
}

export async function getStreak(userId) {
  const rows = db
    .prepare(
      `SELECT DISTINCT date(created_at) AS day FROM points_ledger
       WHERE user_id = ? ORDER BY day DESC`,
    )
    .all(userId);
  const ledgerRows = await rows;
  const days = ledgerRows.map((row) => row.day);
  if (!days.length) return { current: 0, longest: 0, activeToday: false, days };
  const today = new Date();
  const fmt = (date) => date.toISOString().slice(0, 10);
  const dayMs = 86400000;
  const todayStr = fmt(today);
  const yesterdayStr = fmt(new Date(Date.now() - dayMs));
  let cursor = days.includes(todayStr)
    ? new Date(`${todayStr}T00:00:00Z`)
    : days.includes(yesterdayStr)
      ? new Date(`${yesterdayStr}T00:00:00Z`)
      : null;
  let current = 0;
  if (cursor) {
    const set = new Set(days);
    while (set.has(fmt(cursor))) {
      current += 1;
      cursor = new Date(cursor.getTime() - dayMs);
    }
  }
  let longest = 0;
  let run = 0;
  let previous = null;
  const sorted = [...days].sort();
  for (const day of sorted) {
    const date = new Date(`${day}T00:00:00Z`);
    if (previous && date.getTime() - previous.getTime() === dayMs) run += 1;
    else run = 1;
    longest = Math.max(longest, run);
    previous = date;
  }
  return { current, longest, activeToday: days.includes(todayStr), days };
}

export function deriveMonitoringStatus(riskScore, signs, requestedInspection = false) {
  if (requestedInspection) return "inspection";
  const count = Array.isArray(signs) ? signs.length : 0;
  if (count === 0 && (riskScore ?? 0) <= 2) return "clear";
  if ((riskScore ?? 0) >= 8 || (count >= 3 && (riskScore ?? 0) >= 7)) return "inspection";
  if (count > 0 || (riskScore ?? 0) >= 4) return "warning";
  return "monitor";
}

export async function getVisibleReportUpdateIds(reportId, viewer) {
  if (viewer?.role === "professional") {
    const report = await db.prepare("SELECT org_id FROM reports WHERE id = ?").get(reportId);
    if (report && Number(report.org_id) === Number(viewer.organization_id)) {
      return { canViewAll: true, canView: true };
    }
  }
  const report = await db.prepare("SELECT user_id FROM reports WHERE id = ?").get(reportId);
  return { canViewAll: false, canView: Boolean(report && report.user_id === viewer?.id) };
}

export function canViewReport(report, user) {
  if (!report || !user) return false;
  if (report.user_id === user.id) return true;
  return user.role === "professional" && Number(report.org_id) === Number(user.organization_id);
}

function publicTreeLocation(tree, user, opts = {}) {
  const isOwner = tree.registered_by === user?.id;
  const isOrgPro =
    user?.role === "professional" &&
    Number(tree.organization_id) === Number(user.organization_id);
  const exact = tree.privacy === "public" || isOwner || isOrgPro || opts.professionalView;
  if (exact) {
    return {
      lat: tree.lat,
      lng: tree.lng,
      locationLabel: tree.location_label,
      approximate: false,
      exactAccess: true,
    };
  }
  const seed = Number(tree.id) * 37;
  const lat = Math.round(tree.lat * 100) / 100 + ((seed % 7) - 3) * 0.0007;
  const lng = Math.round(tree.lng * 100) / 100 + (((seed * 3) % 7) - 3) * 0.0009;
  return {
    lat,
    lng,
    locationLabel: "Approximate area · exact address protected",
    approximate: true,
    exactAccess: false,
  };
}

export async function serializeTreeRow(tree, user, opts = {}) {
  const location = publicTreeLocation(tree, user, opts);
  const status = TREE_STATUSES[tree.monitoring_status] || TREE_STATUSES.clear;
  const isOwner = tree.registered_by === user?.id;
  const isOrgPro =
    user?.role === "professional" &&
    Number(tree.organization_id) === Number(user.organization_id);
  const canSeePrivatePhotos = tree.privacy === "public" || isOwner || isOrgPro || opts.professionalView;
  const followers = (await db
    .prepare("SELECT COUNT(*) AS count FROM tree_follows WHERE tree_id = ?")
    .get(tree.id)).count;
  const followed = user
    ? Boolean(
        await db
          .prepare("SELECT 1 FROM tree_follows WHERE user_id = ? AND tree_id = ?")
          .get(user.id, tree.id),
      )
    : false;
  const latest = db
    .prepare(
      "SELECT created_at FROM observations WHERE tree_id = ? ORDER BY created_at DESC LIMIT 1",
    )
    .get(tree.id);
  const latestObservation = await latest;
  return {
    id: tree.id,
    code: tree.code,
    species: tree.species,
    commonName: tree.common_name,
    lat: location.lat,
    lng: location.lng,
    locationLabel: location.locationLabel,
    privacy: tree.privacy,
    approximateLocation: location.approximate,
    canViewExactLocation: location.exactAccess,
    landAccess: Boolean(tree.land_access),
    monitoringStatus: tree.monitoring_status,
    statusLabel: tree.confirmed_eab ? "EAB confirmed by professional" : status.label,
    statusShort: tree.confirmed_eab ? "Confirmed EAB" : status.short,
    statusColor: tree.confirmed_eab ? "#bf4534" : status.color,
    expression: status.expression,
    reviewStatus: tree.review_status,
    confirmedEab: Boolean(tree.confirmed_eab),
    riskScore: tree.risk_score,
    photoUrl: canSeePrivatePhotos ? tree.photo_url : null,
    photosRestricted: !canSeePrivatePhotos,
    createdAt: tree.created_at,
    updatedAt: tree.updated_at,
    owner: {
      id: tree.owner_id ?? tree.registered_by,
      name: tree.owner_name || "Community member",
      avatarColor: tree.owner_color || "#2a6442",
    },
    organizationName: tree.organization_name || null,
    followers,
    followed,
    isOwner,
    latestObservationAt: latestObservation?.created_at || null,
  };
}

export async function getTreeRowsForUser(user, opts = {}) {
  const trees = await db
    .prepare(
      `SELECT t.*, u.name AS owner_name, u.avatar_color AS owner_color, o.name AS organization_name
       FROM trees t
       LEFT JOIN users u ON u.id = t.registered_by
       LEFT JOIN organizations o ON o.id = t.organization_id
       ORDER BY t.updated_at DESC`,
    )
    .all();
  return Promise.all(trees.map((tree) => serializeTreeRow(tree, user, opts)));
}

export async function getReportBase(reportId) {
  return db
    .prepare(
      `SELECT r.*, t.code AS tree_code, t.species, t.common_name, t.monitoring_status, t.confirmed_eab,
              t.privacy, t.location_label,
              o.name AS organization_name,
              reporter.name AS reporter_name, reporter.avatar_color AS reporter_color, reporter.team_id,
              assignee.name AS assignee_name,
              confirmer.name AS confirmer_name,
              team.name AS reporter_team
       FROM reports r
       JOIN trees t ON t.id = r.tree_id
       LEFT JOIN organizations o ON o.id = r.org_id
       LEFT JOIN users reporter ON reporter.id = r.user_id
       LEFT JOIN users assignee ON assignee.id = r.assigned_to
       LEFT JOIN users confirmer ON confirmer.id = r.confirmed_by
       LEFT JOIN teams team ON team.id = reporter.team_id
       WHERE r.id = ?`,
    )
    .get(reportId);
}

export async function serializeReport(report, viewer, { includeUpdates = true, includeInspection = false } = {}) {
  if (!report) return null;
  const isProfessional =
    viewer?.role === "professional" &&
    Number(report.org_id) === Number(viewer.organization_id);
  const canView = report.user_id === viewer?.id || isProfessional;
  const updates = includeUpdates
    ? await db
        .prepare(
          `SELECT * FROM report_updates
           WHERE report_id = ? ${isProfessional ? "" : "AND is_public = 1"}
           ORDER BY created_at ASC`,
        )
        .all(report.id)
    : [];
  const inspections = includeInspection
    ? await db
        .prepare(
          `SELECT i.*, p.name AS professional_name
           FROM inspections i LEFT JOIN users p ON p.id = i.professional_id
           WHERE i.report_id = ? ORDER BY i.created_at DESC`,
        )
        .all(report.id)
    : [];
  return {
    id: report.id,
    ticket: report.ticket,
    treeId: report.tree_id,
    treeCode: report.tree_code,
    species: report.species,
    commonName: report.common_name,
    title: report.title,
    description: report.description,
    status: report.status,
    statusLabel: REPORT_STATUSES[report.status]?.label || report.status,
    priority: report.priority,
    deliveryStatus: report.delivery_status,
    requestedInspection: Boolean(report.requested_inspection),
    createdAt: report.created_at,
    updatedAt: report.updated_at,
    lat: report.lat,
    lng: report.lng,
    locationLabel: report.location_label,
    photoUrl: report.photo_url,
    ai: parseJson(report.ai_json),
    organizationId: report.org_id,
    organizationName: report.organization_name,
    reporter: isProfessional || report.user_id === viewer?.id
      ? {
          id: report.user_id,
          name: report.reporter_name,
          avatarColor: report.reporter_color,
          teamName: report.reporter_team,
        }
      : null,
    assignedTo: report.assigned_to
      ? { id: report.assigned_to, name: report.assignee_name }
      : null,
    confirmedBy: report.confirmed_by
      ? { id: report.confirmed_by, name: report.confirmer_name, at: report.confirmed_at }
      : null,
    treeStatus: report.monitoring_status,
    treeConfirmedEab: Boolean(report.confirmed_eab),
    updates: updates.map((update) => ({
      id: update.id,
      author: update.author_name,
      authorRole: update.author_role,
      kind: update.kind,
      message: update.message,
      oldStatus: update.old_status,
      newStatus: update.new_status,
      newStatusLabel: update.new_status ? REPORT_STATUSES[update.new_status]?.label : null,
      isPublic: Boolean(update.is_public),
      createdAt: update.created_at,
    })),
    inspections: inspections.map((inspection) => ({
      id: inspection.id,
      scheduledFor: inspection.scheduled_for,
      completedAt: inspection.completed_at,
      findings: inspection.findings,
      internalNotes: isProfessional ? inspection.internal_notes : undefined,
      actionsTaken: inspection.actions_taken,
      eabConfirmed: Boolean(inspection.eab_confirmed),
      followUpDate: inspection.follow_up_date,
      status: inspection.status,
      professionalName: inspection.professional_name,
      createdAt: inspection.created_at,
    })),
    canView,
  };
}

export async function getTreeDetail(treeId, user) {
  const tree = await db
    .prepare(
      `SELECT t.*, u.name AS owner_name, u.avatar_color AS owner_color, o.name AS organization_name
       FROM trees t
       LEFT JOIN users u ON u.id = t.registered_by
       LEFT JOIN organizations o ON o.id = t.organization_id
       WHERE t.id = ?`,
    )
    .get(treeId);
  if (!tree) return null;
  const treeView = await serializeTreeRow(tree, user);
  const canSeePrivatePhotos =
    tree.privacy === "public" ||
    tree.registered_by === user?.id ||
    (user?.role === "professional" &&
      Number(tree.organization_id) === Number(user.organization_id));
  const observations = await db
    .prepare(
      `SELECT o.*, u.name AS user_name, u.avatar_color AS user_color
       FROM observations o JOIN users u ON u.id = o.user_id
       WHERE o.tree_id = ? ORDER BY o.created_at DESC`,
    )
    .all(tree.id);
  const serializedObservations = observations.map((observation) => ({
      id: observation.id,
      treeId: observation.tree_id,
      user: {
        id: observation.user_id,
        name: observation.user_name,
        avatarColor: observation.user_color,
      },
      photoUrl: canSeePrivatePhotos ? observation.photo_url : null,
      notes: canSeePrivatePhotos ? observation.notes : "",
      ai: parseJson(observation.ai_json),
      aiMode: observation.ai_mode,
      riskScore: observation.risk_score,
      signs: parseJson(observation.signs_json, []),
      type: observation.type,
      createdAt: observation.created_at,
    }));
  const reportRows = await db
    .prepare(
      `SELECT r.*, t.code AS tree_code, t.species, t.common_name, t.monitoring_status, t.confirmed_eab,
              t.privacy, t.location_label, o.name AS organization_name,
              reporter.name AS reporter_name, reporter.avatar_color AS reporter_color, reporter.team_id,
              assignee.name AS assignee_name, confirmer.name AS confirmer_name, team.name AS reporter_team
       FROM reports r
       JOIN trees t ON t.id = r.tree_id
       LEFT JOIN organizations o ON o.id = r.org_id
       LEFT JOIN users reporter ON reporter.id = r.user_id
       LEFT JOIN users assignee ON assignee.id = r.assigned_to
       LEFT JOIN users confirmer ON confirmer.id = r.confirmed_by
       LEFT JOIN teams team ON team.id = reporter.team_id
       WHERE r.tree_id = ? ORDER BY r.created_at DESC`,
    )
    .all(tree.id);
  const allReports = await Promise.all(
    reportRows
      .filter((report) => canViewReport(report, user))
      .map((report) => serializeReport(report, user, { includeUpdates: true })),
  );
  const isOrgPro =
    user?.role === "professional" &&
    Number(tree.organization_id) === Number(user.organization_id);
  const inspectionRows = isOrgPro
    ? await db
        .prepare(
          `SELECT i.*, p.name AS professional_name FROM inspections i
           LEFT JOIN users p ON p.id = i.professional_id
           WHERE i.tree_id = ? ORDER BY i.created_at DESC`,
        )
        .all(tree.id)
    : [];
  return {
    tree: treeView,
    observations: serializedObservations,
    reports: allReports,
    inspections: inspectionRows.map((inspection) => ({
      id: inspection.id,
      reportId: inspection.report_id,
      scheduledFor: inspection.scheduled_for,
      completedAt: inspection.completed_at,
      findings: inspection.findings,
      internalNotes: inspection.internal_notes,
      actionsTaken: inspection.actions_taken,
      eabConfirmed: Boolean(inspection.eab_confirmed),
      followUpDate: inspection.follow_up_date,
      status: inspection.status,
      professionalName: inspection.professional_name,
    })),
    follow: {
      count: treeView.followers,
      active: treeView.followed,
    },
  };
}

export async function getChallengeProgress(challenge, user) {
  const userId = user?.id;
  const starts = new Date(challenge.starts_at).toISOString();
  const ends = new Date(challenge.ends_at).toISOString();
  const metric = challenge.metric;

  const countForUser = async () => {
    if (!userId) return 0;
    if (metric === "observations") {
      return (await db
        .prepare(
          "SELECT COUNT(*) AS count FROM observations WHERE user_id = ? AND created_at BETWEEN ? AND ?",
        )
        .get(userId, starts, ends)).count;
    }
    if (metric === "reports") {
      return (await db
        .prepare(
          "SELECT COUNT(*) AS count FROM reports WHERE user_id = ? AND created_at BETWEEN ? AND ?",
        )
        .get(userId, starts, ends)).count;
    }
    if (metric === "trees") {
      return (await db
        .prepare(
          "SELECT COUNT(*) AS count FROM trees WHERE registered_by = ? AND created_at BETWEEN ? AND ?",
        )
        .get(userId, starts, ends)).count;
    }
    if (metric === "restoration") {
      const sites = (await db
        .prepare(
          "SELECT COUNT(*) AS count FROM restoration_sites WHERE created_by = ? AND created_at BETWEEN ? AND ?",
        )
        .get(userId, starts, ends)).count;
      const growth = (await db
        .prepare(
          "SELECT COUNT(*) AS count FROM restoration_observations WHERE user_id = ? AND created_at BETWEEN ? AND ?",
        )
        .get(userId, starts, ends)).count;
      return sites + growth;
    }
    if (metric === "points") {
      return (await db
        .prepare(
          "SELECT COALESCE(SUM(points),0) AS count FROM points_ledger WHERE user_id = ? AND created_at BETWEEN ? AND ?",
        )
        .get(userId, starts, ends)).count;
    }
    return 0;
  };

  const countOverall = async () => {
    if (metric === "observations") {
      return (await db
        .prepare(
          "SELECT COUNT(*) AS count FROM observations WHERE created_at BETWEEN ? AND ?",
        )
        .get(starts, ends)).count;
    }
    if (metric === "reports") {
      return (await db
        .prepare("SELECT COUNT(*) AS count FROM reports WHERE created_at BETWEEN ? AND ?")
        .get(starts, ends)).count;
    }
    if (metric === "trees") {
      return (await db
        .prepare("SELECT COUNT(*) AS count FROM trees WHERE created_at BETWEEN ? AND ?")
        .get(starts, ends)).count;
    }
    if (metric === "restoration") {
      const sites = (await db
        .prepare(
          "SELECT COUNT(*) AS count FROM restoration_sites WHERE created_at BETWEEN ? AND ?",
        )
        .get(starts, ends)).count;
      const growth = (await db
        .prepare(
          "SELECT COUNT(*) AS count FROM restoration_observations WHERE created_at BETWEEN ? AND ?",
        )
        .get(starts, ends)).count;
      return sites + growth;
    }
    if (metric === "points") {
      return (await db
        .prepare(
          "SELECT COALESCE(SUM(points),0) AS count FROM points_ledger WHERE created_at BETWEEN ? AND ?",
        )
        .get(starts, ends)).count;
    }
    return 0;
  };

  let userProgress = await countForUser();
  let teamProgress = null;
  if (challenge.type === "school" && user?.team_id) {
    const members = await db
      .prepare("SELECT id FROM users WHERE team_id = ? AND role = 'community'")
      .all(user.team_id);
    if (metric === "points") {
      const memberPoints = await Promise.all(
        members.map((member) =>
          db.prepare("SELECT COALESCE(points,0) AS p FROM users WHERE id = ?").get(member.id),
        ),
      );
      teamProgress = memberPoints.reduce((sum, row) => sum + Number(row.p), 0);
    } else {
      teamProgress = 0;
    }
    userProgress = teamProgress;
  } else if (challenge.type === "school" && metric === "points") {
    const communityPoints = (await db
      .prepare("SELECT COALESCE(SUM(points),0) AS count FROM users WHERE role = 'community'")
      .get()).count;
    userProgress = communityPoints;
  }

  return {
    id: challenge.id,
    title: challenge.title,
    description: challenge.description,
    type: challenge.type,
    metric,
    goal: challenge.goal,
    startsAt: challenge.starts_at,
    endsAt: challenge.ends_at,
    rewardPoints: challenge.reward_points,
    userProgress,
    overallProgress: await countOverall(),
    percent: Math.min(100, Math.round((userProgress / challenge.goal) * 100)),
  };
}

export async function getLeaderboards() {
  const peopleRows = await db
    .prepare(
      `SELECT u.id, u.name, u.points, u.avatar_color, u.team_id, t.name AS team_name
       FROM users u LEFT JOIN teams t ON t.id = u.team_id
       WHERE u.role = 'community'
       ORDER BY u.points DESC, u.name ASC LIMIT 10`,
    )
    .all();
  const people = await Promise.all(peopleRows.map(async (row, index) => {
      const badgeCount = (await db
        .prepare("SELECT COUNT(*) AS count FROM user_badges WHERE user_id = ?")
        .get(row.id)).count;
      return {
        rank: index + 1,
        id: row.id,
        name: row.name,
        points: row.points,
        avatarColor: row.avatar_color,
        teamName: row.team_name,
        badgeCount,
      };
    }));
  const teamsRows = await db
    .prepare(
      `SELECT t.id, t.name, t.school, t.color,
              COUNT(u.id) AS members,
              COALESCE(SUM(u.points),0) AS points
       FROM teams t LEFT JOIN users u ON u.team_id = t.id AND u.role = 'community'
       GROUP BY t.id ORDER BY points DESC`,
    )
    .all()
    ;
  const teams = teamsRows.map((row, index) => ({ ...row, rank: index + 1 }));
  return { people, teams };
}

export async function getMissionsForUser(userId) {
  const rows = await db
    .prepare(
      `SELECT m.*, mp.progress, mp.completed_at
       FROM missions m
       LEFT JOIN mission_progress mp ON mp.mission_id = m.id AND mp.user_id = ?
       WHERE m.active = 1 ORDER BY m.sort_order ASC`,
    )
    .all(userId);
  return rows.map((mission) => ({
    id: mission.id,
    key: mission.key,
    title: mission.title,
    description: mission.description,
    type: mission.type,
    points: mission.points,
    target: mission.target,
    actionKey: mission.action_key,
    icon: mission.icon,
    ctaLabel: mission.cta_label,
    ctaLink: mission.cta_link,
    progress: mission.completed_at ? mission.target : mission.progress || 0,
    completed: Boolean(mission.completed_at),
    completedAt: mission.completed_at,
  }));
}

export async function getBadgesForUser(userId) {
  const badges = await db
    .prepare(
      `SELECT b.*, ub.awarded_at
       FROM badges b LEFT JOIN user_badges ub ON ub.badge_id = b.id AND ub.user_id = ?
       ORDER BY b.sort_order`,
    )
    .all(userId);
  return badges.map((badge) => ({
      id: badge.id,
      key: badge.key,
      name: badge.name,
      description: badge.description,
      icon: badge.icon,
      color: badge.color,
      criteria: badge.criteria,
      earned: Boolean(badge.awarded_at),
      awardedAt: badge.awarded_at,
    }));
}

export function sanitizeAdminUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    title: user.title,
    certified: Boolean(user.certified),
    orgAdmin: Boolean(user.org_admin),
    avatarColor: user.avatar_color,
    createdAt: user.created_at,
  };
}

export async function getOrganizationProfile(orgId) {
  const org = await db.prepare("SELECT * FROM organizations WHERE id = ?").get(orgId);
  if (!org) return null;
  const teamRows = await db
    .prepare(
      "SELECT id, name, email, title, certified, org_admin, avatar_color FROM users WHERE role = 'professional' AND organization_id = ? ORDER BY org_admin DESC, name",
    )
    .all(orgId);
  const team = teamRows.map((member) => ({
      id: member.id,
      name: member.name,
      email: member.email,
      title: member.title,
      certified: Boolean(member.certified),
      orgAdmin: Boolean(member.org_admin),
      avatarColor: member.avatar_color,
    }));
  const [trees, openReports, confirmed, completedInspections] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS count FROM trees WHERE organization_id = ?").get(orgId),
    db
      .prepare(
        "SELECT COUNT(*) AS count FROM reports WHERE org_id = ? AND status NOT IN ('action_taken','resolved')",
      )
      .get(orgId),
    db
      .prepare("SELECT COUNT(*) AS count FROM trees WHERE organization_id = ? AND confirmed_eab = 1")
      .get(orgId),
    db
      .prepare("SELECT COUNT(*) AS count FROM inspections WHERE org_id = ? AND status = 'completed'")
      .get(orgId),
  ]);
  const stats = {
    trees: trees.count,
    openReports: openReports.count,
    confirmed: confirmed.count,
    completedInspections: completedInspections.count,
  };
  return {
    id: org.id,
    name: org.name,
    kind: org.kind,
    serviceArea: org.service_area,
    centerLat: org.center_lat,
    centerLng: org.center_lng,
    radiusKm: org.radius_km,
    contactEmail: org.contact_email,
    phone: org.phone,
    website: org.website,
    reportsEnabled: Boolean(org.reports_enabled),
    accessCodeHint: org.access_code ? `••••${org.access_code.slice(-4)}` : null,
    team,
    stats,
    createdAt: org.created_at,
  };
}

export function reportStatusList() {
  return Object.entries(REPORT_STATUSES).map(([key, value]) => ({ key, ...value }));
}

export function isReviewedStatus(status) {
  return REVIEWED_STATUSES.has(status);
}
