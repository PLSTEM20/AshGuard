import {
  ArrowRight,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Flower2,
  Leaf,
  MapPin,
  Plus,
  Ruler,
  ShieldCheck,
  Sprout,
  Trees,
  TriangleAlert,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "../api";
import EmptyState, { ErrorState } from "../components/EmptyState";
import { PageLoader, Spinner } from "../components/Loading";
import LocationPicker from "../components/LocationPicker";
import MapCanvas from "../components/MapCanvas";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import PhotoCapture from "../components/PhotoCapture";
import SectionHeading from "../components/SectionHeading";
import Avatar from "../components/Avatar";
import { useConfig } from "../context/ConfigContext";
import { useToast } from "../context/ToastContext";
import { RESTORATION_KIND_META } from "../lib/constants";
import { cx, eventTime, formatDate, relativeTime, weekendDate } from "../lib/format";
import { useApiData, useDocumentTitle } from "../lib/useApi";
import type {
  GrowthObservation,
  RestorationData,
  RestorationEvent,
  RestorationSite,
} from "../types";

type RestorationTab = "sites" | "plant" | "invasives" | "events" | "growth";

const tabs: Array<{ key: RestorationTab; label: string; icon: typeof Sprout }> = [
  { key: "sites", label: "All restoration", icon: MapPin },
  { key: "plant", label: "Native planting", icon: Sprout },
  { key: "invasives", label: "Invasive watch", icon: TriangleAlert },
  { key: "events", label: "Events", icon: CalendarDays },
  { key: "growth", label: "Growth checks", icon: Ruler },
];

const speciesSuggestions = [
  "Quercus rubra",
  "Acer rubrum",
  "Tilia americana",
  "Carya ovata",
  "Amelanchier laevis",
  "Prunus virginiana",
  "Fraxinus americana",
];

interface RestorationCreateResponse {
  site: { id: number; siteCode: string };
  pointsAwarded: number;
  routedOrganization: string | null;
  message: string;
}

interface GrowthResponse {
  pointsAwarded: number;
}

interface JoinResponse {
  joined: boolean;
  alreadyJoined?: boolean;
  pointsAwarded: number;
  spotsLeft?: number;
}

export default function Restoration() {
  useDocumentTitle("Restoration");
  const { config } = useConfig();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab") as RestorationTab | null;
  const tab: RestorationTab = tabs.some((entry) => entry.key === tabParam) ? (tabParam as RestorationTab) : "sites";
  const { data, loading, error, reload } = useApiData<RestorationData>("/api/restoration");
  const [modal, setModal] = useState<"report" | "growth" | null>(null);
  const [reportKind, setReportKind] = useState<"native_planting" | "buckthorn" | "garlic_mustard">("native_planting");
  const [selectedSiteId, setSelectedSiteId] = useState<number | null>(null);
  const [joinBusy, setJoinBusy] = useState<number | null>(null);

  const sites = data?.sites ?? [];
  const nativeSites = sites.filter((site) => site.kind === "native_planting");
  const invasiveSites = sites.filter((site) => site.kind !== "native_planting");
  const selectedSite = sites.find((site) => site.id === selectedSiteId) || null;

  const markers = useMemo(() => {
    if (!data) return [];
    const siteMarkers = data.sites.map((site) => ({
      id: `site-${site.id}`,
      lat: site.lat,
      lng: site.lng,
      title: `${site.siteCode} · ${RESTORATION_KIND_META[site.kind]?.shortLabel || "Restoration"}`,
      subtitle: site.locationLabel,
      color: RESTORATION_KIND_META[site.kind]?.color || "#3f8a5b",
      kind: "restoration" as const,
    }));
    const eventMarkers = data.events.map((event) => ({
      id: `event-${event.id}`,
      lat: event.lat,
      lng: event.lng,
      title: event.title,
      subtitle: weekendDate(event.startsAt),
      color: "#4b7ea1",
      kind: "event" as const,
    }));
    return [...siteMarkers, ...eventMarkers];
  }, [data]);

  useEffect(() => {
    setSelectedSiteId(null);
  }, [tab]);

  const setTab = (key: RestorationTab) => {
    const next = new URLSearchParams(searchParams);
    if (key === "sites") next.delete("tab");
    else next.set("tab", key);
    setSearchParams(next, { replace: true });
  };

  const openReport = (kind: "native_planting" | "buckthorn" | "garlic_mustard") => {
    setReportKind(kind);
    setModal("report");
  };

  const joinEvent = async (event: RestorationEvent) => {
    setJoinBusy(event.id);
    try {
      const result = await api.post<JoinResponse>(`/api/restoration/events/${event.id}/join`);
      showToast({
        title: result.alreadyJoined ? "Already registered" : "You're registered",
        message: result.alreadyJoined
          ? "This event is already on your calendar."
          : `${event.title} · ${event.locationLabel}. ${result.pointsAwarded ? `+${result.pointsAwarded} points added.` : ""}`,
        tone: "success",
      });
      await reload();
    } catch (err) {
      showToast({ title: "Could not join this event", message: errorMessage(err), tone: "error" });
    } finally {
      setJoinBusy(null);
    }
  };

  if (loading) return <PageLoader label="Tending the next canopy…" />;
  if (error || !data) {
    return (
      <ErrorState
        title="Restoration could not be loaded"
        message={error || "Please try again."}
        action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
      />
    );
  }

  const growthForSelected = selectedSite
    ? data.growth.filter((entry) => entry.siteId === selectedSite.id)
    : data.growth;

  return (
    <div className="restoration-page">
      <PageHeader
        eyebrow="Biodiversity & restoration"
        title="Grow what comes next."
        description="Ash loss changes the whole understory. Log native plantings, flag invasive patches, measure saplings, and join neighbors in restoring the canopy."
        actions={
          <>
            <button type="button" className="btn btn-primary" onClick={() => openReport("native_planting")}>
              <Sprout size={17} /> Log a planting
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => openReport("buckthorn")}>
              <TriangleAlert size={16} /> Report an invasive
            </button>
          </>
        }
      />

      <section className="restoration-hero">
        <div className="restoration-hero-copy">
          <span className="restoration-kicker"><Leaf size={15} /> The next canopy is a community project</span>
          <h2>{data.summary.plantings} native planting sites. {data.summary.invasives} invasive patches being tracked.</h2>
          <p>
            Restoration records are reviewed by a coordinator before they count as verified. A community report is a
            useful start, not a claim of completed work.
          </p>
          <div className="restoration-hero-actions">
            <button type="button" className="btn btn-light" onClick={() => setTab("events")}>
              <CalendarDays size={16} /> Find a work day
            </button>
            <button type="button" className="btn btn-outline-light" onClick={() => setModal("growth")}>
              <Ruler size={16} /> Add a growth check
            </button>
          </div>
        </div>
        <div className="restoration-hero-stats">
          <div><strong>{data.summary.nativeTrees}</strong><span>native trees planted</span></div>
          <div><strong>{data.summary.restorationObs}</strong><span>growth checks</span></div>
          <div><strong>{data.summary.participants}</strong><span>event registrations</span></div>
          <div><strong>{data.summary.upcomingEvents}</strong><span>upcoming events</span></div>
        </div>
        <div className="restoration-hero-art" aria-hidden="true">
          <span className="restoration-art-sun" />
          <Sprout size={104} />
          <span className="restoration-art-leaf one" />
          <span className="restoration-art-leaf two" />
          <span className="restoration-art-leaf three" />
        </div>
      </section>

      <div className="restoration-tabs" role="tablist" aria-label="Restoration sections">
        {tabs.map(({ key, label, icon: Icon }) => {
          const count = key === "plant" ? nativeSites.length : key === "invasives" ? invasiveSites.length : key === "events" ? data.events.length : key === "growth" ? data.growth.length : sites.length;
          return (
            <button
              type="button"
              role="tab"
              key={key}
              aria-selected={tab === key}
              className={cx("restoration-tab", tab === key && "is-active")}
              onClick={() => setTab(key)}
            >
              <Icon size={17} /> {label} <span>{count}</span>
            </button>
          );
        })}
      </div>

      {tab === "sites" ? (
        <div className="restoration-overview">
          <div className="restoration-map-panel">
            <div className="panel-card-head">
              <div>
                <span className="eyebrow">Pilot restoration map</span>
                <h2>Plantings, invasive patches, and events</h2>
              </div>
              <span className="count-pill">{markers.length} locations</span>
            </div>
            <MapCanvas
              markers={markers}
              selectedId={selectedSite ? `site-${selectedSite.id}` : null}
              onSelect={(id) => {
                const value = String(id);
                if (value.startsWith("site-")) setSelectedSiteId(Number(value.replace("site-", "")));
                else {
                  const eventId = Number(value.replace("event-", ""));
                  const event = data.events.find((item) => item.id === eventId);
                  if (event) {
                    setTab("events");
                    showToast({ title: event.title, message: "Event details are shown in the Events tab.", tone: "info" });
                  }
                }
              }}
              height="clamp(340px, 52vh, 520px)"
              fitToMarkers
              showLegend={false}
              showBasemapToggle
              label="Map of restoration sites and events"
            />
            <div className="restoration-map-legend">
              <span><i className="native" /> Native planting</span>
              <span><i className="buckthorn" /> Buckthorn</span>
              <span><i className="garlic" /> Garlic mustard</span>
              <span><i className="event" /> Community event</span>
            </div>
            <p className="restoration-map-note">
              <ShieldCheck size={14} /> Do not record a private yard without permission. Pilot site locations are shared with restoration coordinators and on this map.
            </p>
          </div>

          <aside className="restoration-side">
            {selectedSite ? (
              <SiteDetailCard site={selectedSite} growth={growthForSelected.filter((entry) => entry.siteId === selectedSite.id)} onGrowth={() => setModal("growth")} />
            ) : (
              <div className="panel-card restoration-select-hint">
                <span className="restoration-select-icon"><MapPin size={22} /></span>
                <h3>Select a restoration site</h3>
                <p>Tap a marker to inspect its planting record, verification status, and growth checks.</p>
              </div>
            )}
            <div className="restoration-side-cta">
              <span className="side-card-icon"><Users size={18} /></span>
              <h3>Work days are better together.</h3>
              <p>Join a planting or invasive removal event. Tools, training, and warm drinks are provided.</p>
              <button type="button" className="btn btn-primary btn-sm btn-block" onClick={() => setTab("events")}>
                Browse events <ArrowRight size={15} />
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {tab === "plant" ? (
        <div className="restoration-section-layout">
          <section className="restoration-section-main">
            <SectionHeading
              title="Native planting sites"
              description="Replacement canopy and understory plantings tracked with coordinator verification and seasonal growth checks."
              action={<button type="button" className="btn btn-primary btn-sm" onClick={() => openReport("native_planting")}><Plus size={15} /> Log a planting</button>}
            />
            {nativeSites.length ? (
              <div className="restoration-site-grid">
                {nativeSites.map((site) => <SiteCard key={site.id} site={site} onOpen={() => setSelectedSiteId(site.id)} onGrowth={() => setModal("growth")} />)}
              </div>
            ) : (
              <EmptyState icon={Sprout} title="No native plantings logged" description="Be the first to add a native planting to the pilot restoration record." action={<button type="button" className="btn btn-primary btn-sm" onClick={() => openReport("native_planting")}>Log a planting</button>} />
            )}
          </section>
          <aside className="restoration-section-side">
            <div className="panel-card">
              <div className="side-card-head">
                <span className="side-card-icon"><Ruler size={18} /></span>
                <span>Latest growth checks</span>
                <button type="button" className="text-button small" onClick={() => setModal("growth")}>Add</button>
              </div>
              {data.growth.length ? (
                <div className="growth-mini-list">
                  {data.growth.slice(0, 5).map((entry) => <GrowthRow key={entry.id} entry={entry} sites={sites} />)}
                </div>
              ) : (
                <p className="side-empty">No growth measurements yet.</p>
              )}
            </div>
            <div className="panel-card restoration-verification-card">
              <ShieldCheck size={20} />
              <h3>How verification works</h3>
              <p>New plantings and invasive reports start as “community reported.” A restoration coordinator verifies the record after reviewing the location and photo.</p>
              <span className="verification-steps"><i>1</i> Report <ChevronRight size={12} /> <i>2</i> Coordinator review <ChevronRight size={12} /> <i>3</i> Verified</span>
            </div>
          </aside>
        </div>
      ) : null}

      {tab === "invasives" ? (
        <div className="restoration-section-layout">
          <section className="restoration-section-main">
            <SectionHeading
              title="Invasive species watch"
              description="Buckthorn and garlic mustard crowd out native regeneration. Reports help coordinators plan removal work."
              action={<button type="button" className="btn btn-primary btn-sm" onClick={() => openReport("buckthorn")}><Plus size={15} /> Report an invasive</button>}
            />
            {invasiveSites.length ? (
              <div className="restoration-site-grid">
                {invasiveSites.map((site) => <SiteCard key={site.id} site={site} onOpen={() => setSelectedSiteId(site.id)} />)}
              </div>
            ) : (
              <EmptyState icon={TriangleAlert} title="No invasive patches recorded" description="If you see buckthorn or garlic mustard on a public path, record the patch with a photo." action={<button type="button" className="btn btn-primary btn-sm" onClick={() => openReport("buckthorn")}>Report an invasive</button>} />
            )}
          </section>
          <aside className="restoration-section-side">
            <div className="panel-card invasive-guide-card">
              <span className="restoration-select-icon"><Leaf size={21} /></span>
              <h3>Identify before you report</h3>
              <dl className="invasive-guide">
                <div>
                  <dt>Common buckthorn</dt>
                  <dd>Glossy oval leaves, small black berries, thorn-like twigs. Green leaves persist late into fall.</dd>
                </div>
                <div>
                  <dt>Garlic mustard</dt>
                  <dd>Heart-shaped leaves with scalloped edges, garlic smell when crushed, small white four-petal flowers in spring.</dd>
                </div>
              </dl>
              <p className="field-hint">If you are unsure, add a photo and a note. A coordinator can correct the record.</p>
            </div>
            <div className="panel-card">
              <div className="side-card-head">
                <span className="side-card-icon"><ShieldCheck size={18} /></span>
                <span>Community reports</span>
              </div>
              <p className="side-empty">Invasive reports earn a small participation reward. Removal and verification are tracked by the coordinator, not assumed.</p>
            </div>
          </aside>
        </div>
      ) : null}

      {tab === "events" ? (
        <div className="restoration-events-layout">
          <section className="restoration-events-main">
            <SectionHeading
              title="Upcoming restoration events"
              description="Registration is saved to your account. Attending earns points only when the event is recorded as completed by the organizer."
              action={<span className="verified-pill"><CalendarDays size={14} /> {data.events.length} upcoming</span>}
            />
            {data.events.length ? (
              <div className="event-grid">
                {data.events.map((event) => (
                  <article className="event-card" key={event.id}>
                    <div className="event-date-block">
                      <span>{new Date(event.startsAt).toLocaleDateString(undefined, { month: "short" })}</span>
                      <strong>{new Date(event.startsAt).getDate()}</strong>
                      <small>{new Date(event.startsAt).toLocaleDateString(undefined, { weekday: "short" })}</small>
                    </div>
                    <div className="event-card-body">
                      <div className="event-card-top">
                        <span className="event-org">{event.organizationName}</span>
                        {event.joined ? <span className="joined-pill"><Check size={13} /> Registered</span> : null}
                      </div>
                      <h3>{event.title}</h3>
                      <p>{event.description}</p>
                      <div className="event-meta">
                        <span><Clock3 size={14} /> {eventTime(event.startsAt, event.durationMinutes)}</span>
                        <span><MapPin size={14} /> {event.locationLabel}</span>
                        <span><Users size={14} /> {event.attendees}/{event.capacity} registered · {event.spacesLeft} spaces left</span>
                      </div>
                      <div className="event-card-foot">
                        <span className="event-points"><SparkleIcon /> {event.points} points on attendance</span>
                        <button
                          type="button"
                          className={cx("btn btn-sm", event.joined ? "btn-secondary" : "btn-primary")}
                          disabled={event.joined || event.spacesLeft <= 0 || joinBusy === event.id}
                          onClick={() => void joinEvent(event)}
                        >
                          {joinBusy === event.id ? <Spinner size={15} /> : event.joined ? <><Check size={15} /> Registered</> : event.spacesLeft <= 0 ? "Event full" : "Join this event"}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState icon={CalendarDays} title="No upcoming events" description="New restoration work days are added by participating organizations. Check back soon." />
            )}
          </section>

          <aside className="restoration-section-side">
            <div className="panel-card">
              <span className="side-card-icon"><MapPin size={18} /></span>
              <h3>Event locations</h3>
              <div className="event-mini-list">
                {data.events.map((event) => (
                  <button type="button" key={event.id} onClick={() => { setTab("sites"); }}>
                    <span className="event-mini-date">{weekendDate(event.startsAt)}</span>
                    <strong>{event.title}</strong>
                    <small>{event.locationLabel}</small>
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-card">
              <h3>Bring on the day</h3>
              <ul className="plain-check-list">
                <li><Check size={14} /> Closed-toe shoes and work gloves.</li>
                <li><Check size={14} /> A refillable water bottle.</li>
                <li><Check size={14} /> Weather-appropriate layers.</li>
                <li><Check size={14} /> Tools and training are provided.</li>
              </ul>
            </div>
          </aside>
        </div>
      ) : null}

      {tab === "growth" ? (
        <section className="restoration-section-main growth-section">
          <SectionHeading
            title="Growth & health checks"
            description="A measured sapling becomes a real long-term record. Add height, health, and a photo when you visit a native planting."
            action={<button type="button" className="btn btn-primary btn-sm" onClick={() => setModal("growth")}><Plus size={15} /> Add growth check</button>}
          />
          {data.growth.length ? (
            <div className="growth-list">
              {data.growth.map((entry) => <GrowthRow key={entry.id} entry={entry} sites={sites} detailed />)}
            </div>
          ) : (
            <EmptyState icon={Ruler} title="No growth checks yet" description="Measure a native sapling and add the first data point for its story." action={<button type="button" className="btn btn-primary btn-sm" onClick={() => setModal("growth")}>Add growth check</button>} />
          )}
        </section>
      ) : null}

      <div className="restoration-honesty">
        <ShieldCheck size={20} />
        <div>
          <strong>Restoration records are reviewed, not assumed.</strong>
          <p>Native planting and invasive reports are marked community-reported until a coordinator verifies them. Points acknowledge participation; they do not replace field verification.</p>
        </div>
        <Link to="/rewards" className="text-link small">See how points work <ChevronRight size={14} /></Link>
      </div>

      <RestorationReportModal
        open={modal === "report"}
        initialKind={reportKind}
        onClose={() => setModal(null)}
        onSaved={async () => { setModal(null); await reload(); }}
      />
      <GrowthModal
        open={modal === "growth"}
        sites={nativeSites}
        initialSiteId={selectedSite?.kind === "native_planting" ? selectedSite.id : null}
        onClose={() => setModal(null)}
        onSaved={async () => { setModal(null); await reload(); }}
      />
    </div>
  );
}

function SparkleIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function SiteCard({ site, onOpen, onGrowth }: { site: RestorationSite; onOpen: () => void; onGrowth?: () => void }) {
  const meta = RESTORATION_KIND_META[site.kind] || RESTORATION_KIND_META.native_planting;
  return (
    <article className="site-card" style={{ "--site-color": meta.color } as React.CSSProperties}>
      <div className="site-card-media">
        {site.photoUrl ? (
          <img src={site.photoUrl} alt={`${meta.label} at ${site.locationLabel}`} loading="lazy" />
        ) : (
          <div className="site-card-placeholder">
            {site.kind === "native_planting" ? <Sprout size={36} /> : site.kind === "buckthorn" ? <Leaf size={36} /> : <Flower2 size={36} />}
          </div>
        )}
        <span className="site-kind-badge">{meta.shortLabel}</span>
        <span className={cx("site-status-badge", site.status)}>{site.status === "coordinator_verified" ? "Coordinator verified" : "Community reported"}</span>
      </div>
      <div className="site-card-body">
        <div className="site-card-top">
          <span className="mono-label">{site.siteCode}</span>
          <span>{site.count} {site.kind === "native_planting" ? "trees" : "patch"}</span>
        </div>
        <h3>{site.locationLabel}</h3>
        <p className="site-species">{site.species}</p>
        {site.notes ? <p className="site-notes">{site.notes}</p> : null}
        <div className="site-card-meta">
          <span><Avatar name={site.creator.name} color={site.creator.avatarColor} size="xs" /> {site.creator.name}</span>
          <span><CalendarDays size={13} /> {site.plantedOn ? formatDate(site.plantedOn) : relativeTime(site.createdAt)}</span>
          <span><Ruler size={13} /> {site.observations} checks</span>
        </div>
        <div className="site-card-actions">
          <button type="button" className="text-link small" onClick={onOpen}>View on map <ArrowRight size={14} /></button>
          {onGrowth && site.kind === "native_planting" ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onGrowth}><Ruler size={14} /> Growth check</button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function SiteDetailCard({ site, growth, onGrowth }: { site: RestorationSite; growth: GrowthObservation[]; onGrowth: () => void }) {
  const meta = RESTORATION_KIND_META[site.kind] || RESTORATION_KIND_META.native_planting;
  return (
    <div className="panel-card site-detail-card">
      <div className="site-detail-head">
        <span className="site-detail-icon" style={{ background: meta.color }}>{site.kind === "native_planting" ? <Sprout size={20} /> : <Leaf size={20} />}</span>
        <div>
          <span className="mono-label">{site.siteCode}</span>
          <h3>{meta.label}</h3>
        </div>
        <span className={cx("site-status-badge", site.status)}>{site.status === "coordinator_verified" ? "Verified" : "Community reported"}</span>
      </div>
      {site.photoUrl ? <img src={site.photoUrl} alt={site.locationLabel} className="site-detail-photo" /> : null}
      <dl className="site-detail-facts">
        <div><dt>Location</dt><dd>{site.locationLabel}</dd></div>
        <div><dt>Species</dt><dd>{site.species}</dd></div>
        <div><dt>Count</dt><dd>{site.count} {site.kind === "native_planting" ? "trees" : "patch"}</dd></div>
        <div><dt>Recorded</dt><dd>{site.plantedOn ? formatDate(site.plantedOn) : formatDate(site.createdAt)}</dd></div>
        <div><dt>Recorded by</dt><dd>{site.creator.name}</dd></div>
        <div><dt>Growth checks</dt><dd>{site.observations}</dd></div>
      </dl>
      {site.notes ? <p className="site-detail-notes">{site.notes}</p> : null}
      {growth.length ? (
        <div className="site-detail-growth">
          <h4>Recent growth checks</h4>
          {growth.slice(0, 2).map((entry) => (
            <div key={entry.id}>
              <strong>{entry.heightCm ? `${entry.heightCm} cm` : entry.health}</strong>
              <span>{entry.notes || `${entry.health} health`} · {relativeTime(entry.createdAt)}</span>
            </div>
          ))}
        </div>
      ) : null}
      {site.kind === "native_planting" ? (
        <button type="button" className="btn btn-primary btn-sm btn-block" onClick={onGrowth}><Ruler size={15} /> Add a growth check</button>
      ) : (
        <p className="site-management-note"><ShieldCheck size={14} /> Removal work is planned by a restoration coordinator. Do not remove invasive plants on private land without permission.</p>
      )}
    </div>
  );
}

function GrowthRow({ entry, sites, detailed = false }: { entry: GrowthObservation; sites: RestorationSite[]; detailed?: boolean }) {
  const site = sites.find((item) => item.id === entry.siteId);
  return (
    <div className={cx("growth-row", detailed && "is-detailed")}>
      <span className="growth-row-icon"><Ruler size={17} /></span>
      <div className="growth-row-main">
        <div className="growth-row-top">
          <strong>{entry.heightCm ? `${entry.heightCm} cm` : entry.health}</strong>
          <span className={cx("health-pill", entry.health)}>{entry.health}</span>
          <span className="growth-date">{relativeTime(entry.createdAt)}</span>
        </div>
        <p>{entry.notes || "No notes added."}</p>
        <span className="growth-site">
          <Avatar name={entry.user.name} color={entry.user.avatarColor} size="xs" />
          {entry.user.name}{site ? ` · ${site.siteCode} · ${site.locationLabel}` : ""}
        </span>
      </div>
      {entry.photoUrl ? <img src={entry.photoUrl} alt="Growth check" className="growth-photo" /> : null}
    </div>
  );
}

function RestorationReportModal({
  open,
  initialKind,
  onClose,
  onSaved,
}: {
  open: boolean;
  initialKind: "native_planting" | "buckthorn" | "garlic_mustard";
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const { config } = useConfig();
  const { showToast } = useToast();
  const [kind, setKind] = useState(initialKind);
  const [species, setSpecies] = useState("Quercus rubra");
  const [count, setCount] = useState(5);
  const [lat, setLat] = useState(config?.pilotArea.center.lat ?? 44.976);
  const [lng, setLng] = useState(config?.pilotArea.center.lng ?? -93.292);
  const [locationLabel, setLocationLabel] = useState("");
  const [notes, setNotes] = useState("");
  const [plantedOn, setPlantedOn] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<RestorationCreateResponse | null>(null);

  useEffect(() => {
    setKind(initialKind);
    setResult(null);
    setFormError(null);
  }, [initialKind, open]);

  useEffect(() => {
    if (config) {
      setLat((current) => (current === 44.976 ? config.pilotArea.center.lat : current));
      setLng((current) => (current === -93.292 ? config.pilotArea.center.lng : current));
    }
  }, [config]);

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setFormError(null);
    setPhotoUrl(null);
    setNotes("");
    setLocationLabel("");
    setPlantedOn("");
  }, [open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!photoUrl) {
      setFormError("Add a photograph of the planting or invasive patch.");
      return;
    }
    if (locationLabel.trim().length < 3) {
      setFormError("Add a short location description.");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const response = await api.post<RestorationCreateResponse>("/api/restoration/reports", {
        kind,
        species: kind === "native_planting" ? species.trim() : undefined,
        count,
        lat,
        lng,
        locationLabel: locationLabel.trim(),
        notes,
        photoUrl,
        plantedOn: kind === "native_planting" && plantedOn ? plantedOn : undefined,
      });
      setResult(response);
      showToast({
        title: "Restoration report saved",
        message: response.message,
        tone: "success",
      });
      await onSaved();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Restoration record"
      title={result ? "Saved for coordinator review" : kind === "native_planting" ? "Log a native planting" : kind === "buckthorn" ? "Report buckthorn" : "Report garlic mustard"}
      description={result ? result.message : "Add a photo and a clear location. A coordinator verifies the record before it counts as confirmed restoration work."}
      size="lg"
      footer={
        result ? (
          <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
        ) : (
          <>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>Cancel</button>
            <button type="submit" form="restoration-report-form" className="btn btn-primary" disabled={submitting}>
              {submitting ? <><Spinner size={16} /> Saving…</> : <>Save report <ArrowRight size={16} /></>}
            </button>
          </>
        )
      }
    >
      {result ? (
        <div className="restoration-saved">
          <span className="scan-success-badge observation"><CheckCircle2 size={34} /></span>
          <h3>{result.site.siteCode} is on the restoration map</h3>
          <p>{result.message}</p>
          <div className="restoration-saved-stats">
            <div><span>Points</span><strong>+{result.pointsAwarded}</strong></div>
            <div><span>Coordinator</span><strong>{result.routedOrganization || "Pilot queue"}</strong></div>
            <div><span>Status</span><strong>Community reported</strong></div>
          </div>
          <p className="modal-honesty"><ShieldCheck size={14} /> Verification comes after review. This record does not claim completed restoration work.</p>
        </div>
      ) : (
        <form id="restoration-report-form" className="modal-form" onSubmit={(event) => void submit(event)}>
          {formError ? <div className="form-error" role="alert">{formError}</div> : null}
          <div className="segmented-control restoration-kind-choice">
            {(["native_planting", "buckthorn", "garlic_mustard"] as const).map((entry) => (
              <button type="button" key={entry} className={kind === entry ? "is-active" : ""} onClick={() => setKind(entry)}>
                {RESTORATION_KIND_META[entry].shortLabel}
              </button>
            ))}
          </div>
          <div className="form-grid two">
            <label className="field">
              <span className="field-label">{kind === "native_planting" ? "Species planted" : "Species (optional)"}</span>
              <input
                type="text"
                list="restoration-species"
                value={species}
                onChange={(event) => setSpecies(event.target.value)}
                required={kind === "native_planting"}
              />
              <datalist id="restoration-species">
                {speciesSuggestions.map((entry) => <option key={entry} value={entry} />)}
              </datalist>
            </label>
            <label className="field">
              <span className="field-label">{kind === "native_planting" ? "Number of trees" : "Patch size (approx. count)"}</span>
              <input type="number" min={1} max={500} value={count} onChange={(event) => setCount(Number(event.target.value))} />
            </label>
          </div>
          {kind === "native_planting" ? (
            <label className="field">
              <span className="field-label">Planting date <span className="optional">Optional</span></span>
              <input type="date" value={plantedOn} max={new Date().toISOString().slice(0, 10)} onChange={(event) => setPlantedOn(event.target.value)} />
            </label>
          ) : null}
          <label className="field">
            <span className="field-label">Location description</span>
            <input type="text" value={locationLabel} onChange={(event) => setLocationLabel(event.target.value)} maxLength={180} placeholder="e.g. Willow Creek Park · east meadow" required />
            <span className="field-hint">A place name or landmark. Do not record a private yard without permission.</span>
          </label>
          <div className="field">
            <span className="field-label">Place the record on the map</span>
            <LocationPicker
              lat={lat}
              lng={lng}
              onChange={(nextLat, nextLng) => { setLat(nextLat); setLng(nextLng); }}
              defaultCenter={[config?.pilotArea.center.lat ?? 44.976, config?.pilotArea.center.lng ?? -93.292]}
            />
          </div>
          <PhotoCapture
            label={kind === "native_planting" ? "Planting photograph" : "Invasive patch photograph"}
            hint="A wider shot showing the patch or planting row is most useful for coordinator review."
            photoUrl={photoUrl}
            onUploaded={(photo) => setPhotoUrl(photo.url)}
            onClear={() => setPhotoUrl(null)}
          />
          <label className="field">
            <span className="field-label">Notes <span className="optional">Optional</span></span>
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} maxLength={2000} placeholder="What should the coordinator know about this site?" />
          </label>
        </form>
      )}
    </Modal>
  );
}

function GrowthModal({
  open,
  sites,
  initialSiteId,
  onClose,
  onSaved,
}: {
  open: boolean;
  sites: RestorationSite[];
  initialSiteId: number | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const { showToast } = useToast();
  const [siteId, setSiteId] = useState<number | "">(initialSiteId || sites[0]?.id || "");
  const [heightCm, setHeightCm] = useState("");
  const [health, setHealth] = useState("good");
  const [notes, setNotes] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<GrowthResponse | null>(null);
  const firstSiteId = sites[0]?.id;

  useEffect(() => {
    if (open) {
      setSiteId(initialSiteId || firstSiteId || "");
      setResult(null);
      setFormError(null);
      setHeightCm("");
      setNotes("");
      setPhotoUrl(null);
    }
  }, [open, initialSiteId, firstSiteId]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!siteId) {
      setFormError("Choose a native planting site.");
      return;
    }
    if (!heightCm && !notes.trim() && !photoUrl) {
      setFormError("Add a height, a note, or a photo so the check is useful.");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const response = await api.post<GrowthResponse>(`/api/restoration/sites/${siteId}/observations`, {
        heightCm: heightCm ? Number(heightCm) : undefined,
        health,
        notes,
        photoUrl,
      });
      setResult(response);
      showToast({
        title: "Growth check saved",
        message: response.pointsAwarded ? `+${response.pointsAwarded} points for a measured check.` : "The site record has a new health check.",
        tone: "success",
      });
      await onSaved();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Native planting"
      title={result ? "Growth check saved" : "Add a growth check"}
      description={result ? "The measurement is now part of the site's history." : "Height, health, and a note turn a planting into a record that can be followed over years."}
      size="md"
      footer={
        result ? (
          <button type="button" className="btn btn-primary" onClick={onClose}>Close</button>
        ) : (
          <>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>Cancel</button>
            <button type="submit" form="growth-form" className="btn btn-primary" disabled={submitting}>
              {submitting ? <><Spinner size={16} /> Saving…</> : "Save growth check"}
            </button>
          </>
        )
      }
    >
      {result ? (
        <div className="restoration-saved">
          <span className="scan-success-badge observation"><Ruler size={32} /></span>
          <h3>Measured and recorded</h3>
          <p>{result.pointsAwarded ? `+${result.pointsAwarded} points were added for this measured check.` : "This site already earned a growth-check reward today, but the record was still updated."}</p>
          <p className="modal-honesty"><ShieldCheck size={14} /> Growth checks are part of the restoration record and visible to site coordinators.</p>
        </div>
      ) : (
        <form id="growth-form" className="modal-form" onSubmit={(event) => void submit(event)}>
          {formError ? <div className="form-error" role="alert">{formError}</div> : null}
          {sites.length ? (
            <label className="field">
              <span className="field-label">Native planting site</span>
              <select value={siteId} onChange={(event) => setSiteId(Number(event.target.value))} required>
                {sites.map((site) => <option key={site.id} value={site.id}>{site.siteCode} · {site.locationLabel}</option>)}
              </select>
            </label>
          ) : (
            <p className="field-hint">No native planting sites are available yet. Log a planting first.</p>
          )}
          <div className="form-grid two">
            <label className="field">
              <span className="field-label">Height (cm) <span className="optional">Optional</span></span>
              <input type="number" min={0} max={5000} value={heightCm} onChange={(event) => setHeightCm(event.target.value)} placeholder="e.g. 86" />
            </label>
            <label className="field">
              <span className="field-label">Health</span>
              <select value={health} onChange={(event) => setHealth(event.target.value)}>
                <option value="excellent">Excellent</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="poor">Poor</option>
                <option value="browsed">Browse damage</option>
              </select>
            </label>
          </div>
          <label className="field">
            <span className="field-label">Field notes <span className="optional">Optional</span></span>
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} maxLength={1200} placeholder="New leader growth, browse damage, mulch condition, watering…" />
          </label>
          <PhotoCapture
            label="Growth photograph"
            hint="A photo of the whole sapling or a leader-growth close-up helps compare seasons."
            photoUrl={photoUrl}
            onUploaded={(photo) => setPhotoUrl(photo.url)}
            onClear={() => setPhotoUrl(null)}
            allowDemo={false}
          />
        </form>
      )}
    </Modal>
  );
}
