import { z } from "zod";
import {
  plannerSchema,
  istDate,
  type Dashboard,
} from "../../packages/shared/index";
import { estimate } from "./geo";
import { haversine } from "./geo";
import { planWindows } from "./planner";
export const simulationSchema = z
  .object({
    groundId: z.string(),
    stationId: z.string(),
    ageHours: z.number().min(0).max(12),
    distanceKm: z.number().min(0).max(20),
    concentration: z.number().min(0).max(1000),
    planner: plannerSchema.optional(),
  })
  .strict();
export function simulate(d: Dashboard, input: unknown) {
  const v = simulationSchema.parse(input),
    ground = d.grounds.find((g) => g.groundId === v.groundId),
    station = d.stations.find((s) => s.stationId === v.stationId);
  if (!ground || !station)
    throw new Error("Unknown simulation ground or station");
  const moved = {
    ...station,
    latitude: ground.latitude + v.distanceKm / 111.195,
    longitude: ground.longitude,
  };
  const observations = d.observations.map((o) =>
    o.stationId === v.stationId
      ? {
          ...o,
          latitude: moved.latitude,
          longitude: moved.longitude,
          measuredAt: new Date(
            Date.parse(d.now) - v.ageHours * 3600000,
          ).toISOString(),
          concentration: v.concentration * (o.pollutant === "pm10" ? 1.7 : 1),
        }
      : o,
  );
  const build = (g: Dashboard["grounds"][number]) => ({
    ...g,
    estimate: estimate(g, observations, new Date(d.now)),
    pm10: estimate(g, observations, new Date(d.now), "pm10"),
    forecast: d.forecasts.filter((f) => f.locationId === g.groundId),
  });
  const modified = { ...d, observations, results: d.grounds.map(build) };
  const planner = v.planner ?? {
    groundIds: d.grounds.map((g) => g.groundId),
    date: istDate(new Date(Date.parse(d.now) + 86400000)),
    earliest: 9,
    latest: 17,
    duration: 2,
    maxTravelKm: 10,
    activity: "Cricket practice" as const,
    preference: "balanced" as const,
  };
  return {
    simulated: true as const,
    label:
      "Simulated evidence only. Regional model concentrations are unchanged; eligibility and ranking are recomputed.",
    station: { ...moved, actualDistanceKm: haversine(ground, moved) },
    before: {
      estimate: d.results.find((g) => g.groundId === ground.groundId)!.estimate,
      plan: planWindows(d, planner),
    },
    after: {
      estimate: modified.results.find((g) => g.groundId === ground.groundId)!
        .estimate,
      plan: planWindows(modified, planner),
    },
  };
}
