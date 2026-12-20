import {
  istDate,
  istHour,
  plannerSchema,
  type Dashboard,
  type Plan,
  type PlannerInput,
  type WindowResult,
} from "../../packages/shared/index";
export function planWindows(dashboard: Dashboard, input: PlannerInput): Plan {
  const v = plannerSchema.parse(input),
    windows: WindowResult[] = [],
    excluded: Plan["excluded"] = [];
  const now = Date.parse(dashboard.now);
  const ceiling =
    v.activity === "Walking" && (!v.intensity || v.intensity === "light")
      ? 90
      : 60;
  for (const g of dashboard.results.filter((g) =>
    v.groundIds.includes(g.groundId),
  )) {
    if (g.travelKm > v.maxTravelKm) {
      excluded.push({ ground: g.name, reason: "Outside travel limit" });
      continue;
    }
    if (g.estimate.value === null || g.estimate.quality < 50) {
      excluded.push({
        ground: g.name,
        reason: "Insufficient or unreliable local evidence",
      });
      continue;
    }
    const uniqueForecasts = [
      ...new Map(g.forecast.map((f) => [f.forecastTime, f])).values(),
    ];
    const series = uniqueForecasts
      .filter(
        (f) =>
          Date.parse(f.fetchedAt) <= now &&
          now - Date.parse(f.fetchedAt) <= 6 * 3600000 &&
          istDate(f.forecastTime) === v.date &&
          istHour(f.forecastTime) >= v.earliest &&
          istHour(f.forecastTime) < v.latest &&
          Date.parse(f.forecastTime) >= Date.parse(dashboard.now),
      )
      .sort((a, b) => a.forecastTime.localeCompare(b.forecastTime));
    const hours = Math.ceil(v.duration),
      unused = hours - v.duration;
    const baseline = series.slice(0, hours);
    const baselineExposure =
      baseline.length === hours &&
      istHour(baseline[0].forecastTime) === v.earliest &&
      Date.parse(baseline.at(-1)!.forecastTime) -
        Date.parse(baseline[0].forecastTime) ===
        (hours - 1) * 3600000
        ? baseline.reduce((s, f) => s + f.pm25, 0) -
          unused * baseline[hours - 1].pm25
        : null;
    let sum = 0;
    const maxQueue: number[] = [];
    let head = 0;
    let found = false;
    for (let i = 0; i < series.length; i++) {
      sum += series[i].pm25;
      if (i >= hours) sum -= series[i - hours].pm25;
      while (
        maxQueue.length > head &&
        series[maxQueue[maxQueue.length - 1]].pm25 <= series[i].pm25
      )
        maxQueue.pop();
      maxQueue.push(i);
      while (maxQueue.length > head && maxQueue[head] <= i - hours) head++;
      if (i < hours - 1) continue;
      const first = series[i - hours + 1];
      if (
        Date.parse(series[i].forecastTime) - Date.parse(first.forecastTime) !==
        (hours - 1) * 3600000
      )
        continue;
      if (
        series
          .slice(i - hours + 1, i + 1)
          .some(
            (f) =>
              f.temperature > (v.maxTemperature ?? Infinity) ||
              f.windSpeed > (v.maxWind ?? Infinity) ||
              f.precipitation > (v.maxRain ?? Infinity) ||
              f.humidity > (v.maxHumidity ?? Infinity),
          )
      )
        continue;
      const mean = (sum - unused * series[i].pm25) / v.duration,
        peak = series[maxQueue[head]].pm25,
        horizon = Math.max(
          0,
          (Date.parse(first.forecastTime) - Date.parse(dashboard.now)) /
            3600000,
        ),
        quality = Math.round(g.estimate.quality * Math.exp(-horizon / 96));
      if (peak > ceiling || quality < 50) continue;
      const weights =
        v.preference === "air"
          ? [0.8, 0.15, 0.05]
          : v.preference === "nearby"
            ? [0.45, 0.2, 0.35]
            : [0.6, 0.25, 0.15];
      windows.push({
        groundId: g.groundId,
        groundName: g.name,
        start: first.forecastTime,
        end: new Date(
          Date.parse(first.forecastTime) + v.duration * 3600000,
        ).toISOString(),
        mean,
        peak,
        quality,
        travelKm: g.travelKm,
        cost:
          (weights[0] * mean) / ceiling +
          weights[1] * (1 - quality / 100) +
          (weights[2] * g.travelKm) / Math.max(v.maxTravelKm, 1),
        exposure: mean * v.duration,
        baselineExposure,
        relativeExposureReduction:
          baselineExposure && baselineExposure > 0
            ? 100 * (1 - (mean * v.duration) / baselineExposure)
            : null,
        reasons: [
          "Continuous hourly model coverage",
          "Local evidence passes the quality gate",
          `Peak PM2.5 at or below the ${ceiling} µg/m³ planning ceiling`,
        ],
      });
      found = true;
    }
    if (!found)
      excluded.push({
        ground: g.name,
        reason:
          "No continuous future window passes evidence, weather and pollution checks",
      });
  }
  for (const id of v.groundIds)
    if (!dashboard.results.some((g) => g.groundId === id))
      excluded.push({ ground: id, reason: "Unknown ground" });
  windows.sort((a, b) => a.cost - b.cost);
  return {
    windows: windows.slice(0, 3),
    excluded,
    message: windows.length
      ? "Lower exposure, with evidence you can inspect."
      : "No supported outdoor window. Consider an indoor session or another date.",
    policy: `Peak PM2.5 ≤ ${ceiling} µg/m³; evidence ≥ 50/100. Engineering screening only, not a health or safety guarantee.`,
  };
}
