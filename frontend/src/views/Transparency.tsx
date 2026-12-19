import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Check, Minus } from "lucide-react";
import type { Dashboard } from "../../../packages/shared/index";
import { request, dateLabel, shortTime } from "../lib/api";
import { Label, Notice } from "../components/primitives";
export function Transparency({ d }: { d: Dashboard }) {
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => request<{ status: string; assistant: boolean }>("health"),
    staleTime: 60000,
  });
  return (
    <>
      <div className="workspace-heading">
        <div>
          <Label>SYSTEM TRANSPARENCY</Label>
          <h1>Nothing behind the numbers.</h1>
          <p>
            Sources, methods, service availability, and the limits of what we
            know.
          </p>
        </div>
      </div>
      <div className="transparency-overview">
        <div>
          <Label>DATA MODE</Label>
          <h2>
            {d.mode === "demo" ? "Synthetic demo" : "Live environmental data"}
          </h2>
          <p>
            {d.mode === "demo"
              ? "All environmental observations and forecasts are synthetic. The planning logic is real."
              : "Station observations and regional modeled forecasts are kept separate."}
          </p>
        </div>
        <div>
          <Label>LAST INGESTION</Label>
          <h2>
            {shortTime(d.updatedAt)} <small>IST</small>
          </h2>
          <p>{dateLabel(d.updatedAt)}</p>
        </div>
        <div>
          <Label>BACKEND STATUS</Label>
          <h2>
            {health.isError
              ? "Unavailable"
              : health.data?.status === "ok"
                ? "Operational"
                : "Checking…"}
          </h2>
          <p>Process health; upstream availability is separate.</p>
        </div>
      </div>
      <div className="transparency-layout">
        <section>
          <h3>Source & service register</h3>
          {[
            [
              "Observation source",
              d.mode === "demo"
                ? "Synthetic monitoring stations"
                : "OpenAQ v3 hourly observations",
              true,
            ],
            [
              "Forecast source",
              d.mode === "demo"
                ? "Synthetic hourly scenarios"
                : "Open-Meteo / CAMS regional model",
              true,
            ],
            [
              "Weather source",
              d.mode === "demo"
                ? "Synthetic meteorology"
                : "Open-Meteo weather model",
              true,
            ],
            [
              "Station coverage",
              `${d.stations.length} stations · ${d.observations.length} observations`,
              d.observations.length > 0,
            ],
            [
              "Planning service",
              health.data?.assistant
                ? "Configured; model access checked on request"
                : "Not configured",
              !!health.data?.assistant,
            ],
            [
              "Bias correction",
              "Disabled · no independent accuracy validation",
              false,
            ],
            [
              "Cloud deployment",
              "Prepared infrastructure; no deployment claimed",
              false,
            ],
          ].map(([k, v, available]) => (
            <div className="source-register-row" key={String(k)}>
              <span>{k}</span>
              <b>{v}</b>
              {available ? <Check size={13} /> : <Minus size={13} />}
            </div>
          ))}
        </section>
        <section className="methodology">
          <h3>From evidence to a decision</h3>
          {[
            [
              "01",
              "Select comparable evidence",
              "Up to five stations, within 10 km, with compatible hourly measurements no more than six hours old.",
            ],
            [
              "02",
              "Account for distance and age",
              "Spatiotemporal inverse-distance weighting gives closer and fresher observations more influence.",
            ],
            [
              "03",
              "Expose evidence quality",
              "Distance 35%, freshness 35%, coverage 15%, agreement 15%. Single-station agreement is unknown.",
            ],
            [
              "04",
              "Screen, then rank",
              "Reject insufficient evidence, forecast gaps and unsuitable concentrations before optimizing pollution, uncertainty and travel.",
            ],
          ].map(([n, t, p]) => (
            <div className="method-step" key={n}>
              <span>{n}</span>
              <div>
                <b>{t}</b>
                <p>{p}</p>
              </div>
            </div>
          ))}
        </section>
      </div>
      <section className="limitations">
        <Label>KNOWN LIMITATIONS</Label>
        <h2>Better informed isn’t risk-free.</h2>
        <p>
          Quality is a heuristic, not a calibrated probability. Ground estimates
          are interpolated, not direct observations. Regional forecasts may not
          distinguish nearby grounds. Hourly concentrations are not a full
          Indian AQI. Lower pollution does not guarantee safe exercise.
        </p>
        <p>
          Built-in venue coordinates are illustrative. Live travel distances are
          straight-line estimates, not routing. Historical accuracy, forecast
          correction improvements and uncertainty calibration have not been
          demonstrated.
        </p>
        {d.warnings.map((w, i) => (
          <Notice key={i}>{w}</Notice>
        ))}
        <div className="source-links">
          {[
            ["OpenAQ documentation", "https://docs.openaq.org/"],
            [
              "Open-Meteo / CAMS",
              "https://open-meteo.com/en/docs/air-quality-api",
            ],
            [
              "CPCB methodology",
              "https://www.cpcb.gov.in/National-Air-Quality-Index/",
            ],
          ].map(([t, url]) => (
            <a href={url} target="_blank" rel="noreferrer" key={url}>
              {t}
              <ArrowUpRight size={13} />
            </a>
          ))}
        </div>
      </section>
    </>
  );
}
