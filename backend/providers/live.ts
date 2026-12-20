import { z } from "zod";
import { GetParameterCommand, SSMClient } from "@aws-sdk/client-ssm";
import {
  forecastSchema,
  observationSchema,
  type Dataset,
  type Forecast,
} from "../../packages/shared/index";
import { liveGrounds } from "./grounds";
import { boundedMap, fetchJson } from "./http";
const locationSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  coordinates: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  sensors: z.array(
    z.object({
      id: z.number().int().positive(),
      parameter: z.object({ name: z.string(), units: z.string() }),
    }),
  ),
});
const measurementSchema = z.object({
  value: z.number().finite().nonnegative(),
  flagInfo: z.object({ hasFlags: z.boolean() }).optional(),
  parameter: z.object({ name: z.string(), units: z.string() }).optional(),
  period: z.object({
    datetimeFrom: z.object({ utc: z.string().datetime() }),
    datetimeTo: z.object({ utc: z.string().datetime() }),
  }),
});
const hourlySchema = z.object({
  time: z.array(z.number()),
  pm2_5: z.array(z.number().nonnegative().nullable()),
  pm10: z.array(z.number().nonnegative().nullable()),
});
const weatherSchema = z.object({
  time: z.array(z.number()),
  temperature_2m: z.array(z.number().nullable()),
  relative_humidity_2m: z.array(z.number().nullable()),
  wind_speed_10m: z.array(z.number().nullable()),
  wind_direction_10m: z.array(z.number().nullable()),
  precipitation: z.array(z.number().nullable()),
});
const particulateUnits = z.object({
  pm2_5: z.enum(["μg/m³", "µg/m³"]),
  pm10: z.enum(["μg/m³", "µg/m³"]),
});
export async function liveDataset(): Promise<Dataset> {
  let key = process.env.OPENAQ_API_KEY;
  if (!key && process.env.OPENAQ_PARAMETER)
    key = (
      await new SSMClient({}).send(
        new GetParameterCommand({
          Name: process.env.OPENAQ_PARAMETER,
          WithDecryption: true,
        }),
      )
    ).Parameter?.Value;
  if (!key)
    throw new Error(
      "Live observations require a server-side OpenAQ API key or SSM parameter. Demo mode remains available.",
    );
  const headers = { "X-API-Key": key };

  const byId = new Map<number, z.infer<typeof locationSchema>>();
  for (let page = 1; page <= 10; page++) {
    const { results } = z
      .object({ results: z.array(locationSchema) })
      .parse(
        await fetchJson(
          "https://api.openaq.org/v3/locations?coordinates=28.6091,77.0373&radius=10000&limit=100&page=" +
            page,
          headers,
        ),
      );
    const previous = byId.size;
    for (const station of results) byId.set(station.id, station);
    if (results.length < 100) break;
    if (page === 10 || byId.size === previous)
      throw new Error("OpenAQ station pagination incomplete");
  }
  const locations = [...byId.values()];
  const stations = locations.map((l) => ({
    stationId: String(l.id),
    name: l.name,
    ...l.coordinates,
    source: "OpenAQ v3",
  }));
  const inventory = await liveGrounds();
  const grounds = inventory.grounds;
  const warnings: string[] = [...inventory.warnings];
  const lists = await boundedMap(
    locations.flatMap((l) =>
      l.sensors
        .filter((s) =>
          ["pm25", "pm10", "no2", "so2", "nh3"].includes(s.parameter.name),
        )
        .map((s) => ({ l, s })),
    ),
    async ({ l, s }) => {
      if (!["µg/m³", "μg/m³", "ug/m3"].includes(s.parameter.units)) {
        warnings.push(`Sensor ${s.id}: unsupported units`);
        return [];
      }
      const data = z
        .object({ results: z.array(z.unknown()) })
        .parse(
          await fetchJson(
            `https://api.openaq.org/v3/sensors/${s.id}/hours?limit=48&datetime_from=${encodeURIComponent(new Date(Date.now() - 26 * 3600000).toISOString())}`,
            headers,
          ),
        );
      return data.results.flatMap((raw) => {
        const checked = measurementSchema.safeParse(raw);
        if (!checked.success) {
          warnings.push(
            `Rejected invalid hourly measurement from sensor ${s.id}`,
          );
          return [];
        }
        const m = checked.data;
        if (
          Date.parse(m.period.datetimeTo.utc) -
            Date.parse(m.period.datetimeFrom.utc) !==
            3600000 ||
          Date.parse(m.period.datetimeTo.utc) > Date.now()
        ) {
          warnings.push("Excluded incomplete hour from sensor " + s.id);
          return [];
        }
        if (m.flagInfo?.hasFlags) {
          warnings.push(`Excluded flagged observation from sensor ${s.id}`);
          return [];
        }
        if (
          m.parameter &&
          (m.parameter.name !== s.parameter.name ||
            !["µg/m³", "μg/m³", "ug/m3"].includes(m.parameter.units))
        ) {
          warnings.push(
            `Rejected incompatible measurement from sensor ${s.id}`,
          );
          return [];
        }

        const record = observationSchema.safeParse({
          sensorId: s.id,
          stationId: String(l.id),
          pollutant: s.parameter.name,
          concentration: m.value,
          unit: "µg/m³",
          measuredAt: m.period.datetimeTo.utc,
          fetchedAt: new Date().toISOString(),
          ...l.coordinates,
          source: "OpenAQ v3",
          averagingPeriodMinutes:
            (Date.parse(m.period.datetimeTo.utc) -
              Date.parse(m.period.datetimeFrom.utc)) /
            60000,
        });
        if (!record.success) {
          warnings.push(`Rejected invalid record from sensor ${s.id}`);
          return [];
        }
        return [record.data];
      });
    },
  );
  const forecasts = (
    await boundedMap(grounds, async (g) => {
      const params = `latitude=${g.latitude}&longitude=${g.longitude}&timeformat=unixtime&timezone=Asia%2FKolkata&forecast_days=3`;
      const air = z
        .object({ hourly: hourlySchema, hourly_units: particulateUnits })
        .parse(
          await fetchJson(
            `https://air-quality-api.open-meteo.com/v1/air-quality?${params}&hourly=pm2_5,pm10`,
          ),
        );
      const weather = z
        .object({
          hourly: weatherSchema,
          hourly_units: z.object({
            temperature_2m: z.literal("°C"),
            relative_humidity_2m: z.literal("%"),
            wind_speed_10m: z.literal("km/h"),
            wind_direction_10m: z.literal("°"),
            precipitation: z.literal("mm"),
          }),
        })
        .parse(
          await fetchJson(
            `https://api.open-meteo.com/v1/forecast?${params}&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation`,
          ),
        );
      const weatherIndex = new Map(weather.hourly.time.map((t, i) => [t, i]));
      const out: Forecast[] = [];
      air.hourly.time.forEach((t, i) => {
        const j = weatherIndex.get(t);
        if (j === undefined) return;
        const f = forecastSchema.safeParse({
          locationId: g.groundId,
          forecastTime: new Date(t * 1000).toISOString(),
          pm25: air.hourly.pm2_5[i],
          pm10: air.hourly.pm10[i],
          temperature: weather.hourly.temperature_2m[j],
          humidity: weather.hourly.relative_humidity_2m[j],
          windSpeed: weather.hourly.wind_speed_10m[j],
          windDirection: weather.hourly.wind_direction_10m[j],
          precipitation: weather.hourly.precipitation[j],
          source: "Open-Meteo / CAMS modeled forecast",
          issuedAt: null,
          fetchedAt: new Date().toISOString(),
        });
        if (f.success) out.push(f.data);
        else warnings.push(`Forecast gap at ${t}`);
      });
      return out;
    })
  ).flat();
  const unique = new Map(
    lists
      .flat()
      .map((o) => [`${o.stationId}#${o.pollutant}#${o.measuredAt}`, o]),
  );
  if (!stations.length)
    warnings.push("No OpenAQ stations returned in the campus radius.");
  return {
    mode: "live",
    updatedAt: new Date().toISOString(),
    stations,
    observations: [...unique.values()],
    grounds,
    forecasts,
    warnings,
  };
}
