import { afterEach, describe, expect, it, vi } from "vitest";
import { liveDataset } from "../providers/live";
import { boundedMap, fetchJson } from "../providers/http";
import { route } from "../functions/api";
const end = new Date(Date.now() - 600000).toISOString(),
  start = new Date(Date.parse(end) - 3600000).toISOString();
function mockProvider(wrongUnits = false) {
  return vi.fn(async (input: string) => {
    let data: unknown;
    if (input.includes("/v3/locations"))
      data = {
        results: [
          {
            id: 12,
            name: "Test station",
            coordinates: { latitude: 28.61, longitude: 77.04 },
            sensors: [{ id: 45, parameter: { name: "pm25", units: "µg/m³" } }],
          },
        ],
      };
    else if (input.includes("/v3/sensors"))
      data = {
        results: [
          {
            value: 42,
            period: { datetimeFrom: { utc: start }, datetimeTo: { utc: end } },
          },
          {
            value: 42,
            period: { datetimeFrom: { utc: start }, datetimeTo: { utc: end } },
          },
        ],
      };
    else if (input.includes("air-quality-api"))
      data = {
        hourly: { time: [1800000000], pm2_5: [41], pm10: [70] },
        hourly_units: { pm2_5: wrongUnits ? "ppm" : "μg/m³", pm10: "μg/m³" },
      };
    else
      data = {
        hourly: {
          time: [1800000000],
          temperature_2m: [20],
          relative_humidity_2m: [50],
          wind_speed_10m: [8],
          wind_direction_10m: [300],
          precipitation: [0],
        },
        hourly_units: {
          temperature_2m: "°C",
          relative_humidity_2m: "%",
          wind_speed_10m: "km/h",
          wind_direction_10m: "°",
          precipitation: "mm",
        },
      };
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
describe("provider contracts", () => {
  it("normalizes original timestamps, metadata, weather, units and duplicate observations", async () => {
    vi.stubEnv("OPENAQ_API_KEY", "test-only");
    vi.stubGlobal("fetch", mockProvider());
    const data = await liveDataset();
    expect(data.mode).toBe("live");
    expect(data.observations).toHaveLength(1);
    expect(data.observations[0].measuredAt).toBe(end);
    expect(data.observations[0].averagingPeriodMinutes).toBe(60);
    expect(data.observations[0].fetchedAt).not.toBe(end);
    expect(data.forecasts).toHaveLength(4);
    expect(data.forecasts[0].windSpeed).toBe(8);
  });
  it("rejects incompatible forecast units", async () => {
    vi.stubEnv("OPENAQ_API_KEY", "test-only");
    vi.stubGlobal("fetch", mockProvider(true));
    await expect(liveDataset()).rejects.toThrow();
  });
  it("fails explicitly without server credentials", async () => {
    vi.stubEnv("OPENAQ_API_KEY", "");
    vi.stubEnv("OPENAQ_PARAMETER", "");
    await expect(liveDataset()).rejects.toThrow("server-side OpenAQ");
  });
  it("retries rate limits then succeeds", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 429 }))
      .mockResolvedValue(new Response('{"ok":true}'));
    vi.stubGlobal("fetch", fetcher);
    expect(await fetchJson("https://example.test")).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("limits provider concurrency while preserving order", async () => {
    let running = 0,
      peak = 0;
    const values = await boundedMap(
      [1, 2, 3, 4, 5],
      async (n) => {
        running++;
        peak = Math.max(peak, running);
        await new Promise((r) => setTimeout(r, 2));
        running--;
        return n * 2;
      },
      2,
    );
    expect(peak).toBe(2);
    expect(values).toEqual([2, 4, 6, 8, 10]);
  });
  it("validates API scheduling input before execution", async () => {
    await expect(
      route("POST", "/api/plan", { groundIds: [] }),
    ).rejects.toThrow();
  });
});
