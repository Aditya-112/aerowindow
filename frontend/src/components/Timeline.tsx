import { useState, useRef, useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Clock, ArrowUpRight } from "lucide-react";
import {
  istDate,
  istHour,
  type GroundResult,
  type WindowResult,
} from "../../../packages/shared/index";
import { num, shortTime, pollutionTone } from "../lib/api";
export function Timeline({
  g,
  date,
  now,
  window,
  compact = false,
  onPlan,
}: {
  g: GroundResult;
  date: string;
  now: string;
  window?: WindowResult;
  compact?: boolean;
  onPlan?: () => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const reduced = useReducedMotion();
  const hours = g.forecast.filter((f) => istDate(f.forecastTime) === date);
  const chosen = hover === null ? null : hours[hover];
  const current = istDate(now) === date ? istHour(now) : null;
  const selectedStart = window ? istHour(window.start) : null;
  const scroll = useRef<HTMLDivElement>(null);
  const focusHour = window ? istHour(window.start) : (current ?? 12);
  useEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const cell = el.scrollWidth / Math.max(hours.length, 1);
    el.scrollTo({
      left: Math.max(0, focusHour * cell - el.clientWidth / 2 + cell),
      behavior: "instant",
    });
  }, [focusHour, g.groundId, date, hours.length]);
  return (
    <section className={`window-timeline ${compact ? "compact" : ""}`}>
      <div className="timeline-heading">
        <div>
          <span className="eyebrow">THE CLEAR AIR WINDOW</span>
          <h3>
            {chosen
              ? `${shortTime(chosen.forecastTime)} · ${num(chosen.pm25)} µg/m³`
              : "See the day. Find your window."}
          </h3>
        </div>
        <div className="timeline-source">
          <i />
          Modeled PM2.5 <span>µg/m³</span>
          {onPlan && (
            <button onClick={onPlan} aria-label="Open activity planner">
              <ArrowUpRight size={16} />
            </button>
          )}
        </div>
      </div>
      {!hours.length ? (
        <div className="timeline-empty">
          No modeled forecast available for this date.
        </div>
      ) : (
        <div className="timeline-scroll" ref={scroll}>
          <div className="timeline-track" onMouseLeave={() => setHover(null)}>
            {hours.map((f, i) => {
              const h = istHour(f.forecastTime),
                inWindow =
                  !!window &&
                  f.forecastTime >= window.start &&
                  f.forecastTime < window.end;
              return (
                <button
                  key={f.forecastTime}
                  className={`hour-cell ${inWindow ? "selected-hour" : ""} ${current === h ? "current-hour" : ""}`}
                  aria-label={`${h}:00 IST, ${Math.round(f.pm25)} micrograms per cubic metre, modeled PM2.5${inWindow ? ", selected activity window" : ""}`}
                  onFocus={() => setHover(i)}
                  onMouseEnter={() => setHover(i)}
                  onClick={() => setHover(i)}
                >
                  <span className="hour-value">{num(f.pm25)}</span>
                  <div className="hour-bar-space">
                    <i
                      className={`hour-bar ${pollutionTone(f.pm25)}`}
                      style={{
                        height: `${Math.max(4, (f.pm25 / Math.max(150, ...hours.map((h) => h.pm25))) * 29)}px`,
                      }}
                    />
                  </div>
                  <span className="hour-label">
                    {h.toString().padStart(2, "0")}
                    {compact ? "" : ":00"}
                  </span>
                  {current === h && <span className="now-marker">NOW</span>}
                  {inWindow && selectedStart === h && (
                    <motion.span
                      className="window-ribbon"
                      layoutId={`ribbon-${g.groundId}-${compact}`}
                      initial={false}
                      animate={{ opacity: 1 }}
                      transition={{ duration: reduced ? 0 : 0.2 }}
                      style={{
                        width: `${((Date.parse(window!.end) - Date.parse(window!.start)) / 3600000) * 100}%`,
                      }}
                    >
                      <Clock size={10} />
                      {shortTime(window!.start)}–{shortTime(window!.end)}
                    </motion.span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="timeline-foot">
        <span>
          <i className="tone-line lower" />
          Lower <i className="tone-line elevated" />
          Elevated <i className="tone-line high" />
          Higher concentrations
        </span>
        <span>
          {window
            ? `${window.quality}/100 evidence at window`
            : "Regional hourly model · no bias correction"}{" "}
          · IST · Lower pollution isn’t a safety guarantee.
        </span>
      </div>
    </section>
  );
}
