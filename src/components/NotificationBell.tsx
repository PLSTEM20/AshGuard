import { Bell, CheckCheck, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, errorMessage } from "../api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { relativeTime } from "../lib/format";
import type { Notification } from "../types";
import { Spinner } from "./Loading";

export default function NotificationBell({
  mode = "community",
}: {
  mode?: "community" | "professional";
}) {
  const { unreadCount, refreshUnread } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<{ notifications: Notification[]; unreadCount: number }>(
        "/api/notifications",
      );
      setNotifications(data.notifications.slice(0, 6));
    } catch (error) {
      showToast({ title: "Could not load notifications", message: errorMessage(error), tone: "error" });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (mode !== "professional" || !open) return;
    void load();
  }, [mode, open, load]);

  useEffect(() => {
    if (!open) return;
    const handler = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const openNotification = async (notification: Notification) => {
    try {
      if (!notification.read) {
        await api.post(`/api/notifications/${notification.id}/read`);
        await refreshUnread();
        setNotifications((current) =>
          current.map((item) => (item.id === notification.id ? { ...item, read: true } : item)),
        );
      }
    } catch {
      // Navigation should still work if marking as read fails.
    }
    setOpen(false);
    navigate(notification.link || "/notifications");
  };

  const markAllRead = async () => {
    await api.post("/api/notifications/read-all");
    await refreshUnread();
    setNotifications((current) => current.map((item) => ({ ...item, read: true })));
  };

  if (mode === "community") {
    return (
      <Link to="/notifications" className="icon-button notification-link" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}>
        <Bell size={19} />
        {unreadCount > 0 ? <span className="notification-count">{unreadCount > 9 ? "9+" : unreadCount}</span> : null}
      </Link>
    );
  }

  return (
    <div className="notification-bell-wrap" ref={wrapperRef}>
      <button
        type="button"
        className="icon-button notification-link"
        onClick={() => setOpen((current) => !current)}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={open}
      >
        <Bell size={19} />
        {unreadCount > 0 ? <span className="notification-count">{unreadCount > 9 ? "9+" : unreadCount}</span> : null}
      </button>
      {open ? (
        <div className="notification-popover">
          <div className="notification-popover-head">
            <div>
              <strong>Notifications</strong>
              <span>{unreadCount ? `${unreadCount} unread` : "All caught up"}</span>
            </div>
            <button type="button" className="text-button small" onClick={markAllRead}>
              <CheckCheck size={14} /> Mark all read
            </button>
          </div>
          <div className="notification-popover-list">
            {loading ? (
              <div className="notification-popover-loading">
                <Spinner /> Loading updates…
              </div>
            ) : notifications.length === 0 ? (
              <div className="notification-popover-loading">No notifications yet.</div>
            ) : (
              notifications.map((notification) => (
                <button
                  type="button"
                  key={notification.id}
                  className={`notification-popover-item ${notification.read ? "" : "is-unread"}`}
                  onClick={() => void openNotification(notification)}
                >
                  <span className={`notification-dot-category category-${notification.category}`} />
                  <span className="notification-popover-copy">
                    <strong>{notification.title}</strong>
                    <span>{notification.body}</span>
                    <small>{relativeTime(notification.createdAt)}</small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
