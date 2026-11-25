import * as L from "leaflet";
import { Crosshair, LocateFixed, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createIllustratedLayer } from "../lib/basemap";
import { useToast } from "../context/ToastContext";

interface LocationPickerProps {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number, meta?: { source: "map" | "device" | "default"; accuracy?: number }) => void;
  defaultCenter?: [number, number];
  height?: number;
  compact?: boolean;
}

const markerIcon = L.divIcon({
  className: "ag-location-icon",
  html: `<div class="location-pin-marker"><svg width="38" height="46" viewBox="0 0 38 46" fill="none" aria-hidden="true"><path d="M19 44c8-8.2 14-15.8 14-24A14 14 0 1 0 5 20c0 8.2 6 15.8 14 24Z" fill="#1f4d33" stroke="#fffdf7" stroke-width="2.5"/><circle cx="19" cy="20" r="6" fill="#dbe8b5"/></svg></div>`,
  iconSize: [38, 46],
  iconAnchor: [19, 44],
});

export default function LocationPicker({
  lat,
  lng,
  onChange,
  defaultCenter = [44.976, -93.292],
  height = 300,
  compact = false,
}: LocationPickerProps) {
  const { showToast } = useToast();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const [source, setSource] = useState<"map" | "device" | "default">("default");
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  onChangeRef.current = onChange;

  const placeMarker = (nextLat: number, nextLng: number, moveMap = false) => {
    const map = mapRef.current;
    if (!map) return;
    if (!markerRef.current) {
      const marker = L.marker([nextLat, nextLng], {
        icon: markerIcon,
        draggable: true,
        autoPan: true,
        keyboard: true,
        title: "Tree location — drag to adjust",
      }).addTo(map);
      marker.on("dragend", () => {
        const position = marker.getLatLng();
        setSource("map");
        onChangeRef.current(position.lat, position.lng, { source: "map" });
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([nextLat, nextLng]);
    }
    if (moveMap) map.setView([nextLat, nextLng], Math.max(map.getZoom(), 15));
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 15,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
    });
    createIllustratedLayer().addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    mapRef.current = map;
    placeMarker(lat, lng);
    map.on("click", (event: L.LeafletMouseEvent) => {
      const nextLat = Number(event.latlng.lat.toFixed(6));
      const nextLng = Number(event.latlng.lng.toFixed(6));
      placeMarker(nextLat, nextLng);
      setSource("map");
      setAccuracy(null);
      onChangeRef.current(nextLat, nextLng, { source: "map" });
    });
    const resize = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    resize.observe(containerRef.current);
    return () => {
      resize.disconnect();
      markerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    const current = markerRef.current.getLatLng();
    if (Math.abs(current.lat - lat) > 0.000001 || Math.abs(current.lng - lng) > 0.000001) {
      markerRef.current.setLatLng([lat, lng]);
    }
  }, [lat, lng]);

  const locate = () => {
    if (!navigator.geolocation) {
      showToast({
        title: "Location is not available",
        message: "This browser cannot share a location. Move the pin by tapping the map instead.",
        tone: "error",
      });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLat = Number(position.coords.latitude.toFixed(6));
        const nextLng = Number(position.coords.longitude.toFixed(6));
        placeMarker(nextLat, nextLng, true);
        setSource("device");
        setAccuracy(position.coords.accuracy);
        onChangeRef.current(nextLat, nextLng, {
          source: "device",
          accuracy: position.coords.accuracy,
        });
        setLocating(false);
        showToast({
          title: "Location added",
          message: "Adjust the pin if it does not sit exactly on the tree.",
          tone: "info",
        });
      },
      (error) => {
        setLocating(false);
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Location permission was declined. You can still place the pin manually on the map."
            : "Your device could not provide a location. Place the pin manually on the map.";
        showToast({ title: "Could not get your location", message, tone: "error" });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    );
  };

  const reset = () => {
    const [nextLat, nextLng] = defaultCenter;
    placeMarker(nextLat, nextLng, true);
    setSource("default");
    setAccuracy(null);
    onChange(nextLat, nextLng, { source: "default" });
  };

  return (
    <div className={`location-picker ${compact ? "location-picker-compact" : ""}`}>
      <div className="location-picker-map-wrap">
        <div ref={containerRef} className="location-picker-map" style={{ height }} role="application" aria-label="Location picker map" />
        <div className="location-picker-actions">
          <button type="button" className="map-action-button" onClick={locate} disabled={locating}>
            <LocateFixed size={16} className={locating ? "spin" : ""} />
            {locating ? "Finding you…" : "Use my location"}
          </button>
          <button type="button" className="map-action-button icon-only" onClick={reset} aria-label="Reset to pilot map centre" title="Reset to pilot map centre">
            <RotateCcw size={16} />
          </button>
        </div>
      </div>
      <div className="location-picker-foot">
        <span className="location-coordinate">
          <Crosshair size={14} />
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </span>
        <span className="location-source">
          {source === "device"
            ? `Device location${accuracy ? ` · ±${Math.round(accuracy)} m` : ""}`
            : source === "map"
              ? "Pin moved manually"
              : "Pilot map centre — move the pin"}
        </span>
      </div>
      <p className="field-hint">
        Tap the map or drag the pin to place the tree. If you use your location, your browser will ask for permission.
      </p>
    </div>
  );
}
