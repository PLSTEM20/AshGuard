import {
  ArrowRight,
  ChevronRight,
  Filter,
  Inbox,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  TriangleAlert,
  UserRound,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import EmptyState, { ErrorState } from "../../components/EmptyState";
import { PageLoader } from "../../components/Loading";
import PageHeader from "../../components/PageHeader";
import { PriorityBadge, ReportStatusBadge } from "../../components/StatusBadge";
import Avatar from "../../components/Avatar";
import TreeFace from "../../components/TreeFace";
import { useDebouncedValue, useApiData, useDocumentTitle } from "../../lib/useApi";
import { cx, formatDateTime, relativeTime } from "../../lib/format";
import type { ProReportsResponse } from "../../types";

const OPEN_STATUSES = ["new_report", "pending_review", "inspection_needed", "under_investigation", "confirmed_eab"];

const PRIORITY_OPTIONS = [
  { value: "all", label: "All priorities" },
  { value: "urgent", label: "Urgent" },
  { value: "high", label: "High" },
  { value: "normal", label: "Normal" },
  { value: "low", label: "Low" },
];

const SORT_OPTIONS = [
  { value: "recent", label: "Recently updated" },
  { value: "oldest", label: "Oldest first" },
  { value: "priority", label: "Priority first" },
];

export default function ReportInbox() {
  useDocumentTitle("Report inbox");
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") || "all";
  const priority = searchParams.get("priority") || "all";
  const sort = searchParams.get("sort") || "recent";
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const q = useDebouncedValue(search.trim(), 320);

  const path = useMemo(() => {
    const query = new URLSearchParams();
    if (status !== "all") query.set("status", status);
    if (priority !== "all") query.set("priority", priority);
    if (sort !== "recent") query.set("sort", sort);
    if (q) query.set("q", q);
    const suffix = query.toString();
    return `/api/pro/reports${suffix ? `?${suffix}` : ""}`;
  }, [status, priority, sort, q]);

  const { data, loading, error, reload } = useApiData<ProReportsResponse>(path);

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === "all" || (key === "sort" && value === "recent")) next.delete(key);
    else next.set(key, value);
    if (key === "q") {
      if (!value) next.delete("q");
      else next.set("q", value);
    }
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchParams({}, { replace: true });
    setSearch("");
  };

  if (loading && !data) return <PageLoader label="Opening the report queue…" />;
  if (error && !data) {
    return (
      <ErrorState
        title="The report inbox could not be loaded"
        message={error}
        action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
      />
    );
  }
  if (!data) return null;

  const counts = data.counts;
  const totalReports = Object.values(counts).reduce((total, value) => total + value, 0);
  const awaitingTriage = (counts.new_report || 0) + (counts.pending_review || 0);
  const openReports = OPEN_STATUSES.reduce((total, key) => total + (counts[key] || 0), 0);
  const filtered = data.reports.length;
  const filtersActive = status !== "all" || priority !== "all" || sort !== "recent" || Boolean(search.trim());
  const statusTabs = [{ key: "all", label: "All reports", count: totalReports }, ...data.statuses.map((item) => ({
    key: item.key,
    label: item.label,
    count: counts[item.key] || 0,
  }))];

  return (
    <div className="pro-page pro-inbox-page">
      <PageHeader
        eyebrow="Professional response queue"
        title="Report inbox"
        description="Every community report delivered to your organization, with its photos, screening context, location, and full status trail in one place."
        actions={
          <>
            <Link to="/pro/map" className="btn btn-secondary"><MapPin size={16} /> Tree map</Link>
            <Link to="/pro/history" className="btn btn-ghost">Report history <ArrowRight size={15} /></Link>
          </>
        }
      />

      <section className="pro-inbox-summary" aria-label="Report queue summary">
        <div className="pro-inbox-summary-item">
          <span className="pro-summary-icon"><Inbox size={19} /></span>
          <div><strong>{openReports}</strong><span>open reports</span></div>
          <small>{totalReports} total delivered</small>
        </div>
        <div className="pro-inbox-summary-item">
          <span className="pro-summary-icon tone-amber"><Filter size={19} /></span>
          <div><strong>{awaitingTriage}</strong><span>awaiting triage</span></div>
          <small>{counts.new_report || 0} new · {counts.pending_review || 0} in review</small>
        </div>
        <div className="pro-inbox-summary-item">
          <span className="pro-summary-icon tone-orange"><TriangleAlert size={19} /></span>
          <div><strong>{counts.inspection_needed || 0}</strong><span>inspection needed</span></div>
          <small>{counts.under_investigation || 0} under investigation</small>
        </div>
        <div className="pro-inbox-summary-item">
          <span className="pro-summary-icon tone-green"><ShieldCheck size={19} /></span>
          <div><strong>{counts.confirmed_eab || 0}</strong><span>confirmed EAB</span></div>
          <small>{counts.action_taken || 0} action taken</small>
        </div>
      </section>

      <div className="pro-filter-tabs" role="tablist" aria-label="Filter reports by status">
        {statusTabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={status === tab.key}
            className={cx("pro-filter-tab", status === tab.key && "is-active")}
            onClick={() => setFilter("status", tab.key)}
          >
            <span>{tab.label}</span>
            <span className="pro-filter-count">{tab.count}</span>
          </button>
        ))}
      </div>

      <section className="pro-inbox-toolbar" aria-label="Search and filter reports">
        <label className="pro-search-field">
          <Search size={17} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search ticket, tree code, title, or location"
            aria-label="Search reports"
          />
          {search ? (
            <button type="button" className="pro-search-clear" onClick={() => setSearch("")} aria-label="Clear search">
              <X size={14} />
            </button>
          ) : null}
        </label>
        <div className="pro-toolbar-selects">
          <label className="pro-select-wrap">
            <span className="sr-only">Priority</span>
            <SlidersHorizontal size={15} />
            <select value={priority} onChange={(event) => setFilter("priority", event.target.value)}>
              {PRIORITY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className="pro-select-wrap">
            <span className="sr-only">Sort reports</span>
            <select value={sort} onChange={(event) => setFilter("sort", event.target.value)}>
              {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        </div>
        <div className="pro-toolbar-result">
          <strong>{filtered}</strong> report{filtered === 1 ? "" : "s"}
          {loading ? <span className="pro-inline-loading">Updating…</span> : null}
        </div>
        {filtersActive ? (
          <button type="button" className="pro-clear-filters" onClick={clearFilters}>
            <X size={14} /> Clear filters
          </button>
        ) : null}
      </section>

      <section className={cx("pro-inbox-list", loading && "is-loading")} aria-busy={loading}>
        {data.reports.length ? (
          data.reports.map((report) => (
            <Link to={`/pro/reports/${report.id}`} className="pro-inbox-row" key={report.id}>
              <span className={cx("pro-inbox-stripe", `priority-${report.priority}`)} aria-hidden="true" />
              <span className="pro-inbox-face">
                {report.photoUrl ? (
                  <img src={report.photoUrl} alt="" loading="lazy" />
                ) : (
                  <TreeFace expression={report.treeStatus === "inspection" ? "alert" : "worried"} color={report.treeStatus === "inspection" ? "#bf4534" : "#d8782f"} size={46} />
                )}
              </span>
              <div className="pro-inbox-main">
                <div className="pro-inbox-top">
                  <span className="mono-label">{report.ticket}</span>
                  <ReportStatusBadge status={report.status} />
                  <PriorityBadge priority={report.priority} />
                  {report.deliveryStatus === "undelivered" ? (
                    <span className="pro-undelivered-tag"><TriangleAlert size={12} /> Not delivered</span>
                  ) : null}
                  {report.requestedInspection ? (
                    <span className="pro-request-tag"><ShieldCheck size={12} /> Visit requested</span>
                  ) : null}
                </div>
                <h2>{report.title}</h2>
                <div className="pro-inbox-meta">
                  <span><MapPin size={13} /> {report.treeCode}{report.locationLabel ? ` · ${report.locationLabel}` : ""}</span>
                  <span><UserRound size={13} /> {report.reporter?.name || "Community member"}{report.reporter?.teamName ? ` · ${report.reporter.teamName}` : ""}</span>
                  <span>Updated {relativeTime(report.updatedAt)}</span>
                </div>
                {report.latestUpdate ? (
                  <p className="pro-inbox-latest">
                    <strong>{report.latestUpdate.author}:</strong> {report.latestUpdate.message}
                  </p>
                ) : (
                  <p className="pro-inbox-latest muted">No professional update yet. This report is waiting for a first review.</p>
                )}
              </div>
              <div className="pro-inbox-side">
                <div className={cx("pro-inbox-risk", report.ai?.riskLevel || "none")}>
                  <small>{report.ai?.mode === "demo" ? "Demo screening" : report.ai ? "AI screening" : "Screening"}</small>
                  <strong>{report.ai ? `${report.ai.riskScore}/10` : "—"}</strong>
                  <span>{report.ai?.signs.length ? `${report.ai.signs.length} sign${report.ai.signs.length === 1 ? "" : "s"}` : "No signs listed"}</span>
                </div>
                <div className="pro-inbox-assignee">
                  {report.assignedTo ? (
                    <><Avatar name={report.assignedTo.name} size="xs" /><span>{report.assignedTo.name}</span></>
                  ) : (
                    <span className="pro-unassigned">Unassigned</span>
                  )}
                </div>
                <span className="pro-inbox-open">Open case <ChevronRight size={16} /></span>
              </div>
            </Link>
          ))
        ) : (
          <EmptyState
            icon={Inbox}
            title={filtersActive ? "No reports match these filters" : "The report inbox is empty"}
            description={
              filtersActive
                ? "Try a different status, priority, or search term. Clear the filters to see the full queue."
                : "Reports delivered to your organization will appear here with their photos, location, and preliminary screening context."
            }
            action={filtersActive ? <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>Clear filters</button> : undefined}
          />
        )}
      </section>

      <p className="pro-inbox-footnote">
        Showing up to 200 reports. Last refreshed {formatDateTime(new Date().toISOString())}. Screened results are preliminary
        {" "}and may be demonstration output in this pilot build.
      </p>
    </div>
  );
}
