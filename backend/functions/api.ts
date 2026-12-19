import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { z } from "zod";
import { dashboard, ingest } from "../service";
import { plannerSchema } from "../../packages/shared/index";
import { planWindows } from "../engines/planner";
import { simulate } from "../engines/simulator";
import { assistant } from "./assistant";
export async function route(method: string, path: string, body: unknown) {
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
  if (method === "POST" && path === "/api/assistant")
    return assistant(
      z.object({ message: z.string().min(1).max(2000) }).parse(body).message,
    );
  throw Object.assign(new Error("Endpoint not found"), { statusCode: 404 });
}
export async function handler(event: APIGatewayProxyEventV2) {
  try {
    const result = await route(
      event.requestContext.http.method,
      event.rawPath,
      event.body ? JSON.parse(event.body) : undefined,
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
        error: error instanceof Error ? error.message : "Request failed",
      }),
    };
  }
}
export async function ingestionHandler() {
  const data = await ingest();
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
