import type {
  AirQualityObservation,
  Estimate,
  Ground,
} from "../../packages/shared/index";
export function haversine(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) {
  const r = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * r,
    dLon = (b.longitude - a.longitude) * r;
  return (
    6371 *
    2 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(dLat / 2) ** 2 +
            Math.cos(a.latitude * r) *
              Math.cos(b.latitude * r) *
              Math.sin(dLon / 2) ** 2,
        ),
      ),
    )
  );
}
export function estimate(
  ground: Pick<Ground, "latitude" | "longitude">,
  observations: AirQualityObservation[],
  now: Date,
  pollutant = "pm25",
  config = { tau: 2, epsilon: 0.5, p: 2, radius: 10, maxAge: 6, k: 5 },
): Estimate {
  const coverage = new Map<string, Set<number>>();
  const latest = new Map<string, AirQualityObservation>();
  for (const o of observations) {
    if (
      o.averagingPeriodMinutes !== 60 ||
      o.pollutant !== pollutant ||
      o.unit !== "µg/m³" ||
      !Number.isFinite(o.concentration) ||
      o.concentration < 0
    )
      continue;
    const age = (+now - Date.parse(o.measuredAt)) / 3600000;
    if (
      !Number.isFinite(age) ||
      age < 0 ||
      age > config.maxAge ||
      !Number.isFinite(o.latitude) ||
      Math.abs(o.latitude) > 90 ||
      !Number.isFinite(o.longitude) ||
      Math.abs(o.longitude) > 180
    )
      continue;
    const hours = coverage.get(o.stationId) ?? new Set<number>();
    hours.add(Math.floor(Date.parse(o.measuredAt) / 3600000));
    coverage.set(o.stationId, hours);
    if (
      !latest.has(o.stationId) ||
      o.measuredAt > latest.get(o.stationId)!.measuredAt
    )
      latest.set(o.stationId, o);
  }
  const selected = [...latest.values()]
    .map((o) => ({
      o,
      distanceKm: haversine(ground, o),
      ageHours: (+now - Date.parse(o.measuredAt)) / 3600000,
    }))
    .filter((o) => o.distanceKm <= config.radius)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, config.k);
  const raw = selected.map((s) => ({
    ...s,
    weight:
      // Modest completeness adjustment, neutral for a single snapshot.
      ((config.tau === Infinity
        ? 1
        : 1 +
          0.05 * Math.min(5, (coverage.get(s.o.stationId)?.size ?? 1) - 1)) *
        Math.exp(-s.ageHours / config.tau)) /
      (s.distanceKm + config.epsilon) ** config.p,
  }));
  const total = raw.reduce((s, v) => s + v.weight, 0);
  const contributions = raw.map((s) => ({
    stationId: s.o.stationId,
    distanceKm: s.distanceKm,
    ageHours: s.ageHours,
    weight: s.weight / total,
    concentration: s.o.concentration,
    measuredAt: s.o.measuredAt,
  }));
  const excluded =
    observations.filter((o) => o.pollutant === pollutant).length -
    contributions.length;
  if (!contributions.length)
    return {
      value: null,
      pollutant,
      method: "Spatiotemporal IDW",
      contributions,
      excluded,
      quality: 0,
      classification: "Insufficient",
      breakdown: {
        distance: 0,
        freshness: 0,
        completeness: 0,
        agreement: null,
      },
      warnings: ["No valid observations within 10 km and 6 hours."],
    };
  const value = contributions.reduce(
    (s, c) => s + c.weight * c.concentration,
    0,
  );
  const distance = contributions.reduce(
      (s, c) => s + c.weight * Math.exp(-c.distanceKm / 5),
      0,
    ),
    freshness = contributions.reduce(
      (s, c) => s + c.weight * Math.exp(-c.ageHours / 2),
      0,
    );
  const completeness = Math.min(1, contributions.length / 3);

  const mean =
    contributions.reduce((s, c) => s + c.concentration, 0) /
    contributions.length;
  const cv =
    Math.sqrt(
      contributions.reduce((s, c) => s + (c.concentration - mean) ** 2, 0) /
        contributions.length,
    ) / Math.max(mean, 1);
  const agreement = contributions.length > 1 ? Math.exp(-2 * cv) : null;
  const quality = Math.round(
    100 *
      (0.35 * distance +
        0.35 * freshness +
        0.15 * completeness +
        0.15 * (agreement ?? 0)),
  );
  const warnings: string[] = [];
  if (agreement === null) warnings.push("Single station: agreement unknown.");
  if (agreement !== null && agreement < 0.65)
    warnings.push("Comparable stations disagree.");
  if (freshness < 0.5) warnings.push("Measurements are aging.");
  if (completeness < 1) warnings.push("Limited station coverage.");
  return {
    value,
    pollutant,
    method: "Spatiotemporal IDW",
    contributions,
    excluded,
    quality,
    classification: quality >= 75 ? "High" : quality >= 50 ? "Moderate" : "Low",
    breakdown: { distance, freshness, completeness, agreement },
    warnings,
  };
}
