import { authorizationHeaders } from "../auth";
import {
  istDate,
  type Dashboard,
  type PlannerInput,
} from "../../../packages/shared/index";
const API = import.meta.env.VITE_API_URL ?? "";
export async function request<T>(path: string, body?: unknown): Promise<T> {
  if (import.meta.env.VITE_PUBLIC_SNAPSHOT === "1")
    return (await (
      await import("./snapshot")
    ).snapshotRequest(path, body)) as T;
  const headers = await authorizationHeaders();
  const response = await fetch(`${API}/api/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      ...headers,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(
      result.error ??
        (response.status === 401
          ? "Please sign in again."
          : "The service is unavailable. Please try again."),
    );
  return result;
}
export const time = (value: string) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(value));
export const shortTime = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
export const num = (value: number | null | undefined) =>
  value == null ? "—" : Math.round(value);
export const age = (hours: number) =>
  hours < 1 ? `${Math.round(hours * 60)} min` : `${hours.toFixed(1)} hr`;
export const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(value));
export function defaults(d: Dashboard, ids?: string[]): PlannerInput {
  return {
    groundIds: ids?.length ? ids : d.grounds.map((g) => g.groundId),
    date: istDate(new Date(Date.parse(d.now) + 86400000)),
    earliest: 9,
    latest: 17,
    duration: 2,
    maxTravelKm: 5,
    activity: "Cricket practice",
    preference: "balanced",
  };
}
export const pollutionTone = (value: number | null) =>
  value === null
    ? "unknown"
    : value <= 60
      ? "lower"
      : value <= 90
        ? "elevated"
        : "high";
