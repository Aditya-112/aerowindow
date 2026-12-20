import { readFile } from "node:fs/promises";
import { z } from "zod";
import { observationSchema } from "../packages/shared/index";
import { estimate, haversine } from "../backend/engines/geo";
const file = process.argv[2];
if (!file)
  throw new Error(
    "Usage: npm run validate:history -- observations.json (normalized historical records)",
  );
const observations = z
  .array(observationSchema)
  .parse(JSON.parse(await readFile(file, "utf8")))
  .filter((o) => o.pollutant === "pm25" && o.averagingPeriodMinutes === 60);
const errors: Record<string, number[]> = {
  nearest: [],
  persistence: [],
  idw: [],
  spatiotemporal: [],
};
let missing = 0;
for (const target of observations) {
  const cutoff = new Date(target.measuredAt);
  // Persistence alone may use earlier data from the target station.
  const prior = observations
    .filter(
      (o) =>
        o.stationId === target.stationId &&
        Date.parse(o.measuredAt) < +cutoff &&
        Date.parse(o.measuredAt) >= +cutoff - 6 * 3600000 &&
        Date.parse(o.fetchedAt) <= +cutoff,
    )
    .sort((a, b) => Date.parse(b.measuredAt) - Date.parse(a.measuredAt))[0];
  if (prior)
    errors.persistence.push(prior.concentration - target.concentration);
  const evidence = observations.filter(
    (o) =>
      o.stationId !== target.stationId &&
      Date.parse(o.measuredAt) <= +cutoff &&
      Date.parse(o.fetchedAt) <= +cutoff,
  );
  const proposed = estimate(target, evidence, cutoff);
  if (proposed.value === null) {
    missing++;
    continue;
  }
  const standard = estimate(target, evidence, cutoff, "pm25", {
    tau: Infinity,
    epsilon: 0.5,
    p: 2,
    radius: 10,
    maxAge: 6,
    k: 5,
  });
  const nearest = [...proposed.contributions].sort(
    (a, b) => a.distanceKm - b.distanceKm,
  )[0];
  if (haversine(target, target) !== 0)
    throw new Error("Invalid coordinate data");
  errors.nearest.push(nearest.concentration - target.concentration);
  if (standard.value !== null)
    errors.idw.push(standard.value - target.concentration);
  errors.spatiotemporal.push(proposed.value - target.concentration);
}
const metrics = Object.fromEntries(
  Object.entries(errors).map(([k, e]) => [
    k,
    {
      sampleCount: e.length,
      coverage: observations.length ? e.length / observations.length : null,
      mae: e.length ? e.reduce((s, v) => s + Math.abs(v), 0) / e.length : null,
      rmse: e.length
        ? Math.sqrt(e.reduce((s, v) => s + v * v, 0) / e.length)
        : null,
    },
  ]),
);
console.log(
  JSON.stringify(
    {
      file,
      period: {
        from: observations.map((o) => o.measuredAt).sort()[0] ?? null,
        to:
          observations
            .map((o) => o.measuredAt)
            .sort()
            .at(-1) ?? null,
      },
      attempted: observations.length,
      missingDataRate: observations.length
        ? missing / observations.length
        : null,
      metrics,
      limitations:
        "Retrospective leave-one-station-out evaluation; fetchedAt must represent actual historical availability. Persistence uses the last known target reading within six hours. Coverage varies by method. No parameter tuning on this evaluation set.",
    },
    null,
    2,
  ),
);
