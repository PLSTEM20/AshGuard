import {
  ArrowRight,
  ChevronRight,
  Crosshair,
  LockKeyhole,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  TreeDeciduous,
  Trees,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import EmptyState, { ErrorState } from "../../components/EmptyState";
import { PageLoader } from "../../components/Loading";
import MapCanvas, { type MapMarker } from "../../components/MapCanvas";
import PageHeader from "../../components/PageHeader";
import { TreeStatusBadge } from "../../components/StatusBadge";
import TreeFace from "../../components/TreeFace";
import { useApiData, useDebouncedValue, useDocumentTitle } from "../../lib/useApi";
import { cx, relativeTime } from "../../lib/format";
import { TREE_STATUS_META } from "../../lib/constants";
import type { OrganizationProfile, ProTree, ProTreesResponse } from "../../types";

interface OrganizationResponse {
  organization: OrganizationProfile;
  canEdit: boolean;
}

const FILTERS = [
  { key: "all", label: "All trees" },
  { key: "inspection", label: "Priority" },
  { key: "warning", label: "Warning" },
  { key: "monitor", label: "Monitor" },
  { key: "clear", label: "Clear" },
  { key: "confirmed", label: "Confirmed EAB" },
];

const STATUS_ORDER: Record<string, number> = { inspection: 0, warning: 1, monitor: 2, clear: 3 };

export default function ProMap() {
  useDocumentTitle("Professional tree map");
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") || "all";
  const { data, loading, error, reload } = useApiData<ProTreesResponse>("/api/pro/trees");
  const { data: orgData } = useApiData<OrganizationResponse>("/api/pro/organization");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search.trim().toLowerCase(), 220);

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.trees
      .filter((tree) => {
        if (status === "confirmed") return tree.confirmedEab;
        if (status !== "all") return tree.monitoringStatus === status;
        return true;
      })
      .filter((tree) => {
        if (!q) return true;
        return [tree.code, tree.commonName, tree.locationLabel, tree.owner.name]
          .some((value) => value.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (a.confirmedEab !== b.confirmedEab) return a.confirmedEab ? -1 : 1;
        const statusDiff = (STATUS_ORDER[a.monitoringStatus] ?? 9) - (STATUS_ORDER[b.monitoringStatus] ?? 9);
        if (statusDiff) return statusDiff;
        return (b.riskScore ?? 0) - (a.riskScore ?? 0);
      });
  }, [data, status, q]);

  const selected = filtered.find((tree) => tree.id === selectedId) || filtered[0] || null;

  const markerData: MapMarker[] = filtered.map((tree) => ({
    id: tree.id,
    lat: tree.lat,
    lng: tree.lng,
    title: `${tree.code} · ${tree.commonName}`,
    subtitle: `${tree.statusShort}${tree.openReports ? ` · ${tree.openReports} open report${tree.openReports === 1 ? "" : "s"}` : ""}`,
    expression: tree.expression,
    color: tree.statusColor,
    confirmedEab: tree.confirmedEab,
  }));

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

  const setStatus = (next: string) => {
    const params = new URLSearchParams(searchParams);
    if (next === "all") params.delete("status");
    else params.set("status", next);
    setSearchParams(params, { replace: true });
  };

  if (loading && !data) return <PageLoader label="Mapping the service area…" />;
  if (error && !data) {
    return (
      <ErrorState
        title="The tree map could not be loaded"
        message={error}
        action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
      />
    );
  }
  if (!data) return null;

  const org = orgData?.organization;
  const center: [number, number] = org ? [org.centerLat, org.centerLng] : [44.976, -93.292];
  const serviceArea = org ? { lat: org.centerLat, lng: org.centerLng, radiusKm: org.radiusKm } : null;

  return (
    <div className="pro-page pro-map-page">
      <PageHeader
        eyebrow="Service-area operations"
        title="Tree map"
        description="Every ash tree connected to your organization, with exact locations available to authorized staff. Dashed outline shows the configured response radius, not a legal boundary."
        actions={
          <>
            <Link to="/pro/trees" className="btn btn-secondary"><Trees size={16} /> Tree profiles</Link>
            <Link to="/pro/organization" className="btn btn-ghost">Organization settings <ArrowRight size={15} /></Link>
          </>
        }
      />

      <section className="pro-map-stats" aria-label="Service-area tree summary">
        <div className="pro-map-stat">
          <span className="pro-map-stat-icon"><Trees size={18} /></span>
          <div><strong>{data.stats.total}</strong><span>trees in the record</span></div>
        </div>
        <div className="pro-map-stat">
          <span className="pro-map-stat-icon tone-orange"><MapPin size={18} /></span>
          <div><strong>{data.stats.priority}</strong><span>need professional attention</span></div>
        </div>
        <div className="pro-map-stat">
          <span className="pro-map-stat-icon tone-amber"><ShieldCheck size={18} /></span>
          <div><strong>{data.stats.warning}</strong><span>possible warning signs</span></div>
        </div>
        <div className="pro-map-stat">
          <span className="pro-map-stat-icon tone-red"><TreeDeciduous size={18} /></span>
          <div><strong>{data.stats.confirmed}</strong><span>professionally confirmed EAB</span></div>
        </div>
      </section>

      <section className="pro-map-toolbar" aria-label="Filter tree map">
        <label className="pro-search-field">
          <Search size={17} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tree code, species, owner, or location"
            aria-label="Search trees on the map"
          />
          {search ? (
            <button type="button" className="pro-search-clear" onClick={() => setSearch("")} aria-label="Clear search">
              <X size={14} />
            </button>
          ) : null}
        </label>
        <div className="pro-map-filter-chips" role="group" aria-label="Filter by tree status">
          {FILTERS.map((filter) => (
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
        <span className="pro-map-result"><SlidersHorizontal size={14} /> {filtered.length} shown</span>
      </section>

      <div className="pro-map-layout">
        <div className="pro-map-stage-panel">
          <MapCanvas
            markers={markerData}
            center={center}
            zoom={11}
            selectedId={selected?.id ?? null}
            onSelect={(id) => setSelectedId(Number(id))}
            height="clamp(440px, 62vh, 660px)"
            serviceArea={serviceArea}
            showLegend
            showBasemapToggle
            label="Service-area tree map"
          />
          <div className="pro-map-stage-note">
            <span><i className="pro-map-circle-key" /> Dashed circle: configured service radius ({org?.radiusKm || "—"} km)</span>
            <span><LockKeyhole size={13} /> Exact coordinates visible to authorized professionals only</span>
          </div>
        </div>

        <aside className="pro-map-side">
          {selected ? (
            <article className="pro-map-selected">
              <div className="pro-map-selected-media" style={{ "--tree-accent": selected.statusColor } as React.CSSProperties}>
                {selected.photoUrl ? (
                  <img src={selected.photoUrl} alt={`${selected.commonName} ${selected.code}`} />
                ) : (
                  <div className="pro-map-selected-face">
                    <TreeFace expression={selected.expression} color={selected.statusColor} size={72} />
                  </div>
                )}
                <span className="pro-map-selected-badge">
                  <TreeStatusBadge status={selected.monitoringStatus} label={selected.statusShort} confirmed={selected.confirmedEab} size="sm" />
                </span>
              </div>
              <div className="pro-map-selected-body">
                <span className="tree-card-code">{selected.code}</span>
                <h2>{selected.commonName}</h2>
                <p className="pro-map-selected-location"><MapPin size={14} /> {selected.locationLabel}</p>
                <div className="pro-map-selected-facts">
                  <div><span>Visual risk</span><strong>{selected.riskScore != null ? `${selected.riskScore}/10` : "—"}</strong></div>
                  <div><span>Open reports</span><strong>{selected.openReports}</strong></div>
                  <div><span>Observations</span><strong>{selected.observations}</strong></div>
                  <div><span>Followers</span><strong>{selected.followers}</strong></div>
                </div>
                <p className="pro-map-selected-coords">
                  <Crosshair size={13} /> {selected.lat.toFixed(5)}, {selected.lng.toFixed(5)}
                  <span>· Exact location</span>
                </p>
                <div className="pro-map-selected-meta">
                  <span>Registered by {selected.owner.name}</span>
                  <span>{selected.lastObservationAt ? `Last observed ${relativeTime(selected.lastObservationAt)}` : "No observations yet"}</span>
                </div>
                <div className="pro-map-selected-actions">
                  <Link to={`/pro/trees/${selected.id}`} className="btn btn-primary btn-sm">Open tree profile <ArrowRight size={14} /></Link>
                  <Link to={`/pro/reports?q=${encodeURIComponent(selected.code)}`} className="btn btn-secondary btn-sm">Tree reports</Link>
                </div>
              </div>
            </article>
          ) : (
            <div className="pro-map-empty-selection">
              <TreeDeciduous size={24} />
              <h3>{filtered.length ? "Choose a tree" : "No trees match this view"}</h3>
              <p>{filtered.length ? "Select a marker or a row below to see the tree record." : "Adjust the status filter or search to bring trees back into view."}</p>
            </div>
          )}

          <div className="pro-map-list-head">
            <span>Visible trees</span>
            <span>{filtered.length}</span>
          </div>
          <div className="pro-map-list">
            {filtered.length ? (
              filtered.map((tree) => (
                <MapTreeRow key={tree.id} tree={tree} selected={selected?.id === tree.id} onSelect={() => setSelectedId(tree.id)} />
              ))
            ) : (
              <EmptyState
                icon={MapPin}
                title="No matching trees"
                description="Clear the search or choose a different status to see service-area trees."
                action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setSearch(""); setStatus("all"); }}>Reset map filters</button>}
              />
            )}
          </div>
          {data.trees.length === 0 ? (
            <p className="pro-map-zero-note">
              Trees enter this view when a community report or registration is connected to your organization's service area.
            </p>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function MapTreeRow({ tree, selected, onSelect }: { tree: ProTree; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" className={cx("pro-map-tree-row", selected && "is-selected")} onClick={onSelect}>
      <span className="pro-map-tree-face">
        <TreeFace expression={tree.expression} color={tree.statusColor} size={36} />
      </span>
      <span className="pro-map-tree-copy">
        <span className="pro-map-tree-top">
          <span className="tree-card-code">{tree.code}</span>
          {tree.openReports ? <span className="pro-map-open-count">{tree.openReports} open</span> : null}
        </span>
        <strong>{tree.commonName}</strong>
        <small>{tree.locationLabel}</small>
      </span>
      <span className="pro-map-tree-end">
        <span className="pro-map-status-dot" style={{ background: tree.statusColor }} title={TREE_STATUS_META[tree.monitoringStatus]?.label} />
        <span>{tree.riskScore != null ? `${tree.riskScore}/10` : "—"}</span>
        <ChevronRight size={15} />
      </span>
    </button>
  );
}
