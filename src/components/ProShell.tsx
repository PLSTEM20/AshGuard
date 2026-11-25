import {
  Building2,
  ClipboardCheck,
  History,
  Inbox,
  LayoutDashboard,
  Map,
  Menu,
  ShieldCheck,
  Trees,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";
import NotificationBell from "./NotificationBell";
import UserMenu from "./UserMenu";

const proNav = [
  { to: "/pro", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/pro/reports", label: "Report inbox", icon: Inbox },
  { to: "/pro/map", label: "Tree map", icon: Map },
  { to: "/pro/trees", label: "Tree profiles", icon: Trees },
  { to: "/pro/inspections", label: "Inspections", icon: ClipboardCheck },
  { to: "/pro/history", label: "Report history", icon: History },
  { to: "/pro/organization", label: "Organization", icon: Building2 },
];

function ProNavLink({
  to,
  label,
  icon: Icon,
  end,
  onNavigate,
}: {
  to: string;
  label: string;
  icon: typeof Inbox;
  end?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) => ["sidebar-link", isActive ? "is-active" : ""].filter(Boolean).join(" ")}
    >
      <span className="sidebar-link-icon">
        <Icon size={19} />
      </span>
      <span>{label}</span>
    </NavLink>
  );
}

export default function ProShell() {
  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!drawerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", handleKey);
    };
  }, [drawerOpen]);

  return (
    <div className="pro-shell">
      <aside className="pro-sidebar">
        <div className="sidebar-brand">
          <Link to="/pro" aria-label="AshGuard professional workspace">
            <Logo size="md" variant="light" />
          </Link>
          <span className="pro-badge">PRO</span>
        </div>

        <div className="pro-org-card">
          <span className="pro-org-mark">{user?.organizationName?.charAt(0) || "A"}</span>
          <div>
            <strong>{user?.organizationName || "Professional organization"}</strong>
            <span>
              {user?.certified ? (
                <>
                  <ShieldCheck size={12} /> Certified professional
                </>
              ) : (
                "Professional workspace"
              )}
            </span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Professional navigation">
          <p className="sidebar-section-label">Operations</p>
          {proNav.map((item) => (
            <ProNavLink key={item.to} {...item} />
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-build-note">
            <ShieldCheck size={14} />
            <span>Only certified staff can confirm EAB</span>
          </div>
          <UserMenu variant="professional" />
        </div>
      </aside>

      <div className="pro-main">
        <header className="pro-topbar">
          <div className="pro-topbar-left">
            <button
              type="button"
              className="icon-button pro-menu-button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open professional navigation"
            >
              <Menu size={21} />
            </button>
            <span className="pro-workspace-label">
              <span className="pilot-pill">
                <span className="pilot-pill-dot" /> Pilot workspace
              </span>
              <span className="topbar-note">Professional response</span>
            </span>
          </div>
          <div className="topbar-actions">
            <NotificationBell mode="professional" />
            <UserMenu compact />
          </div>
        </header>

        <main className="pro-content">
          <Outlet />
        </main>
      </div>

      {drawerOpen ? (
        <div
          className="pro-drawer-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDrawerOpen(false);
          }}
        >
          <aside className="pro-drawer" aria-label="Professional navigation drawer">
            <div className="pro-drawer-head">
              <Logo size="sm" variant="light" />
              <button
                type="button"
                className="icon-button pro-drawer-close"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation"
              >
                <X size={20} />
              </button>
            </div>
            <div className="pro-org-card">
              <span className="pro-org-mark">{user?.organizationName?.charAt(0) || "A"}</span>
              <div>
                <strong>{user?.organizationName}</strong>
                <span>{user?.title || "Professional reviewer"}</span>
              </div>
            </div>
            <nav className="sidebar-nav">
              {proNav.map((item) => (
                <ProNavLink key={item.to} {...item} onNavigate={() => setDrawerOpen(false)} />
              ))}
            </nav>
            <div className="pro-drawer-footer">
              <UserMenu variant="professional" />
            </div>
          </aside>
        </div>
      ) : null}

      <nav className="pro-mobile-nav" aria-label="Professional primary navigation">
        <NavLink to="/pro" end className={({ isActive }) => (isActive ? "is-active" : "")}>
          <LayoutDashboard size={20} />
          <span>Dashboard</span>
        </NavLink>
        <NavLink to="/pro/reports" className={({ isActive }) => (isActive ? "is-active" : "")}>
          <Inbox size={20} />
          <span>Inbox</span>
        </NavLink>
        <NavLink to="/pro/map" className={({ isActive }) => (isActive ? "is-active" : "")}>
          <Map size={20} />
          <span>Map</span>
        </NavLink>
        <button type="button" className="pro-mobile-more" onClick={() => setDrawerOpen(true)}>
          <Menu size={20} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
