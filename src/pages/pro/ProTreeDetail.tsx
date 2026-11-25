import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  Crosshair,
  Eye,
  FileText,
  Leaf,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  Trees,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import EmptyState, { ErrorState } from "../../components/EmptyState";
import { PageLoader } from "../../components/Loading";
import MapCanvas from "../../components/MapCanvas";
import RiskGauge from "../../components/RiskGauge";
import { PriorityBadge, ReportStatusBadge, TreeStatusBadge } from "../../components/StatusBadge";
import TreeFace from "../../components/TreeFace";
import Avatar from "../../components/Avatar";
import { TREE_REVIEW_STATUS_META } from "../../lib/constants";
import { useApiData, useDocumentTitle } from "../../lib/useApi";
import { cx, formatDate, formatDateTime, relativeTime } from "../../lib/format";
import type { TreeDetail } from "../../types";

const OPEN = new Set(["new_report", "pending_review", "inspection_needed", "under_investigation", "confirmed_eab"]);

export default function ProTreeDetail() {
  useDocumentTitle("Tree profile");
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useApiData<TreeDetail>(id ? `/api/trees/${id}` : null);

  if (loading && !data) return <PageLoader label="Opening the tree record…" />;
  if (error && !data) {
    return (
      <ErrorState
        title="This tree profile could not be opened"
        message={error}
        action={<Link to="/pro/trees" className="btn btn-primary">Back to tree profiles</Link>}
      />
    );
  }
  if (!data) return null;

  const { tree, observations, reports, inspections } = data;
  const openReports = reports.filter((report) => OPEN.has(report.status));
  const latestReport = openReports[0] || null;
  const latestObservation = observations[0] || null;
  const completedInspections = inspections.filter((inspection) => inspection.status === "completed");
  const confirmedInspection = completedInspections.find((inspection) => inspection.eabConfirmed) || null;

  return (
    <div className="pro-page pro-tree-detail-page">
      <div className="pro-detail-back">
        <Link to="/pro/trees" className="back-link"><ArrowLeft size={16} /> Back to tree profiles</Link>
        <span className="pro-detail-ticket">{tree.code}</span>
        <Link to="/pro/map" className="text-link small">Open service-area map <ArrowRight size={14} /></Link>
      </div>

      <section className="pro-tree-hero" style={{ "--tree-accent": tree.statusColor } as React.CSSProperties}>
        <div className={cx("pro-tree-hero-media", tree.photoUrl && "has-photo")}>
          {tree.photoUrl ? (
            <img src={tree.photoUrl} alt={`${tree.commonName} ${tree.code}`} />
          ) : (
            <div className="pro-tree-hero-fallback">
              <TreeFace expression={tree.expression} color={tree.statusColor} size={100} />
              <span>No tree photo on file</span>
            </div>
          )}
          <div className="pro-tree-hero-badges">
            <TreeStatusBadge status={tree.monitoringStatus} label={tree.statusShort} confirmed={tree.confirmedEab} />
            {tree.approximateLocation ? <span className="pro-tree-location-tag"><LockKeyhole size={12} /> Approx. public location</span> : <span className="pro-tree-location-tag"><Crosshair size={12} /> Exact location</span>}
          </div>
        </div>
        <div className="pro-tree-hero-copy">
          <span className="pro-tree-hero-kicker">Community ash record · {tree.organizationName}</span>
          <h1>{tree.commonName}</h1>
          <p className="pro-tree-hero-code">{tree.code} · <em>{tree.species}</em></p>
          <p className="pro-tree-hero-location"><MapPin size={16} /> {tree.locationLabel}</p>
          <p className="pro-tree-hero-description">
            {tree.confirmedEab
              ? "EAB has been confirmed on this tree by a certified professional. The public record shows the confirmation, findings, and any actions taken."
              : tree.monitoringStatus === "warning"
                ? "Possible warning signs are on record. This is not a diagnosis; use the observation history and field visit to decide the next action."
                : tree.monitoringStatus === "inspection"
                  ? "This tree has been prioritized for professional attention. Review the linked reports and inspection trail before the next visit."
                  : "This tree is part of the service-area record. Use the observations and report history to decide whether another check is needed."}
          </p>
          <div className="pro-tree-hero-actions">
            {latestReport ? (
              <Link to={`/pro/reports/${latestReport.id}`} className="btn btn-primary">
                <FileText size={16} /> Open active report
              </Link>
            ) : (
              <Link to="/pro/reports" className="btn btn-primary"><FileText size={16} /> Report inbox</Link>
            )}
            <a href="#tree-reports" className="btn btn-secondary">All tree reports <ArrowRight size={15} /></a>
            <Link to="/pro/map" className="btn btn-ghost btn-sm"><MapPin size={15} /> Map</Link>
          </div>
          <dl className="pro-tree-hero-facts">
            <div><dt>Owner</dt><dd><Avatar name={tree.owner.name} color={tree.owner.avatarColor} size="xs" /> {tree.owner.name}</dd></div>
            <div><dt>Open reports</dt><dd>{openReports.length}</dd></div>
            <div><dt>Observations</dt><dd>{observations.length}</dd></div>
            <div><dt>Last observed</dt><dd>{tree.latestObservationAt ? relativeTime(tree.latestObservationAt) : "Never"}</dd></div>
          </dl>
        </div>
      </section>

      <div className="pro-detail-grid">
        <div className="pro-detail-main">
          <section className="pro-panel">
            <div className="pro-panel-head">
              <div>
                <span className="pro-panel-eyebrow"><TreeIcon /> Tree record</span>
                <h2>Profile &amp; site details</h2>
                <p>Administrative details for field planning. Coordinates are exact for your organization.</p>
              </div>
              <span className="count-pill">{reports.length} report{reports.length === 1 ? "" : "s"}</span>
            </div>
            <dl className="pro-fact-grid">
              <div><dt>Tree code</dt><dd>{tree.code}</dd></div>
              <div><dt>Species</dt><dd><em>{tree.species}</em></dd></div>
              <div><dt>Monitoring status</dt><dd>{tree.statusLabel}</dd></div>
              <div><dt>Review status</dt><dd>{TREE_REVIEW_STATUS_META[tree.reviewStatus]?.label || tree.reviewStatus}</dd></div>
              <div><dt>Coordinates</dt><dd>{tree.lat.toFixed(5)}, {tree.lng.toFixed(5)}</dd></div>
              <div><dt>Location access</dt><dd>{tree.landAccess ? "Land access confirmed" : "Confirm access before visiting"}</dd></div>
              <div><dt>Public location</dt><dd>{tree.privacy === "public" ? "Public exact location" : "Restricted · exact for authorized staff"}</dd></div>
              <div><dt>Registered</dt><dd>{formatDate(tree.createdAt)}</dd></div>
              <div><dt>Last updated</dt><dd>{formatDate(tree.updatedAt)}</dd></div>
              <div><dt>Followers</dt><dd>{tree.followers} community member{tree.followers === 1 ? "" : "s"}</dd></div>
            </dl>
            <p className="pro-privacy-strip">
              <LockKeyhole size={15} />
              Private-property locations remain approximate on the public map and in community views. Exact coordinates and private photos are limited to authorized professionals in your organization.
            </p>
          </section>

          <section className="pro-panel" id="tree-reports">
            <div className="pro-panel-head">
              <div>
                <span className="pro-panel-eyebrow"><FileText size={14} /> Community reports</span>
                <h2>Reports linked to this tree</h2>
                <p>Open a case to triage, schedule an inspection, or record an outcome.</p>
              </div>
              <span className="count-pill">{openReports.length} open</span>
            </div>
            {reports.length ? (
              <div className="pro-tree-report-list">
                {reports.map((report) => (
                  <Link to={`/pro/reports/${report.id}`} className="pro-tree-report-row" key={report.id}>
                    <span className={cx("pro-tree-report-icon", OPEN.has(report.status) ? "is-open" : "is-closed")}>
                      {report.status === "confirmed_eab" ? <ShieldCheck size={18} /> : <FileText size={18} />}
                    </span>
                    <span className="pro-tree-report-copy">
                      <span className="pro-tree-report-top">
                        <span className="mono-label">{report.ticket}</span>
                        <ReportStatusBadge status={report.status} />
                        <PriorityBadge priority={report.priority} />
                        {report.requestedInspection ? <span className="pro-request-tag">Inspection requested</span> : null}
                      </span>
                      <strong>{report.title}</strong>
                      <span className="pro-tree-report-meta">
                        Opened {formatDate(report.createdAt)} · Updated {relativeTime(report.updatedAt)}
                        {report.assignedTo ? ` · Assigned to ${report.assignedTo.name}` : " · Unassigned"}
                      </span>
                    </span>
                    <span className="pro-tree-report-open">Open case <ChevronRight size={15} /></span>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={FileText}
                title="No reports for this tree"
                description="Community members can add an observation without filing a report. Reports appear here when someone asks the organization to review the tree."
                action={<Link to="/pro/reports" className="btn btn-secondary btn-sm">Open report inbox</Link>}
              />
            )}
          </section>

          <section className="pro-panel">
            <div className="pro-panel-head">
              <div>
                <span className="pro-panel-eyebrow"><Eye size={14} /> Observation history</span>
                <h2>What the community has recorded</h2>
                <p>Photos, field notes, and preliminary screening from {observations.length} observation{observations.length === 1 ? "" : "s"}.</p>
              </div>
              {latestObservation ? <span className="pro-latest-pill">Latest {relativeTime(latestObservation.createdAt)}</span> : null}
            </div>
            {observations.length ? (
              <ol className="pro-tree-observation-list">
                {observations.map((observation) => (
                  <li className="pro-tree-observation" key={observation.id}>
                    <span className="pro-tree-observation-rail" aria-hidden="true"><span /></span>
                    <div className="pro-tree-observation-body">
                      <div className="pro-tree-observation-head">
                        <Avatar name={observation.user.name} color={observation.user.avatarColor} size="sm" />
                        <div>
                          <strong>{observation.user.name}</strong>
                          <span>{formatDateTime(observation.createdAt)}</span>
                        </div>
                        {observation.riskScore != null ? (
                          <span className={cx("pro-tree-risk", observation.riskScore >= 7 ? "high" : observation.riskScore >= 4 ? "moderate" : "low")}>
                            Screening {observation.riskScore}/10
                          </span>
                        ) : <span className="pro-tree-risk none">Not screened</span>}
                        {observation.aiMode === "demo" ? <span className="sample-pill">Demo screening</span> : null}
                      </div>
                      <div className="pro-tree-observation-content">
                        {observation.photoUrl ? (
                          <a href={observation.photoUrl} target="_blank" rel="noreferrer" className="pro-tree-observation-photo">
                            <img src={observation.photoUrl} alt={`Observation by ${observation.user.name}`} loading="lazy" />
                          </a>
                        ) : (
                          <div className="pro-tree-observation-photo is-empty"><TreeFace expression="happy" color="#3f8a5b" size={38} /></div>
                        )}
                        <div className="pro-tree-observation-copy">
                          <p>{observation.notes || "No field note was added with this observation."}</p>
                          {observation.signs.length ? (
                            <div className="pro-observation-signs">
                              {observation.signs.map((sign) => <span key={sign.key}>{sign.label}</span>)}
                            </div>
                          ) : null}
                          {observation.ai?.summary ? <p className="pro-tree-observation-ai"><strong>Preliminary screening:</strong> {observation.ai.summary}</p> : null}
                          <span className="pro-tree-observation-type">{observation.type.replace(/_/g, " ")}</span>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState
                icon={Leaf}
                title="No observations recorded"
                description="A community observation is the first useful record. Until then, the registration details are the only context on file."
              />
            )}
          </section>

          <section className="pro-panel">
            <div className="pro-panel-head">
              <div>
                <span className="pro-panel-eyebrow"><ClipboardCheck size={14} /> Field response</span>
                <h2>Inspection history</h2>
                <p>Public findings, recorded actions, and internal notes from site visits on this tree.</p>
              </div>
              <span className="count-pill">{completedInspections.length} completed</span>
            </div>
            {inspections.length ? (
              <div className="pro-inspection-record-list">
                {inspections.map((inspection) => (
                  <article className={cx("pro-inspection-record", inspection.status === "scheduled" && "is-scheduled")} key={inspection.id}>
                    <div className="pro-inspection-record-top">
                      <span className={cx("pro-inspection-state", inspection.eabConfirmed ? "confirmed" : inspection.status)}>
                        {inspection.eabConfirmed ? <ShieldCheck size={14} /> : inspection.status === "completed" ? <ClipboardCheck size={14} /> : <CalendarClock size={14} />}
                        {inspection.eabConfirmed ? "EAB confirmed" : inspection.status === "completed" ? "Completed" : "Scheduled"}
                      </span>
                      <span className="pro-inspection-record-date">
                        {inspection.status === "scheduled" ? `Scheduled ${formatDateTime(inspection.scheduledFor)}` : `Completed ${formatDateTime(inspection.completedAt)}`}
                      </span>
                      <span className="pro-inspection-record-pro">{inspection.professionalName || "Unassigned"}</span>
                      {inspection.reportId ? <Link to={`/pro/reports/${inspection.reportId}`} className="text-link small">Open case <ArrowRight size={13} /></Link> : null}
                    </div>
                    {inspection.findings ? (
                      <div className="pro-inspection-findings"><strong>Public findings</strong><p>{inspection.findings}</p></div>
                    ) : null}
                    {inspection.actionsTaken ? (
                      <div className="pro-inspection-findings"><strong>Actions taken</strong><p>{inspection.actionsTaken}</p></div>
                    ) : null}
                    {inspection.internalNotes ? <p className="pro-inspection-internal"><LockKeyhole size={13} /> {inspection.internalNotes}</p> : null}
                    {inspection.followUpDate ? <span className="pro-followup-tag"><CalendarClock size={13} /> Follow-up {formatDate(inspection.followUpDate)}</span> : null}
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={CalendarClock}
                title="No inspections recorded"
                description="When a linked report needs field verification, schedule an inspection from the report case file."
                action={latestReport ? <Link to={`/pro/reports/${latestReport.id}`} className="btn btn-secondary btn-sm">Open active report</Link> : undefined}
              />
            )}
          </section>
        </div>

        <aside className="pro-detail-side">
          <section className="pro-panel pro-tree-status-card">
            <div className="pro-tree-status-head">
              <TreeFace expression={tree.expression} color={tree.statusColor} size={72} />
              <div>
                <span>Current tree status</span>
                <strong>{tree.confirmedEab ? "EAB confirmed" : tree.statusShort}</strong>
                <small>{tree.statusLabel}</small>
              </div>
            </div>
            <RiskGauge score={tree.riskScore} compact showDisclaimer />
            <div className="pro-tree-status-meta">
              <span><UserRound size={14} /> {tree.owner.name}</span>
              <span><Trees size={14} /> {observations.length} observations</span>
              <span><FileText size={14} /> {openReports.length} open reports</span>
            </div>
            {confirmedInspection ? (
              <div className="pro-tree-confirmed-note">
                <ShieldCheck size={16} />
                <p>Confirmed by {confirmedInspection.professionalName || "a certified professional"} on {formatDate(confirmedInspection.completedAt)}.</p>
              </div>
            ) : tree.confirmedEab ? (
              <div className="pro-tree-confirmed-note">
                <ShieldCheck size={16} />
                <p>Professional confirmation is on record. Review the case history for details.</p>
              </div>
            ) : (
              <p className="pro-tree-uncertainty"><TriangleAlert size={14} /> A visual status is not a diagnosis. Field evidence decides confirmation.</p>
            )}
          </section>

          <section className="pro-panel pro-tree-map-card">
            <div className="pro-side-head">
              <span className="pro-side-icon"><MapPin size={18} /></span>
              <div><strong>Site location</strong><small>{tree.approximateLocation ? "Approximate public point" : "Exact tree coordinates"}</small></div>
            </div>
            <MapCanvas
              markers={[{
                id: tree.id,
                lat: tree.lat,
                lng: tree.lng,
                title: `${tree.code} · ${tree.commonName}`,
                subtitle: tree.locationLabel,
                expression: tree.expression,
                color: tree.statusColor,
                confirmedEab: tree.confirmedEab,
              }]}
              center={[tree.lat, tree.lng]}
              zoom={15}
              selectedId={tree.id}
              height={230}
              label="Tree location"
            />
            <p className="pro-tree-coords"><Crosshair size={13} /> {tree.lat.toFixed(5)}, {tree.lng.toFixed(5)}</p>
            <p className="pro-tree-map-note">{tree.landAccess ? "Land access has been confirmed for this record." : "Land access has not been confirmed. Coordinate with the owner before a site visit."}</p>
          </section>

          <section className="pro-panel pro-next-step-card">
            <div className="pro-side-head">
              <span className="pro-side-icon"><ClipboardCheck size={18} /></span>
              <div><strong>Next professional step</strong><small>Based on the current record</small></div>
            </div>
            {latestReport ? (
              <>
                <p>There is an active report on this tree. Review the case file and decide whether a site visit is needed.</p>
                <Link to={`/pro/reports/${latestReport.id}`} className="btn btn-primary btn-sm btn-block">Open {latestReport.ticket} <ArrowRight size={14} /></Link>
              </>
            ) : observations.length ? (
              <>
                <p>No open report needs triage. Continue routine monitoring or review earlier observations for a pattern.</p>
                <Link to="/pro/reports" className="btn btn-secondary btn-sm btn-block">Browse report inbox <ArrowRight size={14} /></Link>
              </>
            ) : (
              <>
                <p>This record has no observations or reports yet. A first community observation would add useful context.</p>
                <Link to="/pro/map" className="btn btn-secondary btn-sm btn-block">View on map <ArrowRight size={14} /></Link>
              </>
            )}
          </section>

          <section className="pro-side-tip">
            <ShieldCheck size={16} />
            <p>Community members cannot edit professional findings. Status changes and public inspection records are attributed and timestamped.</p>
          </section>
        </aside>
      </div>

      <p className="pro-inbox-footnote">
        Tree record loaded from the AshGuard database. Preliminary screening is supporting context only; a certified professional makes the EAB determination.
      </p>
    </div>
  );
}

function TreeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 21v-7M12 15c-4 0-6.5-2.5-7-7 4-.5 7 2 7 7ZM12 17c4 0 6.5-2.5 7-7-4-.5-7 2-7 7Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
