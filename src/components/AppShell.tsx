import {
  Bell,
  Gift,
  Home,
  Map,
  ScanLine,
  Sprout,
  Trees,
  UserRound,
  Wifi,
} from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";
import NotificationBell from "./NotificationBell";
import UserMenu from "./UserMenu";

const primaryNav = [
  { to: "/home", label: "Home", icon: Home, end: true },
  { to: "/map", label: "Tree map", icon: Map },
  { to: "/scan", label: "Scan a tree", icon: ScanLine, featured: true },
  { to: "/rewards", label: "Rewards", icon: Gift },
  { to: "/my-trees", label: "My trees", icon: Trees },
];

const secondaryNav = [
  { to: "/restoration", label: "Restoration", icon: Sprout },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profile", label: "Profile", icon: UserRound },
];

function NavItem({
  to,
  label,
  icon: Icon,
  end,
  featured,
  badge,
}: {
  to: string;
  label: string;
  icon: typeof Home;
  end?: boolean;
  featured?: boolean;
  badge?: number;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        ["sidebar-link", isActive ? "is-active" : "", featured ? "is-featured" : ""]
          .filter(Boolean)
          .join(" ")
      }
    >
      <span className="sidebar-link-icon">
        <Icon size={19} />
      </span>
      <span>{label}</span>
      {badge ? <span className="sidebar-link-badge">{badge > 9 ? "9+" : badge}</span> : null}
    </NavLink>
  );
}

export default function AppShell() {
  const { user, unreadCount } = useAuth();

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <div className="sidebar-brand">
          <Link to="/home" aria-label="AshGuard home">
            <Logo size="md" variant="light" tagline="Community forest watch" />
          </Link>
        </div>

        <nav className="sidebar-nav" aria-label="Community navigation">
          <p className="sidebar-section-label">Watch</p>
          {primaryNav.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
          <p className="sidebar-section-label">Grow</p>
          {secondaryNav.map((item) => (
            <NavItem
              key={item.to}
              {...item}
              badge={item.to === "/notifications" ? unreadCount : undefined}
            />
          ))}
        </nav>

        <div className="sidebar-footer">
          <Link to="/rewards" className="sidebar-points-card">
            <span className="sidebar-points-orb">
              <Sprout size={20} />
            </span>
            <span>
              <strong>{user?.points.toLocaleString() ?? 0} points</strong>
              <small>{user?.teamName || "Community steward"}</small>
            </span>
          </Link>
          <div className="sidebar-build-note">
            <Wifi size={14} />
            <span>Pilot workspace · sample data</span>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <div className="mobile-brand">
            <Link to="/home" aria-label="AshGuard home">
              <Logo size="sm" />
            </Link>
          </div>
          <div className="topbar-context">
            <span className="pilot-pill">
              <span className="pilot-pill-dot" /> West Metro pilot
            </span>
            <span className="topbar-note">Community stewardship</span>
          </div>
          <div className="topbar-actions">
            <NotificationBell mode="community" />
            <UserMenu compact />
          </div>
        </header>

        <main className="app-content">
          <Outlet />
        </main>
      </div>

      <nav className="mobile-bottom-nav" aria-label="Primary community navigation">
        <NavLink to="/home" className={({ isActive }) => (isActive ? "is-active" : "")} end>
          <Home size={20} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/map" className={({ isActive }) => (isActive ? "is-active" : "")}>
          <Map size={20} />
          <span>Map</span>
        </NavLink>
        <NavLink to="/scan" className={({ isActive }) => ["scan-tab", isActive ? "is-active" : ""].join(" ")}>
          <span className="scan-tab-icon">
            <ScanLine size={23} />
          </span>
          <span>Scan</span>
        </NavLink>
        <NavLink to="/rewards" className={({ isActive }) => (isActive ? "is-active" : "")}>
          <Gift size={20} />
          <span>Rewards</span>
        </NavLink>
        <NavLink to="/my-trees" className={({ isActive }) => (isActive ? "is-active" : "")}>
          <Trees size={20} />
          <span>My trees</span>
        </NavLink>
      </nav>
    </div>
  );
}
