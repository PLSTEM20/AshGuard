import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellRing,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FileText,
  Leaf,
  LockKeyhole,
  MapPin,
  MessageSquarePlus,
  Plus,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Sprout,
  Trees,
  TriangleAlert,
  UserRoundCheck,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "../api";
import AiAnalysisCard from "../components/AiAnalysisCard";
import Avatar from "../components/Avatar";
import EmptyState, { ErrorState } from "../components/EmptyState";
import { PageLoader, Spinner } from "../components/Loading";
import MapCanvas from "../components/MapCanvas";
import Modal from "../components/Modal";
import ReportStatusTracker from "../components/ReportStatusTracker";
import { PriorityBadge, ReportStatusBadge, TreeStatusBadge } from "../components/StatusBadge";
import TreeFace from "../components/TreeFace";
import { TreePrivacyNote } from "../components/TreeCard";
import { useToast } from "../context/ToastContext";
import { REPORT_STATUS_META, TREE_REVIEW_STATUS_META } from "../lib/constants";
import { cx, formatDate, formatDateTime, relativeTime } from "../lib/format";
import { useApiData, useDocumentTitle } from "../lib/useApi";
import type { Observation, Report, TreeDetail as TreeDetailData } from "../types";

interface ReportResponse {
  report: Report;
  delivery: { delivered: boolean; organizationName: string | null; message: string };
}

const closedStatuses = ["resolved", "action_taken"];

function reportIsOpen(report: Report) {
  return !closedStatuses.includes(report.status);
}

export default function TreeDetail() {
  const { id } = useParams();
  const treeId = Number(id);
  useDocumentTitle("Tree profile");
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, loading, error, reload } = useApiData<TreeDetailData>(
    Number.isFinite(treeId) ? `/api/trees/${treeId}` : null,
  );
  const [followBusy, setFollowBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportDescription, setReportDescription] = useState("");
  const [requestInspection, setRequestInspection] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<ReportResponse["delivery"] | null>(null);

  const selectedReportId = Number(searchParams.get("report")) || null;

  useEffect(() => {
    if (!selectedReportId) return;
    const timer = window.setTimeout(() => {
      document.getElementById(`report-${selectedReportId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [selectedReportId, data?.reports.length]);

  if (loading) return <PageLoader label="Opening this tree's story…" />;
  if (error || !data) {
    return (
      <ErrorState
        title="This tree profile could not be loaded"
        message={error || "The tree may no longer be available. Return to the map to find another ash."}
        action={
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>
            <Link to="/map" className="btn btn-secondary">Back to map</Link>
          </div>
        }
      />
    );
  }

  const { tree, observations, reports, inspections, follow } = data;
  const latestObservation = observations[0] || null;
  const latestAiObservation = observations.find((observation) => observation.ai) || null;
  const openReport = reports.find(reportIsOpen) || null;
  const speciesLabel = tree.species.replace("Fraxinus ", "F. ");
  const mapMarkers = [
    {
      id: tree.id,
      lat: tree.lat,
      lng: tree.lng,
      title: `${tree.code} · ${tree.commonName}`,
      subtitle: `${tree.statusShort} · ${tree.locationLabel}`,
      expression: tree.expression,
      color: tree.statusColor,
      confirmedEab: tree.confirmedEab,
      kind: "tree" as const,
    },
  ];

  const toggleFollow = async () => {
    setFollowBusy(true);
    try {
      const result = await api.post<{ followed: boolean; followers: number }>(
        `/api/trees/${tree.id}/follow`,
      );
      showToast({
        title: result.followed ? "Now following this tree" : "Stopped following",
        message: result.followed
          ? "You will see professional updates and status changes for this tree."
          : "You can follow again at any time.",
        tone: "info",
      });
      await reload();
    } catch (err) {
      showToast({ title: "Could not update follow", message: errorMessage(err), tone: "error" });
    } finally {
      setFollowBusy(false);
    }
  };

  const openReportModal = () => {
    setReportDescription("");
    setRequestInspection((tree.riskScore ?? 0) >= 7);
    setReportError(null);
    setDelivery(null);
    setReportOpen(true);
  };

  const submitReport = async (event: FormEvent) => {
    event.preventDefault();
    if (reportDescription.trim().length < 10) {
      setReportError("Add a sentence of context. A professional needs more than a photo.");
      return;
    }
    setReportBusy(true);
    setReportError(null);
    try {
      const result = await api.post<ReportResponse>("/api/reports", {
        treeId: tree.id,
        observationId: latestObservation?.id,
        description: reportDescription.trim(),
        requestInspection,
      });
      setDelivery(result.delivery);
      setSearchParams({ report: String(result.report.id) }, { replace: true });
      showToast({
        title: result.delivery.delivered ? "Report delivered" : "Report saved — not delivered",
        message: result.delivery.message,
        tone: result.delivery.delivered ? "success" : "info",
      });
      await reload();
    } catch (err) {
      setReportError(errorMessage(err));
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <div className="tree-detail-page">
      <div className="detail-back-row">
        <Link to="/map" className="back-link"><ArrowLeft size={15} /> Back to tree map</Link>
        <span className="detail-code-pill">{tree.code}</span>
      </div>

      <section className="tree-profile-hero" style={{ "--tree-accent": tree.statusColor } as React.CSSProperties}>
        <div className="tree-profile-media">
          {tree.photoUrl ? (
            <img src={tree.photoUrl} alt={`${tree.commonName} ${tree.code}`} />
          ) : (
            <div className="tree-profile-media-fallback">
              <TreeFace expression={tree.expression} color={tree.statusColor} size={92} />
            </div>
          )}
          <div className="tree-profile-media-badges">
            <TreeStatusBadge
              status={tree.monitoringStatus}
              label={tree.statusLabel}
              confirmed={tree.confirmedEab}
            />
            {tree.approximateLocation ? (
              <span className="privacy-pill"><LockKeyhole size={12} /> Approximate location</span>
            ) : null}
            {tree.photoUrl && tree.photosRestricted ? (
              <span className="privacy-pill"><LockKeyhole size={12} /> Photo protected</span>
            ) : null}
          </div>
        </div>

        <div className="tree-profile-copy">
          <div className="tree-profile-topline">
            <span className="eyebrow">Community tree profile</span>
            <span className="sample-pill">Pilot record</span>
          </div>
          <h1>{tree.commonName}</h1>
          <p className="tree-profile-species">{speciesLabel}</p>
          <p className="tree-profile-location">
            <MapPin size={16} /> {tree.locationLabel}
          </p>
          <p className="tree-profile-summary">
            {tree.confirmedEab
              ? "A certified professional has confirmed emerald ash borer on this tree. Public findings and next actions are recorded below."
              : tree.monitoringStatus === "inspection"
                ? "A professional inspection has been requested. This is a priority for review, not a diagnosis."
                : tree.monitoringStatus === "warning"
                  ? "Possible warning signs are on record. A professional has not confirmed EAB; keep observing and leave loose bark in place."
                  : tree.monitoringStatus === "monitor"
                    ? "Some signs or an open question warrant another look. A fresh seasonal photo is genuinely useful."
                    : "No concerning signs are currently on record. A baseline photo each season keeps this record useful."}
          </p>
          <div className="tree-profile-meta">
            <span><Avatar name={tree.owner.name} color={tree.owner.avatarColor} size="xs" /> Registered by {tree.isOwner ? "you" : tree.owner.name}</span>
            <span><Users size={14} /> {follow.count} follower{follow.count === 1 ? "" : "s"}</span>
            <span><CalendarClock size={14} /> Updated {relativeTime(tree.updatedAt)}</span>
          </div>

          <div className="tree-profile-actions">
            <button
              type="button"
              className={cx("btn", follow.active ? "btn-secondary" : "btn-light")}
              disabled={followBusy || tree.isOwner}
              onClick={() => void toggleFollow()}
              title={tree.isOwner ? "You already watch the tree you registered." : undefined}
            >
              {followBusy ? <Spinner size={16} /> : follow.active ? <BellRing size={16} /> : <Bell size={16} />}
              {tree.isOwner ? "You watch this tree" : follow.active ? "Following" : "Follow updates"}
            </button>
            <Link to={`/scan?tree=${tree.id}`} className="btn btn-light">
              <Camera size={16} /> Add observation
            </Link>
            <button
              type="button"
              className="btn btn-primary"
              onClick={openReportModal}
              disabled={Boolean(openReport)}
              title={openReport ? `Open report ${openReport.ticket} already exists.` : undefined}
            >
              <FileText size={16} /> {openReport ? "Report already open" : "Request professional review"}
            </button>
          </div>

          {openReport ? (
            <Link to={`?report=${openReport.id}`} className="open-report-inline">
              <span className="open-report-inline-icon"><ClipboardList size={16} /></span>
              <span>
                <strong>{openReport.ticket} · {openReport.statusLabel}</strong>
                <small>You already have an open report for this tree. Follow the update thread below.</small>
              </span>
              <ChevronRight size={16} />
            </Link>
          ) : null}
        </div>
      </section>

      {delivery ? (
        <div className={cx("delivery-result-banner", delivery.delivered ? "delivered" : "undelivered")}>
          <span>{delivery.delivered ? <CheckCircle2 size={22} /> : <TriangleAlert size={22} />}</span>
          <div>
            <strong>
              {delivery.delivered
                ? `Report delivered to ${delivery.organizationName}`
                : "Report saved, but not delivered"}
            </strong>
            <p>{delivery.message}</p>
          </div>
          <button type="button" className="text-button small" onClick={() => setDelivery(null)}>Dismiss</button>
        </div>
      ) : null}

      <div className="tree-detail-grid">
        <div className="tree-detail-main">
          {latestAiObservation?.ai ? (
            <section className="detail-section">
              <div className="detail-section-head">
                <div>
                  <span className="eyebrow">Latest screening</span>
                  <h2>What the last photo suggested</h2>
                  <p>
                    From {latestAiObservation.user.name} · {relativeTime(latestAiObservation.createdAt)}. A
                    preliminary signal for people — never a diagnosis.
                  </p>
                </div>
                <Link to={`/scan?tree=${tree.id}`} className="text-link small">
                  Add a fresh check <ArrowRight size={14} />
                </Link>
              </div>
              <AiAnalysisCard analysis={latestAiObservation.ai} compact />
            </section>
          ) : null}

          <section className="detail-section">
            <div className="detail-section-head">
              <div>
                <span className="eyebrow">Observation history</span>
                <h2>The tree over time</h2>
                <p>Photographs, field notes, and the screening recorded at each visit.</p>
              </div>
              <span className="count-pill">{observations.length} observation{observations.length === 1 ? "" : "s"}</span>
            </div>

            {observations.length ? (
              <ol className="observation-timeline">
                {observations.map((observation) => (
                  <ObservationItem key={observation.id} observation={observation} treeId={tree.id} />
                ))}
              </ol>
            ) : (
              <EmptyState
                icon={Camera}
                title="No observations yet"
                description="This tree has a profile but no photographs. A baseline image makes every future comparison more meaningful."
                action={<Link to={`/scan?tree=${tree.id}`} className="btn btn-primary btn-sm">Add the first observation</Link>}
              />
            )}
          </section>

          <section className="detail-section" id="reports">
            <div className="detail-section-head">
              <div>
                <span className="eyebrow">Professional thread</span>
                <h2>Reports and findings</h2>
                <p>Every status change, public note, and recorded inspection in one transparent trail.</p>
              </div>
              <span className="count-pill">{reports.length} report{reports.length === 1 ? "" : "s"}</span>
            </div>

            {reports.length ? (
              <div className="tree-report-list">
                {reports.map((report) => (
                  <TreeReportCard
                    key={report.id}
                    report={report}
                    selected={report.id === selectedReportId}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={ShieldCheck}
                title="No professional report for this tree"
                description="Observations stay useful on their own. A report is the handoff that asks a participating organization to review and inspect."
                action={
                  <button type="button" className="btn btn-secondary btn-sm" onClick={openReportModal} disabled={Boolean(openReport)}>
                    Request professional review
                  </button>
                }
              />
            )}
          </section>

          {inspections.length ? (
            <section className="detail-section">
              <div className="detail-section-head">
                <div>
                  <span className="eyebrow">Field record</span>
                  <h2>Inspections</h2>
                  <p>Public findings recorded by the responding organization.</p>
                </div>
              </div>
              <div className="inspection-record-list">
                {inspections.map((inspection) => (
                  <article className="inspection-record" key={inspection.id}>
                    <div className="inspection-record-top">
                      <span className={cx("inspection-state", inspection.status)}>
                        {inspection.status === "completed" ? <CheckCircle2 size={15} /> : <CalendarClock size={15} />}
                        {inspection.status === "completed" ? "Completed" : "Scheduled"}
                      </span>
                      <span>{inspection.professionalName || "Professional reviewer"}</span>
                    </div>
                    <h3>{inspection.status === "completed" ? "Inspection findings" : "Site visit scheduled"}</h3>
                    <p className="inspection-record-date">
                      {inspection.completedAt
                        ? `Completed ${formatDate(inspection.completedAt)}`
                        : inspection.scheduledFor
                          ? `Scheduled for ${formatDateTime(inspection.scheduledFor)}`
                          : "Date to be confirmed"}
                    </p>
                    {inspection.findings ? (
                      <p className="inspection-record-findings">{inspection.findings}</p>
                    ) : (
                      <p className="inspection-record-findings muted">
                        Findings will be published here after the visit. Loose bark and wood should remain in place.
                      </p>
                    )}
                    {inspection.actionsTaken ? (
                      <div className="inspection-record-action">
                        <strong>Action recorded</strong>
                        <p>{inspection.actionsTaken}</p>
                      </div>
                    ) : null}
                    {inspection.eabConfirmed ? (
                      <p className="confirmed-inline"><ShieldCheck size={15} /> EAB confirmed by a certified professional.</p>
                    ) : null}
                    {inspection.followUpDate ? (
                      <p className="inspection-followup">Follow-up: {formatDate(inspection.followUpDate)}</p>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="tree-detail-side">
          <section className="side-card tree-status-card">
            <div className="tree-status-face">
              <TreeFace expression={tree.expression} color={tree.statusColor} size={78} />
            </div>
            <span className="eyebrow">Current standing</span>
            <h2>{tree.statusLabel}</h2>
            <p>{tree.reviewStatus !== "none" ? TREE_REVIEW_STATUS_META[tree.reviewStatus]?.description || TREE_STATUS_COPY[tree.monitoringStatus] : TREE_STATUS_COPY[tree.monitoringStatus]}</p>
            <div className="tree-status-scale">
              {statusScale.map((item) => (
                <span key={item.key} className={cx(item.key === tree.monitoringStatus && "is-active")}>
                  <i style={{ background: item.color }} />
                  {item.short}
                </span>
              ))}
            </div>
            <p className="status-card-note">
              <ShieldCheck size={14} /> Tree expressions and colours follow recorded observations and professional updates.
            </p>
          </section>

          <section className="side-card tree-facts-card">
            <h3>At a glance</h3>
            <dl className="tree-facts">
              <div><dt>Visual risk</dt><dd>{tree.riskScore != null ? `${tree.riskScore}/10` : "Not screened"}</dd></div>
              <div><dt>Professional review</dt><dd>{TREE_REVIEW_STATUS_META[tree.reviewStatus]?.label || "Not submitted"}</dd></div>
              <div><dt>Latest check</dt><dd>{latestObservation ? relativeTime(latestObservation.createdAt) : "None yet"}</dd></div>
              <div><dt>Registered</dt><dd>{formatDate(tree.createdAt)}</dd></div>
              <div><dt>Land access</dt><dd>{tree.landAccess ? "Public / permission granted" : "Reporter-controlled"}</dd></div>
              <div><dt>Responding org</dt><dd>{tree.organizationName || "No organization assigned"}</dd></div>
            </dl>
          </section>

          <section className="side-card tree-map-card">
            <div className="side-card-head">
              <span className="side-card-icon"><MapPin size={18} /></span>
              <span>Location</span>
              <Link to={`/map?filter=${tree.monitoringStatus}`} aria-label="Open the community map"><ChevronRight size={16} /></Link>
            </div>
            <MapCanvas
              markers={mapMarkers}
              selectedId={tree.id}
              height={210}
              fitToMarkers
              label={`Approximate location of ${tree.code}`}
              showBasemapToggle
            />
            <p className="tree-map-label">{tree.locationLabel}</p>
            <TreePrivacyNote tree={tree} />
          </section>

          <section className="side-card tree-help-card">
            <span className="side-card-icon warm"><Leaf size={18} /></span>
            <h3>What you can do now</h3>
            <ul className="plain-check-list">
              <li><Camera size={15} /> Add a clear photo from a new angle.</li>
              <li><Bell size={15} /> Follow the tree for professional updates.</li>
              <li><ShieldCheck size={15} /> Leave loose bark and wood for inspection.</li>
              <li><Users size={15} /> Share the tree profile with a neighbor.</li>
            </ul>
            <Link to={`/scan?tree=${tree.id}`} className="btn btn-secondary btn-sm btn-block">
              <Plus size={15} /> Add observation
            </Link>
          </section>

          <div className="side-tip">
            <TriangleAlert size={16} />
            <p>
              A visual warning is not a diagnosis. Only a certified professional can confirm EAB, and only
              that confirmation changes the tree's red status.
            </p>
          </div>
        </aside>
      </div>

      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        eyebrow="Professional review"
        title={delivery ? (delivery.delivered ? "Report delivered" : "Report saved — not delivered") : "Ask a professional to review this tree"}
        description={
          delivery
            ? delivery.message
            : `The report includes the latest observation, screening, privacy-aware location, and tree history for ${tree.code}.`
        }
        size="lg"
        footer={
          delivery ? (
            <button type="button" className="btn btn-primary" onClick={() => setReportOpen(false)}>Close</button>
          ) : (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setReportOpen(false)} disabled={reportBusy}>
                Cancel
              </button>
              <button type="submit" form="tree-report-form" className="btn btn-primary" disabled={reportBusy}>
                {reportBusy ? <><Spinner size={16} /> Sending…</> : <>Submit report <ArrowRight size={16} /></>}
              </button>
            </>
          )
        }
      >
        {delivery ? (
          <div className="report-delivery-modal">
            <span className={cx("report-delivery-orb", delivery.delivered ? "delivered" : "undelivered")}>
              {delivery.delivered ? <CheckCircle2 size={30} /> : <TriangleAlert size={30} />}
            </span>
            <h3>{delivery.delivered ? delivery.organizationName : "No participating organization covers this location"}</h3>
            <p>
              {delivery.delivered
                ? "Your report is now in the professional queue. You will receive a notification when its status changes."
                : "The report remains in the community record, but it has not been delivered for professional review. Keep adding observations while coverage is arranged."}
            </p>
            <Link to={`?report=${reports[0]?.id || ""}`} className="btn btn-secondary btn-block" onClick={() => setReportOpen(false)}>
              View the report thread
            </Link>
          </div>
        ) : (
          <form id="tree-report-form" className="modal-form" onSubmit={(event) => void submitReport(event)}>
            {reportError ? <div className="form-error" role="alert">{reportError}</div> : null}
            <div className="report-context-box">
              <TreeFace expression={tree.expression} color={tree.statusColor} size={42} />
              <div>
                <strong>{tree.code} · {tree.commonName}</strong>
                <span>{tree.locationLabel} · {tree.statusLabel}</span>
              </div>
              <TreeStatusBadge status={tree.monitoringStatus} label={tree.statusShort} confirmed={tree.confirmedEab} size="sm" />
            </div>
            <label className="field">
              <span className="field-label">What should the professional know?</span>
              <textarea
                value={reportDescription}
                onChange={(event) => setReportDescription(event.target.value)}
                rows={6}
                minLength={10}
                maxLength={2500}
                required
                placeholder="Describe what you observed, what the photos may not show, and whether the tree is on public land or private property with permission."
              />
              <span className="field-hint">{reportDescription.length}/2500</span>
            </label>
            <label className={cx("inspection-request", requestInspection && "is-selected")}>
              <input
                type="checkbox"
                checked={requestInspection}
                onChange={(event) => setRequestInspection(event.target.checked)}
              />
              <span className="inspection-request-icon"><ShieldCheck size={19} /></span>
              <span>
                <strong>Request an on-site inspection</strong>
                <small>Recommended for high visual concern. This asks for a visit; it does not confirm EAB.</small>
              </span>
            </label>
            <p className="modal-honesty">
              <LockKeyhole size={14} /> Only a participating organization covering this location receives the report. If none is available, AshGuard tells you it was saved but not delivered.
            </p>
          </form>
        )}
      </Modal>
    </div>
  );
}

const statusScale = [
  { key: "clear" as const, short: "Clear", color: "#3f8a5b" },
  { key: "monitor" as const, short: "Monitor", color: "#c79a33" },
  { key: "warning" as const, short: "Warning", color: "#d8782f" },
  { key: "inspection" as const, short: "Priority", color: "#bf4534" },
];

const TREE_STATUS_COPY: Record<string, string> = {
  clear: "No concerning signs are currently on record. Keep watching through the seasons.",
  monitor: "An unresolved question is on record. Another look will help clarify it.",
  warning: "Possible warning signs have been reported. A professional has not confirmed EAB.",
  inspection: "This tree is in the professional response queue. That is a priority signal, not a diagnosis.",
};

function ObservationItem({ observation, treeId }: { observation: Observation; treeId: number }) {
  return (
    <li className="observation-item">
      <div className="observation-rail">
        <span className={cx("observation-dot", observation.ai?.riskLevel || "clear")} />
      </div>
      <div className="observation-card">
        <div className="observation-head">
          <div className="observation-author">
            <Avatar name={observation.user.name} color={observation.user.avatarColor} size="sm" />
            <div>
              <strong>{observation.user.name}</strong>
              <span>{formatDateTime(observation.createdAt)} · {relativeTime(observation.createdAt)}</span>
            </div>
          </div>
          <div className="observation-tags">
            {observation.riskScore != null ? (
              <span className={cx("mini-risk", observation.riskScore >= 7 ? "high" : observation.riskScore >= 4 ? "moderate" : "low")}>
                Risk {observation.riskScore}/10
              </span>
            ) : null}
            {observation.aiMode ? (
              <span className={cx("ai-mode-tag", observation.aiMode)}>
                <Sparkles size={12} /> {observation.aiMode === "live" ? "Live screening" : "Demo screening"}
              </span>
            ) : null}
          </div>
        </div>
        <div className={cx("observation-body", observation.photoUrl && "has-photo")}>
          {observation.photoUrl ? (
            <img src={observation.photoUrl} alt={`Observation on ${observation.user.name}'s record`} loading="lazy" />
          ) : (
            <div className="observation-no-photo">
              <Camera size={22} />
              <span>Photo protected or unavailable</span>
            </div>
          )}
          <div className="observation-copy">
            {observation.notes ? <p>{observation.notes}</p> : <p className="muted">No field notes were added to this observation.</p>}
            {observation.signs.length ? (
              <div className="observation-signs">
                {observation.signs.slice(0, 4).map((sign) => <span key={sign.key}>{sign.label}</span>)}
              </div>
            ) : null}
            <Link to={`/scan?tree=${treeId}`} className="text-link small">
              <ScanLine size={14} /> Add a newer observation
            </Link>
          </div>
        </div>
      </div>
    </li>
  );
}

function TreeReportCard({ report, selected }: { report: Report; selected: boolean }) {
  return (
    <article className={cx("tree-report-card", selected && "is-selected")} id={`report-${report.id}`}>
      <div className="tree-report-head">
        <div className="tree-report-title">
          <span className="mono-label">{report.ticket}</span>
          <ReportStatusBadge status={report.status} showIcon />
          <PriorityBadge priority={report.priority} />
        </div>
        <span className="tree-report-date">Opened {formatDate(report.createdAt)}</span>
      </div>
      <h3>{report.title}</h3>
      <p className="tree-report-description">{report.description}</p>

      <ReportStatusTracker report={report} compact />

      {report.deliveryStatus === "undelivered" ? (
        <p className="report-undelivered-note">
          <TriangleAlert size={15} /> Saved but not delivered. No participating professional organization covered this location when it was submitted.
        </p>
      ) : report.organizationName ? (
        <p className="report-org-note">
          <ShieldCheck size={15} /> Routed to {report.organizationName}
          {report.assignedTo ? ` · Assigned to ${report.assignedTo.name}` : ""}
        </p>
      ) : null}

      {report.photoUrl ? (
        <details className="report-attachment">
          <summary><Camera size={15} /> View submitted photo</summary>
          <img src={report.photoUrl} alt={`Report ${report.ticket} attachment`} />
        </details>
      ) : null}

      <div className="report-update-thread">
        <h4><MessageSquarePlus size={15} /> Update thread</h4>
        {report.updates.length ? (
          report.updates.map((update) => (
            <div className="report-update" key={update.id}>
              <span className="report-update-dot" />
              <div>
                <div className="report-update-head">
                  <strong>{update.author}</strong>
                  <span>{relativeTime(update.createdAt)}</span>
                  {!update.isPublic ? <span className="internal-pill">Internal</span> : null}
                </div>
                <p>{update.message}</p>
                {update.oldStatus && update.newStatus && update.oldStatus !== update.newStatus ? (
                  <span className="status-change-line">
                    {REPORT_STATUS_META[update.oldStatus]?.label || update.oldStatus}
                    <ChevronRight size={12} />
                    {update.newStatusLabel || REPORT_STATUS_META[update.newStatus]?.label || update.newStatus}
                  </span>
                ) : null}
              </div>
            </div>
          ))
        ) : (
          <p className="muted">No updates have been posted yet.</p>
        )}
      </div>

      {report.inspections?.length ? (
        <div className="report-inspections">
          <h4><ClipboardList size={15} /> Inspections</h4>
          {report.inspections.map((inspection) => (
            <div className="report-inspection-row" key={inspection.id}>
              <span className={cx("inspection-state", inspection.status)}>
                {inspection.status === "completed" ? <CheckCircle2 size={14} /> : <CalendarClock size={14} />}
                {inspection.status === "completed" ? `Completed ${formatDate(inspection.completedAt)}` : `Scheduled ${formatDate(inspection.scheduledFor)}`}
              </span>
              {inspection.findings ? <p>{inspection.findings}</p> : <p className="muted">Findings pending.</p>}
              {inspection.actionsTaken ? <p className="inspection-action-line"><Sprout size={14} /> {inspection.actionsTaken}</p> : null}
              {inspection.eabConfirmed ? <span className="confirmed-inline"><ShieldCheck size={14} /> Confirmed EAB</span> : null}
            </div>
          ))}
        </div>
      ) : null}

      <div className="tree-report-foot">
        <span><UserRoundCheck size={14} /> {report.confirmedBy ? `Confirmed by ${report.confirmedBy.name}` : "Professional confirmation requires certification"}</span>
        <span><Trees size={14} /> {report.treeCode}</span>
      </div>
    </article>
  );
}
