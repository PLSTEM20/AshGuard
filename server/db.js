import { DatabaseSync } from "node:sqlite";
import { neon } from "@neondatabase/serverless";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const dataDir = path.join(rootDir, "data");
const usePostgres = Boolean(process.env.POSTGRES_URL);
if (process.env.VERCEL && !usePostgres) {
  throw new Error("POSTGRES_URL must be configured for Vercel deployments.");
}
if (!usePostgres) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = process.env.DATABASE_PATH
  ? path.resolve(rootDir, process.env.DATABASE_PATH)
  : path.join(dataDir, "ashguard.db");

function numberedParameters(query) {
  let index = 0;
  let quote = null;
  let output = "";
  for (let i = 0; i < query.length; i += 1) {
    const character = query[i];
    if (quote) {
      output += character;
      if (character === quote && query[i + 1] === quote) {
        output += query[++i];
      } else if (character === quote) {
        quote = null;
      }
      continue;
    }
    if (character === "'" || character === '"') {
      quote = character;
      output += character;
    } else if (character === "?") {
      output += `$${++index}`;
    } else {
      output += character;
    }
  }
  return output.replace(/\bdate\(([^)]+)\)/gi, "($1::date)");
}

const numericResultColumns = new Set([
  "count",
  "c",
  "rank",
  "members",
  "points",
  "total",
  "open",
  "observations",
  "attendees",
  "assigned_open",
  "inspections_completed",
]);

function createPostgresDatabase() {
  const sql = neon(process.env.POSTGRES_URL);
  const tablesWithIdentity = new Set([
    "organizations", "teams", "users", "uploads", "trees", "analyses",
    "observations", "reports", "report_updates", "inspections", "notifications",
    "missions", "mission_progress", "points_ledger", "challenges", "restoration_sites",
    "restoration_observations", "events",
  ]);
  const query = async (statement, params = []) => {
    let text = numberedParameters(statement.trim().replace(/;$/, ""));
    const insert = text.match(/^INSERT\s+(?:OR\s+IGNORE\s+)?INTO\s+([a-z_]+)/i);
    if (/^INSERT\s+OR\s+IGNORE\s+INTO/i.test(text)) {
      text = text.replace(/^INSERT\s+OR\s+IGNORE\s+INTO/i, "INSERT INTO");
      if (!/\bON\s+CONFLICT\b/i.test(text)) text += " ON CONFLICT DO NOTHING";
    }
    if (insert && tablesWithIdentity.has(insert[1].toLowerCase()) && !/\bRETURNING\b/i.test(text)) {
      text += " RETURNING id";
    }
    const rows = await sql.query(text, params);
    for (const row of rows) {
      for (const column of numericResultColumns) {
        const value = row[column];
        if (typeof value === "string" && /^\d+$/.test(value)) {
          const number = Number(value);
          if (Number.isSafeInteger(number)) row[column] = number;
        }
      }
    }
    return rows;
  };
  return {
    prepare(statement) {
      return {
        get: async (...params) => (await query(statement, params))[0],
        all: async (...params) => query(statement, params),
        run: async (...params) => {
          const rows = await query(statement, params);
          return { lastInsertRowid: rows[0]?.id, changes: rows.length };
        },
      };
    },
    exec: async (statement) => query(statement),
  };
}

export const db = usePostgres ? createPostgresDatabase() : new DatabaseSync(dbPath);
if (!usePostgres) {
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
}

export const nowIso = () => new Date().toISOString();

const schema = `
CREATE TABLE IF NOT EXISTS organizations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'Municipal forestry',
  service_area TEXT NOT NULL DEFAULT '',
  center_lat REAL NOT NULL,
  center_lng REAL NOT NULL,
  radius_km REAL NOT NULL DEFAULT 12,
  contact_email TEXT,
  phone TEXT,
  website TEXT,
  reports_enabled INTEGER NOT NULL DEFAULT 1,
  access_code TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  school TEXT,
  region TEXT,
  color TEXT DEFAULT '#2a6442',
  code TEXT UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('community','professional')),
  organization_id INTEGER REFERENCES organizations(id),
  org_admin INTEGER NOT NULL DEFAULT 0,
  certified INTEGER NOT NULL DEFAULT 0,
  team_id INTEGER REFERENCES teams(id),
  points INTEGER NOT NULL DEFAULT 0,
  bio TEXT DEFAULT '',
  city TEXT DEFAULT '',
  avatar_color TEXT DEFAULT '#2a6442',
  title TEXT DEFAULT '',
  notify_reports INTEGER NOT NULL DEFAULT 1,
  notify_missions INTEGER NOT NULL DEFAULT 1,
  notify_community INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS uploads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  url TEXT NOT NULL UNIQUE,
  original_name TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  species TEXT NOT NULL,
  common_name TEXT NOT NULL DEFAULT 'Ash',
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  location_label TEXT NOT NULL DEFAULT '',
  privacy TEXT NOT NULL DEFAULT 'public' CHECK (privacy IN ('public','restricted')),
  land_access INTEGER NOT NULL DEFAULT 1,
  registered_by INTEGER REFERENCES users(id),
  organization_id INTEGER REFERENCES organizations(id),
  monitoring_status TEXT NOT NULL DEFAULT 'clear' CHECK (monitoring_status IN ('clear','monitor','warning','inspection')),
  review_status TEXT NOT NULL DEFAULT 'none',
  confirmed_eab INTEGER NOT NULL DEFAULT 0,
  risk_score INTEGER,
  last_analysis_json TEXT,
  photo_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tree_follows (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tree_id INTEGER NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, tree_id)
);

CREATE TABLE IF NOT EXISTS analyses (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  photo_url TEXT NOT NULL,
  result_json TEXT NOT NULL,
  mode TEXT NOT NULL,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS observations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tree_id INTEGER NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  photo_url TEXT,
  notes TEXT DEFAULT '',
  ai_json TEXT,
  ai_mode TEXT,
  risk_score INTEGER,
  signs_json TEXT,
  type TEXT NOT NULL DEFAULT 'community_observation',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket TEXT NOT NULL UNIQUE,
  tree_id INTEGER NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  observation_id INTEGER REFERENCES observations(id),
  org_id INTEGER REFERENCES organizations(id),
  status TEXT NOT NULL DEFAULT 'new_report',
  priority TEXT NOT NULL DEFAULT 'normal',
  delivery_status TEXT NOT NULL DEFAULT 'delivered',
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  ai_json TEXT,
  photo_url TEXT,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  assigned_to INTEGER REFERENCES users(id),
  confirmed_by INTEGER REFERENCES users(id),
  confirmed_at TEXT,
  requested_inspection INTEGER NOT NULL DEFAULT 0,
  verified_awarded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS report_updates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id),
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL DEFAULT 'system',
  kind TEXT NOT NULL DEFAULT 'status',
  message TEXT NOT NULL,
  old_status TEXT,
  new_status TEXT,
  is_public INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS inspections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  tree_id INTEGER NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  professional_id INTEGER REFERENCES users(id),
  org_id INTEGER REFERENCES organizations(id),
  scheduled_for TEXT,
  completed_at TEXT,
  findings TEXT DEFAULT '',
  internal_notes TEXT DEFAULT '',
  actions_taken TEXT DEFAULT '',
  eab_confirmed INTEGER NOT NULL DEFAULT 0,
  follow_up_date TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'community',
  kind TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  link TEXT DEFAULT '',
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS missions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'monitoring',
  points INTEGER NOT NULL DEFAULT 25,
  target INTEGER NOT NULL DEFAULT 1,
  action_key TEXT NOT NULL,
  icon TEXT DEFAULT 'leaf',
  cta_label TEXT DEFAULT 'Explore',
  cta_link TEXT DEFAULT '/map',
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS mission_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mission_id INTEGER NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
  progress INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  UNIQUE(user_id, mission_id)
);

CREATE TABLE IF NOT EXISTS badges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'award',
  color TEXT NOT NULL DEFAULT '#2a6442',
  criteria TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_badges (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id INTEGER NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  awarded_at TEXT NOT NULL,
  PRIMARY KEY (user_id, badge_id)
);

CREATE TABLE IF NOT EXISTS points_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  label TEXT NOT NULL,
  points INTEGER NOT NULL,
  ref_type TEXT,
  ref_id TEXT,
  verified INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS challenges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'community',
  goal INTEGER NOT NULL,
  metric TEXT NOT NULL DEFAULT 'observations',
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  reward_points INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS restoration_sites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  site_code TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('native_planting','buckthorn','garlic_mustard')),
  species TEXT DEFAULT '',
  count INTEGER NOT NULL DEFAULT 1,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  location_label TEXT DEFAULT '',
  photo_url TEXT,
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'community_reported',
  created_by INTEGER REFERENCES users(id),
  organization_id INTEGER REFERENCES organizations(id),
  planted_on TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS restoration_observations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  site_id INTEGER NOT NULL REFERENCES restoration_sites(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  photo_url TEXT,
  height_cm REAL,
  health TEXT DEFAULT 'good',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  location_label TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 120,
  capacity INTEGER NOT NULL DEFAULT 40,
  points INTEGER NOT NULL DEFAULT 10,
  organization_id INTEGER REFERENCES organizations(id),
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS event_rsvps (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, event_id)
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_trees_org ON trees(organization_id);
CREATE INDEX IF NOT EXISTS idx_observations_tree ON observations(tree_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_org_status ON reports(org_id, status);
CREATE INDEX IF NOT EXISTS idx_reports_user ON reports(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_ledger_user ON points_ledger(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_follows_user ON tree_follows(user_id);
CREATE INDEX IF NOT EXISTS idx_inspections_org ON inspections(org_id, status);
`;

if (!usePostgres) db.exec(schema);

export async function runInTransaction(fn) {
  if (usePostgres) {
    throw new Error("runInTransaction is not supported by the Neon HTTP driver.");
  }
  db.exec("BEGIN");
  try {
    const result = await fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export async function getSetting(key, fallback = null) {
  const row = await db.prepare("SELECT value FROM settings WHERE key = ?").get(key);
  return row?.value ?? fallback;
}

export async function setSetting(key, value) {
  await db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(key, String(value));
}

export const ROOT_DIR = rootDir;
export const DATA_DIR = dataDir;
export const UPLOAD_DIR = path.join(dataDir, "uploads");
export const DB_PATH = dbPath;
