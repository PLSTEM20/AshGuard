export type Role = "community" | "professional";

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  organizationId: number | null;
  organizationName: string | null;
  organizationKind: string | null;
  orgAdmin: boolean;
  certified: boolean;
  teamId: number | null;
  teamName: string | null;
  teamSchool: string | null;
  points: number;
  bio: string;
  city: string;
  avatarColor: string;
  title: string;
  notifyReports: boolean;
  notifyMissions: boolean;
  notifyCommunity: boolean;
  createdAt: string;
}

export type TreeStatus = "clear" | "monitor" | "warning" | "inspection";
export type Expression = "happy" | "worried" | "alert";

export interface TreeSummary {
  id: number;
  code: string;
  species: string;
  commonName: string;
  lat: number;
  lng: number;
  locationLabel: string;
  privacy: "public" | "restricted";
  approximateLocation: boolean;
  canViewExactLocation: boolean;
  landAccess: boolean;
  monitoringStatus: TreeStatus;
  statusLabel: string;
  statusShort: string;
  statusColor: string;
  expression: Expression;
  reviewStatus: string;
  confirmedEab: boolean;
  riskScore: number | null;
  photoUrl: string | null;
  photosRestricted: boolean;
  createdAt: string;
  updatedAt: string;
  owner: { id: number; name: string; avatarColor: string };
  organizationName: string | null;
  followers: number;
  followed: boolean;
  isOwner: boolean;
  latestObservationAt: string | null;
  openReports?: number;
  totalReports?: number;
  observations?: number;
}

export interface AiSign {
  key: string;
  label: string;
  description: string;
  confidence: number;
  confidenceLabel?: string;
}

export interface AiAnalysis {
  mode: "demo" | "live" | string;
  provider?: string;
  model?: string;
  seeded?: boolean;
  analysisId?: string;
  signs: AiSign[];
  riskScore: number;
  riskLevel: "low" | "moderate" | "high" | string;
  confidence: "low" | "moderate" | "high" | string;
  summary: string;
  explanation: string;
  recommendedAction: string;
  disclaimer: string;
  notice: string;
  fallbackReason?: string;
  analyzedAt: string;
}

export interface Observation {
  id: number;
  treeId: number;
  user: { id: number; name: string; avatarColor: string };
  photoUrl: string | null;
  notes: string;
  ai: AiAnalysis | null;
  aiMode: string | null;
  riskScore: number | null;
  signs: AiSign[];
  type: string;
  createdAt: string;
}

export interface ReportUpdate {
  id: number;
  author: string;
  authorRole: string;
  kind: string;
  message: string;
  oldStatus: string | null;
  newStatus: string | null;
  newStatusLabel: string | null;
  isPublic: boolean;
  createdAt: string;
}

export interface Inspection {
  id: number;
  reportId?: number;
  scheduledFor?: string | null;
  completedAt?: string | null;
  findings?: string;
  internalNotes?: string;
  actionsTaken?: string;
  eabConfirmed: boolean;
  followUpDate?: string | null;
  status: string;
  professionalName?: string | null;
  createdAt?: string;
  ticket?: string;
  reportStatus?: string;
  reportTitle?: string;
  reporterName?: string;
  treeCode?: string;
  locationLabel?: string;
  monitoringStatus?: string;
  treeConfirmedEab?: boolean;
}

export interface Report {
  id: number;
  ticket: string;
  treeId: number;
  treeCode: string;
  species: string;
  commonName: string;
  title: string;
  description: string;
  status: string;
  statusLabel: string;
  priority: "low" | "normal" | "high" | "urgent";
  deliveryStatus: "delivered" | "undelivered";
  requestedInspection: boolean;
  createdAt: string;
  updatedAt: string;
  lat: number;
  lng: number;
  locationLabel: string;
  photoUrl: string | null;
  ai: AiAnalysis | null;
  organizationId: number | null;
  organizationName: string | null;
  reporter: { id: number; name: string; avatarColor: string; teamName?: string | null } | null;
  assignedTo: { id: number; name: string } | null;
  confirmedBy: { id: number; name: string; at: string } | null;
  treeStatus: string;
  treeConfirmedEab: boolean;
  updates: ReportUpdate[];
  inspections: Inspection[];
  canView: boolean;
  latestUpdate?: { author: string; message: string; createdAt: string } | null;
}

export interface TreeDetail {
  tree: TreeSummary;
  observations: Observation[];
  reports: Report[];
  inspections: Inspection[];
  follow: { count: number; active: boolean };
}

export interface Notification {
  id: number;
  category: string;
  kind: string;
  title: string;
  body: string;
  link: string;
  read: boolean;
  createdAt: string;
}

export interface Mission {
  id: number;
  key: string;
  title: string;
  description: string;
  type: string;
  points: number;
  target: number;
  actionKey: string;
  icon: string;
  ctaLabel: string;
  ctaLink: string;
  progress: number;
  completed: boolean;
  completedAt: string | null;
}

export interface Badge {
  id: number;
  key: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  criteria: string;
  earned: boolean;
  awardedAt: string | null;
}

export interface Challenge {
  id: number;
  title: string;
  description: string;
  type: string;
  metric: string;
  goal: number;
  startsAt: string;
  endsAt: string;
  rewardPoints: number;
  userProgress: number;
  overallProgress: number;
  percent: number;
}

export interface Leaderboards {
  people: Array<{
    rank: number;
    id: number;
    name: string;
    points: number;
    avatarColor: string;
    teamName: string | null;
    badgeCount: number;
  }>;
  teams: Array<{
    rank: number;
    id: number;
    name: string;
    school: string | null;
    color: string;
    members: number;
    points: number;
  }>;
}

export interface RewardsData {
  points: number;
  rank: number;
  streak: { current: number; longest: number; activeToday: boolean; days: string[] };
  missions: Mission[];
  badges: Badge[];
  leaderboards: Leaderboards;
  challenges: Challenge[];
  activeChallenge: Challenge | null;
  pointRules: Array<{ action: string; label: string; points: number }>;
  ledger: Array<{
    id: number;
    action: string;
    label: string;
    points: number;
    verified: boolean;
    createdAt: string;
  }>;
  team: { id: number; name: string | null; school: string | null; points: number } | null;
}

export interface TreeStats {
  total: number;
  clear: number;
  monitor: number;
  warning: number;
  inspection: number;
  confirmed: number;
}

export interface CommunityDashboard {
  user: User;
  stats: {
    treesMonitored: number;
    registered: number;
    openReports: number;
    verifiedReviews: number;
    observationsThisWeek: number;
    points: number;
    streak: number;
    badges: number;
    unread: number;
  };
  myTrees: TreeSummary[];
  myReports: Report[];
  priorityTrees: TreeSummary[];
  community: {
    trees: number;
    observations: number;
    confirmed: number;
    activeReports: number;
    restoration: number;
  };
  missions: Mission[];
  badges: Badge[];
  challenges: Challenge[];
  notifications: Notification[];
  aiMode: string;
}

export interface Config {
  aiMode: "live" | "demo";
  aiStatus: string;
  organizations: Array<{
    id: number;
    name: string;
    kind: string;
    serviceArea: string;
    reportsEnabled: boolean;
  }>;
  treeStatuses: Array<{
    key: TreeStatus;
    label: string;
    short: string;
    color: string;
    expression: Expression;
    description: string;
  }>;
  reportStatuses: Array<{ key: string; label: string; description: string; tone: string }>;
  pointRules: Array<{ action: string; label: string; points: number }>;
  pilotArea: { name: string; center: { lat: number; lng: number }; zoom: number };
  features: {
    camera: boolean;
    geolocation: boolean;
    inAppNotifications: boolean;
    drones: { status: string; label: string; description: string };
  };
  serverTime: string;
}

export interface RestorationSite {
  id: number;
  siteCode: string;
  kind: "native_planting" | "buckthorn" | "garlic_mustard";
  species: string;
  count: number;
  lat: number;
  lng: number;
  locationLabel: string;
  photoUrl: string | null;
  notes: string;
  status: string;
  plantedOn: string | null;
  createdAt: string;
  creator: { name: string; avatarColor: string };
  observations: number;
}

export interface GrowthObservation {
  id: number;
  siteId: number;
  user: { name: string; avatarColor: string };
  photoUrl: string | null;
  heightCm: number | null;
  health: string;
  notes: string;
  createdAt: string;
}

export interface RestorationEvent {
  id: number;
  title: string;
  description: string;
  lat: number;
  lng: number;
  locationLabel: string;
  startsAt: string;
  durationMinutes: number;
  capacity: number;
  points: number;
  organizationName: string;
  attendees: number;
  joined: boolean;
  spacesLeft: number;
}

export interface RestorationData {
  sites: RestorationSite[];
  growth: GrowthObservation[];
  events: RestorationEvent[];
  summary: {
    nativeTrees: number;
    plantings: number;
    invasives: number;
    restorationObs: number;
    upcomingEvents: number;
    joinedEvents: number;
    participants: number;
  };
  aiMode: string;
}

export interface ProInspectionsResponse {
  inspections: Inspection[];
  counts: { scheduled: number; completed: number; confirmed: number };
}

export interface ProDashboard {
  org: OrganizationProfile;
  counts: Record<string, number>;
  metrics: {
    openReports: number;
    treeCount: number;
    confirmedThisSeason: number;
    completedInspections: number;
    urgent: number;
    unread: number;
  };
  queue: Report[];
  warningTrees: TreeSummary[];
  upcomingInspections: Inspection[];
  activity: Array<{
    id: number;
    ticket: string;
    treeId: number;
    treeCode: string;
    author: string;
    message: string;
    kind: string;
    isPublic: boolean;
    createdAt: string;
  }>;
  team: Array<{
    id: number;
    name: string;
    title: string;
    avatarColor: string;
    certified: boolean;
    assignedOpen: number;
    inspectionsCompleted: number;
  }>;
  weekly: Array<{ day: string; label: string; reports: number; observations: number }>;
  reportStatuses: Array<{ key: string; label: string; description: string; tone: string }>;
  aiMode: string;
}

export interface OrganizationProfile {
  id: number;
  name: string;
  kind: string;
  serviceArea: string;
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  contactEmail: string;
  phone: string;
  website: string;
  reportsEnabled: boolean;
  accessCodeHint: string | null;
  team: Array<{
    id: number;
    name: string;
    email: string;
    title: string;
    certified: boolean;
    orgAdmin: boolean;
    avatarColor: string;
  }>;
  stats: {
    trees: number;
    openReports: number;
    confirmed: number;
    completedInspections: number;
  };
  createdAt: string;
}

export interface MyTreesData {
  registered: TreeSummary[];
  following: TreeSummary[];
  reports: Report[];
  stats: {
    registered: number;
    following: number;
    openReports: number;
    observations: number;
  };
}

export interface ProTree extends TreeSummary {
  openReports: number;
  totalReports: number;
  observations: number;
  lastObservationAt: string | null;
}

export interface ProTreesResponse {
  trees: ProTree[];
  stats: {
    total: number;
    confirmed: number;
    priority: number;
    warning: number;
  };
}

export interface ReportOutcome {
  completedAt: string | null;
  professionalName: string | null;
  findings: string;
  actionsTaken: string;
  eabConfirmed: boolean;
  followUpDate: string | null;
}

export interface HistoryReport extends Report {
  outcome: ReportOutcome | null;
}

export interface ProReportsResponse {
  reports: Report[];
  counts: Record<string, number>;
  statuses: Array<{ key: string; label: string; description: string; tone: string }>;
  organization: { id: number; name: string };
}

export interface ApiErrorShape {
  error: string;
  details?: unknown;
}
