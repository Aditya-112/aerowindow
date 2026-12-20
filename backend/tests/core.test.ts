import { reviewPlan } from "../repositories/plans";
import { calendar } from "../../frontend/src/lib/calendar";
import { describe, it, expect, vi } from "vitest";
import { haversine, estimate } from "../engines/geo";
import {
  observationSchema,
  plannerSchema,
  istHour,
  istDate,
  type Dashboard,
} from "../../packages/shared/index";
import { demoDataset, grounds } from "../providers/demo";
import { planWindows } from "../engines/planner";
import { particulateSubindex } from "../engines/aqi";
import { LocalRepository } from "../repositories/index";
import { toolSchemas } from "../functions/assistant";
import { fetchJson } from "../providers/http";
const now = new Date("2026-12-19T02:30:00Z"),
  d = demoDataset(now),
  g = grounds[0];
const dashboard: Dashboard = {
  ...d,
  now: now.toISOString(),
  results: d.grounds.map((g) => ({
    ...g,
    estimate: estimate(g, d.observations, now),
    pm10: estimate(g, d.observations, now, "pm10"),
    forecast: d.forecasts.filter((f) => f.locationId === g.groundId),
  })),
};
const input = {
  groundIds: ["nsut", "dda", "park"],
  date: "2026-12-19",
  earliest: 9,
  latest: 17,
  duration: 2,
  maxTravelKm: 5,
  activity: "Cricket practice" as const,
  preference: "balanced" as const,
};
describe("spatial evidence", () => {
  it("computes zero and known great-circle distances", () => {
    expect(haversine(g, g)).toBe(0);
    expect(
      haversine({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 }),
    ).toBeCloseTo(111.195, 2);
  });
  it("weights nearby and recent observations more", () => {
    const r = estimate(g, d.observations, now);
    expect(r.contributions[0].weight).toBeGreaterThan(
      r.contributions.at(-1)!.weight,
    );
    expect(r.contributions.reduce((s, c) => s + c.weight, 0)).toBeCloseTo(1);
  });
  it("excludes stale, future, negative, and incompatible units", () => {
    const o = d.observations[0];
    for (const patch of [
      { measuredAt: "2026-12-18T00:00:00Z" },
      { concentration: -1 },
      { measuredAt: "2027-01-01T00:00:00Z" },
      { unit: "ppm" },
    ])
      expect(
        estimate(g, [{ ...o, ...patch }] as typeof d.observations, now).value,
      ).toBeNull();
  });
  it("returns insufficient evidence for empty input", () =>
    expect(estimate(g, [], now).classification).toBe("Insufficient"));
  it("decreases reliability for aging and distant observations", () => {
    const o = d.observations[0];
    const fresh = estimate(g, [o], now);
    expect(
      estimate(
        g,
        [{ ...o, measuredAt: new Date(+now - 5 * 3600000).toISOString() }],
        now,
      ).quality,
    ).toBeLessThan(fresh.quality);
    expect(
      estimate({ ...g, latitude: g.latitude + 0.05 }, [o], now).quality,
    ).toBeLessThan(fresh.quality);
  });
  it("marks single-station agreement unknown", () =>
    expect(
      estimate(g, [d.observations[0]], now).breakdown.agreement,
    ).toBeNull());
  it("penalizes disagreement", () => {
    const a = d.observations[0],
      b = { ...a, stationId: "second", longitude: a.longitude + 0.002 };
    expect(
      estimate(g, [a, { ...b, concentration: 400 }], now).quality,
    ).toBeLessThan(estimate(g, [a, b], now).quality);
  });
  it("keeps only latest station record", () =>
    expect(
      estimate(g, [d.observations[0], d.observations[0]], now).contributions,
    ).toHaveLength(1));
});
describe("validation and AQI", () => {
  it("rejects invalid coordinates and future observation", () => {
    expect(
      observationSchema.safeParse({ ...d.observations[0], latitude: 91 })
        .success,
    ).toBe(false);
    expect(
      observationSchema.safeParse({
        ...d.observations[0],
        measuredAt: "2027-01-01T00:00:00Z",
      }).success,
    ).toBe(false);
  });
  it("requires 24-hour average and 16 valid hours for a partial subindex", () => {
    expect(particulateSubindex("pm25", 60, 60, 1)).toBeNull();
    expect(particulateSubindex("pm25", 60, 1440, 16)?.value).toBe(100);
    expect(particulateSubindex("pm10", 100, 1440, 15)).toBeNull();
  });
  it("rejects invalid schedule and tool input", () => {
    expect(plannerSchema.safeParse({ ...input, duration: 9 }).success).toBe(
      false,
    );
    expect(toolSchemas.getForecast.safeParse({ groundIds: [] }).success).toBe(
      false,
    );
  });
  it("uses IST across UTC date boundaries", () => {
    expect(istDate("2026-12-18T20:00:00Z")).toBe("2026-12-19");
    expect(istHour("2026-12-18T20:00:00Z")).toBe(1);
  });
  it("ingests observations idempotently", async () => {
    const repo = new LocalRepository();
    await repo.save({
      ...d,
      observations: [...d.observations, ...d.observations],
    });
    await repo.save(d);
    expect((await repo.load())?.observations).toHaveLength(8);
  });
  it("reports external API failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(fetchJson("https://example.test", {}, 1)).rejects.toThrow(
      "offline",
    );
    vi.unstubAllGlobals();
  });
});
describe("window eligibility", () => {
  it("returns up to three continuous eligible windows", () => {
    const r = planWindows(dashboard, input);
    expect(r.windows).toHaveLength(3);
    for (const w of r.windows) {
      expect((Date.parse(w.end) - Date.parse(w.start)) / 3600000).toBe(2);
      expect(w.peak).toBeLessThanOrEqual(60);
      expect(istHour(w.start)).toBeGreaterThanOrEqual(9);
      expect(istHour(w.end)).toBeLessThanOrEqual(17);
    }
  });
  it("refuses all-day high pollution", () => {
    const bad = {
      ...dashboard,
      results: dashboard.results.map((g) => ({
        ...g,
        forecast: g.forecast.map((f) => ({ ...f, pm25: 300 })),
      })),
    };
    expect(planWindows(bad, input).windows).toHaveLength(0);
  });
  it("rejects forecast gaps", () => {
    const bad = {
      ...dashboard,
      results: dashboard.results.map((g) => ({
        ...g,
        forecast: g.forecast.filter((f) => istHour(f.forecastTime) % 2 === 0),
      })),
    };
    expect(planWindows(bad, input).windows).toHaveLength(0);
  });
  it("rejects unsupported evidence and travel", () => {
    expect(
      planWindows(
        {
          ...dashboard,
          results: dashboard.results.map((g) => ({
            ...g,
            estimate: { ...g.estimate, quality: 0 },
          })),
        },
        input,
      ).windows,
    ).toHaveLength(0);
    expect(
      planWindows(dashboard, { ...input, maxTravelKm: 0 }).windows,
    ).toHaveLength(0);
  });
});
describe("additional evidence guards", () => {
  it("refuses all stale stations and unsupported averaging periods", () => {
    expect(
      estimate(g, d.observations, new Date(+now + 7 * 3600000)).value,
    ).toBeNull();
    expect(
      estimate(g, [{ ...d.observations[0], averagingPeriodMinutes: 1440 }], now)
        .value,
    ).toBeNull();
  });
  it.each(["2026-12-17T00:00:00Z", "2026-12-19T02:30:01Z"])(
    "rejects out-of-range forecast retrieval time %s",
    (fetchedAt) => {
      const old = {
        ...dashboard,
        results: dashboard.results.map((g) => ({
          ...g,
          forecast: g.forecast.map((f) => ({
            ...f,
            fetchedAt,
          })),
        })),
      };
      expect(planWindows(old, input).windows).toHaveLength(0);
    },
  );
  it("does not present an unsupported severe subindex as AQI", () => {
    expect(particulateSubindex("pm25", 400, 1440, 20)).toBeNull();
    expect(particulateSubindex("pm25", 31, 1440, 20)?.value).toBe(51);
  });
});

it("weights the last half hour and preserves the original during review", () => {
  const v = { ...input, duration: 1.5 };
  const w = planWindows(dashboard, v).windows[0];
  const series = dashboard.results.find(
    (g) => g.groundId === w.groundId,
  )!.forecast;
  const i = series.findIndex((f) => f.forecastTime === w.start);
  expect(w.exposure).toBeCloseTo(series[i].pm25 + series[i + 1].pm25 / 2);
  expect(Date.parse(w.end) - Date.parse(w.start)).toBe(5400000);
  const saved = { input: v, selected: w, id: "1" };
  expect(reviewPlan(saved, dashboard).changed).toBe(false);
  expect(reviewPlan(saved, { ...dashboard, results: [] }).changed).toBe(true);
  expect(saved.selected).toEqual(w);
  const event = calendar(
    { ...w, groundName: "Test\nATTENDEE:bad" },
    v.activity,
    "demo",
  );
  expect(event).toContain("[Synthetic demo]");
  expect(event).not.toContain("\nATTENDEE:");
  expect(event).toContain(
    "DTEND:" + w.end.replace(/[-:]/g, "").replace(".000", ""),
  );
});

it("enforces optional weather constraints throughout the window", () => {
  expect(
    planWindows(
      {
        ...dashboard,
        results: dashboard.results.map((g) => ({
          ...g,
          forecast: g.forecast.map((f) => ({ ...f, precipitation: 1 })),
        })),
      },
      { ...input, maxRain: 0 },
    ).windows,
  ).toHaveLength(0);
});
