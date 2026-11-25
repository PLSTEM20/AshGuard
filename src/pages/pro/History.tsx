import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  FileText,
  MapPin,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import EmptyState, { ErrorState } from "../../components/EmptyState";
import { PageLoader } from "../../components/Loading";
import PageHeader from "../../components/PageHeader";
import { PriorityBadge, ReportStatusBadge } from "../../components/StatusBadge";
import { useApiData, useDebouncedValue, useDocumentTitle } from "../../lib/useApi";
import { cx, formatDate, formatDateTime } from "../../lib/format";
import type { HistoryReport } from "../../types";

interface HistoryResponse {
  history: HistoryReport[];
}

const TABS = [
  { key: "all", label: "All outcomes" },
  { key: "confirmed_eab", label: "Confirmed EAB" },
  { key: "action_taken", label: "Action taken" },
  { key: "resolved", label: "Resolved / monitoring" },
];

export default function History() {
  useDocumentTitle("Report history");
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") || "all";
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search.trim(), 320);
  const path = q ? `/api/pro/history?q=${encodeURIComponent(q)}` : "/api/pro/history";
  const { data, loading, error, reload } = useApiData<HistoryResponse>(path);

  const counts = useMemo(() => {
    const history = data?.history || [];
    return {
      all: history.length,
      confirmed_eab: history.filter((report) => report.status === "confirmed_eab").length,
      action_taken: history.filter((report) => report.status === "action_taken").length,
      resolved: history.filter((report) => report.status === "resolved").length,
      withOutcome: history.filter((report) => report.outcome).length,
    };
  }, [data]);

  const history = useMemo(() => {
    if (!data) return [];
    return status === "all" ? data.history : data.history.filter((report) => report.status === status);
  }, [data, status]);

  const setStatus = (next: string) => {
    const params = new URLSearchParams(searchParams);
    if (next === "all") params.delete("status");
    else params.set("status", next);
    setSearchParams(params, { replace: true });
  };

  if (loading && !data) return <PageLoader label="Reading the report history…" />;
  if (error && !data) {
    return (
      <ErrorState
        title="Report history could not be loaded"
        message={error}
        action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
      />
    );
  }
  if (!data) return null;

  return (
    <div className="pro-page pro-history-page">
      <PageHeader
        eyebrow="Outcomes & accountability"
        title="Report history"
        description="Closed and confirmed cases with the professional decision, public findings, and action that followed. This is the shared record the community can trust."
        actions={
          <>
            <Link to="/pro/reports" className="btn btn-primary"><FileText size={16} /> Open report inbox</Link>
            <Link to="/pro/inspections" className="btn btn-secondary"><ClipboardCheck size={16} /> Inspections</Link>
          </>
        }
      />

      <section className="pro-history-summary" aria-label="Report outcome summary">
        <div className="pro-history-summary-card">
          <span className="pro-summary-icon tone-red"><ShieldCheck size={19} /></span>
          <div><strong>{counts.confirmed_eab}</strong><span>EAB confirmed</span></div>
          <small>Certified professional decision</small>
        </div>
        <div className="pro-history-summary-card">
          <span className="pro-summary-icon tone-green"><CheckCircle2 size={19} /></span>
          <div><strong>{counts.action_taken}</strong><span>Action taken</span></div>
          <small>Treatment, removal, or follow-up</small>
        </div>
        <div className="pro-history-summary-card">
          <span className="pro-summary-icon tone-blue"><CalendarCheck size={19} /></span>
          <div><strong>{counts.resolved}</strong><span>Resolved / monitoring</span></div>
          <small>Immediate response complete</small>
        </div>
        <div className="pro-history-summary-card">
          <span className="pro-summary-icon tone-sage"><FileText size={19} /></span>
          <div><strong>{counts.withOutcome}</strong><span>with findings</span></div>
          <small>{counts.all} closed case{counts.all === 1 ? "" : "s"} in total</small>
        </div>
      </section>

      <section className="pro-history-toolbar" aria-label="Filter report history">
        <div className="pro-filter-tabs pro-filter-tabs-inline" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={status === tab.key}
              className={cx("pro-filter-tab", status === tab.key && "is-active")}
              onClick={() => setStatus(tab.key)}
            >
              <span>{tab.label}</span><span className="pro-filter-count">{(counts as Record<string, number>)[tab.key] || 0}</span>
            </button>
          ))}
        </div>
        <label className="pro-search-field">
          <Search size={17} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search ticket, tree code, or report title"
            aria-label="Search report history"
          />
          {search ? (
            <button type="button" className="pro-search-clear" onClick={() => setSearch("")} aria-label="Clear search"><X size={14} /></button>
          ) : null}
        </label>
      </section>

      {history.length ? (
        <div className="pro-history-list">
          {history.map((report) => (
            <article className="pro-history-card" key={report.id}>
              <div className="pro-history-card-head">
                <div className="pro-history-badges">
                  <span className="mono-label">{report.ticket}</span>
                  <ReportStatusBadge status={report.status} />
                  <PriorityBadge priority={report.priority} />
                </div>
                <span className="pro-history-updated">Closed {formatDate(report.updatedAt)}</span>
              </div>
              <div className="pro-history-card-title">
                <span className={cx("pro-history-icon", report.status)}>
                  {report.status === "confirmed_eab" ? <ShieldCheck size={19} /> : report.status === "action_taken" ? <ClipboardCheck size={19} /> : <CheckCircle2 size={19} />}
                </span>
                <div>
                  <h2>{report.title}</h2>
                  <p><MapPin size={13} /> {report.treeCode} · {report.commonName} · {report.organizationName}</p>
                </div>
                <Link to={`/pro/reports/${report.id}`} className="btn btn-secondary btn-sm">Open case <ChevronRight size={14} /></Link>
              </div>

              <div className="pro-history-meta">
                <span><UserRound size={13} /> Reported by {report.reporter?.name || "community member"}</span>
                <span><Clock3 size={13} /> Opened {formatDate(report.createdAt)}</span>
                <span><ShieldCheck size={13} /> {report.confirmedBy ? `EAB confirmed by ${report.confirmedBy.name}` : "No EAB confirmation recorded"}</span>
              </div>

              {report.outcome ? (
                <div className="pro-history-outcome">
                  <div className="pro-history-outcome-head">
                    <span><ClipboardCheck size={15} /> Professional outcome</span>
                    <span>{report.outcome.professionalName || "Professional"} · {formatDateTime(report.outcome.completedAt)}</span>
                  </div>
                  <div className="pro-history-outcome-grid">
                    <div>
                      <strong>Public findings</strong>
                      <p>{report.outcome.findings || "No public findings were recorded."}</p>
                    </div>
                    <div>
                      <strong>Action taken</strong>
                      <p>{report.outcome.actionsTaken || "No action was recorded at the visit."}</p>
                    </div>
                  </div>
                  <div className="pro-history-outcome-foot">
                    {report.outcome.eabConfirmed ? <span className="pro-outcome-flag confirmed"><ShieldCheck size={13} /> EAB confirmed by certified professional</span> : <span className="pro-outcome-flag"><CheckCircle2 size={13} /> Inspection completed</span>}
                    {report.outcome.followUpDate ? <span className="pro-followup-tag"><CalendarCheck size={13} /> Follow-up {formatDate(report.outcome.followUpDate)}</span> : null}
                    <Link to={`/pro/trees/${report.treeId}`} className="text-link small">Tree record <ArrowRight size={14} /></Link>
                  </div>
                </div>
              ) : (
                <div className="pro-history-no-outcome">
                  <FileText size={17} />
                  <p>No completed inspection is linked to this closed report. The status change is recorded, but field findings are not available.</p>
                  <Link to={`/pro/reports/${report.id}`} className="text-link small">Review the case trail <ArrowRight size={14} /></Link>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FileText}
          title={search.trim() ? "No reports match this search" : status === "all" ? "No closed reports yet" : "No reports with this outcome"}
          description={
            search.trim()
              ? "Try a different ticket, tree code, or title. Search covers every closed case in the organization."
              : "Confirmed, action-taken, and resolved reports appear here with their public outcomes. The active queue is in the report inbox."
          }
          action={search.trim() || status !== "all" ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setSearch(""); setStatus("all"); }}>Reset view</button> : <Link to="/pro/reports" className="btn btn-primary btn-sm">Open report inbox</Link>}
        />
      )}

      <p className="pro-inbox-footnote">
        Report history is limited to cases closed by your organization. The record is append-only from the community side; professionals can correct their own notes and inspection details.
      </p>
    </div>
  );
}
