import { readFile } from "node:fs/promises";
import { z } from "zod";
import { coordinates, type Ground } from "../../packages/shared/index";
import { grounds as illustrative } from "./demo";
import { haversine } from "../engines/geo";
const venueSchema = z.object({
  groundId: z.string().min(1),
  name: z.string().min(1),
  area: z.string(),
  ...coordinates,
  type: z.string(),
  sourceUrl: z
    .string()
    .url()
    .regex(/^https:\/\//),
  verifiedAt: z
    .string()
    .datetime()
    .refine((v) => Date.parse(v) <= Date.now()),
});
export async function liveGrounds(): Promise<{
  grounds: Ground[];
  warnings: string[];
}> {
  const supplied = process.env.GROUNDS_FILE
    ? z
        .array(venueSchema)
        .min(1)
        .max(10)
        .parse(JSON.parse(await readFile(process.env.GROUNDS_FILE, "utf8")))
    : null;
  const candidates = supplied ?? illustrative;
  return {
    grounds: candidates.map((g) => ({
      ...g,
      travelKm:
        Math.round(
          haversine({ latitude: 28.6091, longitude: 77.0373 }, g) * 100,
        ) / 100,
    })),
    warnings: [
      supplied
        ? "Venue metadata supplied locally; independently confirm access and availability."
        : "Ground coordinates are illustrative. Supply GROUNDS_FILE with sourced, verified venue coordinates before operational use.",
      "Live travel distance is straight-line from NSUT, not a route or travel-time estimate.",
    ],
  };
}
