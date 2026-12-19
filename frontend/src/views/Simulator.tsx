import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, FlaskConical, RotateCcw } from "lucide-react";
import {
  type Dashboard,
  type GroundResult,
  type Plan,
} from "../../../packages/shared/index";
import { estimate } from "../../../backend/engines/geo";
import { planWindows } from "../../../backend/engines/planner";
import { request, num, defaults, shortTime } from "../lib/api";
import { EvidenceInspector } from "../components/EvidenceInspector";
import { Label, Numeric } from "../components/primitives";
const presets = [
  {
    name: "Fresh & nearby",
    age: 0.2,
    distance: 0.4,
    concentration: 70,
    completeness: 100,
    agreement: 95,
    forecast: 0,
  },
  {
    name: "Stale, misleading low",
    age: 5,
    distance: 9,
    concentration: 30,
    completeness: 50,
    agreement: 80,
    forecast: 0,
  },
  {
    name: "Conflicting stations",
    age: 0.3,
    distance: 1,
    concentration: 80,
    completeness: 100,
    agreement: 10,
    forecast: 0,
  },
  {
    name: "Insufficient evidence",
    age: 9,
    distance: 14,
    concentration: 35,
    completeness: 0,
    agreement: 50,
    forecast: 0,
  },
  {
    name: "Worsening forecast",
    age: 0.2,
    distance: 0.4,
    concentration: 70,
    completeness: 100,
    agreement: 95,
    forecast: 100,
  },
];
type Simulation = {
  simulated: boolean;
  station: { latitude: number; longitude: number };
  before: { estimate: GroundResult["estimate"]; plan: Plan };
  after: { estimate: GroundResult["estimate"]; plan: Plan };
};
export default function Simulator({
  d,
  groundId,
}: {
  d: Dashboard;
  groundId: string;
}) {
  const [values, setValues] = useState(presets[0]),
    [stationId, setStationId] = useState(d.stations[0]?.stationId ?? "");
  const query = useQuery({
    queryKey: [
      "simulation",
      d.updatedAt,
      groundId,
      stationId,
      values.age,
      values.distance,
      values.concentration,
    ],
    queryFn: () =>
      request<Simulation>("simulate", {
        groundId,
        stationId,
        ageHours: values.age,
        distanceKm: values.distance,
        concentration: values.concentration,
      }),
    enabled: !!stationId,
    placeholderData: (previous) => previous,
  });
  const scenario = useMemo(() => {
    if (!query.data) return null;
    const stationOrder = [
        stationId,
        ...d.stations
          .filter((s) => s.stationId !== stationId)
          .map((s) => s.stationId),
      ],
      count = Math.round((stationOrder.length * values.completeness) / 100);
    const observations = d.observations
      .filter((o) => stationOrder.indexOf(o.stationId) < count)
      .map((o) => {
        const i = stationOrder.indexOf(o.stationId),
          spread = (1 - values.agreement / 100) * 1.8,
          concentration =
            values.concentration *
            (i === 0 ? 1 : Math.max(0.1, 1 + (i % 2 ? 1 : -1) * spread));
        return {
          ...o,
          ...(o.stationId === stationId
            ? {
                latitude: query.data!.station.latitude,
                longitude: query.data!.station.longitude,
                measuredAt: new Date(
                  Date.parse(d.now) - values.age * 3600000,
                ).toISOString(),
              }
            : {}),
          concentration: concentration * (o.pollutant === "pm10" ? 1.7 : 1),
        };
      });
    const forecasts = d.forecasts.map((f) => ({
      ...f,
      pm25: Math.max(0, f.pm25 + values.forecast),
      pm10: Math.max(0, f.pm10 + values.forecast * 1.7),
    }));
    const modified = {
      ...d,
      observations,
      forecasts,
      results: d.grounds.map((g) => ({
        ...g,
        estimate: estimate(g, observations, new Date(d.now)),
        pm10: estimate(g, observations, new Date(d.now), "pm10"),
        forecast: forecasts.filter((f) => f.locationId === g.groundId),
      })),
    };
    return {
      d: modified,
      ground: modified.results.find((g) => g.groundId === groundId)!,
      plan: planWindows(modified, { ...defaults(d), maxTravelKm: 10 }),
    };
  }, [d, groundId, query.data, stationId, values]);
  function change(key: keyof typeof values, value: number) {
    setValues((v) => ({ ...v, [key]: value, name: "Custom scenario" }));
  }
  return (
    <section className="simulator">
      <div className="simulation-top">
        <span className="simulation-label">
          <FlaskConical size={14} />
          SIMULATED SCENARIO · NO LIVE DATA CHANGES
        </span>
        <button onClick={() => setValues(presets[0])}>
          <RotateCcw size={13} />
          Reset
        </button>
      </div>
      <div
        className="scenario-presets"
        role="group"
        aria-label="Simulation presets"
      >
        {presets.map((p) => (
          <button
            key={p.name}
            className={values.name === p.name ? "active" : ""}
            onClick={() => setValues(p)}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className="simulation-workspace">
        <div className="simulation-inputs">
          <label className="field">
            <span>Station to simulate</span>
            <select
              aria-label="Simulated station"
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
            >
              {d.stations.map((s) => (
                <option value={s.stationId} key={s.stationId}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          {[
            {
              key: "distance" as const,
              label: "Station distance",
              aria: "Simulated station distance",
              max: 20,
              step: 0.1,
              value: `${values.distance.toFixed(1)} km`,
            },
            {
              key: "age" as const,
              label: "Measurement age",
              aria: "Simulated observation age",
              max: 12,
              step: 0.1,
              value: `${values.age.toFixed(1)} hours`,
            },
            {
              key: "concentration" as const,
              label: "PM2.5 concentration",
              aria: "Simulated station pollution",
              max: 500,
              step: 1,
              value: `${values.concentration} µg/m³`,
            },
            {
              key: "completeness" as const,
              label: "Station coverage",
              aria: "Simulated data completeness",
              max: 100,
              step: 25,
              value: `${values.completeness}%`,
            },
            {
              key: "agreement" as const,
              label: "Station agreement",
              aria: "Simulated station agreement",
              max: 100,
              step: 1,
              value: `${values.agreement}%`,
            },
          ].map((c) => (
            <label className="range-control" key={c.key}>
              <span>
                {c.label}
                <b>{c.value}</b>
              </span>
              <input
                type="range"
                aria-label={c.aria}
                min="0"
                max={c.max}
                step={c.step}
                value={values[c.key]}
                onChange={(e) => change(c.key, +e.target.value)}
              />
            </label>
          ))}
          <label className="range-control">
            <span>
              Modeled forecast shift
              <b>
                {values.forecast > 0 ? "+" : ""}
                {values.forecast} µg/m³
              </b>
            </span>
            <input
              aria-label="Simulated forecast shift"
              type="range"
              min="-50"
              max="150"
              step="5"
              value={values.forecast}
              onChange={(e) => change("forecast", +e.target.value)}
            />
          </label>
        </div>
        <div className="simulation-output" aria-live="polite">
          <div className="simulation-output-heading">
            <Label>THE DECISION CHANGES WITH THE EVIDENCE</Label>
            <span>{query.isFetching ? "Recalculating…" : values.name}</span>
          </div>
          {query.isError ? (
            <p role="alert">Simulation unavailable: {query.error.message}</p>
          ) : scenario && query.data ? (
            <>
              <div className="simulation-deltas">
                <div>
                  <span>Local PM2.5:</span>
                  <strong>
                    {num(query.data.before.estimate.value)}
                    <ArrowRight size={17} />
                    <Numeric value={num(scenario.ground.estimate.value)} />
                  </strong>
                  <small>µg/m³ · interpolated estimate</small>
                </div>
                <div>
                  <span>Evidence quality</span>
                  <strong>
                    {query.data.before.estimate.quality}
                    <ArrowRight size={17} />
                    <Numeric value={scenario.ground.estimate.quality} />
                  </strong>
                  <small>heuristic score / 100</small>
                </div>
              </div>
              <div className="simulation-rank">
                <span>RECOMPUTED PRACTICE WINDOWS · TOMORROW</span>
                {scenario.plan.windows.length ? (
                  scenario.plan.windows.map((w, i) => (
                    <div key={i}>
                      <span className="rank-index">0{i + 1}</span>
                      <div>
                        <b>{w.groundName}</b>
                        <small>
                          {shortTime(w.start)}–{shortTime(w.end)} IST ·{" "}
                          {num(w.mean)} µg/m³ modeled
                        </small>
                      </div>
                      <span>
                        {w.quality}
                        <small>/100</small>
                      </span>
                    </div>
                  ))
                ) : (
                  <p>
                    No eligible outdoor window. Evidence or pollution screening
                    rejected this scenario.
                  </p>
                )}
              </div>
              <details className="simulation-detail">
                <summary>Inspect simulated station contributions</summary>
                <EvidenceInspector d={scenario.d} g={scenario.ground} />
              </details>
              <div className="simulation-ground-row">
                {scenario.d.results.map((g) => (
                  <span key={g.groundId}>
                    <b>{g.name}</b>
                    {num(g.estimate.value)} µg/m³ · {g.estimate.quality}/100
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="skeleton-block" />
          )}
          <p className="method-note">
            Production spatial, reliability and scheduling functions run on a
            copy of the evidence. Coverage changes station availability;
            agreement changes dispersion. Forecast changes are explicit
            simulations, not predictions.
          </p>
        </div>
      </div>
    </section>
  );
}
