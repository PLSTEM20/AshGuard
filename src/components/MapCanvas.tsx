import * as L from "leaflet";
import { Layers3, MapPinned } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createIllustratedLayer } from "../lib/basemap";
import { safeColor, treeFaceSvg } from "../lib/treeFace";
import { cx } from "../lib/format";

export interface MapMarker {
  id: string | number;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  expression?: string;
  color?: string;
  confirmedEab?: boolean;
  kind?: "tree" | "restoration" | "event";
}

interface MapCanvasProps {
  markers: MapMarker[];
  center?: [number, number];
  zoom?: number;
  selectedId?: string | number | null;
  onSelect?: (id: string | number) => void;
  height?: number | string;
  className?: string;
  fitToMarkers?: boolean;
  showLegend?: boolean;
  showBasemapToggle?: boolean;
  serviceArea?: { lat: number; lng: number; radiusKm: number } | null;
  label?: string;
}

const TREE_LEGEND = [
  { label: "Clear", color: "#3f8a5b" },
  { label: "Monitor", color: "#c79a33" },
  { label: "Warning signs", color: "#d8782f" },
  { label: "Professional priority", color: "#bf4534" },
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function specialMarkerSvg(kind: "restoration" | "event"): string {
  if (kind === "event") {
    return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="6" width="16" height="15" rx="3" stroke="currentColor" stroke-width="2"/><path d="M8 3v5M16 3v5M4 11h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21c5-4.2 7-8 7-11a7 7 0 1 0-14 0c0 3 2 6.8 7 11Z" stroke="currentColor" stroke-width="2"/><path d="M12 15V8M12 12c2.2 0 4-1.6 4-3.8-2.2-.3-4 1.2-4 3.8ZM12 14c-2.2 0-4-1.6-4-3.8 2.2-.3 4 1.2 4 3.8Z" fill="currentColor" opacity=".8"/></svg>`;
}

export default function MapCanvas({
  markers,
  center = [44.976, -93.292],
  zoom = 13,
  selectedId = null,
  onSelect,
  height = 480,
  className,
  fitToMarkers = false,
  showLegend = false,
  showBasemapToggle = false,
  serviceArea = null,
  label = "Tree location map",
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const streetLayerRef = useRef<L.TileLayer | null>(null);
  const serviceCircleRef = useRef<L.Circle | null>(null);
  const markerMapRef = useRef<Map<string, L.Marker>>(new Map());
  const didFitRef = useRef(false);
  const onSelectRef = useRef(onSelect);
  const markerDataRef = useRef(markers);
  const [streetTiles, setStreetTiles] = useState(false);

  onSelectRef.current = onSelect;
  markerDataRef.current = markers;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
      worldCopyJump: true,
    });
    createIllustratedLayer().addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;

    const resize = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resize.observe(containerRef.current);
    window.setTimeout(() => map.invalidateSize({ animate: false }), 100);

    return () => {
      resize.disconnect();
      markerMapRef.current.clear();
      streetLayerRef.current = null;
      serviceCircleRef.current = null;
      layerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
    // The map instance is intentionally created once. Marker updates are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    markerMapRef.current.clear();

    for (const item of markers) {
      const color = safeColor(item.color);
      const isSpecial = item.kind === "restoration" || item.kind === "event";
      const selected = item.id === selectedId;
      const html = isSpecial
        ? `<div class="map-kind-marker kind-${item.kind}" style="--marker-color:${color}">${specialMarkerSvg(item.kind as "restoration" | "event")}</div>`
        : `<div class="map-tree-marker ${selected ? "is-selected" : ""}" style="--marker-color:${color}">${treeFaceSvg(item.expression, color, selected ? 50 : 42)}${
            item.confirmedEab
              ? `<span class="map-tree-confirmed" title="EAB confirmed by a professional"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3 5 6v5c0 4.6 2.9 8.3 7 10 4.1-1.7 7-5.4 7-10V6l-7-3Z" fill="#bf4534" stroke="#fff" stroke-width="1.8"/><path d="m9 12 2 2 4-4" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`
              : ""
          }</div>`;
      const icon = L.divIcon({
        className: "ag-map-div-icon",
        html,
        iconSize: isSpecial ? [36, 36] : selected ? [56, 56] : [46, 46],
        iconAnchor: isSpecial ? [18, 18] : selected ? [28, 28] : [23, 23],
      });
      const marker = L.marker([item.lat, item.lng], {
        icon,
        title: item.title,
        riseOnHover: true,
      });
      const tooltip = `<div class="ag-map-tooltip-title">${escapeHtml(item.title)}</div>${
        item.subtitle ? `<div class="ag-map-tooltip-sub">${escapeHtml(item.subtitle)}</div>` : ""
      }`;
      marker.bindTooltip(tooltip, {
        direction: "top",
        offset: [0, isSpecial ? -16 : -24],
        className: "ag-map-tooltip",
      });
      marker.on("click", () => {
        const stillCurrent = markerDataRef.current.find((entry) => entry.id === item.id);
        if (!stillCurrent) return;
        onSelectRef.current?.(item.id);
      });
      marker.addTo(layer);
      markerMapRef.current.set(String(item.id), marker);
    }

    if (!didFitRef.current && fitToMarkers && markers.length > 0) {
      didFitRef.current = true;
      if (markers.length === 1) {
        map.setView([markers[0].lat, markers[0].lng], 15, { animate: false });
      } else {
        const bounds = L.latLngBounds(markers.map((item) => [item.lat, item.lng] as [number, number]));
        map.fitBounds(bounds, { padding: [42, 42], maxZoom: 15, animate: false });
      }
    }
  }, [markers, selectedId, fitToMarkers]);

  useEffect(() => {
    if (selectedId == null) return;
    const marker = markerMapRef.current.get(String(selectedId));
    const map = mapRef.current;
    if (marker && map && !map.getBounds().pad(-0.15).contains(marker.getLatLng())) {
      map.panTo(marker.getLatLng(), { animate: true, duration: 0.35 });
    }
  }, [selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (serviceArea) {
      if (!serviceCircleRef.current) {
        serviceCircleRef.current = L.circle([serviceArea.lat, serviceArea.lng], {
          radius: serviceArea.radiusKm * 1000,
          color: "#2a6442",
          weight: 1.5,
          opacity: 0.7,
          dashArray: "5 7",
          fillColor: "#a7c957",
          fillOpacity: 0.08,
          interactive: false,
        }).addTo(map);
      } else {
        serviceCircleRef.current
          .setLatLng([serviceArea.lat, serviceArea.lng])
          .setRadius(serviceArea.radiusKm * 1000)
          .addTo(map);
      }
      serviceCircleRef.current.bringToBack();
    } else if (serviceCircleRef.current) {
      serviceCircleRef.current.removeFrom(map);
    }
  }, [serviceArea?.lat, serviceArea?.lng, serviceArea?.radiusKm]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (streetTiles) {
      if (!streetLayerRef.current) {
        streetLayerRef.current = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap contributors",
          opacity: 0.82,
        });
      }
      streetLayerRef.current.addTo(map);
      streetLayerRef.current.bringToBack();
    } else if (streetLayerRef.current) {
      streetLayerRef.current.removeFrom(map);
    }
  }, [streetTiles]);

  return (
    <div className={cx("map-canvas-shell", className)}>
      <div
        ref={containerRef}
        className="map-canvas"
        style={{ height }}
        role="application"
        aria-label={label}
      />

      {showBasemapToggle ? (
        <div className="map-basemap-toggle" role="group" aria-label="Map base layer">
          <button
            type="button"
            className={!streetTiles ? "is-active" : ""}
            onClick={() => setStreetTiles(false)}
          >
            <Layers3 size={14} /> Illustrated
          </button>
          <button
            type="button"
            className={streetTiles ? "is-active" : ""}
            onClick={() => setStreetTiles(true)}
          >
            <MapPinned size={14} /> Streets
          </button>
        </div>
      ) : null}

      {streetTiles ? (
        <p className="map-attribution">© OpenStreetMap contributors</p>
      ) : (
        <p className="map-attribution">Illustrated pilot basemap · not survey accurate</p>
      )}

      {showLegend ? (
        <div className="map-legend" aria-label="Map status colours">
          {TREE_LEGEND.map((item) => (
            <span key={item.label}>
              <i style={{ background: item.color }} />
              {item.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
