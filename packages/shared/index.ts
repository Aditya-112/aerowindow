import { z } from "zod";
export const coordinates = {
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
};
export const observationSchema = z
  .object({
    sensorId: z.number().int().positive().optional(),
    stationId: z.string(),
    pollutant: z.enum(["pm25", "pm10", "no2", "so2", "nh3"]),
    concentration: z.number().finite().nonnegative(),
    unit: z.literal("µg/m³"),
    measuredAt: z.string().datetime(),
    fetchedAt: z.string().datetime(),
    ...coordinates,
    source: z.string(),
    averagingPeriodMinutes: z.number().positive().optional(),
  })
  .refine(
    (v) => Date.parse(v.measuredAt) <= Date.parse(v.fetchedAt) + 60000,
    "Future measurement",
  );
export type AirQualityObservation = z.infer<typeof observationSchema>;
export interface Station {
  stationId: string;
  name: string;
  latitude: number;
  longitude: number;
  source: string;
}
export interface Ground {
  sourceUrl?: string;
  verifiedAt?: string;
  groundId: string;
  name: string;
  area: string;
  latitude: number;
  longitude: number;
  travelKm: number;
  type: string;
}
export const forecastSchema = z.object({
  locationId: z.string(),
  issuedAt: z.string().datetime().nullable().optional(),
  forecastTime: z.string().datetime(),
  pm25: z.number().finite().nonnegative(),
  pm10: z.number().finite().nonnegative(),
  temperature: z.number().finite(),
  humidity: z.number().min(0).max(100),
  windSpeed: z.number().nonnegative(),
  windDirection: z.number().min(0).max(360),
  precipitation: z.number().nonnegative(),
  source: z.string(),
  fetchedAt: z.string().datetime(),
});
export type Forecast = z.infer<typeof forecastSchema>;
export interface Dataset {
  mode: "demo" | "live";
  updatedAt: string;
  stations: Station[];
  observations: AirQualityObservation[];
  grounds: Ground[];
  forecasts: Forecast[];
  warnings: string[];
}
export interface Contribution {
  stationId: string;
  distanceKm: number;
  ageHours: number;
  weight: number;
  concentration: number;
  measuredAt: string;
}
export interface Estimate {
  value: number | null;
  pollutant: string;
  method: string;
  contributions: Contribution[];
  excluded: number;
  quality: number;
  classification: string;
  breakdown: {
    distance: number;
    freshness: number;
    completeness: number;
    agreement: number | null;
  };
  warnings: string[];
}
export interface GroundResult extends Ground {
  estimate: Estimate;
  pm10: Estimate;
  forecast: Forecast[];
}
export interface Dashboard extends Dataset {
  stationIndices?: Record<
    string,
    {
      end: string;
      overall: number | null;
      indices: Record<string, number>;
      severe: string[];
    }
  >;
  results: GroundResult[];
  now: string;
}
export const plannerSchema = z
  .object({
    groundIds: z.array(z.string()).min(1).max(10),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine(
        (v) =>
          !Number.isNaN(Date.parse(v)) &&
          new Date(v).toISOString().slice(0, 10) === v,
        "Invalid date",
      ),
    earliest: z.number().int().min(0).max(23),
    latest: z.number().int().min(1).max(24),
    duration: z.number().multipleOf(0.5).min(1).max(8),
    intensity: z.enum(["light", "moderate", "vigorous"]).optional(),
    maxTemperature: z.number().min(-50).max(60).optional(),
    maxHumidity: z.number().min(0).max(100).optional(),
    maxWind: z.number().min(0).max(300).optional(),
    maxRain: z.number().min(0).max(300).optional(),
    maxTravelKm: z.number().min(0).max(50),
    activity: z.enum(["Cricket practice", "Football", "Running", "Walking"]),
    preference: z.enum(["balanced", "air", "nearby"]).default("balanced"),
  })
  .refine(
    (v) => v.latest - v.earliest >= v.duration,
    "Duration must fit availability",
  );
export type PlannerInput = z.infer<typeof plannerSchema>;
export interface WindowResult {
  groundId: string;
  groundName: string;
  start: string;
  end: string;
  mean: number;
  peak: number;
  quality: number;
  travelKm: number;
  cost: number;
  exposure: number;
  baselineExposure: number | null;
  relativeExposureReduction: number | null;
  reasons: string[];
}
export interface Plan {
  windows: WindowResult[];
  excluded: { ground: string; reason: string }[];
  message: string;
  policy: string;
}
export function istDate(time: string | Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(time));
}
export function istHour(time: string) {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date(time)),
  );
}

export const datasetSchema = z.object({
  mode: z.enum(["demo", "live"]),
  updatedAt: z.string().datetime(),
  stations: z.array(
    z.object({
      stationId: z.string(),
      name: z.string(),
      ...coordinates,
      source: z.string(),
    }),
  ),
  grounds: z.array(
    z.object({
      groundId: z.string(),
      name: z.string(),
      area: z.string(),
      sourceUrl: z.string().url().optional(),
      verifiedAt: z.string().datetime().optional(),
      ...coordinates,
      travelKm: z.number().nonnegative(),
      type: z.string(),
    }),
  ),
  observations: z.array(observationSchema),
  forecasts: z.array(forecastSchema),
  warnings: z.array(z.string()),
});

export interface SavedPlan {
  id: string;
  input: PlannerInput;
  selected: WindowResult;
  review?: { at: string; alternative: WindowResult | null; changed: boolean };
}
