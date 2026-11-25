import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  FileText,
  MapPin,
  PencilLine,
  Search,
  ShieldCheck,
  TriangleAlert,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import EmptyState, { ErrorState } from "../../components/EmptyState";
import {
  CompleteInspectionForm,
  ScheduleInspectionForm,
  type CompletionFields,
} from "../../components/InspectionFields";
import { PageLoader, Spinner } from "../../components/Loading";
import Modal from "../../components/Modal";
import PageHeader from "../../components/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { api, errorMessage } from "../../api";
import { useApiData, useDocumentTitle } from "../../lib/useApi";
import { cx, formatDate, formatDateTime, relativeTime } from "../../lib/format";
import type { Inspection, ProInspectionsResponse } from "../../types";

const TABS = [
  { key: "all", label: "All inspections" },
  { key: "scheduled", label: "Scheduled" },
  { key: "completed", label: "Completed" },
];

export default function Inspections() {
  useDocumentTitle("Inspection management");
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") || "all";
  const { data, loading, error, reload } = useApiData<ProInspectionsResponse>("/api/pro/inspections");
  const [search, setSearch] = useState("");
  const [completeTarget, setCompleteTarget] = useState<Inspection | null>(null);
  const [completeBusy, setCompleteBusy] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<Inspection | null>(null);
  const [rescheduleBusy, setRescheduleBusy] = useState(false);
  const [editTarget, setEditTarget] = useState<Inspection | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editFindings, setEditFindings] = useState("");
  const [editActions, setEditActions] = useState("");
  const [editInternal, setEditInternal] = useState("");
  const [editFollowUp, setEditFollowUp] = useState("");

  useEffect(() => {
    if (!editTarget) return;
    setEditFindings(editTarget.findings || "");
    setEditActions(editTarget.actionsTaken || "");
    setEditInternal(editTarget.internalNotes || "");
    setEditFollowUp(editTarget.followUpDate || "");
  }, [editTarget]);

  const inspections = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.inspections
      .filter((inspection) => status === "all" || inspection.status === status)
      .filter((inspection) => {
        if (!q) return true;
        return [inspection.ticket, inspection.treeCode, inspection.locationLabel, inspection.reportTitle, inspection.reporterName, inspection.professionalName]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(q));
      });
  }, [data, status, search]);

  const setStatus = (next: string) => {
    const params = new URLSearchParams(searchParams);
    if (next === "all") params.delete("status");
    else params.set("status", next);
    setSearchParams(params, { replace: true });
  };

  if (loading && !data) return <PageLoader label="Opening the inspection schedule…" />;
  if (error && !data) {
    return (
      <ErrorState
        title="Inspection management could not be loaded"
        message={error}
        action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
      />
    );
  }
  if (!data) return null;

  const scheduled = inspections.filter((inspection) => inspection.status === "scheduled");
  const completed = inspections.filter((inspection) => inspection.status === "completed");
  const allScheduled = data.inspections.filter((inspection) => inspection.status === "scheduled");
  const overdue = allScheduled.filter((inspection) => inspection.scheduledFor && new Date(inspection.scheduledFor).getTime() < Date.now());
  const nextVisit = [...allScheduled].sort((a, b) => new Date(a.scheduledFor || 0).getTime() - new Date(b.scheduledFor || 0).getTime())[0] || null;
  const filtersActive = status !== "all" || Boolean(search.trim());

  const submitComplete = async (fields: CompletionFields) => {
    if (!completeTarget) return;
    setCompleteBusy(true);
    try {
      await api.patch(`/api/pro/inspections/${completeTarget.id}`, { complete: true, ...fields });
      await reload();
      setCompleteTarget(null);
      showToast({
        title: fields.eabConfirmed ? "EAB confirmed and inspection completed" : "Inspection completed",
        message: "Public findings were saved to the tree record and the reporter was notified.",
      });
    } catch (err) {
      showToast({ title: "Could not complete the inspection", message: errorMessage(err), tone: "error" });
    } finally {
      setCompleteBusy(false);
    }
  };

  const submitReschedule = async (fields: { scheduledFor: string; internalNotes: string }) => {
    if (!rescheduleTarget) return;
    setRescheduleBusy(true);
    try {
      await api.patch(`/api/pro/inspections/${rescheduleTarget.id}`, fields);
      await reload();
      setRescheduleTarget(null);
      showToast({ title: "Inspection rescheduled", message: "The reporter has been notified of the new visit time." });
    } catch (err) {
      showToast({ title: "Could not reschedule the inspection", message: errorMessage(err), tone: "error" });
    } finally {
      setRescheduleBusy(false);
    }
  };

  const submitEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editTarget) return;
    if (editFindings.trim().length < 10) {
      showToast({ title: "Findings need more detail", message: "Public findings need at least a sentence.", tone: "error" });
      return;
    }
    setEditBusy(true);
    try {
      await api.patch(`/api/pro/inspections/${editTarget.id}`, {
        findings: editFindings.trim(),
        actionsTaken: editActions.trim(),
        internalNotes: editInternal.trim(),
        followUpDate: editFollowUp || null,
      });
      await reload();
      setEditTarget(null);
      showToast({ title: "Inspection record updated", message: "The confirmed outcome was not changed." });
    } catch (err) {
      showToast({ title: "Could not update the inspection", message: errorMessage(err), tone: "error" });
    } finally {
      setEditBusy(false);
    }
  };

  return (
    <div className="pro-page pro-inspections-page">
      <PageHeader
        eyebrow="Field response"
        title="Inspection management"
        description="Schedule and complete site visits, record public findings, and keep every inspection attached to its report and tree record."
        actions={
          <>
            <Link to="/pro/reports?status=inspection_needed" className="btn btn-primary"><ClipboardCheck size={16} /> Find reports needing a visit</Link>
            <Link to="/pro/history" className="btn btn-secondary">Report outcomes <ArrowRight size={15} /></Link>
          </>
        }
      />

      <section className="pro-inspection-summary" aria-label="Inspection summary">
        <div className="pro-inspection-summary-card">
          <span className="pro-summary-icon tone-blue"><CalendarClock size={19} /></span>
          <div><strong>{data.counts.scheduled}</strong><span>scheduled visits</span></div>
          <small>
            {overdue.length
              ? `${overdue.length} overdue to review`
              : nextVisit
                ? `Next ${relativeTime(nextVisit.scheduledFor)}`
                : "Nothing scheduled"}
          </small>
        </div>
        <div className="pro-inspection-summary-card">
          <span className="pro-summary-icon tone-amber"><Clock3 size={19} /></span>
          <div><strong>{overdue.length}</strong><span>past scheduled time</span></div>
          <small>{overdue.length ? "Review and reschedule or close out" : "All visits on time"}</small>
        </div>
        <div className="pro-inspection-summary-card">
          <span className="pro-summary-icon tone-green"><CheckCircle2 size={19} /></span>
          <div><strong>{data.counts.completed}</strong><span>completed inspections</span></div>
          <small>Public findings recorded</small>
        </div>
        <div className="pro-inspection-summary-card">
          <span className="pro-summary-icon tone-red"><ShieldCheck size={19} /></span>
          <div><strong>{data.counts.confirmed}</strong><span>EAB confirmations</span></div>
          <small>Certified decision on record</small>
        </div>
      </section>

      {overdue.length ? (
        <div className="pro-overdue-banner">
          <TriangleAlert size={17} />
          <div>
            <strong>
              {overdue.length === 1
                ? "1 scheduled visit is past its planned time."
                : `${overdue.length} scheduled visits are past their planned time.`}
            </strong>
            <p>Reschedule the visit or complete the inspection if the field work is already done. The reporter should not be left with an outdated date.</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStatus("scheduled")}>View scheduled</button>
        </div>
      ) : null}

      <section className="pro-inspection-toolbar" aria-label="Filter inspections">
        <div className="pro-filter-tabs pro-filter-tabs-inline" role="tablist">
          {TABS.map((tab) => {
            const count = tab.key === "all" ? data.inspections.length : tab.key === "scheduled" ? data.counts.scheduled : data.counts.completed;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={status === tab.key}
                className={cx("pro-filter-tab", status === tab.key && "is-active")}
                onClick={() => setStatus(tab.key)}
              >
                <span>{tab.label}</span><span className="pro-filter-count">{count}</span>
              </button>
            );
          })}
        </div>
        <label className="pro-search-field">
          <Search size={17} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search ticket, tree, location, or reporter"
            aria-label="Search inspections"
          />
          {search ? (
            <button type="button" className="pro-search-clear" onClick={() => setSearch("")} aria-label="Clear search"><X size={14} /></button>
          ) : null}
        </label>
        {filtersActive ? (
          <button type="button" className="pro-clear-filters" onClick={() => { setStatus("all"); setSearch(""); }}>
            <X size={14} /> Clear
          </button>
        ) : null}
      </section>

      <div className="pro-inspection-groups">
        {scheduled.length ? (
          <section className="pro-inspection-group">
            <div className="pro-inspection-group-head">
              <span className="pro-inspection-group-icon tone-blue"><CalendarClock size={17} /></span>
              <h2>Scheduled visits</h2>
              <span className="count-pill">{scheduled.length}</span>
            </div>
            <div className="pro-scheduled-list">
              {scheduled.map((inspection) => (
                <ScheduledCard
                  key={inspection.id}
                  inspection={inspection}
                  onComplete={() => setCompleteTarget(inspection)}
                  onReschedule={() => setRescheduleTarget(inspection)}
                />
              ))}
            </div>
          </section>
        ) : null}

        {completed.length ? (
          <section className="pro-inspection-group">
            <div className="pro-inspection-group-head">
              <span className="pro-inspection-group-icon tone-green"><CheckCircle2 size={17} /></span>
              <h2>Completed inspections</h2>
              <span className="count-pill">{completed.length}</span>
            </div>
            <div className="pro-completed-list">
              {completed.map((inspection) => (
                <CompletedCard key={inspection.id} inspection={inspection} onEdit={() => setEditTarget(inspection)} />
              ))}
            </div>
          </section>
        ) : null}

        {!inspections.length ? (
          <EmptyState
            icon={ClipboardCheck}
            title={filtersActive ? "No inspections match this view" : "No inspections yet"}
            description={
              filtersActive
                ? "Try the other tab or clear your search. Inspections live here once a site visit is scheduled from a report."
                : "Schedule a visit from a report that needs field verification. It will appear here with the tree, reporter, and case details."
            }
            action={filtersActive ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setStatus("all"); setSearch(""); }}>Clear filters</button> : <Link to="/pro/reports?status=inspection_needed" className="btn btn-primary btn-sm">Find reports needing a visit</Link>}
          />
        ) : null}
      </div>

      <Modal
        open={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        eyebrow="Field response"
        title="Complete inspection"
        description={completeTarget ? `${completeTarget.treeCode} · ${completeTarget.locationLabel}` : undefined}
        size="lg"
      >
        <CompleteInspectionForm
          certified={Boolean(user?.certified)}
          onSubmit={submitComplete}
          busy={completeBusy}
          submitLabel="Complete and publish findings"
        />
      </Modal>

      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        eyebrow="Field response"
        title="Reschedule inspection"
        description="The reporter receives the new visit time."
        size="md"
      >
        <ScheduleInspectionForm
          onSubmit={submitReschedule}
          busy={rescheduleBusy}
          defaultDate={rescheduleTarget?.scheduledFor || null}
          initialNotes={rescheduleTarget?.internalNotes || ""}
          submitLabel="Update visit time"
        />
      </Modal>

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        eyebrow="Inspection record"
        title="Edit completed inspection"
        description="Correct public findings or administrative details. This does not change the confirmed EAB outcome."
        size="md"
      >
        <form className="pro-edit-inspection-form" onSubmit={(event) => void submitEdit(event)}>
          <label className="field">
            <span className="field-label">Public findings</span>
            <textarea value={editFindings} onChange={(event) => setEditFindings(event.target.value)} rows={4} minLength={10} maxLength={4000} required />
          </label>
          <label className="field">
            <span className="field-label">Actions taken <span className="optional">Optional</span></span>
            <textarea value={editActions} onChange={(event) => setEditActions(event.target.value)} rows={3} maxLength={3000} />
          </label>
          <label className="field">
            <span className="field-label">Internal notes <span className="optional">Optional</span></span>
            <textarea value={editInternal} onChange={(event) => setEditInternal(event.target.value)} rows={3} maxLength={3000} />
          </label>
          <label className="field">
            <span className="field-label">Follow-up date <span className="optional">Optional</span></span>
            <input type="date" value={editFollowUp} onChange={(event) => setEditFollowUp(event.target.value)} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={editBusy}>
            {editBusy ? <><Spinner size={15} /> Saving…</> : <><PencilLine size={15} /> Save record changes</>}
          </button>
        </form>
      </Modal>
    </div>
  );
}

function ScheduledCard({ inspection, onComplete, onReschedule }: { inspection: Inspection; onComplete: () => void; onReschedule: () => void }) {
  const overdue = inspection.scheduledFor && new Date(inspection.scheduledFor).getTime() < Date.now();
  return (
    <article className={cx("pro-scheduled-card", overdue && "is-overdue")}>
      <div className="pro-scheduled-date">
        <span>{inspection.scheduledFor ? new Date(inspection.scheduledFor).toLocaleDateString(undefined, { month: "short" }) : "—"}</span>
        <strong>{inspection.scheduledFor ? new Date(inspection.scheduledFor).getDate() : "—"}</strong>
        <small>{inspection.scheduledFor ? new Date(inspection.scheduledFor).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "No time"}</small>
      </div>
      <div className="pro-scheduled-main">
        <div className="pro-scheduled-top">
          <span className="mono-label">{inspection.ticket}</span>
          <span className={cx("pro-inspection-state", overdue ? "overdue" : "scheduled")}>
            {overdue ? <TriangleAlert size={13} /> : <CalendarClock size={13} />}
            {overdue ? "Past scheduled time" : "Scheduled"}
          </span>
          {inspection.professionalName ? <span className="pro-scheduled-pro"><UserRound size={13} /> {inspection.professionalName}</span> : null}
        </div>
        <h3>{inspection.reportTitle || `Inspection for ${inspection.treeCode}`}</h3>
        <p className="pro-scheduled-location"><MapPin size={14} /> {inspection.treeCode} · {inspection.locationLabel}</p>
        <p className="pro-scheduled-meta">
          <span><UserRound size={13} /> Reported by {inspection.reporterName || "community member"}</span>
          <span><Clock3 size={13} /> Scheduled {formatDateTime(inspection.scheduledFor)}</span>
        </p>
        {inspection.internalNotes ? (
          <p className="pro-scheduled-notes"><FileText size={13} /> {inspection.internalNotes}</p>
        ) : null}
        <div className="pro-scheduled-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={onComplete}><CheckCircle2 size={15} /> Complete inspection</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onReschedule}><CalendarClock size={15} /> Reschedule</button>
          <Link to={`/pro/reports/${inspection.reportId}`} className="text-link small">Open report <ArrowRight size={14} /></Link>
        </div>
      </div>
    </article>
  );
}

function CompletedCard({ inspection, onEdit }: { inspection: Inspection; onEdit: () => void }) {
  return (
    <article className="pro-completed-card">
      <div className="pro-completed-main">
        <div className="pro-scheduled-top">
          <span className="mono-label">{inspection.ticket}</span>
          <span className={cx("pro-inspection-state", inspection.eabConfirmed ? "confirmed" : "completed")}>
            {inspection.eabConfirmed ? <ShieldCheck size={13} /> : <CheckCircle2 size={13} />}
            {inspection.eabConfirmed ? "EAB confirmed" : "Completed"}
          </span>
          <span className="pro-scheduled-pro"><UserRound size={13} /> {inspection.professionalName || "Unassigned"}</span>
          <span className="pro-completed-date">{formatDate(inspection.completedAt)}</span>
        </div>
        <h3>{inspection.reportTitle || `Inspection for ${inspection.treeCode}`}</h3>
        <p className="pro-scheduled-location"><MapPin size={14} /> {inspection.treeCode} · {inspection.locationLabel}</p>
        <div className="pro-completed-findings">
          <strong>Public findings</strong>
          <p>{inspection.findings || "No findings recorded."}</p>
        </div>
        {inspection.actionsTaken ? (
          <div className="pro-completed-findings">
            <strong>Actions taken</strong>
            <p>{inspection.actionsTaken}</p>
          </div>
        ) : null}
        {inspection.internalNotes ? (
          <p className="pro-inspection-internal"><FileText size={13} /> {inspection.internalNotes}</p>
        ) : null}
        <div className="pro-scheduled-actions">
          {inspection.followUpDate ? <span className="pro-followup-tag"><CalendarClock size={13} /> Follow-up {formatDate(inspection.followUpDate)}</span> : null}
          <button type="button" className="btn btn-secondary btn-sm" onClick={onEdit}><PencilLine size={14} /> Edit record</button>
          <Link to={`/pro/reports/${inspection.reportId}`} className="text-link small">Open report <ChevronRight size={14} /></Link>
        </div>
      </div>
    </article>
  );
}
