import { lazy, Suspense, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  Wind,
  Clock,
  MapPin,
  Info,
} from "lucide-react";
import {
  istDate,
  istHour,
  type Dashboard,
  type GroundResult,
  type Plan,
  type PlannerInput,
} from "../../../packages/shared/index";
import { Button } from "../components/ui/button";
import { Timeline } from "../components/Timeline";
import { EvidenceInspector } from "../components/EvidenceInspector";
import { Numeric, Label } from "../components/primitives";
import { request, num, time, dateLabel, pollutionTone } from "../lib/api";
const EnvironmentalMap = lazy(() => import("../components/EnvironmentalMap"));
export function Overview({
  d,
  g,
  onSelect,
  onNavigate,
  expanded = false,
}: {
  d: Dashboard;
  g: GroundResult;
  onSelect: (id: string) => void;
  onNavigate: (page: string) => void;
  expanded?: boolean;
}) {
  const [station, setStation] = useState<string | null>(null),
    [inspector, setInspector] = useState(expanded),
    [duration, setDuration] = useState(2),
    [activity, setActivity] =
      useState<PlannerInput["activity"]>("Cricket practice");
  useEffect(() => setInspector(expanded), [expanded]);
  const today = istDate(d.now),
    date =
      istHour(d.now) >= 13
        ? istDate(new Date(Date.parse(d.now) + 86400000))
        : today;
  const plan = useQuery({
    queryKey: ["outlook", d.updatedAt, date, duration, activity],
    queryFn: () =>
      request<Plan>("plan", {
        groundIds: d.grounds.map((g) => g.groundId),
        date,
        earliest: 9,
        latest: 17,
        duration,
        maxTravelKm: 5,
        activity,
        preference: "balanced",
      }),
    staleTime: 60000,
  });
  const best = plan.data?.windows[0];
  const timelineGround =
    d.results.find((r) => r.groundId === best?.groundId) ?? g;
  const weather = g.forecast.find((f) => f.forecastTime >= d.now);
  return (
    <>
      <div className="workspace-heading">
        <div>
          <Label>DELHI NCR / OUTDOOR OUTLOOK</Label>
          <h1>
            {expanded
              ? "Every estimate has a source."
              : "A better time to be outside."}
          </h1>
          <p>
            {expanded
              ? "Select a ground. Trace the observations behind it."
              : "Local air evidence, a place to play, and a window to make it happen."}
          </p>
        </div>
        <div className="heading-meta">
          <span>{dateLabel(d.now)}</span>
          <small>Asia/Kolkata · IST</small>
        </div>
      </div>
      <div className={`map-workspace ${expanded ? "expanded" : ""}`}>
        <div className="map-stage">
          <Suspense fallback={<div className="map-skeleton" />}>
            <EnvironmentalMap
              d={d}
              g={g}
              onSelect={onSelect}
              stationHighlight={station}
            />
          </Suspense>
          <div className="map-location-control">
            <span className="location-icon">
              <MapPin size={17} />
            </span>
            <div>
              <label htmlFor="ground-location">EXPLORE NEAR CAMPUS</label>
              <select
                id="ground-location"
                aria-label="Selected ground"
                value={g.groundId}
                onChange={(e) => onSelect(e.target.value)}
              >
                {d.grounds.map((g) => (
                  <option value={g.groundId} key={g.groundId}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="map-network-summary">
            <span className="network-dot" />
            <b>{d.stations.length}</b> monitoring stations <span>·</span>{" "}
            {g.estimate.contributions.length} supporting this estimate
          </div>
          <button
            className="map-inspector-toggle"
            onClick={() => setInspector(!inspector)}
            aria-expanded={inspector}
          >
            <ShieldCheck size={15} />
            {inspector ? "Close evidence inspector" : "Inspect local evidence"}
            <ArrowUpRight size={14} />
          </button>
        </div>
        <aside className={`decision-panel ${inspector ? "show-evidence" : ""}`}>
          <div className="decision-tabs">
            <button
              className={!inspector ? "active" : ""}
              onClick={() => setInspector(false)}
            >
              Your outlook
            </button>
            <button
              className={inspector ? "active" : ""}
              onClick={() => setInspector(true)}
            >
              Evidence <span>{g.estimate.quality}</span>
            </button>
          </div>
          {inspector ? (
            <EvidenceInspector d={d} g={g} onHighlight={setStation} compact />
          ) : (
            <>
              <div className="selected-ground">
                <Label>SELECTED GROUND</Label>
                <h2>{g.name}</h2>
                <p>{g.area}</p>
              </div>
              <div className="decision-measurement">
                <div>
                  <span className="metric-caption">Estimated PM2.5</span>
                  <div
                    className={`large-reading ${pollutionTone(g.estimate.value)}`}
                  >
                    <Numeric value={num(g.estimate.value)} />
                    <span>µg/m³</span>
                  </div>
                  <small>Interpolated, not directly measured</small>
                </div>
                <div className="decision-quality">
                  <ShieldCheck size={17} />
                  <b>
                    {g.estimate.quality}
                    <small>/100</small>
                  </b>
                  <span>{g.estimate.classification} evidence</span>
                </div>
              </div>
              <div className="recommendation-block">
                <div className="recommendation-label">
                  <span className="good-dot" />
                  {best ? "YOUR CLEAR AIR WINDOW" : "PLANNING OUTLOOK"}
                </div>
                {plan.isPending ? (
                  <div className="window-loading">
                    Evaluating continuous windows…
                  </div>
                ) : best ? (
                  <>
                    <div className="recommended-time">
                      {time(best.start).replace(/:00/g, "")} <span>—</span>{" "}
                      {time(best.end).replace(/:00/g, "")}
                    </div>
                    <button
                      className="recommended-ground"
                      onClick={() => onSelect(best.groundId)}
                    >
                      {best.groundName}
                      <ArrowUpRight size={13} />
                    </button>
                    <div className="recommended-date">
                      {date === today ? "Today" : "Tomorrow"} · {duration}-hour{" "}
                      {activity === "Cricket practice"
                        ? "cricket practice"
                        : activity.toLowerCase()}
                    </div>
                    <div className="recommendation-numbers">
                      <span>
                        <b>{num(best.mean)}</b> µg/m³ mean
                      </span>
                      <span>
                        <b>{best.quality}</b>/100 evidence
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <h3>
                      {plan.isError
                        ? "Planner unavailable"
                        : "No supported window"}
                    </h3>
                    <p>
                      {plan.isError
                        ? plan.error.message
                        : "Consider an indoor session or adjust your availability."}
                    </p>
                  </>
                )}
                <Button
                  onClick={() => onNavigate("Activity planner")}
                  aria-label="Plan an activity"
                >
                  <span>
                    {best ? "Review activity plan" : "Plan an activity"}
                  </span>
                  <ArrowRight size={15} />
                </Button>
              </div>
              <div className="decision-footer">
                <Info size={12} />
                <span>
                  A lower-pollution window is not a guarantee of safe exercise.
                </span>
              </div>
            </>
          )}
        </aside>
      </div>
      <div className="horizon-section">
        <div className="horizon-controls">
          <span className="horizon-location">
            {best ? best.groundName : g.name} <ChevronRight size={12} />
            {date === today ? "Today" : "Tomorrow"}
          </span>
          <div>
            <label>
              Activity
              <select
                aria-label="Outlook activity"
                value={activity}
                onChange={(e) =>
                  setActivity(e.target.value as PlannerInput["activity"])
                }
              >
                {["Cricket practice", "Football", "Running", "Walking"].map(
                  (a) => (
                    <option key={a}>{a}</option>
                  ),
                )}
              </select>
            </label>
            <label>
              Duration
              <select
                aria-label="Outlook duration"
                value={duration}
                onChange={(e) => setDuration(+e.target.value)}
              >
                {[1, 2, 3, 4].map((h) => (
                  <option value={h} key={h}>
                    {h} hour{h > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <Timeline
          g={timelineGround}
          date={date}
          now={d.now}
          window={best}
          onPlan={() => onNavigate("Activity planner")}
        />
      </div>
      <div className="outlook-footer">
        <span>
          <Wind size={14} />
          {weather
            ? `${num(weather.temperature)}°C · ${weather.windSpeed} km/h wind`
            : "Weather model unavailable"}
        </span>
        <button onClick={() => onNavigate("Compare grounds")}>
          Compare {d.grounds.length} candidate grounds{" "}
          <ArrowUpRight size={13} />
        </button>
        <span>
          <Clock size={12} />
          Ingested {time(d.updatedAt)}
        </span>
      </div>
    </>
  );
}
