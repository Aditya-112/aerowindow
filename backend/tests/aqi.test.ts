import { it, expect } from "vitest";
import { stationIndex } from "../engines/aqi";
const end = new Date("2026-12-19T12:30:00Z");
const hours = Array.from({ length: 16 }, (_, i) => ({
  stationId: "a",
  averagingPeriodMinutes: 60,
  measuredAt: new Date(+end - i * 3600000).toISOString(),
  unit: "µg/m³",
  concentration: 60,
  pollutant: "pm25" as const,
}));
const records = hours.flatMap((h) => [
  h,
  { ...h, pollutant: "no2" as const, concentration: 180 },
  { ...h, pollutant: "co" as const, unit: "mg/m³", concentration: 2 },
]);
it("requires independent hours, same station and three pollutants", () => {
  expect(stationIndex(records, "a", end).overall).toBe(200);
  expect(stationIndex([...hours, ...hours], "a", end).overall).toBeNull();
  expect(stationIndex(records.slice(1), "a", end).overall).toBeNull();
  expect(stationIndex(records, "b", end).overall).toBeNull();
});
it("requires a complete trailing eight hours for CO and withholds open-ended severe indices", () => {
  expect(
    stationIndex(
      [
        ...records.slice(3),
        ...records
          .slice(0, 3)
          .map((r) => ({
            ...r,
            measuredAt: new Date(+end - 17 * 3600000).toISOString(),
          })),
      ],
      "a",
      end,
    ).indices.co,
  ).toBeUndefined();
  expect(
    stationIndex(
      records.map((r) => ({ ...r, concentration: 999 })),
      "a",
      end,
    ).overall,
  ).toBeNull();
});
