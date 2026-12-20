import { planWindows } from "./planner";
import {
  istDate,
  plannerSchema,
  type Dashboard,
} from "../../packages/shared/index";
function hour(raw: string, period?: string) {
  const n = Number(raw);
  if (!period) return n;
  if (n < 1 || n > 12) return NaN;
  return (n % 12) + (period === "pm" ? 12 : 0);
}
export function parseSession(message: string, d: Dashboard) {
  const text = message
    .toLowerCase()
    .replace(/\b(?:an?|one) hour and a half\b/g, "90 minutes")
    .replace(/\b(?:an?|one) hour\b/g, "1 hour")
    .replace(
      /\b(\d+)\s*h(?:ours?|rs?)?\s*(?:and\s*)?(\d+)\s*m(?:inutes?|ins?)?\b/g,
      (_, h, m) => String(Number(h) * 60 + Number(m)) + " minutes",
    )

    .replace(/[–—]/g, "-")
    .replace(/\b(one|two|three|four|five|six|seven|eight)\b/g, (w) =>
      String(
        "zero one two three four five six seven eight".split(" ").indexOf(w),
      ),
    );
  const activity = /\bcricket\b/.test(text)
    ? "Cricket practice"
    : /\b(football|soccer)\b/.test(text)
      ? "Football"
      : /\b(run|running|jogging)\b/.test(text)
        ? "Running"
        : /\b(walk|walking)\b/.test(text)
          ? "Walking"
          : undefined;
  const date =
    text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0] ??
    (/\btomorrow\b/.test(text)
      ? istDate(new Date(Date.parse(d.now) + 86400000))
      : /\btoday\b/.test(text)
        ? istDate(d.now)
        : undefined);
  const len = text.match(
    /\b(\d+(?:\.\d+)?)[ -]*(minutes?|mins?|hours?|hrs?|h)\b/,
  );
  const range = text
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, "")
    .match(
      /(?:\bbetween\s+|\bfrom\s+|\b)(\d{1,2})(?::00)?\s*(am|pm)?\s*(?:and|to|-)\s*(\d{1,2})(?::00)?\s*(am|pm)?(?![\d:])/,
    );
  const km = text.match(/\b(\d+(?:\.\d+)?)\s*(?:km|kilomet(?:er|re)s?)\b/);
  const missing = [
    !activity && "activity (cricket, football, running or walking)",
    !date && "date (today, tomorrow or YYYY-MM-DD)",
    !len && "duration",
    !range && "available hours",
  ].filter(Boolean);
  if (missing.length)
    return (
      "Please include " +
      missing.join(", ") +
      ". For example, try 90 minutes of football tomorrow between 6 AM and 10 AM near NSUT."
    );
  if (
    /\b(weather|rain|temperature|humidity|wind|avoid|except|not|excluding)\b|:\d*[1-9]|day after tomorrow|\d+\s*(hours?|hrs?)\s*(and\s*)?\d+/.test(
      text,
    )
  )
    return "Use the activity planner for extra constraints. Use whole-hour start and end times and enter the duration in minutes.";
  const named = d.grounds.filter(
    (g) =>
      text.includes(g.name.toLowerCase()) ||
      text.includes("at " + g.groundId + " ") ||
      text.endsWith("at " + g.groundId),
  );
  const parsed = plannerSchema.safeParse({
    activity,
    date,
    duration: Number(len![1]) / (len![2].startsWith("m") ? 60 : 1),
    earliest: hour(range![1], range![2]),
    latest: hour(range![3], range![4]),
    maxTravelKm: km ? Number(km[1]) : 5,
    groundIds: (named.length ? named : d.grounds).map((g) => g.groundId),
    preference: /less travel|nearest|closest/.test(text)
      ? "nearby"
      : /pollution|exposure|cleanest/.test(text)
        ? "air"
        : "balanced",
  });
  return parsed.success
    ? parsed.data
    : "Check your date and time range. Use whole hours for availability, 60–480 minutes in 30-minute steps, and a travel limit up to 50 km.";
}

export function sessionReply(message: string, d: Dashboard) {
  const input = parseSession(message, d);
  const base = {
    mode: d.mode,
    tools: [] as string[],
    toolEvents: [],
    evidence: [],
    usage: { inputTokens: 0, outputTokens: 0 },
  };
  if (typeof input === "string")
    return { ...base, available: false, message: input, plans: [] };
  const plan = planWindows(d, input);
  const stale = Date.now() - Date.parse(d.updatedAt) > 6 * 3600000;
  return {
    ...base,
    available: true,
    message:
      input.activity +
      " · " +
      input.date +
      " · " +
      input.duration * 60 +
      " min · " +
      input.earliest +
      ":00–" +
      input.latest +
      ":00 IST · within " +
      input.maxTravelKm +
      " km of NSUT" +
      (stale ? " · Data too old for new recommendations." : ""),
    plans: [plan],
  };
}
