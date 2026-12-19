import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  datasetSchema,
  type AirQualityObservation,
} from "../packages/shared/index";
const root = ".data/history";
const files = await readdir(root).catch(() => []);
const earliest = new Map<string, AirQualityObservation>();
let datasets = 0;
for (const file of files.filter((f) => f.endsWith(".json"))) {
  const d = datasetSchema.parse(
    JSON.parse(await readFile(join(root, file), "utf8")),
  );
  if (d.mode !== "live") continue;
  datasets++;
  for (const o of d.observations) {
    const key = `${o.stationId}#${o.pollutant}#${o.measuredAt}`;
    if (!earliest.has(key) || o.fetchedAt < earliest.get(key)!.fetchedAt)
      earliest.set(key, o);
  }
}
if (!datasets || !earliest.size)
  throw new Error(
    "No recorded live observations. Run live ingestion before exporting. Synthetic data is excluded.",
  );
const file = ".data/historical-observations.json";
await writeFile(file, JSON.stringify([...earliest.values()], null, 2));
console.log(
  JSON.stringify({
    file,
    datasets,
    observations: earliest.size,
    mode: "live",
    availability: "Earliest recorded fetchedAt per observation",
  }),
);
