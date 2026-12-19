import { useEffect, useMemo, useState, memo } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  CircleMarker,
  Tooltip,
  Popup,
  Polyline,
  Circle,
  useMap,
} from "react-leaflet";
import { divIcon } from "leaflet";
import { LocateFixed, Minus, Plus, Layers } from "lucide-react";
import type { Dashboard, GroundResult } from "../../../packages/shared/index";
import { age, num, shortTime, pollutionTone } from "../lib/api";
import "leaflet/dist/leaflet.css";
function Controls({
  g,
  coverage,
  setCoverage,
}: {
  g: GroundResult;
  coverage: boolean;
  setCoverage: (v: boolean) => void;
}) {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    map.panTo([g.latitude, g.longitude], {
      animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      duration: 0.35,
    });
  }, [g.latitude, g.longitude, map]);
  return (
    <div className="map-controls">
      <button onClick={() => map.zoomIn()} aria-label="Zoom in">
        <Plus size={17} />
      </button>
      <button onClick={() => map.zoomOut()} aria-label="Zoom out">
        <Minus size={17} />
      </button>
      <span />
      <button
        aria-label="Recenter map"
        onClick={() => map.setView([g.latitude, g.longitude], 13)}
      >
        <LocateFixed size={17} />
      </button>
      <button
        className={coverage ? "active" : ""}
        aria-label="Show station search radius"
        aria-pressed={coverage}
        onClick={() => setCoverage(!coverage)}
      >
        <Layers size={17} />
      </button>
    </div>
  );
}
export default memo(function EnvironmentalMap({
  d,
  g,
  onSelect,
  stationHighlight = null,
}: {
  d: Dashboard;
  g: GroundResult;
  onSelect: (id: string) => void;
  stationHighlight?: string | null;
}) {
  const [failed, setFailed] = useState(false),
    [coverage, setCoverage] = useState(false);
  const icons = useMemo(
    () =>
      new Map(
        d.results.map((r) => [
          r.groundId,
          divIcon({
            className: "ground-marker-root",
            html: `<div class="ground-marker ${r.groundId === g.groundId ? "selected" : ""} ${pollutionTone(r.estimate.value)}"><span>${num(r.estimate.value)}<small>µg/m³</small></span><i></i></div>`,
            iconSize: [72, 53],
            iconAnchor: [36, 53],
          }),
        ]),
      ),
    [d.results, g.groundId],
  );
  return (
    <div className="environment-map">
      <MapContainer
        center={[28.596, 77.045]}
        zoom={13}
        zoomControl={false}
        scrollWheelZoom={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{ tileerror: () => setFailed(true) }}
        />
        {coverage && (
          <Circle
            center={[g.latitude, g.longitude]}
            radius={10000}
            pathOptions={{
              color: "#167d70",
              weight: 1,
              dashArray: "4 8",
              fillOpacity: 0.025,
            }}
          />
        )}
        {g.estimate.contributions.map((c) => {
          const s = d.stations.find((s) => s.stationId === c.stationId);
          return s ? (
            <Polyline
              key={c.stationId}
              positions={[
                [g.latitude, g.longitude],
                [s.latitude, s.longitude],
              ]}
              pathOptions={{
                color: stationHighlight === c.stationId ? "#172b28" : "#167d70",
                weight: stationHighlight === c.stationId ? 3 : 1.5,
                opacity:
                  stationHighlight && stationHighlight !== c.stationId
                    ? 0.25
                    : 0.6,
                dashArray: "4 7",
              }}
            >
              <Tooltip>
                {Math.round(c.weight * 100)}% contribution ·{" "}
                {c.distanceKm.toFixed(1)} km
              </Tooltip>
            </Polyline>
          ) : null;
        })}
        {d.stations.map((s) => {
          const observation = d.observations.find(
            (o) => o.stationId === s.stationId && o.pollutant === "pm25",
          );
          const contribution = g.estimate.contributions.find(
            (c) => c.stationId === s.stationId,
          );
          const stale =
            observation &&
            (Date.parse(d.now) - Date.parse(observation.measuredAt)) / 3600000 >
              2;
          return (
            <CircleMarker
              key={s.stationId}
              center={[s.latitude, s.longitude]}
              radius={stationHighlight === s.stationId ? 9 : 5}
              pathOptions={{
                color: "#fff",
                weight: 2,
                fillColor: stale ? "#a67a3c" : "#6b7c76",
                fillOpacity: contribution ? 1 : 0.45,
              }}
            >
              <Tooltip>
                {s.name} ·{" "}
                {observation
                  ? `${num(observation.concentration)} µg/m³ measured`
                  : "No PM2.5 reading"}
              </Tooltip>
              <Popup>
                <b>{s.name}</b>
                <p>Direct station observation · {s.source}</p>
                {observation ? (
                  <p>
                    {num(observation.concentration)} µg/m³ PM2.5
                    <br />
                    Measured {shortTime(observation.measuredAt)} IST
                    <br />
                    {age(
                      (Date.parse(d.now) - Date.parse(observation.measuredAt)) /
                        3600000,
                    )}{" "}
                    old
                  </p>
                ) : (
                  <p>No compatible PM2.5 observation.</p>
                )}
              </Popup>
            </CircleMarker>
          );
        })}
        {d.results.map((r) => (
          <Marker
            key={r.groundId}
            position={[r.latitude, r.longitude]}
            icon={icons.get(r.groundId)!}
            title={`Select ${r.name}`}
            eventHandlers={{ click: () => onSelect(r.groundId) }}
          >
            <Tooltip direction="top" offset={[0, -52]}>
              {r.name} · interpolated estimate · {r.estimate.quality}/100
              evidence
            </Tooltip>
          </Marker>
        ))}
        <Controls g={g} coverage={coverage} setCoverage={setCoverage} />
      </MapContainer>
      <div className="map-caption">
        <span className="map-coordinates">28.6091° N &nbsp; 77.0373° E</span>
        <span>DWARKA · DELHI NCR</span>
      </div>
      <div className="map-key">
        <span>
          <i className="key-ground" />
          Ground estimate
        </span>
        <span>
          <i className="key-station" />
          Station observation
        </span>
        <span className="connection-key">- - Station contribution</span>
      </div>
      {coverage && (
        <div className="radius-note">
          10 km station search radius · not a pollution heatmap
        </div>
      )}
      {failed && (
        <div className="tile-error">
          Map tiles unavailable. Ground selection and evidence remain available.
        </div>
      )}
    </div>
  );
});
