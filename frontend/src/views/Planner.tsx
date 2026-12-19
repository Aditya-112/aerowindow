import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  MapPin,
  Activity,
  Footprints,
  Dribbble,
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import {
  istDate,
  istHour,
  type Dashboard,
  type Plan,
  type PlannerInput,
  type WindowResult,
} from "../../../packages/shared/index";
import { Button } from "../components/ui/button";
import { Timeline } from "../components/Timeline";
import { defaults, request, num, shortTime, dateLabel } from "../lib/api";
import { Label, Notice } from "../components/primitives";
const activities = [
  { name: "Cricket practice", icon: Activity },
  { name: "Football", icon: Dribbble },
  { name: "Running", icon: Footprints },
  { name: "Walking", icon: MapPin },
] as const;
export function Planner({
  d,
  selected,
  onGround,
}: {
  d: Dashboard;
  selected: string[];
  onGround: (id: string) => void;
}) {
  const [form, setForm] = useState<PlannerInput>(defaults(d, selected)),
    [submitted, setSubmitted] = useState<PlannerInput | null>(null),
    [windowIndex, setWindowIndex] = useState(0);
  const result = useMutation({
    mutationFn: (input: PlannerInput) => request<Plan>("plan", input),
  });
  const changed =
    !!submitted && JSON.stringify(form) !== JSON.stringify(submitted);
  const current = result.data?.windows[windowIndex] ?? result.data?.windows[0];
  const update = <K extends keyof PlannerInput>(
    key: K,
    value: PlannerInput[K],
  ) => setForm((f) => ({ ...f, [key]: value }));
  const valid =
    form.groundIds.length > 0 && form.latest - form.earliest >= form.duration;
  const preview = (
    d.results.find((g) => form.groundIds.includes(g.groundId))?.forecast ?? []
  ).filter(
    (f) =>
      istDate(f.forecastTime) === form.date &&
      istHour(f.forecastTime) >= form.earliest &&
      istHour(f.forecastTime) < form.latest,
  );
  return (
    <>
      <div className="workspace-heading">
        <div>
          <Label>THE ACTIVITY PLAN</Label>
          <h1>Good practice starts with good timing.</h1>
          <p>Your team’s constraints, matched to a supported outdoor window.</p>
        </div>
        <span className="planner-zone">All times in IST</span>
      </div>
      <div className="planner-layout">
        <form
          className="planner-form"
          onSubmit={(e) => {
            e.preventDefault();
            setSubmitted(structuredClone(form));
            setWindowIndex(0);
            result.mutate(form);
          }}
        >
          <fieldset className="planner-step">
            <legend>
              <span>01</span>Choose your activity
            </legend>
            <div className="activity-options">
              {activities.map((a) => (
                <button
                  type="button"
                  key={a.name}
                  aria-pressed={form.activity === a.name}
                  className={form.activity === a.name ? "selected" : ""}
                  onClick={() => update("activity", a.name)}
                >
                  <a.icon size={17} />
                  <span>{a.name}</span>
                  {form.activity === a.name && <Check size={12} />}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="planner-step">
            <legend>
              <span>02</span>Pick candidate grounds
            </legend>
            <div className="candidate-list">
              {d.grounds.map((g) => (
                <label key={g.groundId}>
                  <input
                    type="checkbox"
                    checked={form.groundIds.includes(g.groundId)}
                    onChange={() =>
                      update(
                        "groundIds",
                        form.groundIds.includes(g.groundId)
                          ? form.groundIds.filter((id) => id !== g.groundId)
                          : [...form.groundIds, g.groundId],
                      )
                    }
                  />
                  <span>
                    {g.name}
                    <small>{g.area}</small>
                  </span>
                  <b>{g.travelKm} km</b>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="planner-step">
            <legend>
              <span>03</span>Set your availability
            </legend>
            <div className="form-row">
              <label className="field">
                <span>Date</span>
                <input
                  aria-label="Date"
                  type="date"
                  min={istDate(d.now)}
                  value={form.date}
                  required
                  onChange={(e) => update("date", e.target.value)}
                />
              </label>
              <label className="field">
                <span>Duration</span>
                <select
                  aria-label="Duration"
                  value={form.duration}
                  onChange={(e) => update("duration", +e.target.value)}
                >
                  {[1, 2, 3, 4].map((h) => (
                    <option key={h} value={h}>
                      {h} hour{h > 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="form-row">
              <label className="field">
                <span>Earliest start</span>
                <select
                  aria-label="Earliest start · IST"
                  value={form.earliest}
                  onChange={(e) => update("earliest", +e.target.value)}
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, "0")}:00
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Latest finish</span>
                <select
                  aria-label="Latest finish · IST"
                  value={form.latest}
                  onChange={(e) => update("latest", +e.target.value)}
                >
                  {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, "0")}:00
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="form-row">
              <label className="field">
                <span>Max travel distance</span>
                <select
                  aria-label="Max travel distance"
                  value={form.maxTravelKm}
                  onChange={(e) => update("maxTravelKm", +e.target.value)}
                >
                  {[0, 1, 3, 5, 10].map((km) => (
                    <option value={km} key={km}>
                      {km} km
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Optimize for</span>
                <select
                  aria-label="Optimize for"
                  value={form.preference}
                  onChange={(e) =>
                    update(
                      "preference",
                      e.target.value as PlannerInput["preference"],
                    )
                  }
                >
                  <option value="balanced">Balanced choice</option>
                  <option value="air">Lower pollution</option>
                  <option value="nearby">Less travel</option>
                </select>
              </label>
            </div>
          </fieldset>
          <Button
            disabled={!valid || result.isPending}
            className="generate-button"
          >
            {result.isPending ? <RefreshCw size={16} /> : null}
            {result.isPending
              ? "Evaluating windows…"
              : "Find my clear air window"}
            <ArrowRight size={16} />
          </Button>
          {!valid && (
            <p className="validation-error">
              Select a ground and ensure the duration fits your availability.
            </p>
          )}
          <p className="form-note">
            Evidence and pollution checks run before ranking.
          </p>
        </form>
        <div className="planner-results">
          {result.isError && (
            <div className="error-state" role="alert">
              {result.error.message}
            </div>
          )}
          {!result.data ? (
            <div className="planner-intro">
              <Label>YOUR NEXT SESSION</Label>
              <div
                className="empty-window-diagram"
                aria-label="Modeled forecast preview for your first selected ground"
              >
                {preview.map((f) => (
                  <i
                    key={f.forecastTime}
                    title={`${shortTime(f.forecastTime)} IST · ${num(f.pm25)} µg/m³`}
                    style={{
                      height: `${(f.pm25 / Math.max(1, ...preview.map((h) => h.pm25))) * 100}%`,
                    }}
                  />
                ))}
                <span>
                  <Clock size={17} />
                  {preview.length
                    ? "Your available forecast horizon"
                    : "No forecast coverage for this date"}
                </span>
              </div>
              <h2>
                A place. A time.
                <br />A reason to choose it.
              </h2>
              <p>
                We’ll compare continuous windows across your selected grounds,
                then explain which options pass the evidence and pollution
                checks.
              </p>
              <div className="planner-principles">
                <span>01 &nbsp; Check evidence</span>
                <ChevronRight size={12} />
                <span>02 &nbsp; Screen conditions</span>
                <ChevronRight size={12} />
                <span>03 &nbsp; Rank windows</span>
              </div>
            </div>
          ) : (
            <>
              {changed && (
                <div className="unsaved-constraints" role="status">
                  Constraints changed. Your previous result is kept below;
                  regenerate to update it.
                </div>
              )}
              {current && submitted ? (
                <>
                  <div className="result-overline">
                    <span>YOUR CLEAR AIR PLAN</span>
                    <span>
                      {dateLabel(current.start)} · {submitted.duration} hours
                    </span>
                  </div>
                  <div className="result-primary">
                    <span className="best-match">BEST MATCH</span>
                    <h2>{current.groundName}</h2>
                    <button
                      className="result-map-link"
                      onClick={() => onGround(current.groundId)}
                    >
                      View on map
                      <ArrowUpRight size={13} />
                    </button>
                    <div className="result-clock">
                      {shortTime(current.start)}
                      <span>—</span>
                      {shortTime(current.end)}
                      <small>IST</small>
                    </div>
                    <div className="result-data">
                      <span>
                        <b>{num(current.mean)}</b> µg/m³ modeled PM2.5
                      </span>
                      <span>
                        <b>{current.quality}</b>/100 evidence
                      </span>
                      <span>{current.travelKm} km from campus</span>
                    </div>
                  </div>
                  <Timeline
                    g={d.results.find((g) => g.groundId === current.groundId)!}
                    now={d.now}
                    date={submitted.date}
                    window={current}
                  />
                  <div className="result-reasons">
                    <Label>WHY THIS WINDOW</Label>
                    {current.reasons.map((r) => (
                      <span key={r}>
                        <Check size={13} />
                        {r}
                      </span>
                    ))}
                  </div>
                  <Exposure w={current} earliest={submitted.earliest} />
                  <div className="alternatives-heading">
                    <Label>OTHER ELIGIBLE OPTIONS</Label>
                    <span>Ranked by pollution, uncertainty and travel</span>
                  </div>
                  <div className="window-alternatives">
                    {result.data.windows.map((w, i) => (
                      <button
                        className={`result-card ${windowIndex === i ? "active" : ""}`}
                        onClick={() => setWindowIndex(i)}
                        key={w.groundId + w.start}
                      >
                        <span className="alternative-index">0{i + 1}</span>
                        <span>
                          <b>{w.groundName}</b>
                          <small>
                            {shortTime(w.start)}–{shortTime(w.end)} IST
                          </small>
                        </span>
                        <span>
                          {num(w.mean)}
                          <small>µg/m³</small>
                        </span>
                        <ArrowUpRight size={15} />
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="no-window-result">
                  <Label>NO ELIGIBLE OUTDOOR WINDOW</Label>
                  <h2>Let’s keep this session indoors.</h2>
                  <p>{result.data.message}</p>
                  <p>
                    Try a shorter session, another day, or a different travel
                    radius.
                  </p>
                </div>
              )}
              <div className="excluded-grounds">
                <Label>WHAT DIDN’T MAKE THE CUT</Label>
                {result.data.excluded.length ? (
                  result.data.excluded.map((e) => (
                    <p key={e.ground}>
                      <b>{e.ground}</b>
                      <span>{e.reason}</span>
                    </p>
                  ))
                ) : (
                  <p>
                    All selected grounds had eligible windows. The three
                    lowest-cost options are shown.
                  </p>
                )}
              </div>
              <Notice>{result.data.policy}</Notice>
            </>
          )}
        </div>
      </div>
    </>
  );
}
function Exposure({ w, earliest }: { w: WindowResult; earliest: number }) {
  return (
    <div className="exposure-comparison">
      <div>
        <Label>RELATIVE EXPOSURE PROXY</Label>
        <p>
          {w.relativeExposureReduction !== null ? (
            <>
              <b>{Math.round(w.relativeExposureReduction)}% lower</b> than
              starting at {earliest}:00 at the same ground.
            </>
          ) : (
            <>
              Modeled concentration × duration:{" "}
              <b>{Math.round(w.exposure)} µg·h/m³</b>.
            </>
          )}
        </p>
        <small>
          Concentration-time comparison, not inhaled dose or medical risk.
        </small>
      </div>
      {w.baselineExposure !== null && w.baselineExposure > 0 && (
        <div className="exposure-bars">
          <span>
            Original
            <i style={{ width: "100%" }} />
            <b>{Math.round(w.baselineExposure)}</b>
          </span>
          <span>
            This window
            <i
              style={{
                width: `${Math.min(100, (w.exposure / w.baselineExposure) * 100)}%`,
              }}
            />
            <b>{Math.round(w.exposure)}</b>
          </span>
        </div>
      )}
    </div>
  );
}
