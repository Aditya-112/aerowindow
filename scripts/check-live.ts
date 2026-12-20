import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import { liveDataset } from "../backend/providers/live";
import { estimate } from "../backend/engines/geo";
try {
  const data = await liveDataset();
  const results = data.grounds.map((g) => ({
    groundId: g.groundId,
    ...estimate(g, data.observations, new Date()),
  }));
  const report = {
    checkedAt: new Date().toISOString(),
    mode: data.mode,
    stations: data.stations.length,
    observations: data.observations.length,
    forecastHours: data.forecasts.length,
    groundsWithEvidence: results.filter((g) => g.value !== null).length,
    warnings: data.warnings,
    results,
  };
  await mkdir(".data", { recursive: true });
  await writeFile(".data/live-dataset.json", JSON.stringify(data, null, 2));
  await writeFile(".data/live-report.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (
    !report.groundsWithEvidence ||
    !data.forecasts.some((f) => Date.parse(f.forecastTime) >= Date.now())
  ) {
    console.error(
      "Providers responded, but required local evidence is incomplete. No live recommendation can be claimed.",
    );
    process.exitCode = 1;
  }
} catch (error) {
  console.error(
    JSON.stringify({
      status: "blocked",
      message:
        error instanceof Error ? error.message : "Live provider check failed",
      action:
        "Configure OPENAQ_API_KEY or OPENAQ_PARAMETER server-side. No synthetic data was substituted.",
    }),
  );
  process.exitCode = 1;
}
