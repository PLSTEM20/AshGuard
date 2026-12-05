import crypto from "node:crypto";
import { db, nowIso } from "./db.js";

const SESSION_COOKIE = "ashguard_session";
const SESSION_DAYS = 30;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  try {
    const [salt, expectedHex] = String(stored).split(":");
    if (!salt || !expectedHex) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.prepare(
    "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
  ).run(hashToken(token), userId, now.toISOString(), expires.toISOString());
  return token;
}

export function setSessionCookie(res, token) {
  const secure = process.env.COOKIE_SECURE === "true";
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${SESSION_DAYS * 24 * 60 * 60}`,
  ];
  if (secure) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

export function clearSessionCookie(res) {
  const secure = process.env.COOKIE_SECURE === "true";
  const parts = [`${SESSION_COOKIE}=`, "HttpOnly", "Path=/", "Max-Age=0", "SameSite=Lax"];
  if (secure) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

export async function destroySession(req) {
  if (req.sessionTokenHash) {
    await db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(req.sessionTokenHash);
  }
}

function parseCookies(header = "") {
  return Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf("=");
        if (index === -1) return [part, ""];
        return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
      }),
  );
}

export async function loadUserRow(userId) {
  return db
    .prepare(
      `SELECT u.*, o.name AS organization_name, o.kind AS organization_kind,
              o.reports_enabled AS org_reports_enabled, o.service_area AS org_service_area,
              t.name AS team_name, t.school AS team_school
       FROM users u
       LEFT JOIN organizations o ON o.id = u.organization_id
       LEFT JOIN teams t ON t.id = u.team_id
       WHERE u.id = ?`,
    )
    .get(userId);
}

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    organizationId: user.organization_id ?? null,
    organizationName: user.organization_name ?? null,
    organizationKind: user.organization_kind ?? null,
    orgAdmin: Boolean(user.org_admin),
    certified: Boolean(user.certified),
    teamId: user.team_id ?? null,
    teamName: user.team_name ?? null,
    teamSchool: user.team_school ?? null,
    points: user.points,
    bio: user.bio ?? "",
    city: user.city ?? "",
    avatarColor: user.avatar_color || "#2a6442",
    title: user.title ?? "",
    notifyReports: Boolean(user.notify_reports),
    notifyMissions: Boolean(user.notify_missions),
    notifyCommunity: Boolean(user.notify_community),
    createdAt: user.created_at,
  };
}

export async function attachUser(req, _res, next) {
  req.user = null;
  req.sessionTokenHash = null;
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (!token) return next();
  try {
    const tokenHash = hashToken(token);
    const session = await db
      .prepare("SELECT * FROM sessions WHERE token_hash = ? AND expires_at > ?")
      .get(tokenHash, nowIso());
    if (!session) return next();
    const user = await loadUserRow(session.user_id);
    req.user = user || null;
    req.sessionTokenHash = tokenHash;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Please sign in to continue." });
  return next();
}

export function requireProfessional(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Please sign in to continue." });
  if (req.user.role !== "professional") {
    return res.status(403).json({ error: "Professional access is required for this action." });
  }
  if (!req.user.organization_id) {
    return res.status(403).json({ error: "Your account is not linked to an organization." });
  }
  return next();
}

export function requireCertifiedProfessional(req, res, next) {
  requireProfessional(req, res, () => {
    if (!req.user.certified) {
      return res
        .status(403)
        .json({ error: "Only a certified professional can confirm an EAB finding." });
    }
    return next();
  });
}

export function requireOrgAdmin(req, res, next) {
  requireProfessional(req, res, () => {
    if (!req.user.org_admin) {
      return res
        .status(403)
        .json({ error: "Only an organization administrator can change these settings." });
    }
    return next();
  });
}

export function requireSameOrg(req, res, orgId) {
  if (!req.user || req.user.role !== "professional") return false;
  return Number(req.user.organization_id) === Number(orgId) && Boolean(orgId);
}

export function publicUserSummary(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    avatarColor: user.avatar_color || "#2a6442",
    title: user.title || "",
    certified: Boolean(user.certified),
  };
}

export function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 8 } = {}) {
  const attempts = new Map();
  return (req, _res, next) => {
    const key = `${req.ip}:${String(req.body?.email || "").toLowerCase()}`;
    const now = Date.now();
    const record = attempts.get(key) || { count: 0, reset: now + windowMs };
    if (now > record.reset) {
      record.count = 0;
      record.reset = now + windowMs;
    }
    record.count += 1;
    attempts.set(key, record);
    if (record.count > max) {
      const waitMin = Math.max(1, Math.ceil((record.reset - now) / 60000));
      return res
        .status(429)
        .json({ error: `Too many attempts. Please wait ${waitMin} minute(s) and try again.` });
    }
    return next();
  };
}
