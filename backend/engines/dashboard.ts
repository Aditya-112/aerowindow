import { stationIndex } from "./aqi";
import { estimate } from "./geo";
import type { Dashboard, Dataset } from "../../packages/shared/index";
export function buildDashboard(
  data: Dataset,
  now: Date,
  refreshWarnings: string[] = [],
): Dashboard {
  const warnings = [...data.warnings, ...refreshWarnings];
  if (+now - Date.parse(data.updatedAt) > 3600000)
    warnings.push("Cached ingestion is more than one hour old.");
  // Latest completed Delhi clock hour. Missing hours remain missing.
  const end = new Date(
    Math.floor((+now + 19800000) / 3600000) * 3600000 - 19800000,
  );
  const stationIndices =
    data.mode === "live"
      ? Object.fromEntries(
          data.stations.map((s) => [
            s.stationId,
            {
              end: end.toISOString(),
              ...stationIndex(data.observations, s.stationId, end),
            },
          ]),
        )
      : undefined;
  return {
    ...data,
    stationIndices,
    warnings,
    now: now.toISOString(),
    results: data.grounds.map((g) => ({
      ...g,
      estimate: estimate(g, data.observations, now),
      pm10: estimate(g, data.observations, now, "pm10"),
      forecast: data.forecasts.filter((f) => f.locationId === g.groundId),
    })),
  };
}
