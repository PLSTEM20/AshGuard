import { db, nowIso } from "./db.js";
import { hashPassword } from "./auth.js";

const DEMO_PASSWORD = "AshGuard123!";
const PRO_PASSWORD = "AshGuardPro123!";

function offsetDate(days = 0, hours = 0, minutes = 0, base = new Date()) {
  const date = new Date(base);
  date.setDate(date.getDate() + days);
  date.setHours(10 + hours, minutes, 0, 0);
  return date.toISOString();
}

const now = new Date();
const past = (days, hours = 0) => offsetDate(-days, hours);
const future = (days, hours = 0) => offsetDate(days, hours);

const SIGN = {
  exit_holes: {
    key: "exit_holes",
    label: "Possible D-shaped exit holes",
    description: "Small D-shaped openings can be associated with adult EAB emergence, though other factors can cause bark openings.",
    confidence: 0.62,
  },
  crown_thinning: {
    key: "crown_thinning",
    label: "Thinning crown",
    description: "Reduced leaf density in the upper canopy can have many causes, including drought, root damage, and borers.",
    confidence: 0.54,
  },
  dead_branches: {
    key: "dead_branches",
    label: "Dying branches",
    description: "Deadwood in the canopy is a general stress indicator and is not specific to EAB.",
    confidence: 0.48,
  },
  bark_splitting: {
    key: "bark_splitting",
    label: "Bark splitting",
    description: "Vertical splits can appear as bark is damaged or as a tree responds to stress.",
    confidence: 0.42,
  },
  woodpecker_damage: {
    key: "woodpecker_damage",
    label: "Possible woodpecker damage",
    description: "Woodpeckers often forage on EAB larvae, leaving shallow, irregular bark wounds.",
    confidence: 0.5,
  },
};

function demoAnalysis(riskScore, signKeys = [], note = "") {
  const signs = signKeys.map((key) => SIGN[key]).filter(Boolean);
  const level = riskScore >= 7 ? "high" : riskScore >= 4 ? "moderate" : "low";
  const recommended =
    riskScore >= 7
      ? "Request a professional inspection. Avoid moving wood or bark from the site."
      : riskScore >= 4
        ? "Keep monitoring this tree and add another photo observation in 2–4 weeks."
        : "No immediate action. Revisit seasonally and report any new bark or canopy symptoms.";
  return {
    mode: "demo",
    provider: "AshGuard demonstration model",
    seeded: true,
    signs,
    riskScore,
    riskLevel: level,
    confidence: riskScore >= 7 ? "moderate" : "low",
    summary: `Sample pilot assessment suggests ${level} visual risk based on ${signs.length ? signs.map((s) => s.label.toLowerCase()).join(", ") : "no concerning visible signs"}.`,
    explanation: `${note || "This is a demonstration record."} The sample assessment weighs visible symptoms only. Ash trees can be stressed by drought, soil compaction, or other pests, so these signs alone cannot establish EAB.`,
    recommendedAction: recommended,
    disclaimer:
      "Demonstration analysis — sample output, not a live assessment of this photograph and not a diagnosis. A qualified professional must confirm EAB.",
    analyzedAt: past(1),
  };
}

const SYSTEM_NOTICE =
  "Demonstration data shown in this pilot workspace is sample material for the AshGuard prototype.";

export function seedDatabase({ reset = false } = {}) {
  if (reset) {
    const tables = [
      "event_rsvps",
      "restoration_observations",
      "restoration_sites",
      "events",
      "points_ledger",
      "user_badges",
      "mission_progress",
      "notifications",
      "inspections",
      "report_updates",
      "reports",
      "observations",
      "analyses",
      "tree_follows",
      "trees",
      "uploads",
      "sessions",
      "badges",
      "missions",
      "challenges",
      "users",
      "teams",
      "organizations",
      "settings",
    ];
    db.exec("PRAGMA foreign_keys = OFF;");
    for (const table of tables) db.exec(`DELETE FROM ${table};`);
    db.exec("DELETE FROM sqlite_sequence;");
    db.exec("PRAGMA foreign_keys = ON;");
  }

  const existing = db.prepare("SELECT COUNT(*) AS count FROM users").get();
  if (existing.count > 0) return false;

  const insertOrg = db.prepare(
    `INSERT INTO organizations
      (name, kind, service_area, center_lat, center_lng, radius_km, contact_email, phone, website, reports_enabled, access_code, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const org1 = Number(
    insertOrg.run(
      "Hennepin Urban Forest Alliance",
      "Municipal forestry & tree care",
      "West Metro · Hennepin County, Minnesota",
      44.976,
      -93.292,
      6.5,
      "foresthealth@hennepinforest.org",
      "(612) 555-0184",
      "https://hennepinforest.org",
      1,
      "ASH-PRO-2026",
      past(900),
    ).lastInsertRowid,
  );
  const org2 = Number(
    insertOrg.run(
      "Cedar Valley Conservation District",
      "Conservation district",
      "Cedar Valley watershed",
      44.8905,
      -93.402,
      4.5,
      "stewards@cedarvalleycd.org",
      "(651) 555-0120",
      "https://cedarvalleycd.org",
      0,
      "CEDAR-PRO-2026",
      past(640),
    ).lastInsertRowid,
  );

  const insertTeam = db.prepare(
    "INSERT INTO teams (name, school, region, color, code, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const teamNorth = Number(
    insertTeam.run(
      "Northfield High Green Club",
      "Northfield High School",
      "Northside",
      "#2a6442",
      "NORTHFIELD",
      past(400),
    ).lastInsertRowid,
  );
  const teamRiver = Number(
    insertTeam.run(
      "Riverbend Eco Club",
      "Riverbend Middle School",
      "Riverside",
      "#5f8f6e",
      "RIVERBEND",
      past(400),
    ).lastInsertRowid,
  );
  const teamCedar = Number(
    insertTeam.run(
      "Cedar Creek Young Naturalists",
      "Cedar Creek Elementary",
      "Cedar Creek",
      "#8a9a45",
      "CEDARCREEK",
      past(400),
    ).lastInsertRowid,
  );

  const insertUser = db.prepare(
    `INSERT INTO users
      (name, email, password_hash, role, organization_id, org_admin, certified, team_id, points, bio, city, avatar_color, title, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const addUser = (data) =>
    Number(
      insertUser.run(
        data.name,
        data.email,
        hashPassword(data.password),
        data.role,
        data.organizationId ?? null,
        data.orgAdmin ? 1 : 0,
        data.certified ? 1 : 0,
        data.teamId ?? null,
        data.points ?? 0,
        data.bio ?? "",
        data.city ?? "Minneapolis, MN",
        data.avatarColor ?? "#2a6442",
        data.title ?? "",
        data.createdAt ?? past(120),
      ).lastInsertRowid,
    );

  const maya = addUser({
    name: "Maya Chen",
    email: "maya@ashguard.app",
    password: DEMO_PASSWORD,
    role: "community",
    teamId: teamNorth,
    points: 280,
    bio: "Neighborhood tree steward, weekend birder, and chronic leaf photographer. Watching the green ash on my block.",
    city: "Minneapolis, MN",
    avatarColor: "#2a6442",
    createdAt: past(160),
  });
  const jordan = addUser({
    name: "Jordan Alvarez",
    email: "jordan@ashguard.app",
    password: DEMO_PASSWORD,
    role: "community",
    teamId: teamNorth,
    points: 340,
    bio: "Volunteer with the Northfield High Green Club. Native planting and invasive species removal.",
    city: "Minneapolis, MN",
    avatarColor: "#8a6f47",
    createdAt: past(210),
  });
  const priya = addUser({
    name: "Priya Patel",
    email: "priya@ashguard.app",
    password: DEMO_PASSWORD,
    role: "community",
    teamId: teamRiver,
    points: 225,
    bio: "Mapping the trees along my morning walk. Interested in urban canopy equity.",
    city: "St. Louis Park, MN",
    avatarColor: "#5e7a8a",
    createdAt: past(130),
  });
  const sam = addUser({
    name: "Sam Okafor",
    email: "sam@ashguard.app",
    password: DEMO_PASSWORD,
    role: "community",
    teamId: teamRiver,
    points: 195,
    bio: "Master Gardener in training. I mostly watch the older trees on my street.",
    city: "Minneapolis, MN",
    avatarColor: "#7a5f8a",
    createdAt: past(190),
  });
  const lena = addUser({
    name: "Lena Brooks",
    email: "lena@ashguard.app",
    password: DEMO_PASSWORD,
    role: "community",
    teamId: teamCedar,
    points: 160,
    bio: "Fifth-grade teacher. Our class is growing a mini forest inventory.",
    city: "Richfield, MN",
    avatarColor: "#b0794b",
    createdAt: past(95),
  });
  const noah = addUser({
    name: "Noah Kim",
    email: "noah@ashguard.app",
    password: DEMO_PASSWORD,
    role: "community",
    teamId: teamCedar,
    points: 95,
    bio: "New to tree ID, excited to learn.",
    city: "Richfield, MN",
    avatarColor: "#4b7ea1",
    createdAt: past(40),
  });
  const theo = addUser({
    name: "Theo Martin",
    email: "theo@ashguard.app",
    password: DEMO_PASSWORD,
    role: "community",
    points: 140,
    bio: "Park volunteer and amateur mycologist.",
    city: "Edina, MN",
    avatarColor: "#6d8b4f",
    createdAt: past(75),
  });
  const elena = addUser({
    name: "Dr. Elena Reyes",
    email: "elena@hennepinforest.org",
    password: PRO_PASSWORD,
    role: "professional",
    organizationId: org1,
    orgAdmin: true,
    certified: true,
    points: 0,
    bio: "Urban forest health lead. ISA Certified Arborist, focused on early detection and response.",
    city: "Minneapolis, MN",
    avatarColor: "#1f4d33",
    title: "Forest Health Lead · ISA Certified Arborist",
    createdAt: past(800),
  });
  const marcus = addUser({
    name: "Marcus Hill",
    email: "marcus@hennepinforest.org",
    password: PRO_PASSWORD,
    role: "professional",
    organizationId: org1,
    orgAdmin: false,
    certified: true,
    points: 0,
    bio: "Field inspector covering the western district. Tree risk assessment and pest surveys.",
    city: "Minneapolis, MN",
    avatarColor: "#4e6a58",
    title: "Field Inspector · Certified Arborist",
    createdAt: past(500),
  });
  const ada = addUser({
    name: "Ada Nwosu",
    email: "ada@cedarvalleycd.org",
    password: PRO_PASSWORD,
    role: "professional",
    organizationId: org2,
    orgAdmin: true,
    certified: true,
    points: 0,
    bio: "Conservation district program coordinator.",
    city: "Shakopee, MN",
    avatarColor: "#5a765e",
    title: "Conservation Programs Coordinator",
    createdAt: past(450),
  });

  const insertTree = db.prepare(
    `INSERT INTO trees
      (code, species, common_name, lat, lng, location_label, privacy, land_access, registered_by, organization_id,
       monitoring_status, review_status, confirmed_eab, risk_score, last_analysis_json, photo_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertObs = db.prepare(
    `INSERT INTO observations
      (tree_id, user_id, photo_url, notes, ai_json, ai_mode, risk_score, signs_json, type, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  function addObservation({
    treeId,
    userId,
    photo,
    notes,
    risk,
    signs = [],
    daysAgo,
    type = "community_observation",
    seedNote = "",
  }) {
    const analysis = demoAnalysis(risk, signs, seedNote);
    analysis.analyzedAt = past(daysAgo);
    const result = insertObs.run(
      treeId,
      userId,
      photo,
      notes,
      JSON.stringify(analysis),
      "demo",
      risk,
      JSON.stringify(analysis.signs),
      type,
      past(daysAgo, 2),
    );
    return Number(result.lastInsertRowid);
  }

  const treeSpecs = [
    {
      code: "ASH-1042",
      species: "Fraxinus pennsylvanica",
      common: "Green ash",
      lat: 44.9746,
      lng: -93.3055,
      label: "Lakeview Park · north grove",
      owner: maya,
      status: "inspection",
      review: "inspection_needed",
      risk: 8,
      photo: "/seed/eab-holes.jpg",
      days: 18,
    },
    {
      code: "ASH-1043",
      species: "Fraxinus pennsylvanica",
      common: "Green ash",
      lat: 44.9821,
      lng: -93.2988,
      label: "Linden Avenue · boulevard tree",
      owner: maya,
      status: "clear",
      review: "none",
      risk: 2,
      photo: "/seed/ash-canopy.jpg",
      days: 12,
    },
    {
      code: "ASH-1051",
      species: "Fraxinus americana",
      common: "White ash",
      lat: 44.9683,
      lng: -93.2891,
      label: "Willow Creek trail · east bank",
      owner: jordan,
      status: "warning",
      review: "awaiting_review",
      risk: 6,
      photo: "/seed/eab-exit-hole.jpg",
      days: 10,
    },
    {
      code: "ASH-1057",
      species: "Fraxinus pennsylvanica",
      common: "Green ash",
      lat: 44.979,
      lng: -93.314,
      label: "Lakeview Park · picnic loop",
      owner: priya,
      status: "monitor",
      review: "none",
      risk: 4,
      photo: "/seed/ash-canopy.jpg",
      days: 25,
    },
    {
      code: "ASH-1062",
      species: "Fraxinus pennsylvanica",
      common: "Green ash",
      lat: 44.9717,
      lng: -93.2818,
      label: "Harrison Street · tree pit 14",
      owner: maya,
      status: "inspection",
      review: "under_investigation",
      risk: 9,
      photo: "/seed/eab-galleries.jpg",
      days: 30,
    },
    {
      code: "ASH-1068",
      species: "Fraxinus nigra",
      common: "Black ash",
      lat: 44.9902,
      lng: -93.2765,
      label: "Cedar Creek wetland edge",
      owner: priya,
      status: "clear",
      review: "none",
      risk: 1,
      photo: "/seed/ash-canopy.jpg",
      days: 40,
    },
    {
      code: "ASH-1071",
      species: "Fraxinus pennsylvanica",
      common: "Green ash",
      lat: 44.9615,
      lng: -93.3006,
      label: "Southside community garden",
      owner: sam,
      status: "monitor",
      review: "resolved",
      risk: 5,
      photo: "/seed/ash-canopy.jpg",
      days: 35,
    },
    {
      code: "ASH-1074",
      species: "Fraxinus pennsylvanica",
      common: "Green ash",
      lat: 44.9855,
      lng: -93.2892,
      label: "Washburn Fair Oaks · grove C",
      owner: jordan,
      status: "inspection",
      review: "confirmed",
      risk: 10,
      photo: "/seed/ash-dieback.jpg",
      days: 40,
      confirmed: true,
    },
    {
      code: "ASH-1078",
      species: "Fraxinus americana",
      common: "White ash",
      lat: 44.9639,
      lng: -93.2731,
      label: "Minnehaha gateway · median",
      owner: jordan,
      status: "clear",
      review: "none",
      risk: 2,
      photo: "/seed/ash-canopy.jpg",
      days: 21,
    },
    {
      code: "ASH-1083",
      species: "Fraxinus pennsylvanica",
      common: "Green ash",
      lat: 44.9769,
      lng: -93.2925,
      label: "Private residence · exact address protected",
      owner: maya,
      status: "warning",
      review: "awaiting_review",
      risk: 6,
      photo: "/seed/eab-holes.jpg",
      days: 5,
      privacy: "restricted",
      landAccess: 0,
    },
    {
      code: "ASH-1088",
      species: "Fraxinus pennsylvanica",
      common: "Green ash",
      lat: 44.9708,
      lng: -93.3167,
      label: "Lakeview Park · south entrance",
      owner: sam,
      status: "monitor",
      review: "action_taken",
      risk: 5,
      photo: "/seed/ash-canopy.jpg",
      days: 50,
    },
    {
      code: "ASH-1091",
      species: "Fraxinus pennsylvanica",
      common: "Green ash",
      lat: 44.9876,
      lng: -93.3084,
      label: "Bryant Square · playground edge",
      owner: priya,
      status: "warning",
      review: "none",
      risk: 6,
      photo: "/seed/eab-exit-hole.jpg",
      days: 6,
    },
  ];

  const treeIds = {};
  treeSpecs.forEach((spec) => {
    const analysis = demoAnalysis(spec.risk, [], "Sample pilot record.");
    const id = Number(
      insertTree.run(
        spec.code,
        spec.species,
        spec.common,
        spec.lat,
        spec.lng,
        spec.label,
        spec.privacy ?? "public",
        spec.landAccess ?? 1,
        spec.owner,
        org1,
        spec.status,
        spec.review,
        spec.confirmed ? 1 : 0,
        spec.risk,
        JSON.stringify(analysis),
        spec.photo,
        past(spec.days, 1),
        past(Math.min(spec.days, 2), 3),
      ).lastInsertRowid,
    );
    treeIds[spec.code] = id;
  });

  const t1 = treeIds["ASH-1042"];
  const t2 = treeIds["ASH-1043"];
  const t3 = treeIds["ASH-1051"];
  const t4 = treeIds["ASH-1057"];
  const t5 = treeIds["ASH-1062"];
  const t6 = treeIds["ASH-1068"];
  const t7 = treeIds["ASH-1071"];
  const t8 = treeIds["ASH-1074"];
  const t9 = treeIds["ASH-1078"];
  const t10 = treeIds["ASH-1083"];
  const t11 = treeIds["ASH-1088"];
  const t12 = treeIds["ASH-1091"];

  const o1a = addObservation({
    treeId: t1,
    userId: maya,
    photo: "/seed/eab-holes.jpg",
    notes: "Small D-shaped holes low on the trunk. Bark feels flaky nearby.",
    risk: 7,
    signs: ["exit_holes", "bark_splitting"],
    daysAgo: 18,
  });
  const o1b = addObservation({
    treeId: t1,
    userId: maya,
    photo: "/seed/eab-exit-hole.jpg",
    notes: "Revisited after the windstorm. More openings are visible on the south side.",
    risk: 8,
    signs: ["exit_holes", "bark_splitting"],
    daysAgo: 5,
  });
  const o2 = addObservation({
    treeId: t2,
    userId: maya,
    photo: "/seed/ash-canopy.jpg",
    notes: "Full canopy, supple leaves. No bark symptoms visible from the sidewalk.",
    risk: 2,
    signs: [],
    daysAgo: 12,
  });
  const o3a = addObservation({
    treeId: t3,
    userId: jordan,
    photo: "/seed/eab-exit-hole.jpg",
    notes: "A few holes near eye level. Could also be old branch stubs.",
    risk: 6,
    signs: ["exit_holes"],
    daysAgo: 10,
  });
  const o3b = addObservation({
    treeId: t3,
    userId: jordan,
    photo: "/seed/eab-exit-hole.jpg",
    notes: "Checked again today. Holes look more distinctly D-shaped.",
    risk: 7,
    signs: ["exit_holes", "crown_thinning"],
    daysAgo: 2,
  });
  const o4 = addObservation({
    treeId: t4,
    userId: priya,
    photo: "/seed/ash-canopy.jpg",
    notes: "Slightly sparse upper crown compared with nearby ash.",
    risk: 4,
    signs: ["crown_thinning"],
    daysAgo: 25,
  });
  const o5a = addObservation({
    treeId: t5,
    userId: maya,
    photo: "/seed/eab-galleries.jpg",
    notes: "Bark peeled back near a wound. S-shaped galleries visible underneath.",
    risk: 9,
    signs: ["exit_holes", "woodpecker_damage", "bark_splitting"],
    daysAgo: 30,
  });
  const o5b = addObservation({
    treeId: t5,
    userId: maya,
    photo: "/seed/eab-holes.jpg",
    notes: "Revisit with county staff. Three exit holes counted on the trunk section.",
    risk: 9,
    signs: ["exit_holes", "bark_splitting"],
    daysAgo: 9,
  });
  const o6 = addObservation({
    treeId: t6,
    userId: priya,
    photo: "/seed/ash-canopy.jpg",
    notes: "Wetland edge tree, healthy leaves. No visible damage.",
    risk: 1,
    signs: [],
    daysAgo: 40,
  });
  const o7a = addObservation({
    treeId: t7,
    userId: sam,
    photo: "/seed/ash-canopy.jpg",
    notes: "Thin top canopy but lots of new growth lower down.",
    risk: 5,
    signs: ["crown_thinning"],
    daysAgo: 35,
  });
  const o7b = addObservation({
    treeId: t7,
    userId: sam,
    photo: "/seed/eab-exit-hole.jpg",
    notes: "One suspicious opening near the fence.",
    risk: 6,
    signs: ["exit_holes"],
    daysAgo: 15,
  });
  const o7c = addObservation({
    treeId: t7,
    userId: sam,
    photo: "/seed/ash-canopy.jpg",
    notes: "After pruning, canopy looks a little lighter. No new holes observed.",
    risk: 3,
    signs: [],
    daysAgo: 8,
  });
  const o8a = addObservation({
    treeId: t8,
    userId: jordan,
    photo: "/seed/eab-exit-hole.jpg",
    notes: "Multiple exit holes and woodpecker foraging at the base.",
    risk: 8,
    signs: ["exit_holes", "woodpecker_damage"],
    daysAgo: 40,
  });
  const o8b = addObservation({
    treeId: t8,
    userId: jordan,
    photo: "/seed/ash-dieback.jpg",
    notes: "Canopy has declined sharply since first report. Professional confirmation on file.",
    risk: 10,
    signs: ["crown_thinning", "dead_branches", "exit_holes"],
    daysAgo: 7,
  });
  const o9 = addObservation({
    treeId: t9,
    userId: jordan,
    photo: "/seed/ash-canopy.jpg",
    notes: "Leaf litter inspection looked clean. No visible exit holes.",
    risk: 2,
    signs: [],
    daysAgo: 21,
  });
  const o10 = addObservation({
    treeId: t10,
    userId: maya,
    photo: "/seed/eab-holes.jpg",
    notes: "Holes on a private yard tree. Owner gave permission to share photos with the city, not the address.",
    risk: 6,
    signs: ["exit_holes"],
    daysAgo: 5,
  });
  const o11a = addObservation({
    treeId: t11,
    userId: sam,
    photo: "/seed/eab-exit-hole.jpg",
    notes: "Dieback on two limbs plus a possible exit hole.",
    risk: 7,
    signs: ["dead_branches", "exit_holes"],
    daysAgo: 50,
  });
  const o11b = addObservation({
    treeId: t11,
    userId: sam,
    photo: "/seed/ash-canopy.jpg",
    notes: "Affected limb removed by the city crew. Monitoring the remaining canopy.",
    risk: 5,
    signs: ["dead_branches"],
    daysAgo: 20,
  });
  const o12 = addObservation({
    treeId: t12,
    userId: priya,
    photo: "/seed/eab-exit-hole.jpg",
    notes: "Possible old exit hole near the playground. Wanted to log it before deciding on a report.",
    risk: 6,
    signs: ["exit_holes"],
    daysAgo: 6,
  });

  for (const [treeId, observationId] of [
    [t1, o1b],
    [t2, o2],
    [t3, o3b],
    [t4, o4],
    [t5, o5b],
    [t6, o6],
    [t7, o7c],
    [t8, o8b],
    [t9, o9],
    [t10, o10],
    [t11, o11b],
    [t12, o12],
  ]) {
    db.prepare(
      "UPDATE observations SET ai_json = (SELECT ai_json FROM observations WHERE id = ?), risk_score = (SELECT risk_score FROM observations WHERE id = ?) WHERE id = ?",
    ).run(observationId, observationId, observationId);
    db.prepare(
      "UPDATE trees SET photo_url = (SELECT photo_url FROM observations WHERE id = ?), risk_score = COALESCE((SELECT risk_score FROM observations WHERE id = ?), risk_score) WHERE id = ?",
    ).run(observationId, observationId, treeId);
  }

  const insertReport = db.prepare(
    `INSERT INTO reports
      (ticket, tree_id, user_id, observation_id, org_id, status, priority, delivery_status, title, description,
       ai_json, photo_url, lat, lng, assigned_to, confirmed_by, confirmed_at, requested_inspection, verified_awarded, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  function addReport(data) {
    const analysisRow = db
      .prepare("SELECT ai_json, photo_url FROM observations WHERE id = ?")
      .get(data.observationId);
    const result = insertReport.run(
      data.ticket,
      data.treeId,
      data.userId,
      data.observationId,
      data.orgId,
      data.status,
      data.priority,
      data.deliveryStatus ?? "delivered",
      data.title,
      data.description,
      analysisRow?.ai_json ?? null,
      analysisRow?.photo_url ?? null,
      data.lat,
      data.lng,
      data.assignedTo ?? null,
      data.confirmedBy ?? null,
      data.confirmedAt ?? null,
      data.requestedInspection ? 1 : 0,
      data.status === "new_report" ? 0 : 1,
      data.createdAt,
      data.updatedAt,
    );
    return Number(result.lastInsertRowid);
  }

  const r1 = addReport({
    ticket: "RPT-2026-0142",
    treeId: t1,
    userId: maya,
    observationId: o1a,
    orgId: org1,
    status: "inspection_needed",
    priority: "high",
    title: "Possible EAB exit holes on park ash",
    description:
      "I found several small D-shaped holes on the lower trunk of the large green ash near the north path. Bark is flaking and there are some narrow splits. Requesting a professional inspection.",
    lat: 44.9746,
    lng: -93.3055,
    assignedTo: marcus,
    requestedInspection: true,
    createdAt: past(16, 1),
    updatedAt: past(2, 2),
  });
  const r2 = addReport({
    ticket: "RPT-2026-0178",
    treeId: t3,
    userId: jordan,
    observationId: o3b,
    orgId: org1,
    status: "new_report",
    priority: "high",
    title: "Suspicious holes on trail-side white ash",
    description:
      "Small openings near eye level on the east bank of Willow Creek. I rechecked two days ago and they look more D-shaped. Could be old branch damage, but wanted it on the record.",
    lat: 44.9683,
    lng: -93.2891,
    createdAt: past(2, 3),
    updatedAt: past(2, 3),
  });
  const r3 = addReport({
    ticket: "RPT-2026-0165",
    treeId: t5,
    userId: maya,
    observationId: o5b,
    orgId: org1,
    status: "under_investigation",
    priority: "urgent",
    title: "Larval galleries under loose bark",
    description:
      "County staff asked me to add a follow-up observation. The bark lifted easily near an old wound and I could see winding galleries underneath. Three exit holes counted on the trunk.",
    lat: 44.9717,
    lng: -93.2818,
    assignedTo: elena,
    requestedInspection: true,
    createdAt: past(29, 2),
    updatedAt: past(1, 4),
  });
  const r4 = addReport({
    ticket: "RPT-2026-0119",
    treeId: t7,
    userId: sam,
    observationId: o7b,
    orgId: org1,
    status: "resolved",
    priority: "normal",
    title: "Single hole and thin canopy at community garden",
    description:
      "One possible opening low on the trunk near the compost fence. The upper canopy is thinner than last year.",
    lat: 44.9615,
    lng: -93.3006,
    assignedTo: marcus,
    createdAt: past(35, 3),
    updatedAt: past(8, 2),
  });
  const r5 = addReport({
    ticket: "RPT-2026-0106",
    treeId: t8,
    userId: jordan,
    observationId: o8a,
    orgId: org1,
    status: "confirmed_eab",
    priority: "urgent",
    title: "Multiple exit holes and woodpecker damage",
    description:
      "Several D-shaped holes around the base, plus fresh woodpecker foraging. This tree is in a dense grove with other ash.",
    lat: 44.9855,
    lng: -93.2892,
    assignedTo: elena,
    requestedInspection: true,
    confirmedBy: elena,
    confirmedAt: past(6, 4),
    createdAt: past(40, 4),
    updatedAt: past(6, 4),
  });
  const r6 = addReport({
    ticket: "RPT-2026-0181",
    treeId: t10,
    userId: maya,
    observationId: o10,
    orgId: org1,
    status: "pending_review",
    priority: "normal",
    title: "Trunk holes on private yard ash",
    description:
      "The owner gave permission to share the photos with the city but asked that the street address stay private. Holes and flaking bark visible on the trunk.",
    lat: 44.9769,
    lng: -93.2925,
    requestedInspection: false,
    createdAt: past(5, 2),
    updatedAt: past(5, 2),
  });
  const r7 = addReport({
    ticket: "RPT-2026-0093",
    treeId: t11,
    userId: sam,
    observationId: o11a,
    orgId: org1,
    status: "action_taken",
    priority: "high",
    title: "Declining limbs with possible exit hole",
    description:
      "Two limbs are not leafing out and there is one possible exit hole at chest height.",
    lat: 44.9708,
    lng: -93.3167,
    assignedTo: marcus,
    requestedInspection: true,
    createdAt: past(50, 2),
    updatedAt: past(20, 5),
  });

  const insertUpdate = db.prepare(
    `INSERT INTO report_updates
      (report_id, author_id, author_name, author_role, kind, message, old_status, new_status, is_public, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  function addUpdate(reportId, data) {
    insertUpdate.run(
      reportId,
      data.authorId ?? null,
      data.authorName ?? "AshGuard routing",
      data.authorRole ?? "system",
      data.kind ?? "status",
      data.message,
      data.oldStatus ?? null,
      data.newStatus ?? null,
      data.isPublic === false ? 0 : 1,
      data.at,
    );
  }

  addUpdate(r1, {
    message:
      "Report received and routed to Hennepin Urban Forest Alliance because the tree is inside the active service area.",
    newStatus: "new_report",
    at: past(16, 1),
  });
  addUpdate(r1, {
    authorId: marcus,
    authorName: "Marcus Hill",
    authorRole: "professional",
    kind: "note",
    message:
      "Thank you, Maya. The close-up helps. I have added this tree to the priority inspection queue and will look for galleries and exit holes from the ground and canopy.",
    newStatus: "inspection_needed",
    oldStatus: "new_report",
    at: past(14, 3),
  });
  addUpdate(r1, {
    authorId: marcus,
    authorName: "Marcus Hill",
    authorRole: "professional",
    kind: "status",
    message:
      "Inspection scheduled for this week. Please leave any loose bark and wood in place until we visit.",
    oldStatus: "inspection_needed",
    newStatus: "inspection_needed",
    at: past(2, 2),
  });

  addUpdate(r2, {
    message: "Report received and routed to Hennepin Urban Forest Alliance.",
    newStatus: "new_report",
    at: past(2, 3),
  });
  addUpdate(r2, {
    message:
      "Follow-up photo added by the reporter. The report is waiting in the professional review queue.",
    oldStatus: "new_report",
    newStatus: "new_report",
    at: past(1, 5),
  });

  addUpdate(r3, {
    message: "Report received and routed to Hennepin Urban Forest Alliance.",
    newStatus: "new_report",
    at: past(29, 2),
  });
  addUpdate(r3, {
    authorId: elena,
    authorName: "Dr. Elena Reyes",
    authorRole: "professional",
    message:
      "The gallery photo is compelling and warrants a site visit. Moving to active investigation. Do not remove the tree or transport wood yet.",
    oldStatus: "new_report",
    newStatus: "under_investigation",
    at: past(27, 3),
  });
  addUpdate(r3, {
    authorId: elena,
    authorName: "Dr. Elena Reyes",
    authorRole: "professional",
    kind: "note",
    message:
      "Field visit confirmed for tomorrow morning with the city forestry crew. We will sample the trunk and inspect the neighboring ash.",
    oldStatus: "under_investigation",
    newStatus: "under_investigation",
    at: past(1, 4),
  });

  addUpdate(r4, {
    message: "Report received and routed to Hennepin Urban Forest Alliance.",
    newStatus: "new_report",
    at: past(35, 3),
  });
  addUpdate(r4, {
    authorId: marcus,
    authorName: "Marcus Hill",
    authorRole: "professional",
    message: "Inspection booked. The single opening may be an old branch wound.",
    oldStatus: "new_report",
    newStatus: "inspection_needed",
    at: past(30, 2),
  });
  addUpdate(r4, {
    authorId: marcus,
    authorName: "Marcus Hill",
    authorRole: "professional",
    message:
      "Visited on site. No EAB adults, larvae, or fresh galleries observed. One old branch wound. Deadwood was pruned and the canopy will be monitored through next season.",
    oldStatus: "inspection_needed",
    newStatus: "resolved",
    at: past(8, 2),
  });
  addUpdate(r4, {
    message: "Status set to Resolved / Monitoring. A seasonal follow-up is on the care calendar.",
    oldStatus: "resolved",
    newStatus: "resolved",
    at: past(8, 1),
  });

  addUpdate(r5, {
    message: "Report received and routed to Hennepin Urban Forest Alliance.",
    newStatus: "new_report",
    at: past(40, 4),
  });
  addUpdate(r5, {
    authorId: elena,
    authorName: "Dr. Elena Reyes",
    authorRole: "professional",
    message:
      "Priority site visit completed. D-shaped exit holes, split bark, and larval galleries were present. Emerald ash borer is confirmed on this tree. Neighboring ash will be assessed this week.",
    oldStatus: "new_report",
    newStatus: "confirmed_eab",
    at: past(6, 4),
  });

  addUpdate(r6, {
    message:
      "Report received and routed to Hennepin Urban Forest Alliance. The exact address is restricted to the reporter and authorized professionals.",
    newStatus: "new_report",
    at: past(5, 2),
  });
  addUpdate(r6, {
    authorName: "AshGuard review queue",
    message: "Photographs and location are under professional review.",
    oldStatus: "new_report",
    newStatus: "pending_review",
    at: past(5, 1),
  });

  addUpdate(r7, {
    message: "Report received and routed to Hennepin Urban Forest Alliance.",
    newStatus: "new_report",
    at: past(50, 2),
  });
  addUpdate(r7, {
    authorId: marcus,
    authorName: "Marcus Hill",
    authorRole: "professional",
    message:
      "Site visit completed. One limb was removed after an old wound failed. No live EAB life stages found in the removed section. Follow-up monitoring is scheduled.",
    oldStatus: "inspection_needed",
    newStatus: "action_taken",
    at: past(20, 5),
  });

  const insertInspection = db.prepare(
    `INSERT INTO inspections
      (report_id, tree_id, professional_id, org_id, scheduled_for, completed_at, findings, internal_notes, actions_taken,
       eab_confirmed, follow_up_date, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  insertInspection.run(
    r1,
    t1,
    marcus,
    org1,
    future(3, 1),
    null,
    "",
    "",
    "",
    0,
    null,
    "scheduled",
    past(2, 2),
    past(2, 2),
  );
  insertInspection.run(
    r3,
    t5,
    elena,
    org1,
    future(1, 0),
    null,
    "",
    "Bring increment borer, camera, and sample bags. Notify parks crew about restricted access.",
    "",
    0,
    null,
    "scheduled",
    past(1, 3),
    past(1, 3),
  );
  insertInspection.run(
    r4,
    t7,
    marcus,
    org1,
    past(10, 1),
    past(8, 2),
    "No EAB adults, larvae, or fresh galleries observed. One old branch wound on the west side. Canopy thinning is consistent with prior drought stress.",
    "Owner requested a copy of the follow-up plan.",
    "Pruned deadwood and removed one broken branch. Scheduled seasonal monitoring.",
    0,
    future(110),
    "completed",
    past(30, 2),
    past(8, 2),
  );
  insertInspection.run(
    r5,
    t8,
    elena,
    org1,
    past(8, 0),
    past(7, 3),
    "D-shaped exit holes, split bark, and S-shaped larval galleries observed on the south trunk. Canopy decline is advanced. EAB confirmed by a certified arborist.",
    "Coordinate with parks department on removal windows and wood disposal.",
    "Tree flagged for removal. Wood must be chipped or disposed of according to county protocol. Adjacent ash trees marked for survey.",
    1,
    future(30),
    "completed",
    past(9, 1),
    past(6, 4),
  );
  insertInspection.run(
    r7,
    t11,
    marcus,
    org1,
    past(22, 1),
    past(20, 5),
    "No live EAB life stages in the removed limb. The exit-like opening was an old branch scar. Remaining canopy shows moderate dieback.",
    "",
    "Removed the failed limb, pruned deadwood, and scheduled a seasonal recheck.",
    0,
    future(90),
    "completed",
    past(24, 1),
    past(20, 5),
  );

  const insertMission = db.prepare(
    `INSERT INTO missions
      (key, title, description, type, points, target, action_key, icon, cta_label, cta_link, active, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
  );
  insertMission.run(
    "first_watch",
    "First Watch",
    "Register your first ash tree and add a baseline photograph.",
    "monitoring",
    25,
    1,
    "register_tree",
    "scan",
    "Register a tree",
    "/scan",
    10,
  );
  insertMission.run(
    "grove_regular",
    "Grove Regular",
    "Return to a tree you already monitor on a different day.",
    "monitoring",
    25,
    1,
    "revisit_tree",
    "revisit",
    "Open my trees",
    "/my-trees",
    20,
  );
  insertMission.run(
    "ash_ambassador",
    "Ash Ambassador",
    "Add three useful photo observations to the community record.",
    "monitoring",
    40,
    3,
    "observation",
    "camera",
    "Scan a tree",
    "/scan",
    30,
  );
  insertMission.run(
    "report_to_protect",
    "Report to Protect",
    "Submit a report that reaches professional review. Points are awarded only after a professional verifies it.",
    "reporting",
    30,
    1,
    "reviewed_report",
    "shield",
    "View my reports",
    "/my-trees?tab=reports",
    40,
  );
  insertMission.run(
    "restoration_roots",
    "Restoration Roots",
    "Add a native tree planting to the restoration tracker.",
    "restoration",
    40,
    1,
    "restoration_planting",
    "sprout",
    "Log a planting",
    "/restoration?tab=plant",
    50,
  );
  insertMission.run(
    "invasive_watch",
    "Invasive Watch",
    "Report two patches of buckthorn or garlic mustard.",
    "restoration",
    30,
    2,
    "invasive_report",
    "alert",
    "Report an invasive",
    "/restoration?tab=invasives",
    60,
  );
  insertMission.run(
    "community_canopy",
    "Community Canopy",
    "Join a local restoration or monitoring event.",
    "community",
    20,
    1,
    "event_attendance",
    "users",
    "Browse events",
    "/restoration?tab=events",
    70,
  );
  insertMission.run(
    "growth_observer",
    "Growth Observer",
    "Record a growth or health check on a newly planted tree.",
    "restoration",
    25,
    1,
    "growth_observation",
    "ruler",
    "Track a sapling",
    "/restoration?tab=plant",
    80,
  );

  const missionRows = db.prepare("SELECT * FROM missions").all();
  const missionByKey = Object.fromEntries(missionRows.map((m) => [m.key, m]));
  const insertProgress = db.prepare(
    `INSERT INTO mission_progress (user_id, mission_id, progress, completed_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, mission_id) DO UPDATE SET progress = excluded.progress, completed_at = excluded.completed_at`,
  );
  for (const [key, progress] of [
    ["first_watch", 1],
    ["grove_regular", 1],
    ["ash_ambassador", 2],
    ["report_to_protect", 1],
    ["restoration_roots", 1],
    ["invasive_watch", 1],
    ["growth_observer", 1],
  ]) {
    const mission = missionByKey[key];
    insertProgress.run(
      maya,
      mission.id,
      progress,
      progress >= mission.target ? past(6) : null,
    );
  }
  for (const [key, progress] of [
    ["first_watch", 3],
    ["grove_regular", 4],
    ["ash_ambassador", 5],
    ["report_to_protect", 1],
    ["restoration_roots", 2],
    ["invasive_watch", 2],
    ["community_canopy", 1],
    ["growth_observer", 3],
  ]) {
    const mission = missionByKey[key];
    insertProgress.run(jordan, mission.id, progress, past(4));
  }

  const insertBadge = db.prepare(
    "INSERT INTO badges (key, name, description, icon, color, criteria, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  insertBadge.run(
    "explorer",
    "Ash Tree Explorer",
    "Registered your first ash tree in the community inventory.",
    "compass",
    "#2a6442",
    "Register 1 tree",
    10,
  );
  insertBadge.run(
    "detective",
    "EAB Detective",
    "Contributed a report that reached professional review.",
    "search",
    "#b2732c",
    "Have a report reviewed by a professional",
    20,
  );
  insertBadge.run(
    "guardian",
    "Forest Guardian",
    "Added five useful photo observations to monitored trees.",
    "shield",
    "#30614a",
    "Add 5 photo observations",
    30,
  );
  insertBadge.run(
    "biodiversity",
    "Biodiversity Hero",
    "Helped track native plantings or restore habitat.",
    "flower",
    "#7c9440",
    "Contribute to restoration",
    40,
  );
  insertBadge.run(
    "protector",
    "Tree Protector",
    "Followed and monitored five different trees over time.",
    "trees",
    "#457a62",
    "Monitor 5 distinct trees",
    50,
  );
  const badgeRows = db.prepare("SELECT * FROM badges").all();
  const badgeByKey = Object.fromEntries(badgeRows.map((b) => [b.key, b]));
  const grantBadge = db.prepare(
    "INSERT OR IGNORE INTO user_badges (user_id, badge_id, awarded_at) VALUES (?, ?, ?)",
  );
  [["explorer", 30], ["detective", 8], ["guardian", 6], ["biodiversity", 9]].forEach(
    ([key, days]) => grantBadge.run(maya, badgeByKey[key].id, past(days)),
  );
  ["explorer", "detective", "guardian", "biodiversity"].forEach((key) =>
    grantBadge.run(jordan, badgeByKey[key].id, past(12)),
  );
  ["explorer"].forEach((key) => grantBadge.run(priya, badgeByKey[key].id, past(18)));
  ["explorer", "biodiversity"].forEach((key) =>
    grantBadge.run(sam, badgeByKey[key].id, past(20)),
  );
  ["explorer"].forEach((key) => grantBadge.run(lena, badgeByKey[key].id, past(22)));

  const insertLedger = db.prepare(
    "INSERT INTO points_ledger (user_id, action, label, points, ref_type, ref_id, verified, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
  );
  const mayaLedger = [
    [30, "tree_registration", "Registered ASH-1062", 20, "tree", String(t5)],
    [30, "photo_observation", "Useful field photograph", 15, "tree", String(t5)],
    [28, "mission_bonus", "Mission complete · First Watch", 25, "mission", "first_watch"],
    [18, "tree_registration", "Registered ASH-1042", 20, "tree", String(t1)],
    [18, "photo_observation", "Useful field photograph", 15, "tree", String(t1)],
    [12, "tree_registration", "Registered ASH-1043", 20, "tree", String(t2)],
    [12, "photo_observation", "Useful field photograph", 15, "tree", String(t2)],
    [9, "restoration_native", "Logged native planting · Willow Creek cohort", 40, "restoration", "site"],
    [8, "report_reviewed", "Professional review completed · protection bonus", 25, "report", String(r1)],
    [4, "challenge_bonus", "November Ash Watch check-in", 10, "challenge", "ash_watch"],
    [3, "tree_revisit", "Revisited ASH-1062", 20, "tree", String(t5)],
    [2, "photo_observation", "Useful field photograph", 15, "tree", String(t1)],
    [1, "mission_bonus", "Mission complete · Grove Regular", 25, "mission", "grove_regular"],
    [0, "photo_observation", "Useful field photograph", 15, "tree", String(t10)],
  ];
  for (const row of mayaLedger) {
    insertLedger.run(maya, row[1], row[2], row[3], row[4], row[5], past(row[0], 2));
  }
  const seededLedger = [
    [jordan, 210, "tree_registration", "Registered ASH-1074", 20, "tree", String(t8)],
    [jordan, 205, "restoration_native", "Logged native planting · Riverbend orchard", 40, "restoration", "site"],
    [jordan, 180, "mission_bonus", "Mission complete · Ash Ambassador", 40, "mission", "ash_ambassador"],
    [jordan, 120, "report_reviewed", "Professional review completed · protection bonus", 25, "report", String(r5)],
    [jordan, 60, "team_bonus", "School canopy challenge points", 40, "team", "northfield"],
    [priya, 130, "tree_registration", "Registered ASH-1057", 20, "tree", String(t4)],
    [priya, 120, "photo_observation", "Useful field photograph", 15, "tree", String(t12)],
    [priya, 80, "mission_bonus", "Mission complete · Growth Observer", 25, "mission", "growth_observer"],
    [sam, 120, "report_reviewed", "Professional review completed · protection bonus", 25, "report", String(r7)],
    [sam, 100, "tree_revisit", "Revisited ASH-1071", 20, "tree", String(t7)],
    [sam, 70, "restoration_invasive", "Buckthorn patch report", 15, "restoration", "buckthorn"],
    [lena, 70, "tree_registration", "Registered campus ash", 20, "tree", "9"],
    [lena, 50, "photo_observation", "Useful field photograph", 15, "tree", "9"],
    [noah, 40, "tree_registration", "Registered schoolyard ash", 20, "tree", "10"],
    [theo, 90, "restoration_invasive", "Garlic mustard patch report", 15, "restoration", "garlic"],
    [theo, 70, "photo_observation", "Useful field photograph", 15, "tree", "11"],
  ];
  for (const row of seededLedger) {
    insertLedger.run(row[0], row[2], row[3], row[4], row[5], row[6], past(row[1], 1));
  }

  const insertFollow = db.prepare(
    "INSERT OR IGNORE INTO tree_follows (user_id, tree_id, created_at) VALUES (?, ?, ?)",
  );
  insertFollow.run(maya, t3, past(8));
  insertFollow.run(maya, t5, past(10));
  insertFollow.run(maya, t8, past(5));
  insertFollow.run(maya, t12, past(3));
  insertFollow.run(jordan, t1, past(7));

  const insertNotification = db.prepare(
    `INSERT INTO notifications (user_id, category, kind, title, body, link, read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  insertNotification.run(
    maya,
    "reports",
    "status",
    "Inspection scheduled for ASH-1042",
    "Marcus Hill scheduled a professional inspection and asked that loose bark and wood stay in place.",
    `/trees/${t1}`,
    0,
    past(2, 2),
  );
  insertNotification.run(
    maya,
    "missions",
    "challenge",
    "You are 1 observation away from Ash Ambassador",
    "Your next photo observation completes the mission and adds 40 bonus points.",
    "/rewards",
    0,
    past(1, 3),
  );
  insertNotification.run(
    maya,
    "community",
    "event",
    "Native Canopy Planting Day is coming up",
    "Join the Hennepin alliance and your neighbors at Willow Creek Park. Tools and seedlings provided.",
    "/restoration?tab=events",
    0,
    past(0, 7),
  );
  insertNotification.run(
    maya,
    "reports",
    "confirmed",
    "Professional confirmation on ASH-1074",
    "Dr. Elena Reyes confirmed EAB on a tree you follow. Read the public professional findings.",
    `/trees/${t8}`,
    1,
    past(6, 4),
  );
  insertNotification.run(
    maya,
    "missions",
    "badge",
    "Forest Guardian badge earned",
    "Five useful photo observations added to the community record. Thank you for staying curious.",
    "/rewards",
    1,
    past(9, 1),
  );
  insertNotification.run(
    maya,
    "community",
    "mission",
    "Grove Regular mission complete",
    "Your revisit to ASH-1062 earned 25 bonus points.",
    "/rewards",
    1,
    past(10, 2),
  );
  insertNotification.run(
    elena,
    "reports",
    "urgent",
    "Urgent inspection tomorrow · RPT-2026-0165",
    "The Harrison Street report is still under investigation. Inspection kit prepared for the field visit.",
    "/pro/reports/3",
    0,
    past(1, 2),
  );
  insertNotification.run(
    elena,
    "reports",
    "new",
    "New report awaiting triage · RPT-2026-0178",
    "A trail-side white ash report is waiting in the review queue.",
    "/pro/reports/2",
    0,
    past(2, 3),
  );
  insertNotification.run(
    elena,
    "system",
    "report",
    "Weekly service-area summary ready",
    "12 monitored trees, 7 open reports, and 1 confirmed EAB finding this season.",
    "/pro",
    1,
    past(1, 1),
  );

  const insertRestoration = db.prepare(
    `INSERT INTO restoration_sites
      (site_code, kind, species, count, lat, lng, location_label, photo_url, notes, status, created_by, organization_id, planted_on, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const rs1 = Number(
    insertRestoration.run(
      "RST-014",
      "native_planting",
      "Quercus rubra · Acer rubrum · Tilia americana",
      12,
      44.9698,
      -93.2992,
      "Willow Creek Park · east meadow",
      null,
      "Replacement canopy cohort planted with the Northfield Green Club. Mulch rings installed; watering rotation set for the first season.",
      "coordinator_verified",
      maya,
      org1,
      past(62),
      past(62),
    ).lastInsertRowid,
  );
  const rs2 = Number(
    insertRestoration.run(
      "RST-019",
      "native_planting",
      "Fraxinus americana · Prunus virginiana",
      8,
      44.9834,
      -93.3077,
      "Lakeview Park · west edge",
      null,
      "Diversity planting to replace ash canopy lost in the 2024 storm. Protective cages on all eight saplings.",
      "coordinator_verified",
      jordan,
      org1,
      past(38),
      past(38),
    ).lastInsertRowid,
  );
  const rs3 = Number(
    insertRestoration.run(
      "RST-031",
      "native_planting",
      "Carya ovata · Amelanchier laevis",
      20,
      44.9618,
      -93.2862,
      "Southside garden expansion",
      null,
      "Understory and nut-bearing species added along the garden's north fence.",
      "community_reported",
      priya,
      org1,
      past(12),
      past(12),
    ).lastInsertRowid,
  );
  const rs4 = Number(
    insertRestoration.run(
      "RST-042",
      "buckthorn",
      "Rhamnus cathartica",
      1,
      44.9948,
      -93.3159,
      "Cedar Creek trail · west bank",
      "/seed/buckthorn.jpg",
      "Dense buckthorn thicket with berries, crowding out native understory near the bridge.",
      "community_reported",
      sam,
      org1,
      null,
      past(7),
    ).lastInsertRowid,
  );
  const rs5 = Number(
    insertRestoration.run(
      "RST-043",
      "garlic_mustard",
      "Alliaria petiolata",
      1,
      44.9571,
      -93.3142,
      "Minnehaha woods · south loop",
      "/seed/garlic-mustard.jpg",
      "A patch roughly 4 by 6 meters in the woodland understory. Not yet flowering in most of the patch.",
      "coordinator_verified",
      theo,
      org1,
      null,
      past(16),
    ).lastInsertRowid,
  );
  const insertGrowth = db.prepare(
    "INSERT INTO restoration_observations (site_id, user_id, photo_url, height_cm, health, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  insertGrowth.run(
    rs1,
    maya,
    null,
    86,
    "good",
    "Red oak saplings have new leader growth; mulch still holding moisture.",
    past(20),
  );
  insertGrowth.run(
    rs1,
    jordan,
    null,
    92,
    "good",
    "Second measurement. One sapling lost leaves to browsing; cage repaired.",
    past(5),
  );
  insertGrowth.run(
    rs2,
    jordan,
    null,
    74,
    "excellent",
    "Strong spring flush on the white ash replacements. Watering schedule on track.",
    past(9),
  );

  const insertEvent = db.prepare(
    `INSERT INTO events
      (title, description, lat, lng, location_label, starts_at, duration_minutes, capacity, points, organization_id, active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
  );
  const event1 = Number(
    insertEvent.run(
      "Native Canopy Planting Day",
      "Plant 40 native saplings, refresh mulch rings, and learn proper bare-root planting from city foresters. Gloves, tools, and warm drinks provided.",
      44.9698,
      -93.2992,
      "Willow Creek Park · east meadow",
      future(5, 0),
      150,
      45,
      10,
      org1,
    ).lastInsertRowid,
  );
  insertEvent.run(
    "Buckthorn Bust & Bonfire",
    "Help clear invasive buckthorn from the creek corridor. A certified burn pile will be supervised by the parks crew. Bring closed-toe shoes.",
    44.9948,
    -93.3159,
    "Cedar Creek trail · west trailhead",
    future(12, 1),
    180,
    35,
    10,
    org1,
  );
  insertEvent.run(
    "Seedling Care Workshop",
    "Bring your questions about watering, mulching, and early pruning. We will measure the Willow Creek planting cohort together.",
    44.9834,
    -93.3077,
    "Lakeview Park pavilion",
    future(19, 2),
    90,
    30,
    10,
    org1,
  );
  db.prepare(
    "INSERT INTO event_rsvps (user_id, event_id, created_at) VALUES (?, ?, ?)",
  ).run(maya, event1, past(2));

  const insertChallenge = db.prepare(
    `INSERT INTO challenges (title, description, type, goal, metric, starts_at, ends_at, reward_points, active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
  );
  insertChallenge.run(
    "November Ash Watch",
    "Community members are adding a fresh photo observation to at-risk ash trees this month. Every verified observation improves the regional early-detection map.",
    "community",
    60,
    "observations",
    past(120, 0),
    future(24, 0),
    50,
  );
  insertChallenge.run(
    "Canopy Comeback",
    "Track native plantings, remove invasive understory, and care for newly planted saplings across the pilot neighborhoods.",
    "restoration",
    25,
    "restoration",
    past(120, 0),
    future(40, 0),
    75,
  );
  insertChallenge.run(
    "School Canopy Cup",
    "Schools are earning points for every verified tree registration, photo observation, report reviewed, and restoration action. The winning club hosts a spring planting day.",
    "school",
    1500,
    "points",
    past(150, 0),
    future(35, 0),
    0,
  );

  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run(
    "workspace_notice",
    SYSTEM_NOTICE,
  );
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run(
    "pilot_area",
    JSON.stringify({
      name: "West Metro pilot area",
      center: [44.976, -93.292],
      zoom: 14,
    }),
  );

  return true;
}

const isDirectRun = process.argv[1]?.replace(/\\/g, "/").endsWith("/server/seed.js");
if (isDirectRun) {
  const reset = process.argv.includes("--reset");
  const seeded = seedDatabase({ reset });
  console.log(
    seeded
      ? `AshGuard database seeded${reset ? " (reset)" : ""}.`
      : "Database already has data; no seed applied.",
  );
}
