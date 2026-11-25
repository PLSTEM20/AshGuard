import {
  ArrowRight,
  BellRing,
  Camera,
  ChevronRight,
  ClipboardList,
  Eye,
  FolderHeart,
  MapPin,
  Plus,
  ScanLine,
  ShieldCheck,
  Sprout,
  Trees,
  TriangleAlert,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import EmptyState, { ErrorState } from "../components/EmptyState";
import { PageLoader } from "../components/Loading";
import PageHeader from "../components/PageHeader";
import { ReportStatusBadge, PriorityBadge } from "../components/StatusBadge";
import TreeCard from "../components/TreeCard";
import { useApiData, useDocumentTitle } from "../lib/useApi";
import { cx, formatDate, relativeTime } from "../lib/format";
import type { MyTreesData, Report } from "../types";

type TabKey = "registered" | "following" | "reports";

const tabs: Array<{ key: TabKey; label: string; icon: typeof Trees }> = [
  { key: "registered", label: "Trees I registered", icon: Trees },
  { key: "following", label: "Trees I follow", icon: BellRing },
  { key: "reports", label: "My reports", icon: ClipboardList },
];

export default function MyTrees() {
  useDocumentTitle("My trees");
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tab: TabKey = tabParam === "following" || tabParam === "reports" ? tabParam : "registered";
  const { data, loading, error, reload } = useApiData<MyTreesData>("/api/my/trees");

  const setTab = (key: TabKey) => {
    const next = new URLSearchParams(searchParams);
    if (key === "registered") next.delete("tab");
    else next.set("tab", key);
    setSearchParams(next, { replace: true });
  };

  if (loading) return <PageLoader label="Gathering the trees you watch…" />;
  if (error || !data) {
    return (
      <ErrorState
        title="Your trees could not be loaded"
        message={error || "Please try again."}
        action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
      />
    );
  }

  const list = tab === "registered" ? data.registered : data.following;
  const tabCount = tab === "registered" ? data.stats.registered : tab === "following" ? data.stats.following : data.reports.length;

  return (
    <div className="my-trees-page">
      <PageHeader
        eyebrow="Your watchlist"
        title="The trees in your care."
        description="Every tree you register or follow stays connected to its full observation history and professional updates. A useful revisit is worth more than a new claim."
        actions={
          <>
            <Link to="/scan" className="btn btn-primary"><ScanLine size={17} /> Register or scan a tree</Link>
            <Link to="/map" className="btn btn-secondary"><MapPin size={16} /> Browse the map</Link>
          </>
        }
      />

      <section className="stat-grid my-trees-stats" aria-label="My tree summary">
        <button type="button" className={cx("stat-card", tab === "registered" && "is-active")} onClick={() => setTab("registered")}>
          <span className="stat-icon"><Trees size={19} /></span>
          <div><strong>{data.stats.registered}</strong><span>Trees registered</span></div>
          <small>Your baseline records</small>
        </button>
        <button type="button" className={cx("stat-card", tab === "following" && "is-active")} onClick={() => setTab("following")}>
          <span className="stat-icon"><BellRing size={19} /></span>
          <div><strong>{data.stats.following}</strong><span>Trees followed</span></div>
          <small>Neighborhood updates</small>
        </button>
        <button type="button" className={cx("stat-card", tab === "reports" && "is-active")} onClick={() => setTab("reports")}>
          <span className="stat-icon"><ClipboardList size={19} /></span>
          <div><strong>{data.stats.openReports}</strong><span>Open reports</span></div>
          <small>{data.reports.length} submitted in total</small>
        </button>
        <div className="stat-card">
          <span className="stat-icon"><Camera size={19} /></span>
          <div><strong>{data.stats.observations}</strong><span>Photo observations</span></div>
          <small>Useful field records</small>
        </div>
      </section>

      <div className="my-trees-tabs" role="tablist" aria-label="My trees sections">
        {tabs.map(({ key, label, icon: Icon }) => {
          const count = key === "registered" ? data.stats.registered : key === "following" ? data.stats.following : data.reports.length;
          return (
            <button
              type="button"
              key={key}
              role="tab"
              aria-selected={tab === key}
              className={cx("my-trees-tab", tab === key && "is-active")}
              onClick={() => setTab(key)}
            >
              <Icon size={17} /> {label} <span>{count}</span>
            </button>
          );
        })}
      </div>

      {tab !== "reports" ? (
        <section className="my-trees-panel">
          <div className="my-trees-panel-head">
            <div>
              <h2>{tab === "registered" ? "Your registered trees" : "Trees you are following"}</h2>
              <p>
                {tab === "registered"
                  ? "These records began with your observation. You control their location privacy and can add a new photo at any time."
                  : "You will receive professional updates for these trees. Follow new trees from the community map."}
              </p>
            </div>
            <span className="count-pill">{tabCount} tree{tabCount === 1 ? "" : "s"}</span>
          </div>

          {list.length ? (
            <div className="tree-card-grid">
              {list.map((tree) => (
                <div className="my-tree-card-wrap" key={tree.id}>
                  <TreeCard tree={tree} to={`/trees/${tree.id}`} />
                  <div className="my-tree-card-actions">
                    <Link to={`/scan?tree=${tree.id}`} className="btn btn-secondary btn-sm"><Camera size={15} /> Add observation</Link>
                    <Link to={`/trees/${tree.id}`} className="text-link small">Open profile <ArrowRight size={14} /></Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={tab === "registered" ? Sprout : BellRing}
              title={tab === "registered" ? "You haven't registered a tree yet" : "You aren't following any trees yet"}
              description={
                tab === "registered"
                  ? "Start with the ash closest to your daily route. A single baseline photo is enough to begin."
                  : "Open a tree on the community map and choose Follow updates to keep its story in your watchlist."
              }
              action={
                <Link to={tab === "registered" ? "/scan" : "/map"} className="btn btn-primary btn-sm">
                  {tab === "registered" ? <><Plus size={15} /> Register a tree</> : <><MapPin size={15} /> Explore the map</>}
                </Link>
              }
            />
          )}
        </section>
      ) : (
        <section className="my-trees-panel">
          <div className="my-trees-panel-head">
            <div>
              <h2>Reports you have submitted</h2>
              <p>Status updates, public professional notes, and delivery outcomes are shown exactly as recorded.</p>
            </div>
            <Link to="/scan" className="btn btn-secondary btn-sm"><ScanLine size={15} /> New observation</Link>
          </div>

          {data.reports.length ? (
            <div className="my-reports-list">
              {data.reports.map((report) => <MyReportRow key={report.id} report={report} />)}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="No reports yet"
              description="If a photo raises concern, you can ask the organization that covers the tree to review it. Reports are never a substitute for professional confirmation."
              action={<Link to="/scan" className="btn btn-primary btn-sm">Scan a tree</Link>}
            />
          )}
        </section>
      )}

      <section className="my-trees-footnote">
        <ShieldCheck size={18} />
        <div>
          <strong>Your observations are yours; the response is shared.</strong>
          <p>Tree locations on private land stay approximate on the community map. Only you and authorized professionals can see exact locations and private photos.</p>
        </div>
        <Link to="/profile" className="text-link small">Privacy settings <ChevronRight size={14} /></Link>
      </section>
    </div>
  );
}

function MyReportRow({ report }: { report: Report }) {
  const open = !["resolved", "action_taken"].includes(report.status);
  return (
    <article className="my-report-row">
      <div className={cx("my-report-icon", open ? "open" : "closed")}>
        {report.status === "confirmed_eab" ? <ShieldCheck size={20} /> : open ? <Eye size={20} /> : <ClipboardList size={20} />}
      </div>
      <div className="my-report-main">
        <div className="my-report-top">
          <span className="mono-label">{report.ticket}</span>
          <ReportStatusBadge status={report.status} />
          <PriorityBadge priority={report.priority} />
          {report.deliveryStatus === "undelivered" ? (
            <span className="delivery-tag undelivered"><TriangleAlert size={12} /> Not delivered</span>
          ) : null}
        </div>
        <h3>{report.title}</h3>
        <p className="my-report-meta">
          {report.treeCode} · {report.commonName} · {report.organizationName || "No organization"}
          <span>·</span>
          Opened {formatDate(report.createdAt)}
        </p>
        {report.latestUpdate || report.updates[0] ? (
          <p className="my-report-latest">
            <strong>Latest:</strong> {(report.latestUpdate || report.updates[0]).message}
            <span>{relativeTime((report.latestUpdate || report.updates[0]).createdAt)}</span>
          </p>
        ) : (
          <p className="my-report-latest muted">No updates yet. The report is waiting in the professional queue.</p>
        )}
        <div className="my-report-actions">
          <Link to={`/trees/${report.treeId}?report=${report.id}`} className="text-link small">
            Follow the full thread <ArrowRight size={14} />
          </Link>
          <Link to={`/scan?tree=${report.treeId}`} className="text-link small">
            <Camera size={14} /> Add observation
          </Link>
        </div>
      </div>
      <Link to={`/trees/${report.treeId}?report=${report.id}`} className="my-report-open" aria-label={`Open report ${report.ticket}`}>
        <ChevronRight size={18} />
      </Link>
    </article>
  );
}
