import {
  ArrowRight,
  Bell,
  BellRing,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  Info,
  Leaf,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, errorMessage } from "../api";
import EmptyState, { ErrorState } from "../components/EmptyState";
import { PageLoader } from "../components/Loading";
import PageHeader from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { cx, groupDate, relativeTime } from "../lib/format";
import { useApiData, useDocumentTitle } from "../lib/useApi";
import type { Notification } from "../types";

interface NotificationsResponse {
  notifications: Notification[];
  unreadCount: number;
}

const categories = [
  { key: "all", label: "All updates", icon: Bell },
  { key: "unread", label: "Unread", icon: BellRing },
  { key: "reports", label: "Reports", icon: ClipboardList },
  { key: "missions", label: "Missions", icon: Trophy },
  { key: "community", label: "Community", icon: Users },
  { key: "system", label: "System", icon: Info },
];

const categoryIcon: Record<string, typeof Bell> = {
  reports: ClipboardList,
  missions: Trophy,
  community: Users,
  system: Info,
};

const groupOrder = ["Today", "Yesterday", "This week", "Earlier"] as const;

export default function Notifications() {
  useDocumentTitle("Notifications");
  const { refreshUnread } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { data, loading, error, reload, setData } = useApiData<NotificationsResponse>("/api/notifications");
  const [filter, setFilter] = useState("all");
  const [busyAll, setBusyAll] = useState(false);

  const filtered = useMemo(() => {
    const list = data?.notifications ?? [];
    if (filter === "all") return list;
    if (filter === "unread") return list.filter((item) => !item.read);
    return list.filter((item) => item.category === filter);
  }, [data, filter]);

  const grouped = useMemo(() => {
    const groups = new Map<string, Notification[]>();
    for (const item of filtered) {
      const key = groupDate(item.createdAt);
      const current = groups.get(key) || [];
      current.push(item);
      groups.set(key, current);
    }
    return groupOrder
      .map((key) => ({ key, items: groups.get(key) || [] }))
      .filter((group) => group.items.length);
  }, [filtered]);

  const markRead = async (notification: Notification) => {
    if (!notification.read) {
      try {
        const result = await api.post<{ unreadCount: number }>(`/api/notifications/${notification.id}/read`);
        setData((current) => current ? {
          ...current,
          unreadCount: result.unreadCount,
          notifications: current.notifications.map((item) =>
            item.id === notification.id ? { ...item, read: true } : item,
          ),
        } : current);
        await refreshUnread();
      } catch (err) {
        showToast({ title: "Could not mark as read", message: errorMessage(err), tone: "error" });
      }
    }
    if (notification.link) navigate(notification.link);
  };

  const markAllRead = async () => {
    setBusyAll(true);
    try {
      await api.post("/api/notifications/read-all");
      setData((current) => current ? {
        ...current,
        unreadCount: 0,
        notifications: current.notifications.map((item) => ({ ...item, read: true })),
      } : current);
      await refreshUnread();
      showToast({ title: "All caught up", message: "Every notification is marked as read.", tone: "success" });
    } catch (err) {
      showToast({ title: "Could not mark all as read", message: errorMessage(err), tone: "error" });
    } finally {
      setBusyAll(false);
    }
  };

  if (loading) return <PageLoader label="Checking for professional updates…" />;
  if (error || !data) {
    return (
      <ErrorState
        title="Notifications could not be loaded"
        message={error || "Please try again."}
        action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
      />
    );
  }

  return (
    <div className="notifications-page">
      <PageHeader
        eyebrow="Your update stream"
        title="What changed, and why it matters."
        description="Professional status changes, mission milestones, and community events land here. AshGuard never sends a message it cannot trace to a real record."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => void markAllRead()} disabled={busyAll || data.unreadCount === 0}>
              <CheckCheck size={16} /> {busyAll ? "Marking…" : "Mark all read"}
            </button>
            <Link to="/profile" className="btn btn-ghost"><Settings2 size={16} /> Notification settings</Link>
          </>
        }
      />

      <section className="notification-summary">
        <div className="notification-summary-main">
          <span className="notification-summary-icon"><BellRing size={22} /></span>
          <div>
            <strong>{data.unreadCount ? `${data.unreadCount} unread update${data.unreadCount === 1 ? "" : "s"}` : "You are all caught up"}</strong>
            <p>{data.unreadCount ? "Professional findings and mission moments are waiting." : "New updates will appear here as reports and trees move forward."}</p>
          </div>
        </div>
        <Link to="/my-trees?tab=reports" className="text-link small">My report threads <ArrowRight size={14} /></Link>
      </section>

      <div className="notifications-layout">
        <aside className="notifications-filters">
          <span className="eyebrow">Filter</span>
          {categories.map(({ key, label, icon: Icon }) => {
            const count = key === "all"
              ? data.notifications.length
              : key === "unread"
                ? data.unreadCount
                : data.notifications.filter((item) => item.category === key).length;
            return (
              <button
                type="button"
                key={key}
                className={cx("notification-filter", filter === key && "is-active")}
                onClick={() => setFilter(key)}
              >
                <Icon size={16} />
                <span>{label}</span>
                <small>{count}</small>
              </button>
            );
          })}
          <div className="notification-filter-note">
            <ShieldCheck size={15} />
            <p>Only public professional updates appear here. Internal case notes stay inside the responding organization.</p>
          </div>
        </aside>

        <div className="notifications-stream">
          {grouped.length ? (
            grouped.map((group) => (
              <section className="notification-group" key={group.key}>
                <div className="notification-group-head">
                  <h2>{group.key}</h2>
                  <span>{group.items.length}</span>
                </div>
                <div className="notification-list">
                  {group.items.map((notification) => {
                    const Icon = categoryIcon[notification.category] || Leaf;
                    return (
                      <article key={notification.id} className={cx("notification-card", !notification.read && "is-unread")}>
                        <span className={cx("notification-category-icon", `category-${notification.category}`)}>
                          <Icon size={19} />
                        </span>
                        <button type="button" className="notification-card-main" onClick={() => void markRead(notification)}>
                          <div className="notification-card-top">
                            <span className={`notification-dot-category category-${notification.category}`} />
                            <span className="notification-category-label">{notification.category}</span>
                            <span className="notification-time">{relativeTime(notification.createdAt)}</span>
                            {!notification.read ? <span className="unread-pill">New</span> : null}
                          </div>
                          <h3>{notification.title}</h3>
                          <p>{notification.body}</p>
                          <span className="notification-open-link">
                            {notification.link ? "Open the record" : "View details"} <ChevronRight size={14} />
                          </span>
                        </button>
                        {!notification.read ? (
                          <button
                            type="button"
                            className="notification-mark-read"
                            onClick={() => void markRead({ ...notification, link: "" })}
                            aria-label={`Mark ${notification.title} as read`}
                            title="Mark as read"
                          >
                            <CheckCheck size={16} />
                          </button>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              </section>
            ))
          ) : (
            <EmptyState
              icon={filter === "unread" ? CheckCheck : Bell}
              title={filter === "unread" ? "No unread updates" : "Nothing in this filter"}
              description={
                filter === "unread"
                  ? "You have read everything in your stream. New professional findings will appear here."
                  : "Try a different category or return to your trees to keep the record current."
              }
              action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => setFilter("all")}>Show all updates</button>}
            />
          )}

          <div className="notifications-future">
            <Sparkles size={17} />
            <div>
              <strong>Notifications follow the record</strong>
              <p>
                Status changes are only sent after a professional saves an update. AshGuard does not send speculative
                alerts about EAB, and mission reminders can be switched off in your profile.
              </p>
            </div>
            <Link to="/profile" className="text-link small">Manage preferences <ChevronRight size={14} /></Link>
          </div>
        </div>
      </div>
    </div>
  );
}
