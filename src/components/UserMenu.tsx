import { ChevronDown, LogOut, Settings2, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import Avatar from "./Avatar";

export default function UserMenu({
  variant = "community",
  compact = false,
}: {
  variant?: "community" | "professional";
  compact?: boolean;
}) {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const handleClick = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  if (!user) return null;

  const handleLogout = async () => {
    await logout();
    showToast({ title: "Signed out", message: "Thanks for watching the canopy.", tone: "info" });
    navigate("/");
  };

  return (
    <div className={`user-menu ${compact ? "user-menu-compact" : ""}`} ref={wrapperRef}>
      <button
        type="button"
        className="user-menu-trigger"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Avatar name={user.name} color={user.avatarColor} size={compact ? "sm" : "md"} />
        {!compact ? (
          <span className="user-menu-trigger-copy">
            <strong>{user.name}</strong>
            <span>{variant === "professional" ? user.title || "Professional" : user.teamName || "Community steward"}</span>
          </span>
        ) : null}
        {!compact ? <ChevronDown size={15} className={open ? "is-open" : ""} /> : null}
      </button>
      {open ? (
        <div className="user-menu-popover" role="menu">
          <div className="user-menu-head">
            <Avatar name={user.name} color={user.avatarColor} size="md" />
            <div>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
              {variant === "professional" && user.organizationName ? (
                <small>{user.organizationName}</small>
              ) : null}
            </div>
          </div>
          <div className="user-menu-links">
            {variant === "community" ? (
              <Link to="/profile" role="menuitem">
                <UserRound size={16} /> Profile & settings
              </Link>
            ) : (
              <Link to="/pro/organization" role="menuitem">
                <Settings2 size={16} /> Organization settings
              </Link>
            )}
          </div>
          <button type="button" className="user-menu-signout" onClick={() => void handleLogout()} role="menuitem">
            <LogOut size={16} /> Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
