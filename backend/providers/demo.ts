import {
  istDate,
  type Dataset,
  type Ground,
} from "../../packages/shared/index";
export const grounds: Ground[] = [
  {
    groundId: "nsut",
    name: "NSUT Sports Ground",
    area: "NSUT campus · Sector 3",
    latitude: 28.6091,
    longitude: 77.0373,
    travelKm: 0.3,
    type: "Cricket · Football",
  },
  {
    groundId: "dda",
    name: "Dwarka Sports Complex",
    area: "Sector 11 · Dwarka",
    latitude: 28.5814,
    longitude: 77.0516,
    travelKm: 3.8,
    type: "Cricket · Running",
  },
  {
    groundId: "park",
    name: "DDA District Park",
    area: "Sector 16 · Dwarka",
    latitude: 28.6048,
    longitude: 77.018,
    travelKm: 2.1,
    type: "Running · Walking",
  },
  {
    groundId: "palam",
    name: "Palam Sports Ground",
    area: "Palam · New Delhi",
    latitude: 28.5945,
    longitude: 77.0878,
    travelKm: 5.6,
    type: "Cricket · Football",
  },
];
export function demoDataset(now = new Date()): Dataset {
  const date = istDate(now);
  const base = new Date(`${date}T00:00:00+05:30`);
  const stations = [
    {
      stationId: "s1",
      name: "NSUT campus sensor",
      latitude: 28.6105,
      longitude: 77.038,
      source: "Synthetic demo",
    },
    {
      stationId: "s2",
      name: "Dwarka Sector 8",
      latitude: 28.598,
      longitude: 77.047,
      source: "Synthetic demo",
    },
    {
      stationId: "s3",
      name: "Dwarka Sector 16",
      latitude: 28.603,
      longitude: 77.022,
      source: "Synthetic demo",
    },
    {
      stationId: "s4",
      name: "Palam roadside",
      latitude: 28.552,
      longitude: 77.11,
      source: "Synthetic demo",
    },
  ];
  const observations = stations.flatMap((s, i) =>
    (["pm25", "pm10"] as const).map((p) => ({
      stationId: s.stationId,
      pollutant: p,
      concentration: [67, 75, 58, 32][i] * (p === "pm10" ? 1.7 : 1),
      unit: "µg/m³" as const,
      measuredAt: new Date(+now - [12, 24, 18, 275][i] * 60000).toISOString(),
      fetchedAt: now.toISOString(),
      latitude: s.latitude,
      longitude: s.longitude,
      source: "Synthetic demo",
      averagingPeriodMinutes: 60,
    })),
  );
  const pattern = [
    97, 101, 110, 118, 121, 126, 132, 140, 136, 112, 92, 77, 62, 49, 43, 46, 57,
    72, 89, 103, 109, 106, 102, 99,
  ];
  const forecasts = grounds.flatMap((g, gi) =>
    Array.from({ length: 72 }, (_, i) => {
      const pm25 = pattern[i % 24] + [0, 10, -5, 18][gi];
      return {
        locationId: g.groundId,
        forecastTime: new Date(+base + i * 3600000).toISOString(),
        pm25,
        pm10: pm25 * 1.7,
        temperature: 18 + 6 * Math.sin((((i % 24) - 7) / 24) * Math.PI * 2),
        humidity: 58,
        windSpeed: 7.4,
        windDirection: 310,
        precipitation: 0,
        source: "Synthetic demo forecast",
        fetchedAt: now.toISOString(),
      };
    }),
  );
  return {
    mode: "demo",
    updatedAt: now.toISOString(),
    stations,
    observations,
    grounds,
    forecasts,
    warnings: [
      "All environmental readings and forecasts are synthetic. Ground coordinates are illustrative, not a verified venue inventory.",
    ],
  };
}
