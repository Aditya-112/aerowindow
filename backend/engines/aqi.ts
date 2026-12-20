export function particulateSubindex(
  pollutant: "pm25" | "pm10",
  concentration: number,
  averagingMinutes: number,
  validHourlySamples: number,
) {
  if (
    !Number.isFinite(concentration) ||
    concentration < 0 ||
    averagingMinutes !== 1440 ||
    validHourlySamples < 16
  )
    return null;
  const bands =
    pollutant === "pm25"
      ? [
          [0, 30, 0, 50],
          [31, 60, 51, 100],
          [61, 90, 101, 200],
          [91, 120, 201, 300],
          [121, 250, 301, 400],
        ]
      : [
          [0, 50, 0, 50],
          [51, 100, 51, 100],
          [101, 250, 101, 200],
          [251, 350, 201, 300],
          [351, 430, 301, 400],
        ];
  const rounded = Math.round(concentration);
  const band = bands.find(([lo, hi]) => rounded >= lo && rounded <= hi);
  if (!band) return null;
  const [lo, hi, ilo, ihi] = band;
  return {
    value: Math.round(ilo + ((ihi - ilo) * (rounded - lo)) / (hi - lo)),
    label: "Partial particulate subindex",
    pollutant,
  };
}

// IMD EMRC SOP table 3.1. CO uses mg/m³. Pb and CO use tenths internally.
// Severe bands have no finite upper breakpoint. Never extrapolate a numeric index.
const upper = {
  pm25: [30, 60, 90, 120, 250],
  pm10: [50, 100, 250, 350, 430],
  no2: [40, 80, 180, 280, 400],
  so2: [40, 80, 380, 800, 1600],
  nh3: [200, 400, 800, 1200, 1800],
  pb: [5, 10, 20, 30, 35],
  co: [10, 20, 100, 170, 340],
  o3: [50, 100, 168, 208, 748],
};
type Species = keyof typeof upper;
interface Hour {
  stationId: string;
  pollutant: Species;
  unit: string;
  concentration: number;
  measuredAt: string;
  averagingPeriodMinutes?: number;
}
export function stationIndex(rows: Hour[], station: string, end: Date) {
  const indices: Partial<Record<Species, number>> = {};
  const severe: Species[] = [];
  for (const pollutant of Object.keys(upper) as Species[]) {
    const hourly = new Map<number, number>();
    for (const r of rows) {
      const age = (+end - Date.parse(r.measuredAt)) / 3600000;
      if (
        r.stationId !== station ||
        r.pollutant !== pollutant ||
        r.averagingPeriodMinutes !== 60 ||
        !Number.isInteger(age) ||
        age < 0 ||
        age >= 24 ||
        r.unit !== (pollutant === "co" ? "mg/m³" : "µg/m³") ||
        !Number.isFinite(r.concentration) ||
        r.concentration < 0
      )
        continue;
      hourly.set(age, r.concentration);
    }
    if (hourly.size < 16) continue;
    const short = pollutant === "co" || pollutant === "o3";
    const values = [...hourly]
      .filter(([age]) => !short || age < 8)
      .map(([, v]) => v);
    if (short && values.length !== 8) continue;
    const scale = pollutant === "co" || pollutant === "pb" ? 10 : 1;
    const c = Math.round(
      (scale * values.reduce((a, b) => a + b, 0)) / values.length,
    );
    const bands = upper[pollutant],
      scores = [50, 100, 200, 300, 400];
    const i = bands.findIndex((b) => c <= b);
    if (i < 0) {
      severe.push(pollutant);
      continue;
    }
    const lo = i ? bands[i - 1] + 1 : 0,
      base = i ? scores[i - 1] + 1 : 0;
    indices[pollutant] = Math.round(
      base + ((scores[i] - base) * (c - lo)) / (bands[i] - lo),
    );
  }
  const values = Object.values(indices);
  const eligible =
    values.length >= 3 &&
    (indices.pm25 !== undefined || indices.pm10 !== undefined);
  return {
    indices,
    severe,
    overall: eligible && !severe.length ? Math.max(...values) : null,
  };
}
