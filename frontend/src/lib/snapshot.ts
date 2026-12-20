import { sessionReply } from "../../../backend/engines/session";
import { datasetSchema, plannerSchema } from "../../../packages/shared/index";
import { buildDashboard } from "../../../backend/engines/dashboard";
import { planWindows } from "../../../backend/engines/planner";
import { simulate } from "../../../backend/engines/simulator";
export async function snapshotRequest(path: string, body?: unknown) {
  if (path === "plans" && !body) return [];
  if (path === "alerts") return { available: false, enabled: false };
  if (path === "health") return { status: "ok", assistant: false };
  if (!["dashboard", "plan", "simulate", "assistant"].includes(path))
    throw Error("This feature requires the connected service.");
  const response = await fetch("/environment.json", { cache: "no-store" });
  if (!response.ok) throw Error("Environmental snapshot unavailable.");
  const data = datasetSchema.parse(await response.json());
  if (data.mode !== "live") throw Error("Expected a measured snapshot.");
  const d = buildDashboard(data, new Date(data.updatedAt));
  if (path === "assistant")
    return sessionReply((body as { message: string }).message, d);
  if (path === "dashboard") return d;
  if (path === "simulate") return simulate(d, body);
  return planWindows(d, plannerSchema.parse(body));
}
