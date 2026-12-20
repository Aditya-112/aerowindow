import { useState } from "react";
import { ChevronDown, ArrowUpRight, Info } from "lucide-react";
import type { Dashboard, GroundResult } from "../../../packages/shared/index";
import { age, num, shortTime } from "../lib/api";
import { Numeric } from "./primitives";
export function EvidenceInspector({
  d,
  g,
  onHighlight,
  compact = false,
}: {
  d: Dashboard;
  g: GroundResult;
  onHighlight?: (id: string | null) => void;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <section className={`evidence-inspector ${compact ? "compact" : ""}`}>
      <div className="inspector-heading">
        <div>
          <span className="eyebrow">EVIDENCE INSPECTOR</span>
          <h3>Follow the evidence</h3>
        </div>
        <div className="quality-number">
          <Numeric value={g.estimate.quality} />
          <small>/100</small>
        </div>
      </div>
      <div className="quality-summary">
        <span>
          <i
            className={g.estimate.quality >= 75 ? "good-dot" : "moderate-dot"}
          />
          {g.estimate.classification} evidence quality
        </span>
        <span>{g.estimate.contributions.length} stations</span>
      </div>
      <p>
        Heuristic evidence score, not a probability.{" "}
        {g.sourceUrl?.startsWith("https://") && g.verifiedAt ? (
          <a href={g.sourceUrl} rel="noreferrer" target="_blank">
            Venue source · checked {g.verifiedAt.slice(0, 10)}
          </a>
        ) : (
          "Venue coordinates unverified."
        )}
      </p>
      <div className="quality-factors">
        {Object.entries(g.estimate.breakdown).map(([key, v]) => (
          <div key={key}>
            <span>{key}</span>
            <div className="factor-track">
              <i style={{ width: `${(v ?? 0) * 100}%` }} />
            </div>
            <b>{v === null ? "Unknown" : `${Math.round(v * 100)}%`}</b>
          </div>
        ))}
      </div>
      <div className="station-list">
        {g.estimate.contributions.length ? (
          g.estimate.contributions.map((c) => {
            const index = d.stationIndices?.[c.stationId];
            const name =
              d.stations.find((s) => s.stationId === c.stationId)?.name ??
              c.stationId;
            return (
              <div
                className="station-evidence"
                key={c.stationId}
                onMouseEnter={() => onHighlight?.(c.stationId)}
                onMouseLeave={() => onHighlight?.(null)}
              >
                <button
                  onFocus={() => onHighlight?.(c.stationId)}
                  onBlur={() => onHighlight?.(null)}
                  aria-expanded={expanded === c.stationId}
                  onClick={() =>
                    setExpanded(expanded === c.stationId ? null : c.stationId)
                  }
                >
                  <span className="station-square" />
                  <span className="station-meta">
                    <b>{name}</b>
                    <small>
                      {c.distanceKm.toFixed(1)} km away <span>·</span>{" "}
                      {age(c.ageHours)} old
                    </small>
                  </span>
                  <strong>
                    {c.weight * 100 < 0.1
                      ? "<0.1"
                      : (c.weight * 100).toFixed(1)}
                    <small>%</small>
                  </strong>
                  <ChevronDown size={12} />
                </button>
                <div className="contribution-track">
                  <i style={{ width: `${Math.max(c.weight * 100, 1)}%` }} />
                </div>
                {expanded === c.stationId && (
                  <div className="station-detail">
                    {index && (
                      <span>
                        24 h station AQI estimate (unofficial) ·{" "}
                        {index.overall ??
                          (index.severe.length
                            ? "Severe sub-index outside numeric range"
                            : "Insufficient coverage")}{" "}
                        · {Object.keys(index.indices).join(", ").toUpperCase()}{" "}
                        · through {shortTime(index.end)} IST
                      </span>
                    )}
                    <span>
                      Measured PM2.5 <b>{num(c.concentration)} µg/m³</b>
                    </span>
                    <span>
                      Original measurement <b>{shortTime(c.measuredAt)} IST</b>
                    </span>
                    <span>
                      Contribution <b>{(c.weight * 100).toFixed(2)}%</b>
                    </span>
                    <p>
                      {c.ageHours > 2
                        ? "An older measurement loses influence through temporal decay."
                        : c.distanceKm > 3
                          ? "Distance reduces how strongly this station describes the ground."
                          : "A nearby, recent observation carries more influence."}{" "}
                      Each bar is a normalized share of the estimate.
                    </p>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="no-evidence">
            No compatible hourly observations within 10 km and six hours. No
            local estimate can be supported.
          </div>
        )}
      </div>
      {g.estimate.warnings.length > 0 && (
        <p className="evidence-warning">
          <Info size={12} />
          {g.estimate.warnings.join(" ")}
        </p>
      )}
      <p className="method-note">
        Heuristic quality indicator, not a probability of accuracy.{" "}
        <span title="Distance 35%, freshness 35%, completeness 15%, agreement 15%">
          <ArrowUpRight size={11} />
        </span>
      </p>
    </section>
  );
}
