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
