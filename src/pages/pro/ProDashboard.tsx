import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  FlaskConical,
  Inbox,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trees,
  TriangleAlert,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import EmptyState, { ErrorState } from "../../components/EmptyState";
import { PageLoader } from "../../components/Loading";
import PageHeader from "../../components/PageHeader";
import SectionHeading from "../../components/SectionHeading";
import { PriorityBadge, ReportStatusBadge, TreeStatusBadge } from "../../components/StatusBadge";
import TreeFace from "../../components/TreeFace";
import Avatar from "../../components/Avatar";
import { useAuth } from "../../context/AuthContext";
import { cx, firstName, formatDateTime, relativeTime } from "../../lib/format";
import { useApiData, useDocumentTitle } from "../../lib/useApi";
import type { ProDashboard as ProDashboardData } from "../../types";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function weeklyMax(data: ProDashboardData["weekly"]) {
  return Math.max(1, ...data.flatMap((day) => [day.reports, day.observations]));
}

export default function ProDashboard() {
  useDocumentTitle("Professional dashboard");
  const { user } = useAuth();
  const { data, loading, error, reload } = useApiData<ProDashboardData>("/api/pro/dashboard");

  if (loading) return <PageLoader label="Opening today's response queue…" />;
  if (error || !data) {
    return (
      <ErrorState
        title="The professional dashboard could not be loaded"
        message={error || "Please try again."}
        action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
      />
    );
  }

  const { metrics, counts, org } = data;
  const awaitingTriage = (counts.new_report || 0) + (counts.pending_review || 0);
  const inspectionNeeded = counts.inspection_needed || 0;
  const chartMax = weeklyMax(data.weekly);
  const now = Date.now();
  const nextInspection = data.upcomingInspections[0] || null;
  const overdueInspections = data.upcomingInspections.filter(
    (inspection) =>
      Boolean(inspection.scheduledFor) &&
      new Date(inspection.scheduledFor as string).getTime() < now,
  );
  const nextInspectionTime =
    nextInspection && nextInspection.scheduledFor
      ? new Date(nextInspection.scheduledFor).getTime()
      : null;
  const nextInspectionOverdue = nextInspectionTime !== null && nextInspectionTime < now;
  const queueClear = data.queue.length === 0;

  return (
    <div className="pro-page pro-dashboard">
      <PageHeader
        eyebrow={`${org.name} · ${org.serviceArea}`}
        title={`${greeting()}, ${firstName(user?.name || "there")}.`}
        description="Triage new community reports, keep inspection work moving, and close the loop with the people watching these trees."
        actions={
          <>
            <Link to="/pro/reports" className="btn btn-primary">
              <Inbox size={17} /> Open report inbox
            </Link>
            <Link to="/pro/map" className="btn btn-secondary">
              <MapPin size={16} /> Tree map
            </Link>
          </>
        }
      />

      <section className="pro-briefing" aria-label="Today's response briefing">
        <div className="pro-briefing-main">
          <span className="pro-briefing-kicker">
            <span className="pro-live-dot" /> Live response workspace
          </span>
          <h2>
            {awaitingTriage > 0
              ? `${awaitingTriage} report${awaitingTriage === 1 ? "" : "s"} waiting for triage.`
              : queueClear
                ? "The active queue is clear."
                : "The queue is moving."}
          </h2>
          <p>
            {awaitingTriage > 0
              ? "Review photos and field notes, set a priority, and decide whether this needs a site visit. Community members see every status change."
              : "No new reports need a first look. Keep scheduled inspections on track and close out public findings so residents know what happened."}
          </p>
          <div className="pro-briefing-actions">
            <Link to={data.queue[0] ? `/pro/reports/${data.queue[0].id}` : "/pro/reports"} className="btn btn-light btn-sm">
              {data.queue[0] ? `Review ${data.queue[0].ticket}` : "Browse report history"}
              <ArrowRight size={15} />
            </Link>
            {nextInspection ? (
              <Link
                to={`/pro/reports/${nextInspection.reportId}`}
                className={cx("pro-briefing-link", nextInspectionOverdue && "is-overdue")}
              >
                <CalendarClock size={15} />{" "}
                {nextInspectionOverdue
                  ? `Visit overdue · was due ${relativeTime(nextInspection.scheduledFor)}`
                  : `Next visit ${relativeTime(nextInspection.scheduledFor)}`}
              </Link>
            ) : (
              <span className="pro-briefing-link muted"><CalendarClock size={15} /> No inspections scheduled</span>
            )}
          </div>
        </div>
        <div className="pro-briefing-side">
          <div className="pro-briefing-stat">
            <span>Awaiting triage</span>
            <strong>{awaitingTriage}</strong>
            <small>{counts.new_report || 0} new · {counts.pending_review || 0} in review</small>
          </div>
          <div className="pro-briefing-stat">
            <span>Site visits needed</span>
            <strong>{inspectionNeeded}</strong>
            <small>
              {data.upcomingInspections.length} scheduled
              {overdueInspections.length > 0 ? ` · ${overdueInspections.length} overdue` : " ahead"}
            </small>
          </div>
          <div className="pro-briefing-stat is-urgent">
            <span>Urgent priority</span>
            <strong>{metrics.urgent}</strong>
            <small>{metrics.urgent > 0 ? "Needs a decision first" : "Nothing urgent open"}</small>
          </div>
        </div>
      </section>

      <section className="pro-kpi-grid" aria-label="Professional workload summary">
        <Link to="/pro/reports" className="pro-kpi">
          <span className="pro-kpi-icon tone-blue"><Inbox size={19} /></span>
          <span className="pro-kpi-copy"><small>Open reports</small><strong>{metrics.openReports}</strong></span>
          <span className="pro-kpi-foot">Across the service area <ArrowRight size={14} /></span>
        </Link>
        <Link to="/pro/reports?status=inspection_needed" className="pro-kpi">
          <span className="pro-kpi-icon tone-orange"><ClipboardCheck size={19} /></span>
          <span className="pro-kpi-copy"><small>Inspections needed</small><strong>{inspectionNeeded}</strong></span>
          <span className="pro-kpi-foot">{data.upcomingInspections.length} scheduled <ArrowRight size={14} /></span>
        </Link>
        <Link to="/pro/trees" className="pro-kpi">
          <span className="pro-kpi-icon tone-green"><Trees size={19} /></span>
          <span className="pro-kpi-copy"><small>Service-area trees</small><strong>{metrics.treeCount}</strong></span>
          <span className="pro-kpi-foot">{metrics.confirmedThisSeason} confirmed EAB <ArrowRight size={14} /></span>
        </Link>
        <Link to="/pro/inspections?status=completed" className="pro-kpi">
          <span className="pro-kpi-icon tone-sage"><CheckCircle2 size={19} /></span>
          <span className="pro-kpi-copy"><small>Completed inspections</small><strong>{metrics.completedInspections}</strong></span>
          <span className="pro-kpi-foot">Public findings recorded <ArrowRight size={14} /></span>
        </Link>
      </section>

      <div className="pro-dashboard-grid">
        <div className="pro-dashboard-main">
          <section className="pro-panel">
            <SectionHeading
              title="Priority queue"
              description="Sorted by priority and most recent activity. Every status change is visible to the reporter."
              action={<Link to="/pro/reports" className="text-link">Full inbox <ArrowRight size={15} /></Link>}
            />
            {data.queue.length ? (
              <div className="pro-queue-list">
                {data.queue.map((report) => (
                  <Link to={`/pro/reports/${report.id}`} className="pro-queue-row" key={report.id}>
                    <span className={cx("pro-queue-stripe", `priority-${report.priority}`)} aria-hidden="true" />
                    <span className="pro-queue-icon"><TreeFace expression={report.treeStatus === "inspection" ? "alert" : "worried"} color={report.treeStatus === "inspection" ? "#bf4534" : "#d8782f"} size={38} /></span>
                    <div className="pro-queue-copy">
                      <div className="pro-queue-top">
                        <span className="mono-label">{report.ticket}</span>
                        <ReportStatusBadge status={report.status} />
                        <PriorityBadge priority={report.priority} />
                      </div>
                      <strong>{report.title}</strong>
                      <span className="pro-queue-meta">
                        {report.treeCode} · {report.commonName} · Updated {relativeTime(report.updatedAt)}
                      </span>
                    </div>
                    <div className="pro-queue-signal">
                      {report.ai ? (
                        <>
                          <span className={cx("pro-ai-risk", report.ai.riskLevel)}>{report.ai.riskScore}/10</span>
                          <small>{report.ai.mode === "live" ? "AI screening" : "Demo screening"}</small>
                        </>
                      ) : (
                        <>
                          <span className="pro-ai-risk none">—</span>
                          <small>Not screened</small>
                        </>
                      )}
                    </div>
                    <ChevronRight size={17} className="pro-row-chevron" />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={CheckCircle2}
                title="No open reports in the queue"
                description="New community reports will appear here as soon as they are delivered to your organization."
                action={<Link to="/pro/history" className="btn btn-secondary btn-sm">Review report history</Link>}
              />
            )}
          </section>

          <div className="pro-dashboard-split">
            <section className="pro-panel pro-weekly-panel">
              <SectionHeading
                title="Last seven days"
                description="Community reports and tree observations across your service area."
                action={<span className="pro-week-total"><BarChart3 size={14} /> {data.weekly.reduce((total, day) => total + day.reports, 0)} reports</span>}
              />
              <div className="pro-weekly-chart" role="img" aria-label="Bar chart of reports and observations over the last seven days">
                {data.weekly.map((day) => (
                  <div className="pro-weekly-day" key={day.day}>
                    <div className="pro-weekly-bars">
                      <span
                        className="pro-weekly-bar is-reports"
                        style={{ height: `${Math.max(4, (day.reports / chartMax) * 100)}%` }}
                        title={`${day.reports} reports`}
                      />
                      <span
                        className="pro-weekly-bar is-observations"
                        style={{ height: `${Math.max(4, (day.observations / chartMax) * 100)}%` }}
                        title={`${day.observations} observations`}
                      />
                    </div>
                    <span className="pro-weekly-label">{day.label}</span>
                  </div>
                ))}
              </div>
              <div className="pro-chart-legend">
                <span><i className="is-reports" /> Reports</span>
                <span><i className="is-observations" /> Observations</span>
              </div>
            </section>

            <section className="pro-panel">
              <SectionHeading
                title="Upcoming inspections"
                description="Scheduled site visits, nearest first."
                action={<Link to="/pro/inspections" className="text-link">Manage <ArrowRight size={14} /></Link>}
              />
              {data.upcomingInspections.length ? (
                <div className="pro-inspection-mini-list">
                  {data.upcomingInspections.slice(0, 4).map((inspection) => (
                    <Link to={`/pro/reports/${inspection.reportId}`} className="pro-inspection-mini" key={inspection.id}>
                      <span className="pro-inspection-date">
                        <strong>{new Date(inspection.scheduledFor || "").toLocaleDateString(undefined, { day: "numeric" })}</strong>
                        <small>{new Date(inspection.scheduledFor || "").toLocaleDateString(undefined, { month: "short" })}</small>
                      </span>
                      <span className="pro-inspection-mini-copy">
                        <strong>{inspection.treeCode} · {inspection.locationLabel}</strong>
                        <small>{inspection.ticket} · {inspection.professionalName || "Unassigned"}</small>
                      </span>
                      <ChevronRight size={16} />
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="pro-mini-empty">
                  <CalendarClock size={20} />
                  <p>No site visits scheduled. Schedule one from an inspection-needed report.</p>
                  <Link to="/pro/reports?status=inspection_needed" className="text-link small">Find inspection-ready reports <ArrowRight size={14} /></Link>
                </div>
              )}
            </section>
          </div>

          <section className="pro-panel">
            <SectionHeading
              title="Trees needing professional attention"
              description="Warning and priority trees in your service area, not a diagnosis."
              action={<Link to="/pro/trees?status=inspection" className="text-link">All tree profiles <ArrowRight size={15} /></Link>}
            />
            {data.warningTrees.length ? (
              <div className="pro-warning-tree-grid">
                {data.warningTrees.map((tree) => (
                  <Link to={`/pro/trees/${tree.id}`} className="pro-warning-tree" key={tree.id}>
                    <span className="pro-warning-face" style={{ "--tree-accent": tree.statusColor } as React.CSSProperties}>
                      {tree.photoUrl ? (
                        <img src={tree.photoUrl} alt="" loading="lazy" />
                      ) : (
                        <TreeFace expression={tree.expression} color={tree.statusColor} size={48} />
                      )}
                    </span>
                    <span className="pro-warning-copy">
                      <span className="pro-warning-top">
                        <span className="tree-card-code">{tree.code}</span>
                        <TreeStatusBadge status={tree.monitoringStatus} label={tree.statusShort} confirmed={tree.confirmedEab} size="sm" />
                      </span>
                      <strong>{tree.commonName}</strong>
                      <small><MapPin size={12} /> {tree.locationLabel}</small>
                    </span>
                    <span className={cx("pro-warning-risk", tree.riskScore && tree.riskScore >= 7 ? "high" : tree.riskScore && tree.riskScore >= 4 ? "moderate" : "low")}>
                      {tree.riskScore != null ? `${tree.riskScore}/10` : "—"}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={ShieldCheck}
                title="No warning trees on record"
                description="Without warning or priority trees in the service area, routine monitoring and report follow-up are the next best actions."
                action={<Link to="/pro/map" className="btn btn-secondary btn-sm">Open service-area map</Link>}
              />
            )}
          </section>

          <section className="pro-panel">
            <SectionHeading
              title="Recent case activity"
              description="Status changes, public notes, and internal decisions from across the team."
            />
            {data.activity.length ? (
              <div className="pro-activity-list">
                {data.activity.map((item) => (
                  <Link to={`/pro/reports?q=${encodeURIComponent(item.ticket)}`} className="pro-activity-item" key={item.id}>
                    <span className={cx("pro-activity-dot", `kind-${item.kind}`, !item.isPublic && "is-internal")} />
                    <div className="pro-activity-copy">
                      <div className="pro-activity-top">
                        <strong>{item.author}</strong>
                        <span className="mono-label">{item.ticket}</span>
                        {!item.isPublic ? <span className="internal-pill">Internal</span> : null}
                        <span className="pro-activity-time">{relativeTime(item.createdAt)}</span>
                      </div>
                      <p>{item.message}</p>
                      <small>{item.treeCode}</small>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="pro-panel-empty">No case activity yet. Updates will appear after the first report is triaged.</p>
            )}
          </section>
        </div>

        <aside className="pro-dashboard-side">
          <section className={cx("pro-ai-card", data.aiMode === "live" ? "is-live" : "is-demo")}>
            <div className="pro-ai-card-head">
              <span className="pro-ai-card-icon">
                {data.aiMode === "live" ? <Sparkles size={19} /> : <FlaskConical size={19} />}
              </span>
              <span>{data.aiMode === "live" ? "Live AI screening" : "Demonstration screening"}</span>
            </div>
            <h3>{data.aiMode === "live" ? "A first look, never a diagnosis." : "Sample screening is clearly labelled."}</h3>
            <p>
              {data.aiMode === "live"
                ? "Vision screening can flag visible patterns, but it cannot confirm EAB. Reports retain the screening mode and notice exactly as the reporter saw it."
                : "No live vision provider is connected in this build. Reports using screening are marked demonstration mode and must not be treated as real analysis."}
            </p>
            <div className="pro-ai-card-foot">
              <ShieldAlert size={15} />
              <span>Only a certified professional can confirm EAB.</span>
            </div>
          </section>

          <section className="pro-panel pro-side-panel">
            <div className="pro-side-head">
              <span className="pro-side-icon"><Users size={18} /></span>
              <div><strong>Team workload</strong><small>{data.team.length} professional{data.team.length === 1 ? "" : "s"}</small></div>
              <Link to="/pro/organization" aria-label="Organization settings"><ChevronRight size={16} /></Link>
            </div>
            <div className="pro-team-list">
              {data.team.map((member) => (
                <div className="pro-team-member" key={member.id}>
                  <Avatar name={member.name} color={member.avatarColor} size="sm" />
                  <div className="pro-team-copy">
                    <strong>{member.name}</strong>
                    <small>{member.title || "Professional reviewer"}</small>
                  </div>
                  <div className="pro-team-load">
                    <strong>{member.assignedOpen}</strong>
                    <small>open</small>
                  </div>
                  {member.certified ? <span className="pro-team-cert" title="Certified to confirm EAB"><ShieldCheck size={14} /></span> : null}
                </div>
              ))}
            </div>
            <Link to="/pro/organization" className="text-link small pro-side-link">View organization &amp; team <ArrowRight size={14} /></Link>
          </section>

          <section className="pro-panel pro-side-panel pro-coverage-card">
            <div className="pro-side-head">
              <span className="pro-side-icon"><MapPin size={18} /></span>
              <div><strong>Service coverage</strong><small>{org.kind}</small></div>
            </div>
            <p className="pro-coverage-area">{org.serviceArea}</p>
            <div className="pro-coverage-facts">
              <span><strong>{org.radiusKm} km</strong> response radius</span>
              <span><strong>{metrics.treeCount}</strong> mapped trees</span>
              <span><strong>{org.team.length}</strong> team members</span>
            </div>
            <div className="pro-coverage-contact">
              <span><Clock3 size={14} /> {org.contactEmail}</span>
            </div>
            <Link to="/pro/map" className="btn btn-secondary btn-sm btn-block">Open coverage map <ArrowRight size={14} /></Link>
          </section>

          <section className="pro-side-tip">
            <TriangleAlert size={16} />
            <p>
              A status change notifies the reporter and tree followers. Write public notes as if the whole neighborhood will read them.
            </p>
          </section>
        </aside>
      </div>

      <section className="pro-dashboard-footnote">
        <div>
          <ShieldCheck size={18} />
          <p>{formatDateTime(new Date().toISOString())} · Pilot workspace with sample records. Professional decisions update the shared tree record.</p>
        </div>
        <Link to="/pro/history" className="text-link small">Audit report history <ArrowRight size={14} /></Link>
      </section>
    </div>
  );
}
