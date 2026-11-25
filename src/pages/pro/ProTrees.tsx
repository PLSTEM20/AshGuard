import {
  ArrowRight,
  ChevronRight,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  TreeDeciduous,
  Trees,
  TriangleAlert,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import EmptyState, { ErrorState } from "../../components/EmptyState";
import { PageLoader } from "../../components/Loading";
import PageHeader from "../../components/PageHeader";
import { TreeStatusBadge } from "../../components/StatusBadge";
import TreeFace from "../../components/TreeFace";
import Avatar from "../../components/Avatar";
import { useApiData, useDebouncedValue, useDocumentTitle } from "../../lib/useApi";
import { cx, formatDate, relativeTime } from "../../lib/format";
import type { ProTree, ProTreesResponse } from "../../types";

const STATUS_FILTERS = [
  { key: "all", label: "All trees" },
  { key: "inspection", label: "Priority" },
  { key: "warning", label: "Warning" },
  { key: "monitor", label: "Monitor" },
  { key: "clear", label: "Clear" },
  { key: "confirmed", label: "Confirmed EAB" },
];

const SORTS = [
  { value: "recent", label: "Recently observed" },
  { value: "risk", label: "Highest visual risk" },
  { value: "reports", label: "Most open reports" },
  { value: "alpha", label: "Tree code" },
];

function riskTone(score: number | null) {
  if (score == null) return "none";
  if (score >= 7) return "high";
  if (score >= 4) return "moderate";
  return "low";
}

export default function ProTrees() {
  useDocumentTitle("Tree profiles");
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") || "all";
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("recent");
  const q = useDebouncedValue(search.trim().toLowerCase(), 220);
  const { data, loading, error, reload } = useApiData<ProTreesResponse>("/api/pro/trees");

  const counts = useMemo(() => {
    const trees = data?.trees || [];
    return {
      all: trees.length,
      inspection: trees.filter((tree) => tree.monitoringStatus === "inspection").length,
      warning: trees.filter((tree) => tree.monitoringStatus === "warning").length,
      monitor: trees.filter((tree) => tree.monitoringStatus === "monitor").length,
      clear: trees.filter((tree) => tree.monitoringStatus === "clear").length,
      confirmed: trees.filter((tree) => tree.confirmedEab).length,
    } as Record<string, number>;
  }, [data]);

  const trees = useMemo(() => {
    if (!data) return [];
    return data.trees
      .filter((tree) => {
        if (status === "confirmed") return tree.confirmedEab;
        if (status !== "all") return tree.monitoringStatus === status;
        return true;
      })
      .filter((tree) => {
        if (!q) return true;
        return [tree.code, tree.commonName, tree.species, tree.locationLabel, tree.owner.name]
          .some((value) => value.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (sort === "risk") return (b.riskScore ?? -1) - (a.riskScore ?? -1);
        if (sort === "reports") return b.openReports - a.openReports;
        if (sort === "alpha") return a.code.localeCompare(b.code);
        const aDate = new Date(a.lastObservationAt || a.updatedAt).getTime();
        const bDate = new Date(b.lastObservationAt || b.updatedAt).getTime();
        return bDate - aDate;
      });
  }, [data, status, q, sort]);

  const setStatus = (next: string) => {
    const params = new URLSearchParams(searchParams);
    if (next === "all") params.delete("status");
    else params.set("status", next);
    setSearchParams(params, { replace: true });
  };

  if (loading && !data) return <PageLoader label="Gathering tree profiles…" />;
  if (error && !data) {
    return (
      <ErrorState
        title="Tree profiles could not be loaded"
        message={error}
        action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
      />
    );
  }
  if (!data) return null;

  const filtersActive = status !== "all" || Boolean(search.trim()) || sort !== "recent";

  return (
    <div className="pro-page pro-trees-page">
      <PageHeader
        eyebrow="Service-area records"
        title="Tree profiles"
        description="The full ash record for your organization: ownership, location privacy, observation history, report load, and professional status."
        actions={
          <>
            <Link to="/pro/map" className="btn btn-primary"><MapPin size={16} /> Open tree map</Link>
            <Link to="/pro/reports" className="btn btn-secondary">Report inbox <ArrowRight size={15} /></Link>
          </>
        }
      />

      <section className="pro-tree-stats" aria-label="Tree profile summary">
        <button type="button" className={cx("pro-tree-stat", status === "all" && "is-active")} onClick={() => setStatus("all")}>
          <span className="pro-tree-stat-icon tone-green"><Trees size={18} /></span>
          <div><strong>{data.stats.total}</strong><span>All trees</span></div>
          <small>{data.stats.priority} need attention</small>
        </button>
        <button type="button" className={cx("pro-tree-stat", status === "inspection" && "is-active")} onClick={() => setStatus("inspection")}>
          <span className="pro-tree-stat-icon tone-red"><TriangleAlert size={18} /></span>
          <div><strong>{data.stats.priority}</strong><span>Professional priority</span></div>
          <small>Red status trees</small>
        </button>
        <button type="button" className={cx("pro-tree-stat", status === "warning" && "is-active")} onClick={() => setStatus("warning")}>
          <span className="pro-tree-stat-icon tone-orange"><TreeDeciduous size={18} /></span>
          <div><strong>{data.stats.warning}</strong><span>Possible warning signs</span></div>
          <small>Not a diagnosis</small>
        </button>
        <button type="button" className={cx("pro-tree-stat", status === "confirmed" && "is-active")} onClick={() => setStatus("confirmed")}>
          <span className="pro-tree-stat-icon tone-red"><ShieldCheck size={18} /></span>
          <div><strong>{data.stats.confirmed}</strong><span>Confirmed EAB</span></div>
          <small>Certified decision on record</small>
        </button>
      </section>

      <section className="pro-tree-toolbar" aria-label="Search and filter tree profiles">
        <label className="pro-search-field">
          <Search size={17} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tree code, species, owner, or location"
            aria-label="Search tree profiles"
          />
          {search ? (
            <button type="button" className="pro-search-clear" onClick={() => setSearch("")} aria-label="Clear search">
              <X size={14} />
            </button>
          ) : null}
        </label>
        <div className="pro-map-filter-chips" role="group" aria-label="Filter tree profiles by status">
          {STATUS_FILTERS.map((filter) => (
            <button
              type="button"
              key={filter.key}
              className={cx("pro-map-chip", status === filter.key && "is-active")}
              onClick={() => setStatus(filter.key)}
            >
              {filter.label}<span>{counts[filter.key] || 0}</span>
            </button>
          ))}
        </div>
        <label className="pro-select-wrap">
          <SlidersHorizontal size={15} />
          <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort tree profiles">
            {SORTS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </section>

      <div className="pro-tree-result-head">
        <p><strong>{trees.length}</strong> tree{trees.length === 1 ? "" : "s"} in this view</p>
        {filtersActive ? (
          <button type="button" className="pro-clear-filters" onClick={() => { setStatus("all"); setSearch(""); setSort("recent"); }}>
            <X size={14} /> Reset view
          </button>
        ) : <span className="pro-tree-result-note">Sorted by {SORTS.find((item) => item.value === sort)?.label.toLowerCase()}</span>}
      </div>

      {trees.length ? (
        <>
          <div className="pro-tree-table-wrap">
            <table className="pro-tree-table">
              <thead>
                <tr>
                  <th scope="col">Tree</th>
                  <th scope="col">Status</th>
                  <th scope="col">Reports</th>
                  <th scope="col">Visual risk</th>
                  <th scope="col">Registered by</th>
                  <th scope="col">Last observed</th>
                  <th scope="col"><span className="sr-only">Open tree</span></th>
                </tr>
              </thead>
              <tbody>
                {trees.map((tree) => <TreeRow key={tree.id} tree={tree} />)}
              </tbody>
            </table>
          </div>

          <div className="pro-tree-card-list">
            {trees.map((tree) => <TreeMobileCard key={tree.id} tree={tree} />)}
          </div>
        </>
      ) : (
        <EmptyState
          icon={Trees}
          title="No tree profiles match this view"
          description="Try another status or clear the search. Trees appear here when a community record is connected to your organization."
          action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setStatus("all"); setSearch(""); }}>Reset filters</button>}
        />
      )}

      <p className="pro-inbox-footnote">
        Location privacy is preserved for community users. Professionals in this organization can see exact coordinates and private photos to support field response.
      </p>
    </div>
  );
}

function TreeRow({ tree }: { tree: ProTree }) {
  return (
    <tr className="pro-tree-row">
      <td>
        <Link to={`/pro/trees/${tree.id}`} className="pro-tree-cell-tree">
          <span className="pro-tree-face" style={{ "--tree-accent": tree.statusColor } as React.CSSProperties}>
            {tree.photoUrl ? <img src={tree.photoUrl} alt="" loading="lazy" /> : <TreeFace expression={tree.expression} color={tree.statusColor} size={38} />}
          </span>
          <span>
            <span className="tree-card-code">{tree.code}</span>
            <strong>{tree.commonName}</strong>
            <small>{tree.species} · {tree.locationLabel}</small>
          </span>
        </Link>
      </td>
      <td>
        <TreeStatusBadge status={tree.monitoringStatus} label={tree.statusShort} confirmed={tree.confirmedEab} size="sm" />
        <small className="pro-tree-cell-sub">{tree.approximateLocation ? "Approx. location public" : "Exact location on file"}</small>
      </td>
      <td>
        <span className={cx("pro-tree-report-count", tree.openReports > 0 && "has-open")}>
          <strong>{tree.openReports}</strong> open
        </span>
        <small className="pro-tree-cell-sub">{tree.totalReports} total · {tree.observations} obs.</small>
      </td>
      <td>
        <span className={cx("pro-tree-risk", riskTone(tree.riskScore))}>{tree.riskScore != null ? `${tree.riskScore}/10` : "—"}</span>
        <small className="pro-tree-cell-sub">{tree.riskScore != null ? "Preliminary visual" : "Not screened"}</small>
      </td>
      <td>
        <span className="pro-tree-owner"><Avatar name={tree.owner.name} color={tree.owner.avatarColor} size="xs" /> {tree.owner.name}</span>
        <small className="pro-tree-cell-sub">{formatDate(tree.createdAt)}</small>
      </td>
      <td>
        <span>{tree.lastObservationAt ? relativeTime(tree.lastObservationAt) : "Never"}</span>
        <small className="pro-tree-cell-sub">{tree.lastObservationAt ? formatDate(tree.lastObservationAt) : "No observation"}</small>
      </td>
      <td>
        <Link to={`/pro/trees/${tree.id}`} className="pro-tree-open" aria-label={`Open tree ${tree.code}`}>
          <ChevronRight size={17} />
        </Link>
      </td>
    </tr>
  );
}

function TreeMobileCard({ tree }: { tree: ProTree }) {
  return (
    <Link to={`/pro/trees/${tree.id}`} className="pro-tree-mobile-card" style={{ "--tree-accent": tree.statusColor } as React.CSSProperties}>
      <span className="pro-tree-mobile-face">
        {tree.photoUrl ? <img src={tree.photoUrl} alt="" loading="lazy" /> : <TreeFace expression={tree.expression} color={tree.statusColor} size={44} />}
      </span>
      <span className="pro-tree-mobile-copy">
        <span className="pro-tree-mobile-top">
          <span className="tree-card-code">{tree.code}</span>
          <TreeStatusBadge status={tree.monitoringStatus} label={tree.statusShort} confirmed={tree.confirmedEab} size="sm" />
        </span>
        <strong>{tree.commonName}</strong>
        <small><MapPin size={12} /> {tree.locationLabel}</small>
        <span className="pro-tree-mobile-meta">
          <span>{tree.openReports} open report{tree.openReports === 1 ? "" : "s"}</span>
          <span>Risk {tree.riskScore != null ? `${tree.riskScore}/10` : "—"}</span>
          <span>{tree.lastObservationAt ? relativeTime(tree.lastObservationAt) : "No observation"}</span>
        </span>
      </span>
      <ChevronRight size={17} />
    </Link>
  );
}
