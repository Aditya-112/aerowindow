import { sessionReply } from "../engines/session";
import { preferences } from "../repositories/alerts";
import { listPlans, savePlan, reviewPlans } from "../repositories/plans";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { z } from "zod";
import { dashboard, ingest } from "../service";
import { plannerSchema } from "../../packages/shared/index";
import { planWindows } from "../engines/planner";
import { simulate } from "../engines/simulator";
import { assistant } from "./assistant";
export async function route(
  method: string,
  path: string,
  body: unknown,
  owner?: string,
) {
  if (path === "/api/alerts" && owner) {
    if (method === "GET") return preferences(owner);
    if (method === "POST" && body !== undefined)
      return preferences(owner, body);
  }
  if (path === "/api/plans") {
    if (!owner)
      throw Object.assign(new Error("Sign in required"), { statusCode: 401 });
    if (method === "GET") return listPlans(owner);
    if (method === "POST") return savePlan(owner, body, await dashboard());
  }
  if (method === "GET" && path === "/api/health")
    return {
      status: "ok",
      mode: process.env.DATA_MODE === "live" ? "live" : "demo",
      assistant: !!process.env.BEDROCK_MODEL_ID,
    };
  if (method === "GET" && path === "/api/dashboard") return dashboard();
  if (method === "POST" && path === "/api/plan") {
    const input = plannerSchema.parse(body);
    return planWindows(await dashboard(), input);
  }
  if (method === "POST" && path === "/api/simulate")
    return simulate(await dashboard(), body);
  if (method === "POST" && path === "/api/assistant") {
    const { message } = z
      .object({ message: z.string().trim().min(1).max(2000) })
      .parse(body);
    if (!process.env.BEDROCK_MODEL_ID)
      return assistant(message, undefined, owner);
    try {
      return await assistant(message, undefined, owner);
    } catch {
      return sessionReply(message, await dashboard());
    }
  }
  throw Object.assign(new Error("Endpoint not found"), { statusCode: 404 });
}
export async function handler(
  event: APIGatewayProxyEventV2,
  localOwner?: unknown,
) {
  try {
    if ((event.body?.length ?? 0) > 16384)
      throw Object.assign(new Error("Request too large"), { statusCode: 413 });
    const result = await route(
      event.requestContext.http.method,
      event.rawPath,
      event.body ? JSON.parse(event.body) : undefined,
      localOwner === "local"
        ? "local"
        : (
            event.requestContext as {
              authorizer?: { jwt?: { claims?: { sub?: string } } };
            }
          ).authorizer?.jwt?.claims?.sub,
    );
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(result),
    };
  } catch (error) {
    return {
      statusCode:
        error instanceof z.ZodError || error instanceof SyntaxError
          ? 400
          : ((error as { statusCode?: number }).statusCode ?? 503),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error:
          error instanceof z.ZodError || error instanceof SyntaxError
            ? "Invalid request"
            : error instanceof Error && "statusCode" in error
              ? error.message
              : "Service unavailable. Please retry or use the activity planner.",
      }),
    };
  }
}
export async function ingestionHandler() {
  const data = await ingest();
  if (process.env.PLANS_TABLE) await reviewPlans(await dashboard());
  console.info(
    JSON.stringify({
      event: "ingestion",
      mode: data.mode,
      stations: data.stations.length,
      observations: data.observations.length,
      updatedAt: data.updatedAt,
    }),
  );
  return { count: data.observations.length };
}
