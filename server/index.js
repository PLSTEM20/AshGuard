import "dotenv/config";
import express from "express";
import multer from "multer";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  db,
  nowIso,
  UPLOAD_DIR,
  ROOT_DIR,
  runInTransaction,
} from "./db.js";
import { seedDatabase } from "./seed.js";
import {
  attachUser,
  sanitizeUser,
  hashPassword,
  verifyPassword,
  createSession,
  setSessionCookie,
  clearSessionCookie,
  destroySession,
  requireAuth,
  requireProfessional,
  requireCertifiedProfessional,
  requireOrgAdmin,
  createRateLimiter,
} from "./auth.js";
import { analyzeTreePhoto, aiMode } from "./ai.js";
import {
  REPORT_STATUSES,
  TREE_STATUSES,
  PRIORITIES,
  POINT_RULES,
  serializeTreeRow,
  getTreeRowsForUser,
  getTreeDetail,
  getReportBase,
  serializeReport,
  canViewReport,
  parseJson,
  routeToOrganization,
  nextTreeCode,
  nextTicket,
  notify,
  notifyOrganization,
  notifyFollowers,
  awardPoints,
  addMissionProgress,
  checkAndAwardBadges,
  getStreak,
  getMissionsForUser,
  getBadgesForUser,
  getChallengeProgress,
  getLeaderboards,
  getOrganizationProfile,
  reportStatusList,
  deriveMonitoringStatus,
  isReviewedStatus,
  distanceKm,
  sanitizeAdminUser,
} from "./domain.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8787);
const app = express();
const distDir = path.join(ROOT_DIR, "dist");

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
seedDatabase();

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function text(value, max = 5000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function requireText(value, label, { min = 1, max = 5000 } = {}) {
  const clean = text(value, max);
  if (clean.length < min) throw new HttpError(400, `${label} is required.`);
  return clean;
}
function requireEmail(value) {
  const email = text(value, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, "Enter a valid email address.");
  }
  return email;
}
function requirePassword(value) {
  const password = typeof value === "string" ? value : "";
  if (password.length < 8) throw new HttpError(400, "Use a password with at least 8 characters.");
  if (password.length > 200) throw new HttpError(400, "Password is too long.");
  return password;
}
function requireNumber(value, label, { min = -Infinity, max = Infinity } = {}) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new HttpError(400, `${label} is invalid.`);
  }
  return number;
}
function requireCoordinates(lat, lng) {
  return {
    lat: requireNumber(lat, "Latitude", { min: -90, max: 90 }),
    lng: requireNumber(lng, "Longitude", { min: -180, max: 180 }),
  };
}
function bool(value) {
  return value === true || value === 1 || value === "true" || value === "1";
}
function avatarColor() {
  const colors = ["#2a6442", "#4b7ea1", "#8a6f47", "#7a5f8a", "#8a9a45", "#5e7a8a"];
  return colors[Math.floor(Math.random() * colors.length)];
}
function photoOwnedBy(userId, url) {
  if (!url) return null;
  const clean = text(url, 500);
  if (!clean.startsWith("/uploads/")) throw new HttpError(400, "Invalid photo reference.");
  const row = db.prepare("SELECT * FROM uploads WHERE url = ? AND user_id = ?").get(clean, userId);
  if (!row) throw new HttpError(403, "That photo does not belong to your account.");
  return clean;
}
function getOwnedAnalysis(userId, analysisId) {
  if (!analysisId) return null;
  const row = db
    .prepare("SELECT * FROM analyses WHERE id = ? AND user_id = ?")
    .get(text(analysisId, 100), userId);
  if (!row) throw new HttpError(403, "That analysis does not belong to your account.");
  return {
    ...row,
    result: parseJson(row.result_json, {}),
  };
}
function isOrgProfessional(user, orgId) {
  return (
    user?.role === "professional" &&
    Boolean(orgId) &&
    Number(user.organization_id) === Number(orgId)
  );
}
function getTreeRow(treeId) {
  return db
    .prepare(
      `SELECT t.*, u.name AS owner_name, u.avatar_color AS owner_color, o.name AS organization_name
       FROM trees t
       LEFT JOIN users u ON u.id = t.registered_by
       LEFT JOIN organizations o ON o.id = t.organization_id
       WHERE t.id = ?`,
    )
    .get(treeId);
}
function canAccessTree(tree, user) {
  if (!tree) return false;
  if (tree.privacy === "public") return true;
  if (tree.registered_by === user?.id) return true;
  return isOrgProfessional(user, tree.organization_id);
}
function treeRank(status) {
  return { clear: 0, monitor: 1, warning: 2, inspection: 3 }[status] ?? 0;
}
function bumpTreeStatus(treeId, nextStatus, { reviewStatus } = {}) {
  const tree = db.prepare("SELECT * FROM trees WHERE id = ?").get(treeId);
  if (!tree) return;
  const finalStatus =
    tree.confirmed_eab && treeRank(nextStatus) < 3 ? "inspection" : nextStatus;
  const fields = [];
  const values = [];
  if (finalStatus) {
    fields.push("monitoring_status = ?");
    values.push(finalStatus);
  }
  if (reviewStatus) {
    fields.push("review_status = ?");
    values.push(reviewStatus);
  }
  fields.push("updated_at = ?");
  values.push(nowIso());
  values.push(treeId);
  db.prepare(`UPDATE trees SET ${fields.join(", ")} WHERE id = ?`).run(...values);
}
function applyStatusToTree(report, status, professional) {
  const tree = db.prepare("SELECT * FROM trees WHERE id = ?").get(report.tree_id);
  if (!tree) return;
  const now = nowIso();
  let monitoringStatus = tree.monitoring_status;
  let reviewStatus = tree.review_status;
  let confirmed = tree.confirmed_eab;
  if (status === "pending_review" || status === "new_report") {
    reviewStatus = "awaiting_review";
    if (treeRank(monitoringStatus) < 2) monitoringStatus = "warning";
  }
  if (status === "inspection_needed") {
    reviewStatus = "inspection_needed";
    monitoringStatus = "inspection";
  }
  if (status === "under_investigation") {
    reviewStatus = "under_investigation";
    monitoringStatus = "inspection";
  }
  if (status === "confirmed_eab") {
    reviewStatus = "confirmed";
    monitoringStatus = "inspection";
    confirmed = 1;
  }
  if (status === "action_taken") {
    reviewStatus = "action_taken";
    if (!confirmed) monitoringStatus = "monitor";
    else monitoringStatus = "inspection";
  }
  if (status === "resolved") {
    reviewStatus = "resolved";
    if (!confirmed) monitoringStatus = "monitor";
    else monitoringStatus = "inspection";
  }
  db.prepare(
    `UPDATE trees SET monitoring_status = ?, review_status = ?, confirmed_eab = ?,
     updated_at = ? WHERE id = ?`,
  ).run(monitoringStatus, reviewStatus, confirmed ? 1 : 0, now, tree.id);
}
function ensureReviewAward(reportId, professional) {
  const report = db.prepare("SELECT * FROM reports WHERE id = ?").get(reportId);
  if (!report || report.verified_awarded || !isReviewedStatus(report.status)) return false;
  db.prepare("UPDATE reports SET verified_awarded = 1 WHERE id = ?").run(report.id);
  awardPoints(
    report.user_id,
    "report_reviewed",
    `Professional review completed · ${report.ticket}`,
    25,
    "report",
    report.id,
  );
  addMissionProgress(report.user_id, "reviewed_report", 1);
  checkAndAwardBadges(report.user_id);
  notify(
    report.user_id,
    "reports",
    "points",
    "Professional review complete · +25 points",
    `${professional.name} reviewed report ${report.ticket}. Verified reports earn trust points; reports are never rewarded for an unverified infestation claim.`,
    `/trees/${report.tree_id}?report=${report.id}`,
  );
  return true;
}
function statusUpdateMessage(status, professionalName) {
  const messages = {
    new_report: "Report returned to the new report queue.",
    pending_review: `${professionalName} is reviewing this report.`,
    inspection_needed: `${professionalName} reviewed this report and requested an inspection.`,
    under_investigation: `${professionalName} started an investigation.`,
    confirmed_eab: `${professionalName}, a certified professional, confirmed emerald ash borer on this tree.`,
    action_taken: `${professionalName} recorded an action taken for this tree.`,
    resolved: `${professionalName} resolved this report. The tree will remain under monitoring.`,
  };
  return messages[status] || `Status updated to ${REPORT_STATUSES[status]?.label || status}.`;
}
function notifyReportStatus(report, status, professionalName) {
  const label = REPORT_STATUSES[status]?.label || status;
  notify(
    report.user_id,
    "reports",
    status === "confirmed_eab" ? "confirmed" : "status",
    `Report ${report.ticket} · ${label}`,
    `${professionalName} updated your report. Open the tree to read the public findings.`,
    `/trees/${report.tree_id}?report=${report.id}`,
  );
  notifyFollowers(
    report.tree_id,
    report.user_id,
    "status",
    `New professional update on ${report.tree_code}`,
    `${label} · ${professionalName}. Open the tree profile to read the update.`,
    `/trees/${report.tree_id}?report=${report.id}`,
  );
}
function addReportUpdate(reportId, data) {
  const result = db
    .prepare(
      `INSERT INTO report_updates
        (report_id, author_id, author_name, author_role, kind, message, old_status, new_status, is_public, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      reportId,
      data.authorId ?? null,
      data.authorName ?? "AshGuard routing",
      data.authorRole ?? "system",
      data.kind ?? "status",
      data.message,
      data.oldStatus ?? null,
      data.newStatus ?? null,
      data.isPublic === false ? 0 : 1,
      nowIso(),
    );
  return Number(result.lastInsertRowid);
}
function getProTreeIds(orgId) {
  return db
    .prepare("SELECT id FROM trees WHERE organization_id = ?")
    .all(orgId)
    .map((row) => row.id);
}
function getOrgReportCounts(orgId) {
  const counts = Object.fromEntries(Object.keys(REPORT_STATUSES).map((key) => [key, 0]));
  const rows = db
    .prepare("SELECT status, COUNT(*) AS count FROM reports WHERE org_id = ? GROUP BY status")
    .all(orgId);
  for (const row of rows) counts[row.status] = row.count;
  return counts;
}

// Security and parsing
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(self), geolocation=(self), microphone=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  next();
});
app.use(express.json({ limit: "2mb" }));
app.use(attachUser);

// Local image uploads
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const extension =
      file.mimetype === "image/png" ? ".png" : file.mimetype === "image/webp" ? ".webp" : ".jpg";
    cb(null, `${crypto.randomUUID()}${extension}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 12 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) cb(null, true);
    else cb(new HttpError(400, "Please upload a JPEG, PNG, or WebP photograph."));
  },
});

function verifyImageSignature(filePath) {
  const buffer = Buffer.alloc(12);
  const fd = fs.openSync(filePath, "r");
  fs.readSync(fd, buffer, 0, 12, 0);
  fs.closeSync(fd);
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isWebp =
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";
  return isJpeg || isPng || isWebp;
}

// Protect uploaded images and respect restricted-tree privacy.
app.get("/uploads/:filename", requireAuth, (req, res, next) => {
  try {
    const filename = path.basename(req.params.filename);
    const filePath = path.join(UPLOAD_DIR, filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Photo not found." });
    const url = `/uploads/${filename}`;
    const ownUpload = db
      .prepare("SELECT 1 FROM uploads WHERE url = ? AND user_id = ?")
      .get(url, req.user.id);
    let allowed = Boolean(ownUpload);
    if (!allowed) {
      const refs = db
        .prepare(
          `SELECT t.* FROM observations o JOIN trees t ON t.id = o.tree_id WHERE o.photo_url = ?
           UNION
           SELECT t.* FROM reports r JOIN trees t ON t.id = r.tree_id WHERE r.photo_url = ?`,
        )
        .all(url, url);
      const restricted = refs.filter((tree) => tree.privacy === "restricted");
      const permittedRestricted = restricted.every(
        (tree) =>
          tree.registered_by === req.user.id ||
          isOrgProfessional(req.user, tree.organization_id),
      );
      allowed = refs.some((tree) => tree.privacy === "public") || (restricted.length > 0 && permittedRestricted);
    }
    if (!allowed) return res.status(403).json({ error: "You do not have access to this photo." });
    res.setHeader("Cache-Control", "private, max-age=3600");
    return res.sendFile(filePath);
  } catch (error) {
    next(error);
  }
});

// Runtime configuration (no secrets)
app.get("/api/config", (_req, res) => {
  const orgs = db
    .prepare(
      "SELECT id, name, kind, service_area, reports_enabled FROM organizations ORDER BY reports_enabled DESC, name",
    )
    .all();
  const isLive = aiMode() === "live";
  res.json({
    aiMode: isLive ? "live" : "demo",
    aiStatus: isLive
      ? "Live vision screening is configured. Results remain preliminary."
      : "Demonstration mode: AI results are clearly labeled sample output, not real photo analysis.",
    organizations: orgs.map((org) => ({
      id: org.id,
      name: org.name,
      kind: org.kind,
      serviceArea: org.service_area,
      reportsEnabled: Boolean(org.reports_enabled),
    })),
    treeStatuses: Object.entries(TREE_STATUSES).map(([key, value]) => ({ key, ...value })),
    reportStatuses: reportStatusList(),
    pointRules: POINT_RULES,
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
    serverTime: nowIso(),
  });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "ashguard-api", time: nowIso(), aiMode: aiMode() });
});

// Authentication
const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
const registerLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 12 });

app.post(
  "/api/auth/register",
  registerLimiter,
  ah(async (req, res) => {
    const name = requireText(req.body?.name, "Name", { min: 2, max: 80 });
    const email = requireEmail(req.body?.email);
    const password = requirePassword(req.body?.password);
    const teamCode = text(req.body?.teamCode, 40).toUpperCase();
    let teamId = null;
    if (teamCode) {
      const team = db.prepare("SELECT id FROM teams WHERE code = ?").get(teamCode);
      if (!team) throw new HttpError(400, "That team code was not found. You can leave it blank.");
      teamId = team.id;
    }
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) throw new HttpError(409, "An account with that email already exists.");
    const result = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, team_id, points, bio, city, avatar_color, created_at)
         VALUES (?, ?, ?, 'community', ?, 0, '', ?, ?, ?)`,
      )
      .run(
        name,
        email,
        hashPassword(password),
        teamId,
        text(req.body?.city, 80),
        avatarColor(),
        nowIso(),
      );
    const userId = Number(result.lastInsertRowid);
    notify(
      userId,
      "community",
      "welcome",
      "Welcome to AshGuard",
      "Start with a tree nearby: take a clear photo of the trunk, bark, and canopy. Your observations become part of a shared early-warning record.",
      "/home",
    );
    const token = createSession(userId);
    setSessionCookie(res, token);
    const user = db
      .prepare(
        `SELECT u.*, t.name AS team_name, t.school AS team_school
         FROM users u LEFT JOIN teams t ON t.id = u.team_id WHERE u.id = ?`,
      )
      .get(userId);
    res.status(201).json({ user: sanitizeUser(user), redirect: "/home" });
  }),
);

app.post(
  "/api/auth/register-professional",
  registerLimiter,
  ah(async (req, res) => {
    const name = requireText(req.body?.name, "Name", { min: 2, max: 80 });
    const email = requireEmail(req.body?.email);
    const password = requirePassword(req.body?.password);
    const organizationId = requireNumber(req.body?.organizationId, "Organization", { min: 1 });
    const accessCode = text(req.body?.accessCode, 100);
    const org = db.prepare("SELECT * FROM organizations WHERE id = ?").get(organizationId);
    if (!org) throw new HttpError(404, "That organization was not found.");
    if (!org.reports_enabled) {
      throw new HttpError(
        403,
        "This organization is not currently accepting reports or new professional accounts.",
      );
    }
    if (!accessCode || accessCode !== org.access_code) {
      throw new HttpError(
        403,
        "The organization access code is invalid. Professional accounts require an approved invite code.",
      );
    }
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) throw new HttpError(409, "An account with that email already exists.");
    const existingPros = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'professional' AND organization_id = ?")
      .get(organizationId).count;
    const result = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, organization_id, org_admin, certified, points, bio, city, avatar_color, title, created_at)
         VALUES (?, ?, ?, 'professional', ?, ?, 1, 0, '', '', ?, ?, ?)`,
      )
      .run(
        name,
        email,
        hashPassword(password),
        organizationId,
        existingPros === 0 ? 1 : 0,
        text(req.body?.city, 80),
        avatarColor(),
        text(req.body?.title, 120) || "Professional reviewer",
        nowIso(),
      );
    const userId = Number(result.lastInsertRowid);
    notify(
      userId,
      "reports",
      "welcome",
      `Professional access approved · ${org.name}`,
      "Your account can review reports, record inspections, and update tree records for your organization. EAB confirmation requires a certified professional.",
      "/pro",
    );
    const token = createSession(userId);
    setSessionCookie(res, token);
    const user = db
      .prepare(
        `SELECT u.*, o.name AS organization_name, o.kind AS organization_kind
         FROM users u LEFT JOIN organizations o ON o.id = u.organization_id WHERE u.id = ?`,
      )
      .get(userId);
    res.status(201).json({ user: sanitizeUser(user), redirect: "/pro" });
  }),
);

app.post(
  "/api/auth/login",
  loginLimiter,
  ah(async (req, res) => {
    const email = requireEmail(req.body?.email);
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const user = db
      .prepare(
        `SELECT u.*, o.name AS organization_name, o.kind AS organization_kind,
                t.name AS team_name, t.school AS team_school
         FROM users u
         LEFT JOIN organizations o ON o.id = u.organization_id
         LEFT JOIN teams t ON t.id = u.team_id
         WHERE u.email = ?`,
      )
      .get(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new HttpError(401, "Email or password is incorrect.");
    }
    const token = createSession(user.id);
    setSessionCookie(res, token);
    const unread = db
      .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read = 0")
      .get(user.id).count;
    res.json({
      user: sanitizeUser(user),
      unreadCount: unread,
      redirect: user.role === "professional" ? "/pro" : "/home",
    });
  }),
);

app.post("/api/auth/logout", (req, res) => {
  destroySession(req);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get("/api/auth/me", (req, res) => {
  if (!req.user) return res.json({ user: null });
  const unread = db
    .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read = 0")
    .get(req.user.id).count;
  res.json({ user: sanitizeUser(req.user), unreadCount: unread });
});

app.patch(
  "/api/auth/profile",
  requireAuth,
  ah(async (req, res) => {
    const name = requireText(req.body?.name ?? req.user.name, "Name", { min: 2, max: 80 });
    const bio = text(req.body?.bio, 600);
    const city = text(req.body?.city, 100);
    let teamId = req.user.team_id;
    if (typeof req.body?.teamCode === "string" && req.user.role === "community") {
      const code = text(req.body.teamCode, 40).toUpperCase();
      if (code) {
        const team = db.prepare("SELECT id FROM teams WHERE code = ?").get(code);
        if (!team) throw new HttpError(400, "That team code was not found.");
        teamId = team.id;
      }
    }
    db.prepare(
      `UPDATE users SET name = ?, bio = ?, city = ?, team_id = ?,
       notify_reports = ?, notify_missions = ?, notify_community = ? WHERE id = ?`,
    ).run(
      name,
      bio,
      city,
      teamId,
      bool(req.body?.notifyReports ?? req.user.notify_reports) ? 1 : 0,
      bool(req.body?.notifyMissions ?? req.user.notify_missions) ? 1 : 0,
      bool(req.body?.notifyCommunity ?? req.user.notify_community) ? 1 : 0,
      req.user.id,
    );
    const fresh = db
      .prepare(
        `SELECT u.*, o.name AS organization_name, o.kind AS organization_kind,
                t.name AS team_name, t.school AS team_school
         FROM users u LEFT JOIN organizations o ON o.id = u.organization_id
         LEFT JOIN teams t ON t.id = u.team_id WHERE u.id = ?`,
      )
      .get(req.user.id);
    res.json({ user: sanitizeUser(fresh) });
  }),
);

app.post(
  "/api/auth/password",
  requireAuth,
  ah(async (req, res) => {
    const current = typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
    const next = requirePassword(req.body?.newPassword);
    const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(req.user.id);
    if (!verifyPassword(current, row.password_hash)) {
      throw new HttpError(400, "Your current password is incorrect.");
    }
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
      hashPassword(next),
      req.user.id,
    );
    if (req.sessionTokenHash) {
      db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").run(
        req.user.id,
        req.sessionTokenHash,
      );
    }
    res.json({ ok: true, message: "Password updated. Other sessions were signed out." });
  }),
);

// Trees
app.get(
  "/api/trees",
  requireAuth,
  ah(async (req, res) => {
    let trees = getTreeRowsForUser(req.user);
    if (req.user.role === "professional") {
      // Professionals see public trees plus restricted trees routed to their organization.
      trees = trees.filter(
        (tree) =>
          !tree.approximateLocation ||
          isOrgProfessional(req.user, tree.organizationId ?? undefined),
      );
    }
    const stats = {
      total: trees.length,
      clear: trees.filter((tree) => tree.monitoringStatus === "clear").length,
      monitor: trees.filter((tree) => tree.monitoringStatus === "monitor").length,
      warning: trees.filter((tree) => tree.monitoringStatus === "warning").length,
      inspection: trees.filter((tree) => tree.monitoringStatus === "inspection").length,
      confirmed: trees.filter((tree) => tree.confirmedEab).length,
    };
    res.json({ trees, stats });
  }),
);

app.get(
  "/api/trees/:id",
  requireAuth,
  ah(async (req, res) => {
    const tree = db.prepare("SELECT * FROM trees WHERE id = ?").get(Number(req.params.id));
    if (!tree) throw new HttpError(404, "Tree not found.");
    if (tree.privacy === "restricted" && !canAccessTree(tree, req.user)) {
      // Approximate profile is still useful, but only show it if it exists publicly.
      if (req.user.role !== "community") throw new HttpError(403, "You do not have access to this tree.");
    }
    const detail = getTreeDetail(tree.id, req.user);
    res.json(detail);
  }),
);

app.post(
  "/api/trees",
  requireAuth,
  ah(async (req, res) => {
    const species = requireText(req.body?.species, "Species", { max: 120 });
    const commonName = text(req.body?.commonName, 80) || "Ash";
    const { lat, lng } = requireCoordinates(req.body?.lat, req.body?.lng);
    const locationLabel = requireText(req.body?.locationLabel, "Location description", {
      max: 180,
    });
    const privacy = req.body?.privacy === "public" && bool(req.body?.landAccess) ? "public" : "restricted";
    const analysis = getOwnedAnalysis(req.user.id, req.body?.analysisId);
    const directPhoto = req.body?.photoUrl ? photoOwnedBy(req.user.id, req.body.photoUrl) : null;
    const photoUrl = analysis?.photo_url || directPhoto || null;
    const notes = text(req.body?.notes, 2000);
    const aiResult = analysis?.result || null;
    const riskScore = aiResult?.riskScore ?? null;
    const derivedStatus = aiResult
      ? deriveMonitoringStatus(
          aiResult.riskScore,
          aiResult.signs,
          bool(req.body?.requestInspection),
        )
      : "clear";
    const routed = routeToOrganization(lat, lng);
    const orgId = routed?.org?.id ?? null;
    const code = nextTreeCode();
    const now = nowIso();
    const result = db
      .prepare(
        `INSERT INTO trees
          (code, species, common_name, lat, lng, location_label, privacy, land_access, registered_by, organization_id,
           monitoring_status, review_status, confirmed_eab, risk_score, last_analysis_json, photo_url, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'none', 0, ?, ?, ?, ?, ?)`,
      )
      .run(
        code,
        species,
        commonName,
        lat,
        lng,
        locationLabel,
        privacy,
        bool(req.body?.landAccess) ? 1 : 0,
        req.user.id,
        orgId,
        derivedStatus,
        riskScore,
        aiResult ? JSON.stringify(aiResult) : null,
        photoUrl,
        now,
        now,
      );
    const treeId = Number(result.lastInsertRowid);
    let observationId = null;
    if (photoUrl || notes || aiResult) {
      const obs = db
        .prepare(
          `INSERT INTO observations
            (tree_id, user_id, photo_url, notes, ai_json, ai_mode, risk_score, signs_json, type, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'community_observation', ?)`,
        )
        .run(
          treeId,
          req.user.id,
          photoUrl,
          notes,
          aiResult ? JSON.stringify(aiResult) : null,
          aiResult?.mode ?? null,
          riskScore,
          aiResult ? JSON.stringify(aiResult.signs || []) : "[]",
          now,
        );
      observationId = Number(obs.lastInsertRowid);
    }
    const pointsAwarded = [];
    awardPoints(
      req.user.id,
      "tree_registration",
      `Registered ${code}`,
      20,
      "tree",
      treeId,
    );
    pointsAwarded.push({ label: `Tree registration · ${code}`, points: 20 });
    if (photoUrl) {
      awardPoints(
        req.user.id,
        "photo_observation",
        "Useful tree photograph",
        15,
        "tree",
        treeId,
      );
      pointsAwarded.push({ label: "Useful tree photograph", points: 15 });
    }
    const missionsCompleted = addMissionProgress(req.user.id, "register_tree", 1);
    if (photoUrl) {
      const more = addMissionProgress(req.user.id, "observation", 1);
      missionsCompleted.push(...more);
    }
    const newBadges = checkAndAwardBadges(req.user.id);
    const detail = getTreeDetail(treeId, req.user);
    res.status(201).json({
      tree: detail.tree,
      observationId,
      pointsAwarded,
      missionsCompleted,
      newBadges,
      routedOrganization: routed ? { id: routed.org.id, name: routed.org.name } : null,
      deliveryAvailable: Boolean(routed),
    });
  }),
);

app.post(
  "/api/trees/:id/observations",
  requireAuth,
  ah(async (req, res) => {
    const tree = db.prepare("SELECT * FROM trees WHERE id = ?").get(Number(req.params.id));
    if (!tree) throw new HttpError(404, "Tree not found.");
    if (!canAccessTree(tree, req.user)) throw new HttpError(403, "You do not have access to this tree.");
    const analysis = getOwnedAnalysis(req.user.id, req.body?.analysisId);
    const directPhoto = req.body?.photoUrl ? photoOwnedBy(req.user.id, req.body.photoUrl) : null;
    const photoUrl = analysis?.photo_url || directPhoto || null;
    const notes = text(req.body?.notes, 2000);
    if (!photoUrl && !notes) throw new HttpError(400, "Add a photograph or field note.");
    const aiResult = analysis?.result || null;
    const riskScore = aiResult?.riskScore ?? null;
    const now = nowIso();
    const obs = db
      .prepare(
        `INSERT INTO observations
          (tree_id, user_id, photo_url, notes, ai_json, ai_mode, risk_score, signs_json, type, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'community_observation', ?)`,
      )
      .run(
        tree.id,
        req.user.id,
        photoUrl,
        notes,
        aiResult ? JSON.stringify(aiResult) : null,
        aiResult?.mode ?? null,
        riskScore,
        aiResult ? JSON.stringify(aiResult.signs || []) : "[]",
        now,
      );
    const observationId = Number(obs.lastInsertRowid);
    if (aiResult) {
      const derived = deriveMonitoringStatus(riskScore, aiResult.signs, false);
      const nextRank = Math.max(treeRank(tree.monitoring_status), treeRank(derived));
      const nextStatus = Object.entries({ clear: 0, monitor: 1, warning: 2, inspection: 3 }).find(
        ([, rank]) => rank === nextRank,
      )[0];
      db.prepare(
        `UPDATE trees SET risk_score = ?, last_analysis_json = ?, photo_url = ?, monitoring_status = ?,
         updated_at = ? WHERE id = ?`,
      ).run(riskScore, JSON.stringify(aiResult), photoUrl, nextStatus, now, tree.id);
    } else {
      db.prepare("UPDATE trees SET updated_at = ? WHERE id = ?").run(now, tree.id);
    }

    const pointsAwarded = [];
    const today = new Date().toISOString().slice(0, 10);
    if (photoUrl) {
      const alreadyPhoto = db
        .prepare(
          `SELECT 1 FROM points_ledger WHERE user_id = ? AND action = 'photo_observation'
           AND ref_id = ? AND date(created_at) = ?`,
        )
        .get(req.user.id, String(tree.id), today);
      if (!alreadyPhoto) {
        awardPoints(
          req.user.id,
          "photo_observation",
          `Useful photograph · ${tree.code}`,
          15,
          "tree",
          tree.id,
        );
        pointsAwarded.push({ label: "Useful photograph", points: 15 });
        const priorObservation = db
          .prepare(
            `SELECT 1 FROM observations WHERE tree_id = ? AND user_id = ? AND date(created_at) < ? LIMIT 1`,
          )
          .get(tree.id, req.user.id, today);
        const alreadyRevisit = db
          .prepare(
            `SELECT 1 FROM points_ledger WHERE user_id = ? AND action = 'tree_revisit'
             AND ref_id = ? AND date(created_at) = ?`,
          )
          .get(req.user.id, String(tree.id), today);
        if (priorObservation && !alreadyRevisit) {
          awardPoints(
            req.user.id,
            "tree_revisit",
            `Revisit · ${tree.code}`,
            20,
            "tree",
            tree.id,
          );
          pointsAwarded.push({ label: "Tree revisit", points: 20 });
          addMissionProgress(req.user.id, "revisit_tree", 1);
        }
        addMissionProgress(req.user.id, "observation", 1);
      }
    }
    const newBadges = checkAndAwardBadges(req.user.id);
    const detail = getTreeDetail(tree.id, req.user);
    res.status(201).json({
      observation: detail.observations.find((item) => item.id === observationId),
      tree: detail.tree,
      pointsAwarded,
      newBadges,
    });
  }),
);

app.post(
  "/api/trees/:id/follow",
  requireAuth,
  ah(async (req, res) => {
    const tree = db.prepare("SELECT * FROM trees WHERE id = ?").get(Number(req.params.id));
    if (!tree) throw new HttpError(404, "Tree not found.");
    if (!canAccessTree(tree, req.user)) throw new HttpError(403, "You do not have access to this tree.");
    const existing = db
      .prepare("SELECT 1 FROM tree_follows WHERE user_id = ? AND tree_id = ?")
      .get(req.user.id, tree.id);
    if (existing) {
      db.prepare("DELETE FROM tree_follows WHERE user_id = ? AND tree_id = ?").run(
        req.user.id,
        tree.id,
      );
    } else {
      db.prepare("INSERT INTO tree_follows (user_id, tree_id, created_at) VALUES (?, ?, ?)").run(
        req.user.id,
        tree.id,
        nowIso(),
      );
    }
    const count = db
      .prepare("SELECT COUNT(*) AS count FROM tree_follows WHERE tree_id = ?")
      .get(tree.id).count;
    res.json({ followed: !existing, followers: count });
  }),
);

app.get(
  "/api/my/trees",
  requireAuth,
  ah(async (req, res) => {
    const all = getTreeRowsForUser(req.user);
    const registered = all.filter((tree) => tree.isOwner);
    const following = all.filter((tree) => tree.followed && !tree.isOwner);
    const reportRows = db
      .prepare("SELECT id FROM reports WHERE user_id = ? ORDER BY created_at DESC")
      .all(req.user.id);
    const reports = reportRows
      .map((row) => serializeReport(getReportBase(row.id), req.user, { includeUpdates: true }))
      .filter(Boolean);
    const observations = db
      .prepare("SELECT COUNT(*) AS count FROM observations WHERE user_id = ?")
      .get(req.user.id).count;
    res.json({
      registered,
      following,
      reports,
      stats: {
        registered: registered.length,
        following: following.length,
        openReports: reports.filter(
          (report) => !["resolved", "action_taken"].includes(report.status),
        ).length,
        observations,
      },
    });
  }),
);

// AI analysis
const aiWindows = new Map();
function aiRateLimit(req, res, next) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const values = (aiWindows.get(req.user.id) || []).filter((time) => now - time < windowMs);
  if (values.length >= 15) {
    return res.status(429).json({ error: "Too many analyses. Please wait a few minutes and try again." });
  }
  values.push(now);
  aiWindows.set(req.user.id, values);
  return next();
}

app.post(
  "/api/ai/analyze",
  requireAuth,
  aiRateLimit,
  ah(async (req, res) => {
    const photoUrl = photoOwnedBy(req.user.id, req.body?.photoUrl);
    if (!photoUrl) throw new HttpError(400, "A photo is required for screening.");
    const notes = text(req.body?.notes, 1200);
    const analysisId = crypto.randomUUID();
    const relative = photoUrl.replace(/^\/uploads\//, "");
    const filePath = path.join(UPLOAD_DIR, relative);
    if (!fs.existsSync(filePath)) throw new HttpError(404, "The uploaded photo could not be found.");
    const analysis = await analyzeTreePhoto({ photoUrl, notes, analysisId });
    db.prepare(
      `INSERT INTO analyses (id, user_id, photo_url, result_json, mode, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      analysisId,
      req.user.id,
      photoUrl,
      JSON.stringify(analysis),
      analysis.mode,
      notes,
      nowIso(),
    );
    res.json({ ...analysis, analysisId, photoUrl });
  }),
);

// Reports — community submission and visibility
app.post(
  "/api/reports",
  requireAuth,
  ah(async (req, res) => {
    if (req.user.role !== "community") {
      throw new HttpError(403, "Community reports are submitted from a community account.");
    }
    const tree = db.prepare("SELECT * FROM trees WHERE id = ?").get(Number(req.body?.treeId));
    if (!tree) throw new HttpError(404, "Tree not found.");
    if (!canAccessTree(tree, req.user)) throw new HttpError(403, "You do not have access to this tree.");
    const duplicate = db
      .prepare(
        `SELECT ticket FROM reports WHERE tree_id = ? AND user_id = ?
         AND status NOT IN ('resolved','action_taken') ORDER BY created_at DESC LIMIT 1`,
      )
      .get(tree.id, req.user.id);
    if (duplicate) {
      throw new HttpError(
        409,
        `You already have an open report for this tree (${duplicate.ticket}). Add a new observation instead, or wait for the professional update.`,
      );
    }
    let observation = null;
    if (req.body?.observationId) {
      observation = db
        .prepare("SELECT * FROM observations WHERE id = ? AND tree_id = ?")
        .get(Number(req.body.observationId), tree.id);
      if (!observation) throw new HttpError(400, "That observation does not belong to this tree.");
      const canSeeObservation =
        tree.privacy === "public" ||
        observation.user_id === req.user.id ||
        isOrgProfessional(req.user, tree.organization_id);
      if (!canSeeObservation) throw new HttpError(403, "You do not have access to that observation.");
    } else {
      observation = db
        .prepare("SELECT * FROM observations WHERE tree_id = ? ORDER BY created_at DESC LIMIT 1")
        .get(tree.id);
    }
    const analysis = getOwnedAnalysis(req.user.id, req.body?.analysisId);
    const ai = analysis?.result || parseJson(observation?.ai_json, null);
    const photoUrl = analysis?.photo_url || observation?.photo_url || null;
    const description = requireText(req.body?.description, "Report description", {
      min: 10,
      max: 2500,
    });
    const requestedInspection = bool(req.body?.requestInspection);
    const title =
      text(req.body?.title, 160) ||
      `Possible ash concern · ${tree.code}`;
    const risk = Number(ai?.riskScore) || null;
    let org = db
      .prepare("SELECT * FROM organizations WHERE id = ? AND reports_enabled = 1")
      .get(tree.organization_id);
    let routed = null;
    if (!org) {
      routed = routeToOrganization(tree.lat, tree.lng);
      org = routed?.org || null;
    } else {
      routed = { org, distance: 0 };
    }
    const deliveryStatus = org ? "delivered" : "undelivered";
    let priority = "normal";
    if (risk >= 9 || (requestedInspection && risk >= 8)) priority = "urgent";
    else if (risk >= 6 || requestedInspection) priority = "high";
    else if (risk >= 4) priority = "normal";
    else priority = "low";
    const now = nowIso();
    const ticket = nextTicket();
    const result = db
      .prepare(
        `INSERT INTO reports
          (ticket, tree_id, user_id, observation_id, org_id, status, priority, delivery_status, title, description,
           ai_json, photo_url, lat, lng, requested_inspection, verified_awarded, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'new_report', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      )
      .run(
        ticket,
        tree.id,
        req.user.id,
        observation?.id ?? null,
        org?.id ?? null,
        priority,
        deliveryStatus,
        title,
        description,
        ai ? JSON.stringify(ai) : null,
        photoUrl,
        tree.lat,
        tree.lng,
        requestedInspection ? 1 : 0,
        now,
        now,
      );
    const reportId = Number(result.lastInsertRowid);
    const reviewStatus = org ? "awaiting_review" : "none";
    let monitoringStatus = tree.monitoring_status;
    if (requestedInspection || risk >= 8) monitoringStatus = "inspection";
    else if (risk >= 4 && treeRank(monitoringStatus) < 2) monitoringStatus = "warning";
    db.prepare(
      "UPDATE trees SET review_status = ?, monitoring_status = ?, organization_id = COALESCE(?, organization_id), updated_at = ? WHERE id = ?",
    ).run(reviewStatus, monitoringStatus, org?.id ?? null, now, tree.id);
    if (org) {
      addReportUpdate(reportId, {
        authorName: "AshGuard routing",
        message: `Report received and routed to ${org.name}. The organization covers this tree's location and is accepting reports.`,
        newStatus: "new_report",
      });
      addReportUpdate(reportId, {
        authorName: "AshGuard routing",
        message: `Photographs, location, and the ${ai?.mode === "live" ? "live AI screening" : "labeled demonstration screening"} were attached for professional review.`,
        oldStatus: "new_report",
        newStatus: "new_report",
      });
      notify(
        req.user.id,
        "reports",
        "received",
        `Report ${ticket} delivered to ${org.name}`,
        "The report is now in the professional queue. You will receive an update when a professional reviews it.",
        `/trees/${tree.id}?report=${reportId}`,
      );
      notifyOrganization(
        org.id,
        "reports",
        priority === "urgent" ? "urgent" : "new",
        `${priority === "urgent" ? "Urgent" : "New"} report · ${ticket}`,
        `${title} · ${tree.code} at ${tree.location_label}. Priority: ${priority}.`,
        `/pro/reports/${reportId}`,
      );
    } else {
      addReportUpdate(reportId, {
        authorName: "AshGuard routing",
        message:
          "Report saved to the community record. No participating professional organization currently covers this location, so it has not been delivered for professional review.",
        newStatus: "new_report",
      });
      notify(
        req.user.id,
        "reports",
        "warning",
        `Report ${ticket} saved — not yet delivered`,
        "No participating professional organization currently covers this tree's location. Your report and photos are saved. The tree remains visible on the community map, but cannot claim professional review.",
        `/trees/${tree.id}?report=${reportId}`,
      );
    }
    checkAndAwardBadges(req.user.id);
    const report = serializeReport(getReportBase(reportId), req.user, {
      includeUpdates: true,
      includeInspection: false,
    });
    res.status(201).json({
      report,
      delivery: {
        delivered: Boolean(org),
        organizationName: org?.name ?? null,
        message: org
          ? `Delivered to ${org.name}.`
          : "Saved, but not delivered — no participating professional organization covers this location.",
      },
    });
  }),
);

app.get(
  "/api/reports/mine",
  requireAuth,
  ah(async (req, res) => {
    const rows = db
      .prepare("SELECT id FROM reports WHERE user_id = ? ORDER BY created_at DESC")
      .all(req.user.id);
    const reports = rows
      .map((row) => serializeReport(getReportBase(row.id), req.user, { includeUpdates: true }))
      .filter(Boolean);
    res.json({ reports });
  }),
);

app.get(
  "/api/reports/:id",
  requireAuth,
  ah(async (req, res) => {
    const report = getReportBase(Number(req.params.id));
    if (!report || !canViewReport(report, req.user)) {
      throw new HttpError(404, "Report not found.");
    }
    res.json({
      report: serializeReport(report, req.user, {
        includeUpdates: true,
        includeInspection: req.user.role === "professional",
      }),
    });
  }),
);

// Dashboard for community members
app.get(
  "/api/dashboard/community",
  requireAuth,
  ah(async (req, res) => {
    const allTrees = getTreeRowsForUser(req.user);
    const myTrees = allTrees.filter((tree) => tree.isOwner || tree.followed);
    const myReportsRows = db
      .prepare("SELECT id FROM reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 3")
      .all(req.user.id);
    const myReports = myReportsRows
      .map((row) => serializeReport(getReportBase(row.id), req.user, { includeUpdates: true }))
      .filter(Boolean);
    const openReports = db
      .prepare(
        "SELECT COUNT(*) AS count FROM reports WHERE user_id = ? AND status NOT IN ('resolved','action_taken')",
      )
      .get(req.user.id).count;
    const verifiedReviews = db
      .prepare(
        "SELECT COUNT(*) AS count FROM reports WHERE user_id = ? AND status IN ('inspection_needed','under_investigation','confirmed_eab','action_taken','resolved')",
      )
      .get(req.user.id).count;
    const observationsThisWeek = db
      .prepare("SELECT COUNT(*) AS count FROM observations WHERE user_id = ? AND created_at >= ?")
      .get(req.user.id, new Date(Date.now() - 7 * 86400000).toISOString()).count;
    const community = {
      trees: db.prepare("SELECT COUNT(*) AS count FROM trees").get().count,
      observations: db.prepare("SELECT COUNT(*) AS count FROM observations").get().count,
      confirmed: db.prepare("SELECT COUNT(*) AS count FROM trees WHERE confirmed_eab = 1").get().count,
      activeReports: db
        .prepare("SELECT COUNT(*) AS count FROM reports WHERE status NOT IN ('resolved','action_taken')")
        .get().count,
      restoration: db
        .prepare(
          "SELECT COALESCE(SUM(CASE WHEN kind = 'native_planting' THEN count ELSE 1 END), 0) AS count FROM restoration_sites",
        )
        .get().count,
    };
    const missions = getMissionsForUser(req.user.id);
    const badges = getBadgesForUser(req.user.id);
    const challenges = db
      .prepare("SELECT * FROM challenges WHERE active = 1 ORDER BY id")
      .all()
      .map((challenge) => getChallengeProgress(challenge, req.user));
    const notifications = db
      .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 4")
      .all(req.user.id)
      .map((row) => ({
        id: row.id,
        category: row.category,
        kind: row.kind,
        title: row.title,
        body: row.body,
        link: row.link,
        read: Boolean(row.read),
        createdAt: row.created_at,
      }));
    const priorityTrees = allTrees
      .filter((tree) => ["warning", "inspection"].includes(tree.monitoringStatus))
      .sort((a, b) => (b.riskScore || 0) - (a.riskScore || 0))
      .slice(0, 5);
    const unread = db
      .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read = 0")
      .get(req.user.id).count;
    res.json({
      user: sanitizeUser(req.user),
      stats: {
        treesMonitored: myTrees.length,
        registered: allTrees.filter((tree) => tree.isOwner).length,
        openReports,
        verifiedReviews,
        observationsThisWeek,
        points: req.user.points,
        streak: getStreak(req.user.id).current,
        badges: badges.filter((badge) => badge.earned).length,
        unread,
      },
      myTrees,
      myReports,
      priorityTrees,
      community,
      missions: missions.filter((mission) => !mission.completed).slice(0, 3),
      badges,
      challenges: challenges.slice(0, 2),
      notifications,
      aiMode: aiMode(),
    });
  }),
);

// Notifications
app.get(
  "/api/notifications",
  requireAuth,
  ah(async (req, res) => {
    const notifications = db
      .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60")
      .all(req.user.id)
      .map((row) => ({
        id: row.id,
        category: row.category,
        kind: row.kind,
        title: row.title,
        body: row.body,
        link: row.link,
        read: Boolean(row.read),
        createdAt: row.created_at,
      }));
    res.json({
      notifications,
      unreadCount: notifications.filter((notification) => !notification.read).length,
    });
  }),
);

app.post(
  "/api/notifications/:id/read",
  requireAuth,
  ah(async (req, res) => {
    db.prepare("UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?").run(
      Number(req.params.id),
      req.user.id,
    );
    const unread = db
      .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read = 0")
      .get(req.user.id).count;
    res.json({ ok: true, unreadCount: unread });
  }),
);

app.post(
  "/api/notifications/read-all",
  requireAuth,
  ah(async (req, res) => {
    db.prepare("UPDATE notifications SET read = 1 WHERE user_id = ?").run(req.user.id);
    res.json({ ok: true, unreadCount: 0 });
  }),
);

// Rewards, missions, streaks
app.get(
  "/api/rewards",
  requireAuth,
  ah(async (req, res) => {
    const streak = getStreak(req.user.id);
    const missions = getMissionsForUser(req.user.id);
    const badges = getBadgesForUser(req.user.id);
    const leaderboards = getLeaderboards();
    const challenges = db
      .prepare("SELECT * FROM challenges WHERE active = 1 ORDER BY id")
      .all()
      .map((challenge) => getChallengeProgress(challenge, req.user));
    const ledger = db
      .prepare("SELECT * FROM points_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 12")
      .all(req.user.id)
      .map((row) => ({
        id: row.id,
        action: row.action,
        label: row.label,
        points: row.points,
        verified: Boolean(row.verified),
        createdAt: row.created_at,
      }));
    const rank =
      db
        .prepare(
          "SELECT COUNT(*) + 1 AS rank FROM users WHERE role = 'community' AND points > ?",
        )
        .get(req.user.points).rank;
    const activeChallenge = challenges[0] || null;
    res.json({
      points: req.user.points,
      rank,
      streak,
      missions,
      badges,
      leaderboards,
      challenges,
      activeChallenge,
      pointRules: POINT_RULES,
      ledger,
      team: req.user.team_id
        ? {
            id: req.user.team_id,
            name: req.user.team_name,
            school: req.user.team_school,
            points: leaderboards.teams.find((team) => team.id === req.user.team_id)?.points ?? 0,
          }
        : null,
    });
  }),
);

// Restoration
app.get(
  "/api/restoration",
  requireAuth,
  ah(async (req, res) => {
    const sites = db
      .prepare(
        `SELECT rs.*, u.name AS creator_name, u.avatar_color AS creator_color,
                (SELECT COUNT(*) FROM restoration_observations ro WHERE ro.site_id = rs.id) AS observations
         FROM restoration_sites rs LEFT JOIN users u ON u.id = rs.created_by
         ORDER BY rs.created_at DESC`,
      )
      .all()
      .map((site) => ({
        id: site.id,
        siteCode: site.site_code,
        kind: site.kind,
        species: site.species,
        count: site.count,
        lat: site.lat,
        lng: site.lng,
        locationLabel: site.location_label,
        photoUrl: site.photo_url,
        notes: site.notes,
        status: site.status,
        plantedOn: site.planted_on,
        createdAt: site.created_at,
        creator: { name: site.creator_name, avatarColor: site.creator_color },
        observations: site.observations,
      }));
    const growth = db
      .prepare(
        `SELECT ro.*, u.name AS user_name, u.avatar_color AS user_color
         FROM restoration_observations ro LEFT JOIN users u ON u.id = ro.user_id
         ORDER BY ro.created_at DESC LIMIT 30`,
      )
      .all()
      .map((row) => ({
        id: row.id,
        siteId: row.site_id,
        user: { name: row.user_name, avatarColor: row.user_color },
        photoUrl: row.photo_url,
        heightCm: row.height_cm,
        health: row.health,
        notes: row.notes,
        createdAt: row.created_at,
      }));
    const eventRows = db
      .prepare(
        `SELECT e.*, o.name AS organization_name,
                (SELECT COUNT(*) FROM event_rsvps r WHERE r.event_id = e.id) AS attendees
         FROM events e LEFT JOIN organizations o ON o.id = e.organization_id
         WHERE e.active = 1 AND e.starts_at >= ? ORDER BY e.starts_at ASC`,
      )
      .all(new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString());
    const myEvents = db
      .prepare("SELECT event_id FROM event_rsvps WHERE user_id = ?")
      .all(req.user.id)
      .map((row) => row.event_id);
    const events = eventRows.map((event) => ({
      id: event.id,
      title: event.title,
      description: event.description,
      lat: event.lat,
      lng: event.lng,
      locationLabel: event.location_label,
      startsAt: event.starts_at,
      durationMinutes: event.duration_minutes,
      capacity: event.capacity,
      points: event.points,
      organizationName: event.organization_name,
      attendees: event.attendees,
      joined: myEvents.includes(event.id),
      spacesLeft: Math.max(0, event.capacity - event.attendees),
    }));
    const summary = {
      nativeTrees: sites
        .filter((site) => site.kind === "native_planting")
        .reduce((sum, site) => sum + site.count, 0),
      plantings: sites.filter((site) => site.kind === "native_planting").length,
      invasives: sites.filter((site) => site.kind !== "native_planting").length,
      restorationObs: growth.length,
      upcomingEvents: events.length,
      joinedEvents: myEvents.length,
      participants: db
        .prepare("SELECT COUNT(*) AS count FROM event_rsvps")
        .get().count,
    };
    res.json({ sites, growth, events, summary, aiMode: aiMode() });
  }),
);

app.post(
  "/api/restoration/reports",
  requireAuth,
  ah(async (req, res) => {
    const kind = text(req.body?.kind, 40);
    if (!["native_planting", "buckthorn", "garlic_mustard"].includes(kind)) {
      throw new HttpError(400, "Choose native planting, buckthorn, or garlic mustard.");
    }
    const species = kind === "native_planting"
      ? requireText(req.body?.species, "Species", { max: 200 })
      : text(req.body?.species, 200) || (kind === "buckthorn" ? "Rhamnus cathartica" : "Alliaria petiolata");
    const count = Math.max(1, Math.min(500, Number(req.body?.count) || 1));
    const { lat, lng } = requireCoordinates(req.body?.lat, req.body?.lng);
    const locationLabel = requireText(req.body?.locationLabel, "Location description", { max: 180 });
    const notes = text(req.body?.notes, 2000);
    const photoUrl = req.body?.photoUrl ? photoOwnedBy(req.user.id, req.body.photoUrl) : null;
    if (!photoUrl) throw new HttpError(400, "Add a photograph of the planting or invasive patch.");
    const plantedOn = req.body?.plantedOn ? text(req.body.plantedOn, 10) : null;
    const now = nowIso();
    const code = `RST-${String(100 + db.prepare("SELECT COUNT(*) AS c FROM restoration_sites").get().c + 1).padStart(3, "0")}`;
    const routed = routeToOrganization(lat, lng);
    const result = db
      .prepare(
        `INSERT INTO restoration_sites
          (site_code, kind, species, count, lat, lng, location_label, photo_url, notes, status, created_by, organization_id, planted_on, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'community_reported', ?, ?, ?, ?)`,
      )
      .run(
        code,
        kind,
        species,
        count,
        lat,
        lng,
        locationLabel,
        photoUrl,
        notes,
        req.user.id,
        routed?.org?.id ?? null,
        plantedOn,
        now,
      );
    const siteId = Number(result.lastInsertRowid);
    const isNative = kind === "native_planting";
    const points = isNative ? 40 : 15;
    awardPoints(
      req.user.id,
      isNative ? "restoration_native" : "restoration_invasive",
      isNative ? `Native planting · ${count} tree${count === 1 ? "" : "s"}` : `Invasive species report · ${kind === "buckthorn" ? "buckthorn" : "garlic mustard"}`,
      points,
      "restoration",
      siteId,
    );
    const missionsCompleted = addMissionProgress(
      req.user.id,
      isNative ? "restoration_planting" : "invasive_report",
      1,
    );
    const newBadges = checkAndAwardBadges(req.user.id);
    notify(
      req.user.id,
      "community",
      "restoration",
      isNative ? "Native planting saved" : "Invasive species report saved",
      isNative
        ? "Your planting is now on the restoration tracker. Add growth checks over time to keep its story current."
        : "Your report is on the restoration map for coordinator review. Thanks for helping protect the understory.",
      "/restoration?tab=" + (isNative ? "plant" : "invasives"),
    );
    res.status(201).json({
      site: { id: siteId, siteCode: code },
      pointsAwarded: points,
      missionsCompleted,
      newBadges,
      routedOrganization: routed?.org?.name ?? null,
      verified: false,
      message:
        "Saved as a community report. Native planting and invasive reports are reviewed by a restoration coordinator before being marked verified.",
    });
  }),
);

app.post(
  "/api/restoration/sites/:id/observations",
  requireAuth,
  ah(async (req, res) => {
    const site = db.prepare("SELECT * FROM restoration_sites WHERE id = ?").get(Number(req.params.id));
    if (!site) throw new HttpError(404, "Restoration site not found.");
    if (site.kind !== "native_planting") {
      throw new HttpError(400, "Growth checks are available for native planting sites.");
    }
    const photoUrl = req.body?.photoUrl ? photoOwnedBy(req.user.id, req.body.photoUrl) : null;
    const heightCm = req.body?.heightCm ? requireNumber(req.body.heightCm, "Height", { min: 0, max: 5000 }) : null;
    const health = text(req.body?.health, 20) || "good";
    const notes = text(req.body?.notes, 1200);
    if (!photoUrl && !notes && !heightCm) throw new HttpError(400, "Add a measurement, note, or photo.");
    const now = nowIso();
    const result = db
      .prepare(
        `INSERT INTO restoration_observations (site_id, user_id, photo_url, height_cm, health, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(site.id, req.user.id, photoUrl, heightCm, health, notes, now);
    const today = now.slice(0, 10);
    const already = db
      .prepare(
        "SELECT 1 FROM points_ledger WHERE user_id = ? AND action = 'growth_observation' AND ref_id = ? AND date(created_at) = ?",
      )
      .get(req.user.id, String(site.id), today);
    let points = 0;
    if (!already) {
      awardPoints(
        req.user.id,
        "growth_observation",
        `Growth check · ${site.site_code}`,
        15,
        "restoration",
        site.id,
      );
      points = 15;
    }
    const missionsCompleted = addMissionProgress(req.user.id, "growth_observation", 1);
    const newBadges = checkAndAwardBadges(req.user.id);
    res.status(201).json({
      observation: {
        id: Number(result.lastInsertRowid),
        siteId: site.id,
        photoUrl,
        heightCm,
        health,
        notes,
        createdAt: now,
      },
      pointsAwarded: points,
      missionsCompleted,
      newBadges,
    });
  }),
);

app.post(
  "/api/restoration/events/:id/join",
  requireAuth,
  ah(async (req, res) => {
    const event = db.prepare("SELECT * FROM events WHERE id = ? AND active = 1").get(Number(req.params.id));
    if (!event) throw new HttpError(404, "Event not found.");
    if (new Date(event.starts_at).getTime() < Date.now() - 6 * 60 * 60 * 1000) {
      throw new HttpError(400, "This event has already happened.");
    }
    const existing = db
      .prepare("SELECT 1 FROM event_rsvps WHERE user_id = ? AND event_id = ?")
      .get(req.user.id, event.id);
    if (existing) {
      return res.json({ joined: true, alreadyJoined: true, pointsAwarded: 0 });
    }
    const attendees = db
      .prepare("SELECT COUNT(*) AS count FROM event_rsvps WHERE event_id = ?")
      .get(event.id).count;
    if (attendees >= event.capacity) throw new HttpError(409, "This event is full.");
    db.prepare("INSERT INTO event_rsvps (user_id, event_id, created_at) VALUES (?, ?, ?)").run(
      req.user.id,
      event.id,
      nowIso(),
    );
    const points = Number(event.points) || 10;
    awardPoints(
      req.user.id,
      "event_attendance",
      `Joined · ${event.title}`,
      points,
      "event",
      event.id,
    );
    const missionsCompleted = addMissionProgress(req.user.id, "event_attendance", 1);
    const newBadges = checkAndAwardBadges(req.user.id);
    notify(
      req.user.id,
      "community",
      "event",
      `You're registered for ${event.title}`,
      `${event.location_label}. ${new Date(event.starts_at).toLocaleString()}. Bring closed-toe shoes and a water bottle.`,
      "/restoration?tab=events",
    );
    res.status(201).json({
      joined: true,
      attendees: attendees + 1,
      spotsLeft: Math.max(0, event.capacity - attendees - 1),
      pointsAwarded: points,
      missionsCompleted,
      newBadges,
    });
  }),
);

// Uploads
app.post(
  "/api/uploads",
  requireAuth,
  upload.single("photo"),
  ah(async (req, res) => {
    if (!req.file) throw new HttpError(400, "Choose a photograph to upload.");
    if (!verifyImageSignature(req.file.path)) {
      await fsp.unlink(req.file.path).catch(() => {});
      throw new HttpError(400, "That file does not appear to be a valid photo.");
    }
    const url = `/uploads/${req.file.filename}`;
    db.prepare(
      "INSERT INTO uploads (user_id, url, original_name, created_at) VALUES (?, ?, ?, ?)",
    ).run(req.user.id, url, text(req.file.originalname, 200), nowIso());
    res.status(201).json({
      url,
      width: req.body?.width ? Number(req.body.width) : null,
      height: req.body?.height ? Number(req.body.height) : null,
    });
  }),
);

// Professional application
app.get(
  "/api/pro/dashboard",
  requireProfessional,
  ah(async (req, res) => {
    const orgId = req.user.organization_id;
    const counts = getOrgReportCounts(orgId);
    const openReports =
      counts.new_report +
      counts.pending_review +
      counts.inspection_needed +
      counts.under_investigation +
      counts.confirmed_eab;
    const queueIds = db
      .prepare(
        `SELECT id FROM reports WHERE org_id = ? AND status NOT IN ('action_taken','resolved')
         ORDER BY CASE priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'normal' THEN 2 ELSE 1 END DESC,
         updated_at DESC LIMIT 7`,
      )
      .all(orgId);
    const queue = queueIds
      .map((row) => serializeReport(getReportBase(row.id), req.user, { includeUpdates: false }))
      .filter(Boolean);
    const treeIds = getProTreeIds(orgId);
    const treeCount = treeIds.length;
    const warningTrees = treeIds.length
      ? db
          .prepare(
            `SELECT t.*, u.name AS owner_name, u.avatar_color AS owner_color, o.name AS organization_name
             FROM trees t LEFT JOIN users u ON u.id = t.registered_by
             LEFT JOIN organizations o ON o.id = t.organization_id
             WHERE t.organization_id = ? AND t.monitoring_status IN ('warning','inspection')
             ORDER BY CASE WHEN t.confirmed_eab = 1 THEN 0 ELSE 1 END, t.risk_score DESC LIMIT 5`,
          )
          .all(orgId)
          .map((tree) => serializeTreeRow(tree, req.user))
      : [];
    const inspectionRows = db
      .prepare(
        `SELECT i.*, r.ticket, r.status AS report_status, t.code AS tree_code, t.location_label,
                p.name AS professional_name
         FROM inspections i
         JOIN reports r ON r.id = i.report_id
         JOIN trees t ON t.id = i.tree_id
         LEFT JOIN users p ON p.id = i.professional_id
         WHERE i.org_id = ? AND i.status = 'scheduled'
         ORDER BY i.scheduled_for ASC LIMIT 5`,
      )
      .all(orgId);
    const activity = db
      .prepare(
        `SELECT ru.*, r.ticket, r.tree_id, t.code AS tree_code
         FROM report_updates ru JOIN reports r ON r.id = ru.report_id
         JOIN trees t ON t.id = r.tree_id
         WHERE r.org_id = ? ORDER BY ru.created_at DESC LIMIT 8`,
      )
      .all(orgId);
    const team = db
      .prepare(
        `SELECT u.id, u.name, u.title, u.avatar_color, u.certified,
                (SELECT COUNT(*) FROM reports r WHERE r.assigned_to = u.id AND r.status NOT IN ('resolved','action_taken')) AS assigned_open,
                (SELECT COUNT(*) FROM inspections i WHERE i.professional_id = u.id AND i.status = 'completed') AS inspections_completed
         FROM users u WHERE u.role = 'professional' AND u.organization_id = ?
         ORDER BY u.name`,
      )
      .all(orgId)
      .map((row) => ({
        id: row.id,
        name: row.name,
        title: row.title,
        avatarColor: row.avatar_color,
        certified: Boolean(row.certified),
        assignedOpen: row.assigned_open,
        inspectionsCompleted: row.inspections_completed,
      }));
    const weekly = [];
    for (let i = 6; i >= 0; i -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const day = date.toISOString().slice(0, 10);
      const reportCount = db
        .prepare("SELECT COUNT(*) AS count FROM reports WHERE org_id = ? AND date(created_at) = ?")
        .get(orgId, day).count;
      const observationCount = db
        .prepare(
          `SELECT COUNT(*) AS count FROM observations o JOIN trees t ON t.id = o.tree_id
           WHERE t.organization_id = ? AND date(o.created_at) = ?`,
        )
        .get(orgId, day).count;
      weekly.push({
        day,
        label: date.toLocaleDateString(undefined, { weekday: "short" }),
        reports: reportCount,
        observations: observationCount,
      });
    }
    const confirmedThisSeason = db
      .prepare(
        "SELECT COUNT(*) AS count FROM trees WHERE organization_id = ? AND confirmed_eab = 1",
      )
      .get(orgId).count;
    const completedInspections = db
      .prepare("SELECT COUNT(*) AS count FROM inspections WHERE org_id = ? AND status = 'completed'")
      .get(orgId).count;
    const upcomingInspections = inspectionRows.map((row) => ({
      id: row.id,
      reportId: row.report_id,
      ticket: row.ticket,
      reportStatus: row.report_status,
      treeCode: row.tree_code,
      locationLabel: row.location_label,
      scheduledFor: row.scheduled_for,
      professionalName: row.professional_name,
      findings: row.findings,
      status: row.status,
    }));
    const org = getOrganizationProfile(orgId);
    res.json({
      org,
      counts,
      metrics: {
        openReports,
        treeCount,
        confirmedThisSeason,
        completedInspections,
        urgent: db
          .prepare(
            "SELECT COUNT(*) AS count FROM reports WHERE org_id = ? AND priority = 'urgent' AND status NOT IN ('action_taken','resolved')",
          )
          .get(orgId).count,
        unread: db
          .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read = 0")
          .get(req.user.id).count,
      },
      queue,
      warningTrees,
      upcomingInspections,
      activity: activity.map((row) => ({
        id: row.id,
        ticket: row.ticket,
        treeId: row.tree_id,
        treeCode: row.tree_code,
        author: row.author_name,
        message: row.message,
        kind: row.kind,
        isPublic: Boolean(row.is_public),
        createdAt: row.created_at,
      })),
      team,
      weekly,
      reportStatuses: reportStatusList(),
      aiMode: aiMode(),
    });
  }),
);

app.get(
  "/api/pro/reports",
  requireProfessional,
  ah(async (req, res) => {
    const orgId = req.user.organization_id;
    const statusFilter = text(req.query.status, 200)
      .split(",")
      .map((item) => item.trim())
      .filter((item) => Object.keys(REPORT_STATUSES).includes(item));
    const priorityFilter = text(req.query.priority, 100)
      .split(",")
      .filter((item) => Object.keys(PRIORITIES).includes(item));
    const q = text(req.query.q, 120);
    const conditions = ["r.org_id = ?"];
    const params = [orgId];
    if (statusFilter.length) {
      conditions.push(`r.status IN (${statusFilter.map(() => "?").join(",")})`);
      params.push(...statusFilter);
    }
    if (priorityFilter.length) {
      conditions.push(`r.priority IN (${priorityFilter.map(() => "?").join(",")})`);
      params.push(...priorityFilter);
    }
    if (q) {
      conditions.push("(r.ticket LIKE ? OR r.title LIKE ? OR t.code LIKE ? OR t.location_label LIKE ?)");
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    const sort = req.query.sort === "oldest"
      ? "r.created_at ASC"
      : req.query.sort === "priority"
        ? "CASE r.priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'normal' THEN 2 ELSE 1 END DESC, r.updated_at DESC"
        : "r.updated_at DESC";
    const rows = db
      .prepare(
        `SELECT r.id FROM reports r JOIN trees t ON t.id = r.tree_id
         WHERE ${conditions.join(" AND ")} ORDER BY ${sort} LIMIT 200`,
      )
      .all(...params);
    const reports = rows
      .map((row) => {
        const report = serializeReport(getReportBase(row.id), req.user, { includeUpdates: false });
        if (!report) return null;
        const latest = db
          .prepare("SELECT * FROM report_updates WHERE report_id = ? ORDER BY created_at DESC LIMIT 1")
          .get(report.id);
        return {
          ...report,
          latestUpdate: latest
            ? {
                author: latest.author_name,
                message: latest.message,
                createdAt: latest.created_at,
              }
            : null,
        };
      })
      .filter(Boolean);
    res.json({
      reports,
      counts: getOrgReportCounts(orgId),
      statuses: reportStatusList(),
      organization: {
        id: req.user.organization_id,
        name: req.user.organization_name,
      },
    });
  }),
);

app.get(
  "/api/pro/reports/:id",
  requireProfessional,
  ah(async (req, res) => {
    const report = getReportBase(Number(req.params.id));
    if (!report || !isOrgProfessional(req.user, report.org_id)) {
      throw new HttpError(404, "Report not found in your organization's queue.");
    }
    res.json({
      report: serializeReport(report, req.user, {
        includeUpdates: true,
        includeInspection: true,
      }),
    });
  }),
);

app.patch(
  "/api/pro/reports/:id",
  requireProfessional,
  ah(async (req, res) => {
    const report = getReportBase(Number(req.params.id));
    if (!report || !isOrgProfessional(req.user, report.org_id)) {
      throw new HttpError(404, "Report not found in your organization's queue.");
    }
    const status = req.body?.status ? text(req.body.status, 60) : null;
    if (status && !REPORT_STATUSES[status]) throw new HttpError(400, "Unknown report status.");
    if (status === "confirmed_eab" && !req.user.certified) {
      throw new HttpError(403, "Only a certified professional can confirm EAB.");
    }
    const priority = req.body?.priority ? text(req.body.priority, 30) : null;
    if (priority && !PRIORITIES[priority]) throw new HttpError(400, "Unknown priority.");
    let assignedTo = undefined;
    if (Object.prototype.hasOwnProperty.call(req.body, "assignedTo")) {
      if (req.body.assignedTo === null || req.body.assignedTo === "") assignedTo = null;
      else {
        const assignee = db
          .prepare("SELECT id FROM users WHERE id = ? AND role = 'professional' AND organization_id = ?")
          .get(Number(req.body.assignedTo), req.user.organization_id);
        if (!assignee) throw new HttpError(400, "Assignee must be a professional in your organization.");
        assignedTo = assignee.id;
      }
    }
    const message = text(req.body?.message, 2000);
    const fields = [];
    const values = [];
    if (status) {
      fields.push("status = ?");
      values.push(status);
      if (status === "confirmed_eab") {
        fields.push("confirmed_by = ?", "confirmed_at = ?");
        values.push(req.user.id, nowIso());
      }
    }
    if (priority) {
      fields.push("priority = ?");
      values.push(priority);
    }
    if (assignedTo !== undefined) {
      fields.push("assigned_to = ?");
      values.push(assignedTo);
    }
    if (!fields.length) throw new HttpError(400, "No changes submitted.");
    fields.push("updated_at = ?");
    values.push(nowIso(), report.id);
    db.prepare(`UPDATE reports SET ${fields.join(", ")} WHERE id = ?`).run(...values);
    if (status) {
      applyStatusToTree(report, status, req.user);
      const note = message || statusUpdateMessage(status, req.user.name);
      addReportUpdate(report.id, {
        authorId: req.user.id,
        authorName: req.user.name,
        authorRole: "professional",
        kind: "status",
        message: note,
        oldStatus: report.status,
        newStatus: status,
      });
      notifyReportStatus(report, status, req.user.name);
      ensureReviewAward(report.id, req.user);
    } else if (assignedTo !== undefined) {
      const assigneeName = assignedTo
        ? db.prepare("SELECT name FROM users WHERE id = ?").get(assignedTo)?.name
        : null;
      addReportUpdate(report.id, {
        authorId: req.user.id,
        authorName: req.user.name,
        authorRole: "professional",
        kind: "assignment",
        message: assigneeName ? `Assigned to ${assigneeName}.` : "Assignment cleared.",
        isPublic: false,
      });
      if (assigneeName && assignedTo !== req.user.id) {
        notify(
          assignedTo,
          "reports",
          "assignment",
          `Report ${report.ticket} assigned to you`,
          `${report.title} · ${report.tree_code}`,
          `/pro/reports/${report.id}`,
        );
      }
    }
    if (priority && !status) {
      addReportUpdate(report.id, {
        authorId: req.user.id,
        authorName: req.user.name,
        authorRole: "professional",
        kind: "priority",
        message: `Priority set to ${PRIORITIES[priority].label}.`,
        isPublic: false,
      });
    }
    const updated = getReportBase(report.id);
    res.json({
      report: serializeReport(updated, req.user, {
        includeUpdates: true,
        includeInspection: true,
      }),
    });
  }),
);

app.post(
  "/api/pro/reports/:id/notes",
  requireProfessional,
  ah(async (req, res) => {
    const report = getReportBase(Number(req.params.id));
    if (!report || !isOrgProfessional(req.user, report.org_id)) {
      throw new HttpError(404, "Report not found in your organization's queue.");
    }
    const message = requireText(req.body?.message, "Note", { min: 1, max: 3000 });
    const isPublic = bool(req.body?.isPublic);
    addReportUpdate(report.id, {
      authorId: req.user.id,
      authorName: req.user.name,
      authorRole: "professional",
      kind: "note",
      message,
      isPublic,
    });
    db.prepare("UPDATE reports SET updated_at = ? WHERE id = ?").run(nowIso(), report.id);
    if (isPublic) {
      notify(
        report.user_id,
        "reports",
        "note",
        `New note on report ${report.ticket}`,
        message.slice(0, 280),
        `/trees/${report.tree_id}?report=${report.id}`,
      );
    }
    res.status(201).json({
      report: serializeReport(getReportBase(report.id), req.user, {
        includeUpdates: true,
        includeInspection: true,
      }),
    });
  }),
);

// Inspections
app.get(
  "/api/pro/inspections",
  requireProfessional,
  ah(async (req, res) => {
    const filter = text(req.query.status, 60);
    const rows = db
      .prepare(
        `SELECT i.*, r.ticket, r.status AS report_status, r.title AS report_title, r.user_id AS reporter_id,
                t.code AS tree_code, t.location_label, t.monitoring_status, t.confirmed_eab,
                reporter.name AS reporter_name, p.name AS professional_name
         FROM inspections i
         JOIN reports r ON r.id = i.report_id
         JOIN trees t ON t.id = i.tree_id
         LEFT JOIN users reporter ON reporter.id = r.user_id
         LEFT JOIN users p ON p.id = i.professional_id
         WHERE i.org_id = ?
         ORDER BY CASE WHEN i.status = 'scheduled' THEN 0 ELSE 1 END,
                  CASE WHEN i.status = 'scheduled' THEN i.scheduled_for END ASC,
                  i.completed_at DESC`,
      )
      .all(req.user.organization_id)
      .filter((row) => !filter || filter === "all" || row.status === filter);
    const counts = {
      scheduled: rows.filter((row) => row.status === "scheduled").length,
      completed: rows.filter((row) => row.status === "completed").length,
      confirmed: rows.filter((row) => row.eab_confirmed).length,
    };
    res.json({
      inspections: rows.map((row) => ({
        id: row.id,
        reportId: row.report_id,
        ticket: row.ticket,
        reportStatus: row.report_status,
        reportTitle: row.report_title,
        reporterName: row.reporter_name,
        treeCode: row.tree_code,
        locationLabel: row.location_label,
        monitoringStatus: row.monitoring_status,
        treeConfirmedEab: Boolean(row.confirmed_eab),
        scheduledFor: row.scheduled_for,
        completedAt: row.completed_at,
        findings: row.findings,
        internalNotes: row.internal_notes,
        actionsTaken: row.actions_taken,
        eabConfirmed: Boolean(row.eab_confirmed),
        followUpDate: row.follow_up_date,
        status: row.status,
        professionalName: row.professional_name,
        createdAt: row.created_at,
      })),
      counts,
    });
  }),
);

function completeInspection(report, inspectionId, fields, professional) {
  const now = nowIso();
  const eabConfirmed = bool(fields.eabConfirmed);
  if (eabConfirmed && !professional.certified) {
    throw new HttpError(403, "Only a certified professional can confirm EAB.");
  }
  const findings = requireText(fields.findings, "Public inspection findings", {
    min: 10,
    max: 4000,
  });
  const actionsTaken = text(fields.actionsTaken, 3000);
  const internalNotes = text(fields.internalNotes, 3000);
  const followUpDate = fields.followUpDate ? text(fields.followUpDate, 30) : null;
  db.prepare(
    `UPDATE inspections SET completed_at = ?, findings = ?, internal_notes = ?, actions_taken = ?,
     eab_confirmed = ?, follow_up_date = ?, status = 'completed', updated_at = ? WHERE id = ?`,
  ).run(now, findings, internalNotes, actionsTaken, eabConfirmed ? 1 : 0, followUpDate, now, inspectionId);
  const nextStatus = eabConfirmed ? "confirmed_eab" : actionsTaken ? "action_taken" : "resolved";
  const reportBefore = getReportBase(report.id);
  db.prepare(
    `UPDATE reports SET status = ?, confirmed_by = ?, confirmed_at = ?, updated_at = ? WHERE id = ?`,
  ).run(
    nextStatus,
    eabConfirmed ? professional.id : report.confirmed_by ?? null,
    eabConfirmed ? now : report.confirmed_at ?? null,
    now,
    report.id,
  );
  applyStatusToTree(reportBefore, nextStatus, professional);
  const summary = `${eabConfirmed ? "EAB confirmed by a certified professional. " : ""}${findings}${actionsTaken ? ` Action recorded: ${actionsTaken}` : ""}`;
  addReportUpdate(report.id, {
    authorId: professional.id,
    authorName: professional.name,
    authorRole: "professional",
    kind: "inspection",
    message: summary,
    oldStatus: reportBefore.status,
    newStatus: nextStatus,
  });
  ensureReviewAward(report.id, professional);
  notify(
    reportBefore.user_id,
    "reports",
    eabConfirmed ? "confirmed" : "inspection",
    eabConfirmed
      ? `EAB confirmed on ${reportBefore.tree_code}`
      : `Inspection recorded for ${reportBefore.ticket}`,
    summary.slice(0, 300),
    `/trees/${reportBefore.tree_id}?report=${report.id}`,
  );
  notifyFollowers(
    reportBefore.tree_id,
    reportBefore.user_id,
    eabConfirmed ? "confirmed" : "inspection",
    eabConfirmed
      ? `Professional EAB confirmation on ${reportBefore.tree_code}`
      : `Inspection recorded on ${reportBefore.tree_code}`,
    eabConfirmed
      ? "A certified professional confirmed EAB. View the public findings and next actions."
      : `A professional completed an inspection. View the public findings.`,
    `/trees/${reportBefore.tree_id}?report=${report.id}`,
  );
  return { status: nextStatus, completedAt: now, findings, actionsTaken, eabConfirmed };
}

app.post(
  "/api/pro/reports/:id/inspections",
  requireProfessional,
  ah(async (req, res) => {
    const report = getReportBase(Number(req.params.id));
    if (!report || !isOrgProfessional(req.user, report.org_id)) {
      throw new HttpError(404, "Report not found in your organization's queue.");
    }
    const complete = bool(req.body?.complete);
    if (complete) {
      const now = nowIso();
      const result = db
        .prepare(
          `INSERT INTO inspections
            (report_id, tree_id, professional_id, org_id, scheduled_for, completed_at, findings, internal_notes,
             actions_taken, eab_confirmed, follow_up_date, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, '', '', '', 0, NULL, 'scheduled', ?, ?)`,
        )
        .run(
          report.id,
          report.tree_id,
          req.user.id,
          req.user.organization_id,
          now,
          now,
          now,
          now,
        );
      const inspectionId = Number(result.lastInsertRowid);
      completeInspection(report, inspectionId, req.body, req.user);
      return res.status(201).json({
        report: serializeReport(getReportBase(report.id), req.user, {
          includeUpdates: true,
          includeInspection: true,
        }),
      });
    }
    const scheduledFor = requireText(req.body?.scheduledFor, "Inspection date");
    if (Number.isNaN(new Date(scheduledFor).getTime())) {
      throw new HttpError(400, "Enter a valid inspection date.");
    }
    const now = nowIso();
    const result = db
      .prepare(
        `INSERT INTO inspections
          (report_id, tree_id, professional_id, org_id, scheduled_for, findings, internal_notes, actions_taken,
           eab_confirmed, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, '', ?, '', 0, 'scheduled', ?, ?)`,
      )
      .run(
        report.id,
        report.tree_id,
        req.user.id,
        req.user.organization_id,
        new Date(scheduledFor).toISOString(),
        text(req.body?.internalNotes, 3000),
        now,
        now,
      );
    const inspectionId = Number(result.lastInsertRowid);
    const oldStatus = report.status;
    const nextStatus = ["new_report", "pending_review"].includes(report.status)
      ? "inspection_needed"
      : report.status;
    db.prepare("UPDATE reports SET status = ?, assigned_to = COALESCE(assigned_to, ?), updated_at = ? WHERE id = ?").run(
      nextStatus,
      req.user.id,
      now,
      report.id,
    );
    applyStatusToTree(report, nextStatus, req.user);
    const when = new Date(scheduledFor).toLocaleString();
    addReportUpdate(report.id, {
      authorId: req.user.id,
      authorName: req.user.name,
      authorRole: "professional",
      kind: "inspection",
      message: `Professional inspection scheduled for ${when}. ${text(req.body?.internalNotes, 400)}`.trim(),
      oldStatus,
      newStatus: nextStatus,
    });
    notify(
      report.user_id,
      "reports",
      "inspection",
      `Inspection scheduled for ${report.tree_code}`,
      `${req.user.name} scheduled a site visit for ${when}. Please leave loose bark and wood in place until the inspection.`,
      `/trees/${report.tree_id}?report=${report.id}`,
    );
    ensureReviewAward(report.id, req.user);
    res.status(201).json({
      inspection: {
        id: inspectionId,
        scheduledFor: new Date(scheduledFor).toISOString(),
        status: "scheduled",
      },
      report: serializeReport(getReportBase(report.id), req.user, {
        includeUpdates: true,
        includeInspection: true,
      }),
    });
  }),
);

app.patch(
  "/api/pro/inspections/:id",
  requireProfessional,
  ah(async (req, res) => {
    const inspection = db
      .prepare(
        `SELECT i.*, r.user_id AS reporter_id, r.tree_id AS report_tree_id, t.code AS tree_code
         FROM inspections i JOIN reports r ON r.id = i.report_id JOIN trees t ON t.id = i.tree_id
         WHERE i.id = ?`,
      )
      .get(Number(req.params.id));
    if (!inspection || !isOrgProfessional(req.user, inspection.org_id)) {
      throw new HttpError(404, "Inspection not found in your organization.");
    }
    if (inspection.status === "completed") {
      const findings = text(req.body?.findings, 4000);
      const actionsTaken = text(req.body?.actionsTaken, 3000);
      const internalNotes = text(req.body?.internalNotes, 3000);
      db.prepare(
        "UPDATE inspections SET findings = ?, actions_taken = ?, internal_notes = ?, follow_up_date = ?, updated_at = ? WHERE id = ?",
      ).run(
        findings || inspection.findings,
        actionsTaken || inspection.actions_taken,
        internalNotes || inspection.internal_notes,
        req.body?.followUpDate ? text(req.body.followUpDate, 30) : inspection.follow_up_date,
        nowIso(),
        inspection.id,
      );
      return res.json({ ok: true, message: "Inspection record updated without changing the confirmed outcome." });
    }
    if (bool(req.body?.complete)) {
      const report = getReportBase(inspection.report_id);
      completeInspection(report, inspection.id, req.body, req.user);
      return res.json({
        report: serializeReport(getReportBase(report.id), req.user, {
          includeUpdates: true,
          includeInspection: true,
        }),
      });
    }
    const scheduledFor = req.body?.scheduledFor
      ? requireText(req.body.scheduledFor, "Inspection date")
      : inspection.scheduled_for;
    if (Number.isNaN(new Date(scheduledFor).getTime())) {
      throw new HttpError(400, "Enter a valid inspection date.");
    }
    db.prepare(
      "UPDATE inspections SET scheduled_for = ?, internal_notes = ?, updated_at = ? WHERE id = ?",
    ).run(
      new Date(scheduledFor).toISOString(),
      req.body?.internalNotes !== undefined
        ? text(req.body.internalNotes, 3000)
        : inspection.internal_notes,
      nowIso(),
      inspection.id,
    );
    const report = getReportBase(inspection.report_id);
    addReportUpdate(report.id, {
      authorId: req.user.id,
      authorName: req.user.name,
      authorRole: "professional",
      kind: "inspection",
      message: `Inspection rescheduled for ${new Date(scheduledFor).toLocaleString()}.`,
      oldStatus: report.status,
      newStatus: report.status,
    });
    notify(
      report.user_id,
      "reports",
      "inspection",
      `Inspection rescheduled for ${report.tree_code}`,
      `${req.user.name} rescheduled the site visit for ${new Date(scheduledFor).toLocaleString()}.`,
      `/trees/${report.tree_id}?report=${report.id}`,
    );
    res.json({ ok: true });
  }),
);

app.get(
  "/api/pro/trees",
  requireProfessional,
  ah(async (req, res) => {
    const rows = db
      .prepare(
        `SELECT t.*, u.name AS owner_name, u.avatar_color AS owner_color, o.name AS organization_name
         FROM trees t LEFT JOIN users u ON u.id = t.registered_by
         LEFT JOIN organizations o ON o.id = t.organization_id
         WHERE t.organization_id = ? ORDER BY t.updated_at DESC`,
      )
      .all(req.user.organization_id);
    const trees = rows.map((tree) => {
      const reportCounts = db
        .prepare(
          "SELECT COUNT(*) AS total, SUM(CASE WHEN status NOT IN ('resolved','action_taken') THEN 1 ELSE 0 END) AS open FROM reports WHERE tree_id = ?",
        )
        .get(tree.id);
      const observations = db
        .prepare("SELECT COUNT(*) AS count FROM observations WHERE tree_id = ?")
        .get(tree.id).count;
      const latest = db
        .prepare("SELECT created_at FROM observations WHERE tree_id = ? ORDER BY created_at DESC LIMIT 1")
        .get(tree.id);
      return {
        ...serializeTreeRow(tree, req.user),
        openReports: reportCounts.open || 0,
        totalReports: reportCounts.total || 0,
        observations,
        lastObservationAt: latest?.created_at || null,
      };
    });
    res.json({
      trees,
      stats: {
        total: trees.length,
        confirmed: trees.filter((tree) => tree.confirmedEab).length,
        priority: trees.filter((tree) => tree.monitoringStatus === "inspection").length,
        warning: trees.filter((tree) => tree.monitoringStatus === "warning").length,
      },
    });
  }),
);

app.get(
  "/api/pro/history",
  requireProfessional,
  ah(async (req, res) => {
    const q = text(req.query.q, 120);
    const params = [req.user.organization_id];
    let clause = "";
    if (q) {
      clause = "AND (r.ticket LIKE ? OR t.code LIKE ? OR r.title LIKE ?)";
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const rows = db
      .prepare(
        `SELECT r.id FROM reports r JOIN trees t ON t.id = r.tree_id
         WHERE r.org_id = ? AND r.status IN ('confirmed_eab','action_taken','resolved') ${clause}
         ORDER BY r.updated_at DESC LIMIT 100`,
      )
      .all(...params);
    const history = rows.map((row) => {
      const report = serializeReport(getReportBase(row.id), req.user, {
        includeUpdates: true,
        includeInspection: true,
      });
      const inspection = db
        .prepare(
          `SELECT i.*, p.name AS professional_name FROM inspections i
           LEFT JOIN users p ON p.id = i.professional_id
           WHERE i.report_id = ? ORDER BY i.completed_at DESC LIMIT 1`,
        )
        .get(row.id);
      return {
        ...report,
        outcome: inspection
          ? {
              completedAt: inspection.completed_at,
              professionalName: inspection.professional_name,
              findings: inspection.findings,
              actionsTaken: inspection.actions_taken,
              eabConfirmed: Boolean(inspection.eab_confirmed),
              followUpDate: inspection.follow_up_date,
            }
          : null,
      };
    });
    res.json({ history });
  }),
);

app.get(
  "/api/pro/organization",
  requireProfessional,
  ah(async (req, res) => {
    const profile = getOrganizationProfile(req.user.organization_id);
    if (!profile) throw new HttpError(404, "Organization not found.");
    res.json({ organization: profile, canEdit: Boolean(req.user.org_admin) });
  }),
);

app.patch(
  "/api/pro/organization",
  requireOrgAdmin,
  ah(async (req, res) => {
    const org = db.prepare("SELECT * FROM organizations WHERE id = ?").get(req.user.organization_id);
    if (!org) throw new HttpError(404, "Organization not found.");
    const name = requireText(req.body?.name ?? org.name, "Organization name", { min: 2, max: 160 });
    const kind = text(req.body?.kind, 100) || org.kind;
    const serviceArea = text(req.body?.serviceArea, 200) || org.service_area;
    const contactEmail = req.body?.contactEmail ? requireEmail(req.body.contactEmail) : org.contact_email;
    const phone = text(req.body?.phone, 60);
    const website = text(req.body?.website, 200);
    const radiusKm = requireNumber(req.body?.radiusKm ?? org.radius_km, "Service radius", {
      min: 0.5,
      max: 100,
    });
    const { lat, lng } = requireCoordinates(
      req.body?.centerLat ?? org.center_lat,
      req.body?.centerLng ?? org.center_lng,
    );
    const reportsEnabled = bool(req.body?.reportsEnabled ?? Boolean(org.reports_enabled));
    db.prepare(
      `UPDATE organizations SET name = ?, kind = ?, service_area = ?, center_lat = ?, center_lng = ?,
       radius_km = ?, contact_email = ?, phone = ?, website = ?, reports_enabled = ? WHERE id = ?`,
    ).run(
      name,
      kind,
      serviceArea,
      lat,
      lng,
      radiusKm,
      contactEmail,
      phone,
      website,
      reportsEnabled ? 1 : 0,
      org.id,
    );
    res.json({
      organization: getOrganizationProfile(org.id),
      canEdit: true,
      message: "Organization settings saved. New reports will use the updated service area.",
    });
  }),
);

// API 404
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

// Production front-end
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: "1h", index: false }));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) return next();
    return res.sendFile(path.join(distDir, "index.html"));
  });
}

// Errors
app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "That photo is larger than 12 MB. Please choose a smaller image."
        : "The photo upload could not be completed.";
    return res.status(400).json({ error: message });
  }
  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: error.message, details: error.details });
  }
  console.error("[AshGuard]", error);
  return res.status(500).json({ error: "Something went wrong on the server. Please try again." });
});

app.listen(PORT, () => {
  console.log(`AshGuard API listening on http://127.0.0.1:${PORT}`);
  console.log(
    `AI mode: ${aiMode() === "live" ? "live vision provider configured" : "clearly-labeled demonstration mode"}`,
  );
});
