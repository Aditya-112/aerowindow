import type { WindowResult } from "../../../packages/shared/index";
const stamp = (date: Date) =>
  date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
const escapeText = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/[,;]/g, "\\$&");
function fold(line: string) {
  let out = "",
    bytes = 0;
  const encoder = new TextEncoder();
  for (const c of line) {
    const n = encoder.encode(c).length;
    if (bytes + n > 75) {
      out += "\r\n ";
      bytes = 1;
    }
    out += c;
    bytes += n;
  }
  return out;
}
export function calendar(
  w: Pick<WindowResult, "start" | "end" | "groundName">,
  activity: string,
  mode: "demo" | "live",
) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AeroWindow//Planner//EN",
    "BEGIN:VEVENT",
    "UID:" + crypto.randomUUID() + "@aerowindow",
    "DTSTAMP:" + stamp(new Date()),
    "DTSTART:" + stamp(new Date(w.start)),
    "DTEND:" + stamp(new Date(w.end)),
    "SUMMARY:" +
      (mode === "demo" ? "[Synthetic demo] " : "") +
      escapeText(activity),
    "LOCATION:" + escapeText(w.groundName),
    "DESCRIPTION:Recheck forecasts and venue access before departure.",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
