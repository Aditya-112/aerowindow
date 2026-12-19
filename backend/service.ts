import type { Dashboard, Dataset } from "../packages/shared/index";
import { demoDataset } from "./providers/demo";
import { liveDataset } from "./providers/live";
import { repository } from "./repositories/index";
import { estimate } from "./engines/geo";
let inflight: Promise<Dataset> | undefined;
export async function ingest() {
  const data =
    process.env.DATA_MODE === "live" ? await liveDataset() : demoDataset();
  await repository.save(data);
  return data;
}
export async function dashboard(): Promise<Dashboard> {
  const now = new Date();
  let data = await repository.load();
  if (!data && process.env.REPOSITORY === "dynamo")
    throw new Error(
      "No ingested observations available. Run ingestion and check CloudWatch.",
    );
  const refreshWarnings: string[] = [];
  const expectedMode = process.env.DATA_MODE === "live" ? "live" : "demo";
  if (data && data.mode !== expectedMode)
    throw new Error(
      "Cached data mode differs from configured mode. Run ingestion before querying.",
    );
  const maxAge = process.env.DATA_MODE === "live" ? 30 * 60000 : 60000;
  if (
    !data ||
    (process.env.REPOSITORY !== "dynamo" &&
      +now - Date.parse(data.updatedAt) > maxAge)
  ) {
    inflight ??= ingest().finally(() => {
      inflight = undefined;
    });
    try {
      data = await inflight;
    } catch (error) {
      if (!data) throw error;
      refreshWarnings.push(
        `Provider refresh failed; showing cached data from ${data.updatedAt}.`,
      );
    }
  }
  const warnings = [...data.warnings, ...refreshWarnings];
  if (+now - Date.parse(data.updatedAt) > 3600000)
    warnings.push("Cached ingestion is more than one hour old.");
  return {
    ...data,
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
