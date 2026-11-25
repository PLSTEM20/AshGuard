import {
  ArrowRight,
  Compass,
  Filter,
  LocateFixed,
  LockKeyhole,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Trees,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import EmptyState, { ErrorState } from "../components/EmptyState";
import { PageLoader } from "../components/Loading";
import MapCanvas from "../components/MapCanvas";
import PageHeader from "../components/PageHeader";
import TreeFace from "../components/TreeFace";
import TreeStatusLegend from "../components/TreeStatusLegend";
import { TreeListRow, TreePrivacyNote } from "../components/TreeCard";
import { TreeStatusBadge } from "../components/StatusBadge";
import { useApiData, useDocumentTitle } from "../lib/useApi";
import { TREE_STATUS_META } from "../lib/constants";
import { cx, relativeTime } from "../lib/format";
import type { TreeStats, TreeSummary } from "../types";

interface TreesResponse {
  trees: TreeSummary[];
  stats: TreeStats;
}

const filterOptions = [
  { key: "all", label: "All trees" },
  { key: "clear", label: "Clear" },
  { key: "monitor", label: "Monitor" },
  { key: "warning", label: "Warning signs" },
  { key: "inspection", label: "Priority" },
  { key: "confirmed", label: "EAB confirmed" },
];

export default function CommunityMap() {
  useDocumentTitle("Tree map");
  const [searchParams, setSearchParams] = useSearchParams();
  const activeFilter = searchParams.get("filter") || "all";
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const { data, loading, error, reload } = useApiData<TreesResponse>("/api/trees");

  const trees = data?.trees ?? [];
  const filtered = useMemo(() => {
    let next = trees;
    if (activeFilter === "confirmed") next = next.filter((tree) => tree.confirmedEab);
    else if (activeFilter !== "all") next = next.filter((tree) => tree.monitoringStatus === activeFilter);
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      next = next.filter((tree) =>
        [tree.code, tree.commonName, tree.species, tree.locationLabel, tree.owner.name]
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    }
    return next.sort((a, b) => {
      const rank = { inspection: 0, warning: 1, monitor: 2, clear: 3 };
      const diff = rank[a.monitoringStatus] - rank[b.monitoringStatus];
      return diff !== 0 ? diff : (b.riskScore || 0) - (a.riskScore || 0);
    });
  }, [trees, activeFilter, search]);

  const selectedTree = filtered.find((tree) => tree.id === selectedId) || null;
  const markers = filtered.map((tree) => ({
    id: tree.id,
    lat: tree.lat,
    lng: tree.lng,
    title: `${tree.code} · ${tree.commonName}`,
    subtitle: `${tree.statusShort} · ${tree.locationLabel}`,
    expression: tree.expression,
    color: tree.statusColor,
    confirmedEab: tree.confirmedEab,
    kind: "tree" as const,
  }));

  const setFilter = (key: string) => {
    const next = new URLSearchParams(searchParams);
    if (key === "all") next.delete("filter");
    else next.set("filter", key);
    setSearchParams(next, { replace: true });
    setSelectedId(null);
  };

  return (
    <div className="map-page">
      <PageHeader
        eyebrow="Community tree map"
        title="The canopy, one observation at a time."
        description="Browse every ash in the public pilot record. Colours show the latest recorded status — not a diagnosis. Protected trees appear at an approximate location only."
        actions={
          <>
            <Link to="/scan" className="btn btn-primary">
              <Plus size={17} /> Add a tree
            </Link>
            <Link to="/my-trees" className="btn btn-secondary">
              My trees
            </Link>
          </>
        }
      />

      {loading ? <PageLoader label="Placing trees on the map…" /> : null}
      {!loading && (error || !data) ? (
        <ErrorState
          title="The map could not be loaded"
          message={error || "Please try again."}
          action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
        />
      ) : null}

      {!loading && data ? (
        <>
          <div className="map-summary-bar">
            <div className="map-summary-total">
              <span className="map-summary-icon"><Trees size={18} /></span>
              <div><strong>{data.stats.total}</strong><span>trees in the pilot record</span></div>
            </div>
            <div className="map-summary-counts">
              {(["clear", "monitor", "warning", "inspection"] as const).map((status) => (
                <span key={status} className="map-summary-count">
                  <i style={{ background: TREE_STATUS_META[status].color }} />
                  <strong>{data.stats[status]}</strong> {status === "inspection" ? "priority" : TREE_STATUS_META[status].short.toLowerCase()}
                </span>
              ))}
            </div>
            <TreeStatusLegend includeConfirmed />
          </div>

          <div className="map-toolbar">
            <div className="filter-chips" role="group" aria-label="Filter trees by status">
              {filterOptions.map((option) => (
                <button
                  type="button"
                  key={option.key}
                  className={cx("filter-chip", activeFilter === option.key && "is-active")}
                  onClick={() => setFilter(option.key)}
                >
                  {option.label}
                  {option.key === "confirmed" ? <LockKeyhole size={12} /> : null}
                </button>
              ))}
            </div>
            <label className="search-field map-search">
              <Search size={16} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search code, species, place…"
                aria-label="Search trees"
              />
            </label>
          </div>

          <div className="map-explorer">
            <aside className="map-tree-list-panel">
              <div className="map-tree-list-head">
                <div>
                  <span>Showing</span>
                  <strong>{filtered.length} tree{filtered.length === 1 ? "" : "s"}</strong>
                </div>
                <span className="map-list-sort"><Filter size={13} /> Priority first</span>
              </div>
              <div className="map-tree-list-scroll">
                {filtered.length ? (
                  filtered.map((tree) => (
                    <TreeListRow
                      key={tree.id}
                      tree={tree}
                      selected={tree.id === selectedId}
                      onSelect={() => setSelectedId(tree.id)}
                      to={tree.id === selectedId ? `/trees/${tree.id}` : undefined}
                    />
                  ))
                ) : (
                  <EmptyState
                    icon={Compass}
                    title="No trees match that view"
                    description="Try a different status or clear the search. Every new observation makes the map more useful."
                    action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setSearch(""); setFilter("all"); }}>Reset filters</button>}
                  />
                )}
              </div>
              <div className="map-list-foot">
                <ShieldCheck size={14} />
                <span>Tree locations follow privacy rules. Private yards are never exposed as exact addresses.</span>
              </div>
            </aside>

            <div className="map-stage">
              <MapCanvas
                markers={markers}
                selectedId={selectedId}
                onSelect={(id) => setSelectedId(Number(id))}
                height="clamp(420px, 62vh, 720px)"
                showLegend
                showBasemapToggle
                fitToMarkers
                label="Map of community ash trees"
              />
              <div className="map-stage-overlay">
                <span className="map-overlay-pill"><LocateFixed size={14} /> Tap a tree face to inspect</span>
              </div>
            </div>
          </div>

          {selectedTree ? (
            <section className="map-selection-panel">
              <div className="map-selection-face" style={{ "--selection-color": selectedTree.statusColor } as React.CSSProperties}>
                <TreeFace expression={selectedTree.expression} color={selectedTree.statusColor} size={58} />
              </div>
              <div className="map-selection-copy">
                <div className="map-selection-top">
                  <span className="mono-label">{selectedTree.code}</span>
                  <TreeStatusBadge
                    status={selectedTree.monitoringStatus}
                    label={selectedTree.statusLabel}
                    confirmed={selectedTree.confirmedEab}
                  />
                </div>
                <h2>{selectedTree.commonName} · {selectedTree.species.replace("Fraxinus ", "F. ")}</h2>
                <p>
                  <MapPin size={15} /> {selectedTree.locationLabel}
                  <span className="selection-dot">·</span>
                  Last observation {selectedTree.latestObservationAt ? relativeTime(selectedTree.latestObservationAt) : "not yet recorded"}
                </p>
                <TreePrivacyNote tree={selectedTree} />
              </div>
              <div className="map-selection-meta">
                <div><span>Visual risk</span><strong>{selectedTree.riskScore != null ? `${selectedTree.riskScore}/10` : "—"}</strong></div>
                <div><span>Followers</span><strong>{selectedTree.followers}</strong></div>
                <div><span>Owner</span><strong>{selectedTree.isOwner ? "You" : selectedTree.owner.name}</strong></div>
              </div>
              <div className="map-selection-actions">
                <Link to={`/trees/${selectedTree.id}`} className="btn btn-primary">Open tree profile <ArrowRight size={16} /></Link>
                <button type="button" className="btn btn-ghost" onClick={() => setSelectedId(null)}>Close</button>
              </div>
            </section>
          ) : (
            <div className="map-empty-selection">
              <span className="map-empty-instruction">
                <TreeFace expression="happy" color="#3f8a5b" size={34} /> Select a tree face or list row to see its story.
              </span>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
