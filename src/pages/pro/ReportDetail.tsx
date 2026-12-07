import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Eye,
  FlaskConical,
  History,
  LockKeyhole,
  MapPin,
  MessageSquare,
  PencilLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import AiAnalysisCard from "../../components/AiAnalysisCard";
import Avatar from "../../components/Avatar";
import EmptyState, { ErrorState } from "../../components/EmptyState";
import {
  CompleteInspectionForm,
  ScheduleInspectionForm,
  type CompletionFields,
} from "../../components/InspectionFields";
import { PageLoader, Spinner } from "../../components/Loading";
import Modal from "../../components/Modal";
import ReportStatusTracker from "../../components/ReportStatusTracker";
import { PriorityBadge, ReportStatusBadge, TreeStatusBadge } from "../../components/StatusBadge";
import TreeFace from "../../components/TreeFace";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { api, errorMessage } from "../../api";
import { REPORT_STATUS_META } from "../../lib/constants";
import { cx, formatDate, formatDateTime, relativeTime } from "../../lib/format";
import { useApiData, useDocumentTitle } from "../../lib/useApi";
import type { Inspection, OrganizationProfile, Report, TreeDetail } from "../../types";

interface ReportDetailResponse {
  report: Report;
}

interface OrganizationResponse {
  organization: OrganizationProfile;
  canEdit: boolean;
}

const PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

function inspectionStatusLabel(status: string) {
  return status === "completed" ? "Completed" : status === "scheduled" ? "Scheduled" : status;
}

export default function ReportDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  useDocumentTitle("Report detail");

  const { data, loading, error, reload, setData } = useApiData<ReportDetailResponse>(
    id ? `/api/pro/reports/${id}` : null,
  );
  const report = data?.report.id === Number(id) ? data.report : undefined;
  const { data: orgData } = useApiData<OrganizationResponse>("/api/pro/organization");
  const {
    data: treeData,
    loading: treeLoading,
    error: treeError,
    reload: reloadTree,
  } = useApiData<TreeDetail>(
    report ? `/api/trees/${report.treeId}` : null,
  );

  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [triageBusy, setTriageBusy] = useState(false);
  const [note, setNote] = useState("");
  const [notePublic, setNotePublic] = useState(true);
  const [noteBusy, setNoteBusy] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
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
    if (!report) return;
    setStatus(report.status);
    setPriority(report.priority);
    setAssignedTo(report.assignedTo ? String(report.assignedTo.id) : "");
    setStatusMessage("");
  }, [report?.id, report?.status, report?.priority, report?.assignedTo?.id]);

  useEffect(() => {
    if (!editTarget) return;
    setEditFindings(editTarget.findings || "");
    setEditActions(editTarget.actionsTaken || "");
    setEditInternal(editTarget.internalNotes || "");
    setEditFollowUp(editTarget.followUpDate || "");
  }, [editTarget]);

  if (loading && !report) return <PageLoader label="Opening the case file…" />;
  if (error && !report) {
    return (
      <ErrorState
        title="This report could not be opened"
        message={error}
        action={
          <div className="pro-report-load-actions">
            <button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>
            <Link to="/pro/reports" className="btn btn-secondary">Back to report inbox</Link>
          </div>
        }
      />
    );
  }
  if (!report) return null;

  const activeInspection = report.inspections.find((inspection) => inspection.status === "scheduled") || null;
  const completedInspections = report.inspections.filter((inspection) => inspection.status === "completed");
  const tree = treeData?.tree;
  const team = orgData?.organization.team || [];
  const statusChanged = status !== report.status;
  const assignedChanged = assignedTo !== (report.assignedTo ? String(report.assignedTo.id) : "");
  const priorityChanged = priority !== report.priority;
  const triageChanged = statusChanged || assignedChanged || priorityChanged;
  const statusMeta = REPORT_STATUS_META[report.status];

  const saveTriage = async (event: FormEvent) => {
    event.preventDefault();
    if (!triageChanged) {
      showToast({ title: "No changes to save", message: "Adjust the status, priority, or assignee first.", tone: "info" });
      return;
    }
    setTriageBusy(true);
    try {
      const payload: Record<string, unknown> = {};
      if (statusChanged) {
        payload.status = status;
        payload.message = statusMessage.trim() || undefined;
      }
      if (priorityChanged) payload.priority = priority;
      if (assignedChanged) payload.assignedTo = assignedTo ? Number(assignedTo) : null;
      const response = await api.patch<ReportDetailResponse>(`/api/pro/reports/${report.id}`, payload);
      setData(response);
      setStatusMessage("");
      showToast({
        title: "Report updated",
        message: statusChanged
          ? `Status set to ${REPORT_STATUS_META[status]?.label || status}. The reporter has been notified.`
          : "Triage details saved without notifying the reporter.",
      });
      void reloadTree();
    } catch (err) {
      showToast({ title: "Could not update the report", message: errorMessage(err), tone: "error" });
    } finally {
      setTriageBusy(false);
    }
  };

  const submitNote = async (event: FormEvent) => {
    event.preventDefault();
    if (!note.trim()) return;
    setNoteBusy(true);
    try {
      const response = await api.post<ReportDetailResponse>(`/api/pro/reports/${report.id}/notes`, {
        message: note.trim(),
        isPublic: notePublic,
      });
      setData(response);
      setNote("");
      showToast({
        title: notePublic ? "Public note added" : "Internal note added",
        message: notePublic ? "The reporter can see this note and was notified." : "Only your organization can see this note.",
      });
    } catch (err) {
      showToast({ title: "Could not add the note", message: errorMessage(err), tone: "error" });
    } finally {
      setNoteBusy(false);
    }
  };

  const scheduleInspection = async (fields: { scheduledFor: string; internalNotes: string }) => {
    setScheduleBusy(true);
    try {
      const response = await api.post<ReportDetailResponse>(`/api/pro/reports/${report.id}/inspections`, fields);
      setData(response);
      setScheduleOpen(false);
      showToast({
        title: "Inspection scheduled",
        message: "The reporter has been notified with the visit date. The case is assigned to you.",
      });
      void reloadTree();
    } catch (err) {
      showToast({ title: "Could not schedule the inspection", message: errorMessage(err), tone: "error" });
    } finally {
      setScheduleBusy(false);
    }
  };

  const completeInspection = async (fields: CompletionFields) => {
    setCompleteBusy(true);
    try {
      const payload = { complete: true, ...fields };
      const response = activeInspection
        ? await api.patch<ReportDetailResponse>(`/api/pro/inspections/${activeInspection.id}`, payload)
        : await api.post<ReportDetailResponse>(`/api/pro/reports/${report.id}/inspections`, payload);
      setData(response);
      setCompleteOpen(false);
      showToast({
        title: fields.eabConfirmed ? "EAB confirmed by a certified professional" : "Inspection completed",
        message: "The findings were added to the public tree record and the reporter was notified.",
      });
      void reloadTree();
    } catch (err) {
      showToast({ title: "Could not complete the inspection", message: errorMessage(err), tone: "error" });
    } finally {
      setCompleteBusy(false);
    }
  };

  const reschedule = async (fields: { scheduledFor: string; internalNotes: string }) => {
    if (!rescheduleTarget) return;
    setRescheduleBusy(true);
    try {
      const response = await api.patch<{ ok: boolean }>(`/api/pro/inspections/${rescheduleTarget.id}`, fields);
      if (!response.ok) throw new Error("The inspection could not be rescheduled.");
      await reload();
      setRescheduleTarget(null);
      showToast({ title: "Inspection rescheduled", message: "The reporter has been notified of the new visit time." });
    } catch (err) {
      showToast({ title: "Could not reschedule the inspection", message: errorMessage(err), tone: "error" });
    } finally {
      setRescheduleBusy(false);
    }
  };

  const saveCompletedRecord = async (event: FormEvent) => {
    event.preventDefault();
    if (!editTarget) return;
    if (editFindings.trim().length < 10) {
      showToast({ title: "Findings need more detail", message: "Public findings need at least a sentence.", tone: "error" });
      return;
    }
    setEditBusy(true);
    try {
      await api.patch<{ ok: boolean }>(`/api/pro/inspections/${editTarget.id}`, {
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
    <div className="pro-page pro-report-detail-page">
      <div className="pro-detail-back">
        <Link to="/pro/reports" className="back-link"><ArrowLeft size={16} /> Back to report inbox</Link>
        <span className="pro-detail-ticket">{report.ticket}</span>
        <Link to={`/pro/trees/${report.treeId}`} className="text-link small">Tree profile <ArrowRight size={14} /></Link>
      </div>

      <section className="pro-report-hero">
        <div className={cx("pro-report-hero-photo", report.photoUrl && "has-photo")}>
          {report.photoUrl ? (
            <img src={report.photoUrl} alt={`Community report photo for ${report.treeCode}`} />
          ) : (
            <div className="pro-report-photo-empty">
              <TreeFace expression="worried" color="#d8782f" size={84} />
              <span>No photo attached</span>
            </div>
          )}
          {report.ai?.mode === "demo" ? <span className="sample-pill pro-photo-sample">Demo screening attached</span> : null}
        </div>
        <div className="pro-report-hero-copy">
          <div className="pro-report-hero-top">
            <div className="pro-report-badges">
              <ReportStatusBadge status={report.status} />
              <PriorityBadge priority={report.priority} />
              {report.requestedInspection ? <span className="pro-request-tag"><ShieldCheck size={12} /> Visit requested</span> : null}
              {report.deliveryStatus === "undelivered" ? <span className="pro-undelivered-tag"><TriangleAlert size={12} /> Not delivered</span> : null}
            </div>
            <span className="pro-report-updated">Updated {relativeTime(report.updatedAt)}</span>
          </div>
          <h1>{report.title}</h1>
          <p className="pro-report-location">
            <MapPin size={16} /> {report.treeCode} · {report.commonName} · {report.organizationName}
          </p>
          <p className="pro-report-description">{report.description || "The reporter did not add a description."}</p>
          <dl className="pro-report-meta-grid">
            <div><dt>Reported by</dt><dd>{report.reporter ? <><Avatar name={report.reporter.name} color={report.reporter.avatarColor} size="xs" /> {report.reporter.name}</> : "Community member"}</dd></div>
            <div><dt>Opened</dt><dd>{formatDateTime(report.createdAt)}</dd></div>
            <div><dt>Assigned to</dt><dd>{report.assignedTo?.name || "Unassigned"}</dd></div>
            <div><dt>Reporter team</dt><dd>{report.reporter?.teamName || "No team"}</dd></div>
          </dl>
          <div className="pro-report-hero-actions">
            <a href="#case-updates" className="btn btn-secondary btn-sm"><MessageSquare size={15} /> Case updates</a>
            <Link to={`/pro/trees/${report.treeId}`} className="btn btn-ghost btn-sm">Open tree profile <ArrowRight size={15} /></Link>
          </div>
        </div>
      </section>

      <ReportStatusTracker report={report} />

      <div className="pro-detail-grid">
        <div className="pro-detail-main">
          <section className="pro-panel">
            <div className="pro-panel-head">
              <div>
                <span className="pro-panel-eyebrow"><FlaskConical size={14} /> Preliminary screening</span>
                <h2>AI context attached to this report</h2>
                <p>Screening is supporting context only. It cannot confirm EAB or replace a field inspection.</p>
              </div>
            </div>
            {report.ai ? (
              <AiAnalysisCard analysis={report.ai} compact />
            ) : (
              <div className="pro-no-ai">
                <span className="pro-no-ai-icon"><ShieldAlert size={20} /></span>
                <div>
                  <strong>No AI screening is attached</strong>
                  <p>This report was submitted without a preliminary screening result. Review the photo and field notes directly, then decide whether a site visit is needed.</p>
                </div>
              </div>
            )}
          </section>

          <section className="pro-panel">
            <div className="pro-panel-head">
              <div>
                <span className="pro-panel-eyebrow"><History size={14} /> Prior context</span>
                <h2>Observations on this tree</h2>
                <p>The community record leading up to this report. Visible to authorized professionals in your organization.</p>
              </div>
              <Link to={`/pro/trees/${report.treeId}`} className="text-link small">Full tree profile <ArrowRight size={14} /></Link>
            </div>
            {treeData?.observations.length ? (
              <div className="pro-observation-list">
                {treeData.observations.slice(0, 4).map((observation) => (
                  <article className="pro-observation" key={observation.id}>
                    <div className="pro-observation-photo">
                      {observation.photoUrl ? (
                        <img src={observation.photoUrl} alt="" loading="lazy" />
                      ) : (
                        <TreeFace expression="happy" color="#3f8a5b" size={36} />
                      )}
                    </div>
                    <div className="pro-observation-copy">
                      <div className="pro-observation-top">
                        <strong>{observation.user.name}</strong>
                        <span>{relativeTime(observation.createdAt)}</span>
                        {observation.riskScore != null ? <span className="pro-observation-risk">Screening {observation.riskScore}/10</span> : null}
                        {observation.aiMode === "demo" ? <span className="sample-pill">Demo</span> : null}
                      </div>
                      <p>{observation.notes || "No field note added."}</p>
                      {observation.signs.length ? (
                        <div className="pro-observation-signs">
                          {observation.signs.slice(0, 4).map((sign) => <span key={sign.key}>{sign.label}</span>)}
                        </div>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="pro-mini-empty">
                <Eye size={20} />
                <p>
                  {treeError
                    ? "Earlier observations could not be loaded."
                    : treeLoading
                      ? "Loading prior observations…"
                      : "No earlier observations are recorded for this tree."}
                </p>
                {treeError ? (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void reloadTree()}>
                    Try again
                  </button>
                ) : null}
              </div>
            )}
          </section>

          <section className="pro-panel" id="case-updates">
            <div className="pro-panel-head">
              <div>
                <span className="pro-panel-eyebrow"><MessageSquare size={14} /> Case file</span>
                <h2>Updates &amp; notes</h2>
                <p>Public updates reach the reporter and tree followers. Internal notes stay within your organization.</p>
              </div>
              <span className="count-pill">{report.updates.length} update{report.updates.length === 1 ? "" : "s"}</span>
            </div>

            <form className="pro-note-form" onSubmit={(event) => void submitNote(event)}>
              <label className="field">
                <span className="field-label">Add a case note</span>
                <textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  rows={3}
                  maxLength={3000}
                  placeholder="Record a decision, request more information, or explain the next step…"
                />
              </label>
              <div className="pro-note-form-foot">
                <label className={cx("pro-toggle", notePublic && "is-on")}>
                  <input type="checkbox" checked={notePublic} onChange={(event) => setNotePublic(event.target.checked)} />
                  <span className="pro-toggle-track"><span /></span>
                  <span>{notePublic ? "Public note · notifies reporter" : "Internal note · organization only"}</span>
                </label>
                <button type="submit" className="btn btn-primary btn-sm" disabled={noteBusy || !note.trim()}>
                  {noteBusy ? <><Spinner size={15} /> Adding…</> : <><MessageSquare size={15} /> Add note</>}
                </button>
              </div>
            </form>

            {report.updates.length ? (
              <ol className="pro-thread">
                {report.updates.map((update) => (
                  <li className={cx("pro-thread-item", !update.isPublic && "is-internal")} key={update.id}>
                    <span className={cx("pro-thread-dot", `kind-${update.kind}`)}>
                      {update.kind === "status" ? <ArrowRight size={12} /> : update.kind === "inspection" ? <ClipboardCheck size={12} /> : update.isPublic ? <MessageSquare size={12} /> : <LockKeyhole size={12} />}
                    </span>
                    <div className="pro-thread-copy">
                      <div className="pro-thread-top">
                        <strong>{update.author}</strong>
                        <span className="pro-thread-role">{update.authorRole === "professional" ? "Professional" : "Community"}</span>
                        {!update.isPublic ? <span className="internal-pill">Internal</span> : null}
                        <span className="pro-thread-time">{relativeTime(update.createdAt)}</span>
                      </div>
                      {update.oldStatus && update.newStatus ? (
                        <div className="pro-thread-status">
                          <span>{REPORT_STATUS_META[update.oldStatus]?.label || update.oldStatus}</span>
                          <ArrowRight size={12} />
                          <ReportStatusBadge status={update.newStatus} />
                        </div>
                      ) : null}
                      <p>{update.message}</p>
                      <time dateTime={update.createdAt}>{formatDateTime(update.createdAt)}</time>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="pro-panel-empty">No updates yet. Add the first note or set a status to begin the case trail.</p>
            )}
          </section>

          <section className="pro-panel">
            <div className="pro-panel-head">
              <div>
                <span className="pro-panel-eyebrow"><ClipboardCheck size={14} /> Field response</span>
                <h2>Inspections</h2>
                <p>Public findings and actions are shared with the reporter; internal notes are not.</p>
              </div>
              <div className="pro-panel-head-actions">
                {!activeInspection ? (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCompleteOpen(true)}>
                    <CheckCircle2 size={15} /> Record completed visit
                  </button>
                ) : null}
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setScheduleOpen(true)}>
                  <CalendarClock size={15} /> Schedule visit
                </button>
              </div>
            </div>

            {report.inspections.length ? (
              <div className="pro-inspection-record-list">
                {report.inspections.map((inspection) => (
                  <article className={cx("pro-inspection-record", inspection.status === "scheduled" && "is-scheduled")} key={inspection.id}>
                    <div className="pro-inspection-record-top">
                      <span className={cx("pro-inspection-state", inspection.eabConfirmed ? "confirmed" : inspection.status)}>
                        {inspection.eabConfirmed ? <ShieldCheck size={14} /> : inspection.status === "completed" ? <CheckCircle2 size={14} /> : <CalendarClock size={14} />}
                        {inspection.eabConfirmed ? "EAB confirmed" : inspectionStatusLabel(inspection.status)}
                      </span>
                      <span className="pro-inspection-record-date">
                        {inspection.status === "scheduled"
                          ? `Scheduled ${formatDateTime(inspection.scheduledFor)}`
                          : `Completed ${formatDateTime(inspection.completedAt)}`}
                      </span>
                      <span className="pro-inspection-record-pro">{inspection.professionalName || "Unassigned professional"}</span>
                    </div>
                    {inspection.status === "scheduled" ? (
                      <>
                        {inspection.internalNotes ? <p className="pro-inspection-internal"><LockKeyhole size={13} /> {inspection.internalNotes}</p> : null}
                        <div className="pro-inspection-record-actions">
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => { setCompleteOpen(true); }}>
                            <ClipboardCheck size={15} /> Complete inspection
                          </button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRescheduleTarget(inspection)}>
                            <CalendarClock size={15} /> Reschedule
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="pro-inspection-findings">
                          <strong>Public findings</strong>
                          <p>{inspection.findings || "No public findings recorded."}</p>
                        </div>
                        {inspection.actionsTaken ? (
                          <div className="pro-inspection-findings">
                            <strong>Actions taken</strong>
                            <p>{inspection.actionsTaken}</p>
                          </div>
                        ) : null}
                        {inspection.internalNotes ? (
                          <p className="pro-inspection-internal"><LockKeyhole size={13} /> {inspection.internalNotes}</p>
                        ) : null}
                        <div className="pro-inspection-record-actions">
                          {inspection.followUpDate ? <span className="pro-followup-tag"><CalendarClock size={13} /> Follow-up {formatDate(inspection.followUpDate)}</span> : null}
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setEditTarget(inspection);
                              setEditFindings(inspection.findings || "");
                              setEditActions(inspection.actionsTaken || "");
                              setEditInternal(inspection.internalNotes || "");
                              setEditFollowUp(inspection.followUpDate || "");
                            }}
                          >
                            <PencilLine size={14} /> Edit record
                          </button>
                        </div>
                      </>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={CalendarClock}
                title="No inspection recorded"
                description="Schedule a site visit when field verification is needed, or record a completed visit if the inspection already happened."
                action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => setScheduleOpen(true)}>Schedule an inspection</button>}
              />
            )}
          </section>
        </div>

        <aside className="pro-detail-side">
          <section className="pro-panel pro-triage-card">
            <div className="pro-panel-head">
              <div>
                <span className="pro-panel-eyebrow"><ShieldCheck size={14} /> Triage</span>
                <h2>Case decision</h2>
                <p>Changes notify the reporter when the status changes.</p>
              </div>
            </div>
            <form className="pro-triage-form" onSubmit={(event) => void saveTriage(event)}>
              <label className="field">
                <span className="field-label">Report status</span>
                <select value={status} onChange={(event) => setStatus(event.target.value)}>
                  {Object.entries(REPORT_STATUS_META).map(([key, meta]) => (
                    <option
                      key={key}
                      value={key}
                      disabled={key === "confirmed_eab" && !user?.certified}
                    >
                      {meta.label}{key === "confirmed_eab" && !user?.certified ? " · certified only" : ""}
                    </option>
                  ))}
                </select>
              </label>
              {status === "confirmed_eab" && !user?.certified ? (
                <p className="form-inline-warning"><TriangleAlert size={14} /> Your account is not certified to confirm EAB.</p>
              ) : null}
              <label className="field">
                <span className="field-label">Priority</span>
                <select value={priority} onChange={(event) => setPriority(event.target.value)}>
                  {PRIORITIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Assigned professional</span>
                <select value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)}>
                  <option value="">Unassigned</option>
                  {team.map((member) => (
                    <option key={member.id} value={member.id}>{member.name}{member.certified ? " · certified" : ""}</option>
                  ))}
                </select>
              </label>
              {statusChanged ? (
                <label className="field">
                  <span className="field-label">Public status message <span className="optional">Optional</span></span>
                  <textarea
                    value={statusMessage}
                    onChange={(event) => setStatusMessage(event.target.value)}
                    rows={3}
                    maxLength={2000}
                    placeholder={`Explain the move to ${REPORT_STATUS_META[status]?.label || status} for the reporter…`}
                  />
                  <span className="field-hint">Added to the public case trail and notifications. A sensible default is used if left blank.</span>
                </label>
              ) : null}
              {statusMeta ? <p className="pro-status-hint"><span className={cx("pro-status-dot", `tone-${statusMeta.tone}`)} /> {statusMeta.description}</p> : null}
              <button type="submit" className="btn btn-primary btn-block" disabled={triageBusy}>
                {triageBusy ? <><Spinner size={15} /> Saving…</> : <><ShieldCheck size={15} /> Save case decision</>}
              </button>
            </form>
          </section>

          <section className="pro-panel pro-linked-tree-card">
            <div className="pro-side-head">
              <span className="pro-side-icon"><MapPin size={18} /></span>
              <div><strong>Linked tree</strong><small>{tree?.code || report.treeCode}</small></div>
              <Link to={`/pro/trees/${report.treeId}`} aria-label="Open tree profile"><ChevronRight size={16} /></Link>
            </div>
            <div className="pro-linked-tree-face">
              {tree?.photoUrl ? (
                <img src={tree.photoUrl} alt="" />
              ) : (
                <TreeFace expression={tree?.expression || "worried"} color={tree?.statusColor || "#d8782f"} size={64} />
              )}
            </div>
            <strong className="pro-linked-tree-name">{tree?.commonName || report.commonName}</strong>
            <span className="pro-linked-tree-loc"><MapPin size={13} /> {tree?.locationLabel || "Location on file"}</span>
            {tree ? <TreeStatusBadge status={tree.monitoringStatus} label={tree.statusShort} confirmed={tree.confirmedEab} size="sm" /> : null}
            <dl className="pro-linked-tree-facts">
              <div><dt>Visual risk</dt><dd>{tree?.riskScore != null ? `${tree.riskScore}/10` : "Not screened"}</dd></div>
              <div><dt>Observations</dt><dd>{treeData?.observations.length ?? "—"}</dd></div>
              <div><dt>Reports</dt><dd>{treeData?.reports.length ?? "—"}</dd></div>
              <div><dt>Owner</dt><dd>{tree?.owner.name || "Community member"}</dd></div>
            </dl>
            <Link to={`/pro/trees/${report.treeId}`} className="btn btn-secondary btn-sm btn-block">Open full tree record <ArrowRight size={14} /></Link>
          </section>

          <section className="pro-side-tip">
            <ShieldAlert size={16} />
            <p>
              Public findings and status changes are permanent parts of the tree record. Only certified professionals can mark EAB
              as confirmed.
            </p>
          </section>
        </aside>
      </div>

      <Modal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        eyebrow="Field response"
        title="Schedule an inspection"
        description={`Plan a site visit for ${report.treeCode} · ${report.commonName}.`}
        size="md"
      >
        <ScheduleInspectionForm onSubmit={scheduleInspection} busy={scheduleBusy} submitLabel="Schedule inspection" />
      </Modal>

      <Modal
        open={completeOpen}
        onClose={() => setCompleteOpen(false)}
        eyebrow="Field response"
        title={activeInspection ? "Complete the scheduled inspection" : "Record a completed inspection"}
        description="Public findings are shared on the tree record. Internal notes stay within your organization."
        size="lg"
      >
        <CompleteInspectionForm
          certified={Boolean(user?.certified)}
          onSubmit={completeInspection}
          busy={completeBusy}
          submitLabel={activeInspection ? "Complete inspection" : "Save completed inspection"}
        />
      </Modal>

      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        eyebrow="Field response"
        title="Reschedule inspection"
        description="The reporter receives the new visit time in their notifications."
        size="md"
      >
        <ScheduleInspectionForm
          onSubmit={reschedule}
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
        title="Edit completed inspection record"
        description="Correct the public findings, actions, or follow-up details. The confirmed outcome will not change."
        size="md"
      >
        <form className="pro-edit-inspection-form" onSubmit={(event) => void saveCompletedRecord(event)}>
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
