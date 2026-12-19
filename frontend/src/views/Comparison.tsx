import { useState, lazy, Suspense } from "react";
import { AreaChart, Area, ResponsiveContainer, Tooltip } from "recharts";
import { ArrowUpRight, ShieldCheck, Check, Minus } from "lucide-react";
import {
  istDate,
  istHour,
  type Dashboard,
  type GroundResult,
} from "../../../packages/shared/index";
import { EvidenceInspector } from "../components/EvidenceInspector";
import { Label, Notice, SectionHeading, Empty } from "../components/primitives";
import { num, age, shortTime, pollutionTone } from "../lib/api";
const Simulator = lazy(() => import("./Simulator"));
function Sparkline({ g }: { g: GroundResult }) {
  return (
    <div className="sparkline">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={g.forecast.slice(9, 24)}>
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey="pm25"
            stroke="#167d70"
            strokeWidth={1.7}
            fill="#e8f0e9"
          />
          <Tooltip
            formatter={(v) => [`${v} µg/m³`, "Modeled PM2.5"]}
            labelFormatter={(_, p) =>
              p?.[0]?.payload
                ? `${shortTime(p[0].payload.forecastTime)} IST`
                : ""
            }
            contentStyle={{
              fontSize: 10,
              border: "1px solid #e0e5df",
              borderRadius: 3,
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function Comparison({
  d,
  selected,
  setSelected,
  onGround,
}: {
  d: Dashboard;
  selected: string[];
  setSelected: (ids: string[]) => void;
  onGround: (id: string) => void;
}) {
  const [inspect, setInspect] = useState(d.grounds[0]?.groundId ?? "");
  const g = d.results.find((g) => g.groundId === inspect) ?? d.results[0];
  const story = [g.estimate.contributions[0], g.estimate.contributions.at(-1)];
  return (
    <>
      <div className="workspace-heading">
        <div>
          <Label>THE LOCATION DECISION</Label>
          <h1>A number is only half the story.</h1>
          <p>Compare the air. Then compare the evidence behind it.</p>
        </div>
        <span className="heading-count">
          {selected.length.toString().padStart(2, "0")}{" "}
          <small>GROUNDS SELECTED</small>
        </span>
      </div>
      <div className="comparison-picker">
        <span>Choose grounds to compare</span>
        <div>
          {d.grounds.map((g) => (
            <label key={g.groundId}>
              <input
                type="checkbox"
                checked={selected.includes(g.groundId)}
                onChange={() =>
                  setSelected(
                    selected.includes(g.groundId)
                      ? selected.filter((id) => id !== g.groundId)
                      : [...selected, g.groundId],
                  )
                }
              />
              {g.name}
            </label>
          ))}
        </div>
      </div>
      {!selected.length ? (
        <Empty title="Select at least one ground">
          Choose a location above to start comparing.
        </Empty>
      ) : (
        <div className="comparison-scroll">
          <div
            className="comparison-grid"
            style={{
              gridTemplateColumns: `repeat(${selected.length},minmax(230px,1fr))`,
            }}
          >
            {d.results
              .filter((g) => selected.includes(g.groundId))
              .map((g, i) => {
                const reliable = g.estimate.quality >= 50,
                  nearest = g.estimate.contributions[0];
                return (
                  <article
                    className={`compare-card ${inspect === g.groundId ? "inspected" : ""}`}
                    key={g.groundId}
                  >
                    <div className="ground-index">
                      <span>GROUND {String.fromCharCode(65 + i)}</span>
                      <button
                        onClick={() => onGround(g.groundId)}
                        aria-label={`View ${g.name} on map`}
                      >
                        <ArrowUpRight size={17} />
                      </button>
                    </div>
                    <h2>{g.name}</h2>
                    <p>{g.area}</p>
                    <div
                      className={`comparison-reading ${pollutionTone(g.estimate.value)}`}
                    >
                      {num(g.estimate.value)}
                      <small>µg/m³ estimated PM2.5</small>
                    </div>
                    <div className="comparison-quality">
                      <ShieldCheck size={14} />
                      <b>{g.estimate.quality}</b>
                      <span>/100 evidence</span>
                      <i style={{ width: `${g.estimate.quality}%` }} />
                    </div>
                    <Sparkline g={g} />
                    <dl className="comparison-factors">
                      <div>
                        <dt>Closest supporting station</dt>
                        <dd>
                          {nearest
                            ? `${nearest.distanceKm.toFixed(1)} km`
                            : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt>Observation age</dt>
                        <dd>
                          {nearest ? age(nearest.ageHours) : "Unavailable"}
                        </dd>
                      </div>
                      <div>
                        <dt>Contributing stations</dt>
                        <dd>{g.estimate.contributions.length}</dd>
                      </div>
                      <div>
                        <dt title="Concentration-time proxy for 14:00–16:00 IST">
                          14–16h modeled proxy
                        </dt>
                        <dd>
                          {(() => {
                            const f = g.forecast
                              .filter(
                                (f) =>
                                  istDate(f.forecastTime) === istDate(d.now) &&
                                  istHour(f.forecastTime) >= 14 &&
                                  istHour(f.forecastTime) < 16,
                              )
                              .slice(14, 16);
                            return f.length === 2 &&
                              Date.parse(f[1].forecastTime) -
                                Date.parse(f[0].forecastTime) ===
                                3600000
                              ? `${Math.round(f.reduce((s, v) => s + v.pm25, 0))} µg·h/m³`
                              : "—";
                          })()}
                        </dd>
                      </div>
                    </dl>
                    <p
                      className={`ground-verdict ${reliable ? "eligible" : "unsupported"}`}
                    >
                      {reliable ? <Check size={13} /> : <Minus size={13} />}
                      <span>
                        {reliable
                          ? "Evidence passes the initial gate. Forecast screening still applies."
                          : "Insufficient evidence. Lower readings cannot qualify this ground."}
                      </span>
                    </p>
                    <button
                      className="inspect-button"
                      onClick={() => setInspect(g.groundId)}
                    >
                      Inspect reliability
                      <ArrowUpRight size={13} />
                    </button>
                  </article>
                );
              })}
          </div>
        </div>
      )}
      <div className="comparison-lower">
        <EvidenceInspector d={d} g={g} />
        <div className="evidence-story">
          <Label>THE EVIDENCE ADVANTAGE</Label>
          <h2>
            Lower doesn’t always
            <br />
            mean better.
          </h2>
          <div className="evidence-versus">
            {story.map((c, i) => (
              <div key={i}>
                <span>
                  {d.stations.find((s) => s.stationId === c?.stationId)?.name ??
                    "No supporting observation"}
                </span>
                <b>{num(c?.concentration)}</b>
                <small>µg/m³ · direct observation</small>
                <strong className={i === 1 ? "caution-text" : ""}>
                  {c
                    ? `${c.distanceKm.toFixed(1)} km · ${age(c.ageHours)} old`
                    : "Evidence unavailable"}
                </strong>
                <small>
                  {c
                    ? `${(c.weight * 100).toFixed(1)}% normalized contribution`
                    : "No inferred value"}
                </small>
              </div>
            ))}
          </div>
          <Notice>
            {d.mode === "demo"
              ? "Synthetic comparison: the lower roadside reading receives less weight because its supporting evidence is weaker."
              : "Check the actual contribution bars for this location. Distance and age influence every estimate."}
          </Notice>
          <p>
            Quality weights distance and freshness at 35% each, coverage and
            agreement at 15% each. It is a heuristic, not a calibrated
            confidence interval.
          </p>
        </div>
      </div>
      <SectionHeading
        eyebrow="THE EVIDENCE LAB"
        title="Change the evidence. Watch the decision."
      />
      <Suspense fallback={<div className="skeleton-block" />}>
        <Simulator d={d} groundId={g.groundId} />
      </Suspense>
    </>
  );
}
