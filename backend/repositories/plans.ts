import { notify } from "./alerts";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  ScanCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  plannerSchema,
  type Dashboard,
  type SavedPlan,
} from "../../packages/shared/index";
import { planWindows } from "../engines/planner";
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
function table() {
  if (process.env.PLANS_TABLE) return process.env.PLANS_TABLE;
  if (
    process.env.REPOSITORY === "dynamo" ||
    process.env.AWS_LAMBDA_FUNCTION_NAME
  )
    throw new Error("Plans table missing");
  return undefined;
}
function localFile(owner: string) {
  if (owner !== "local") throw new Error("Local plans require loopback mode");
  return (
    (process.env.PLAN_TEST_MODE === "1"
      ? ".data/test-plans-"
      : ".data/plans-") +
    (process.env.DATA_MODE === "live" ? "live" : "demo") +
    ".json"
  );
}
export async function listPlans(owner: string): Promise<SavedPlan[]> {
  const TableName = table();
  if (TableName) {
    const { Items } = await db.send(
      new QueryCommand({
        TableName,
        KeyConditionExpression: "#o = :o AND id < :limit",
        ExpressionAttributeNames: { "#o": "owner" },
        ExpressionAttributeValues: { ":o": owner, ":limit": "alerts" },
        ConsistentRead: true,
        ScanIndexForward: false,
        Limit: 50,
      }),
    );
    return (Items ?? []).map(({ id, input, selected, review }) => ({
      id,
      input,
      selected,
      review,
    }));
  }
  try {
    return JSON.parse(await readFile(localFile(owner), "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}
let pending = Promise.resolve();
export async function savePlan(owner: string, body: unknown, d: Dashboard) {
  const { input, start, groundId } = z
    .object({
      input: plannerSchema,
      start: z.string().datetime(),
      groundId: z.string(),
    })
    .strict()
    .parse(body);
  const selected = planWindows(d, input).windows.find(
    (w) => w.start === start && w.groundId === groundId,
  );
  if (!selected)
    throw Object.assign(new Error("Window changed. Run the planner again."), {
      statusCode: 409,
    });
  const item = {
    id: new Date().toISOString() + "-" + randomUUID(),
    input,
    selected,
  };
  const TableName = table();
  if (TableName)
    await db.send(
      new PutCommand({
        TableName,
        Item: {
          owner,
          ...item,
          expires: Math.floor(Date.parse(selected.end) / 1000) + 604800,
        },
      }),
    );
  else {
    const task = pending.then(async () => {
      const file = localFile(owner);
      await mkdir(".data", { recursive: true });
      await writeFile(
        file + ".tmp",
        JSON.stringify([item, ...(await listPlans(owner))].slice(0, 50)),
      );
      await rename(file + ".tmp", file);
    });
    pending = task.catch(() => {});
    await task;
  }
  return item;
}
export function reviewPlan(p: SavedPlan, d: Dashboard) {
  const windows = planWindows(d, p.input).windows;
  const current = windows.find(
    (w) => w.start === p.selected.start && w.groundId === p.selected.groundId,
  );
  const changed = !current || current.mean > p.selected.mean;
  return {
    at: d.now,
    changed,
    alternative: changed ? (windows.find((w) => w !== current) ?? null) : null,
  };
}
export async function reviewPlans(d: Dashboard) {
  const TableName = table();
  if (!TableName) return;
  let cursor: Record<string, unknown> | undefined;
  do {
    const page = await db.send(
      new ScanCommand({ TableName, ExclusiveStartKey: cursor, Limit: 100 }),
    );
    for (const row of page.Items ?? []) {
      if (row.id === "alerts") continue;
      const p = row as SavedPlan;
      if (Date.parse(p.selected.start) <= Date.parse(d.now)) continue;
      const review = reviewPlan(p, d);
      await db.send(
        new UpdateCommand({
          TableName,
          Key: { owner: row.owner, id: p.id },
          UpdateExpression: "SET review = :r",
          ExpressionAttributeValues: { ":r": review },
          ConditionExpression: "attribute_exists(id)",
        }),
      );
      if (review.changed && !p.review?.changed)
        await notify(row.owner, p.id, Date.parse(d.now)).catch(() =>
          console.error(JSON.stringify({ event: "notification_failed" })),
        );
    }
    cursor = page.LastEvaluatedKey;
  } while (cursor);
}
