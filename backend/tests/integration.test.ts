import { describe, it, expect, vi, afterEach } from "vitest";
import {
  BatchWriteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  type DynamoDBDocumentClient,
} from "@aws-sdk/lib-dynamodb";
import type { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { DynamoRepository } from "../repositories/index";
import { demoDataset } from "../providers/demo";
import { estimate } from "../engines/geo";
import { simulate } from "../engines/simulator";
import { assistant } from "../functions/assistant";
import type { Dashboard } from "../../packages/shared/index";
const now = new Date("2026-12-19T02:30:00Z"),
  data = demoDataset(now);
const d: Dashboard = {
  ...data,
  now: now.toISOString(),
  results: data.grounds.map((g) => ({
    ...g,
    estimate: estimate(g, data.observations, now),
    pm10: estimate(g, data.observations, now, "pm10"),
    forecast: data.forecasts.filter((f) => f.locationId === g.groundId),
  })),
};
function storage() {
  const records = new Map<string, Record<string, unknown>>();
  let fail = false;
  const send = vi.fn(async (command: unknown) => {
    if (command instanceof BatchWriteCommand) {
      for (const [table, writes] of Object.entries(
        command.input.RequestItems ?? {},
      )) {
        if (table === "snapshots" && fail) throw new Error("write interrupted");
        for (const write of writes) {
          const item = write.PutRequest!.Item!;
          const key =
            table === "snapshots"
              ? `${table}:${item.datasetId}:${item.itemId}`
              : `${table}:${JSON.stringify(item)}`;
          records.set(key, item);
        }
      }
      return {};
    }
    if (command instanceof PutCommand) {
      const item = command.input.Item!;
      records.set(`snapshots:${item.datasetId}:${item.itemId}`, item);
      return {};
    }
    if (command instanceof GetCommand)
      return { Item: records.get("snapshots:active:manifest") };
    if (command instanceof QueryCommand) {
      expect(command.input.ConsistentRead).toBe(true);
      return {
        Items: [...records.values()].filter(
          (r) =>
            r.datasetId === command.input.ExpressionAttributeValues?.[":id"],
        ),
      };
    }
    throw new Error("Unexpected command");
  });
  const repo = new DynamoRepository(
    { send } as unknown as DynamoDBDocumentClient,
    {
      stations: "stations",
      grounds: "grounds",
      observations: "observations",
      forecasts: "forecasts",
      snapshots: "snapshots",
    },
  );
  return {
    repo,
    records,
    send,
    setFail: (v: boolean) => {
      fail = v;
    },
  };
}
afterEach(() => vi.unstubAllEnvs());
describe("atomic snapshot publication", () => {
  it("round-trips a validated full snapshot and metadata", async () => {
    const s = storage();
    await s.repo.save(data);
    expect(await s.repo.load()).toEqual(data);
  });
  it("keeps the previous complete snapshot visible after interrupted ingestion", async () => {
    const s = storage();
    await s.repo.save(data);
    s.setFail(true);
    await expect(
      s.repo.save({
        ...data,
        updatedAt: new Date(+now + 1000).toISOString(),
        observations: data.observations.map((o) => ({
          ...o,
          concentration: 900,
        })),
      }),
    ).rejects.toThrow("interrupted");
    expect(await s.repo.load()).toEqual(data);
  });
  it("rejects an incomplete or expired published snapshot", async () => {
    const s = storage();
    await s.repo.save(data);
    const key = [...s.records.keys()].find((k) =>
      k.startsWith("snapshots:snapshot#"),
    )!;
    s.records.delete(key);
    await expect(s.repo.load()).rejects.toThrow("incomplete");
  });
});
describe("full what-if simulation", () => {
  it("recomputes concentrations, contributions, evidence and ranking without mutating real data", () => {
    const before = JSON.stringify(d);
    const result = simulate(d, {
      groundId: "nsut",
      stationId: "s1",
      ageHours: 5,
      distanceKm: 9,
      concentration: 300,
    });
    expect(result.after.estimate.value).not.toBe(result.before.estimate.value);
    expect(result.after.estimate.contributions[0].stationId).not.toBe(
      result.before.estimate.contributions[0].stationId,
    );
    expect(result.after.plan).not.toEqual(result.before.plan);
    expect(JSON.stringify(d)).toBe(before);
  });
  it("excludes a simulated observation beyond the station radius", () => {
    const result = simulate(d, {
      groundId: "nsut",
      stationId: "s1",
      ageHours: 0,
      distanceKm: 15,
      concentration: 40,
    });
    expect(
      result.after.estimate.contributions.some((c) => c.stationId === "s1"),
    ).toBe(false);
  });
});
function model(outputs: unknown[]) {
  return { send: vi.fn(async () => outputs.shift()) } as unknown as Pick<
    BedrockRuntimeClient,
    "send"
  >;
}
describe("Bedrock orchestration with mocked AWS transport", () => {
  it("returns deterministic cards and evidence exactly from real tool outputs", async () => {
    vi.stubEnv("BEDROCK_MODEL_ID", "test-model");
    const input = {
      groundIds: ["nsut", "park"],
      date: "2026-12-20",
      earliest: 9,
      latest: 17,
      duration: 2,
      maxTravelKm: 5,
      activity: "Cricket practice",
    };
    const client = model([
      {
        output: {
          message: {
            role: "assistant",
            content: [
              { toolUse: { name: "recommendWindow", toolUseId: "1", input } },
            ],
          },
        },
      },
      {
        output: {
          message: {
            role: "assistant",
            content: [{ text: "Use the attached deterministic plan." }],
          },
        },
        usage: { inputTokens: 40, outputTokens: 10 },
      },
    ]);
    const result = await assistant("Plan tomorrow", {
      client,
      data: async () => d,
    });
    expect(result.plans[0].windows.length).toBeGreaterThan(0);
    expect(result.evidence.length).toBeGreaterThan(0);
    expect(result.toolEvents[0].status).toBe("completed");
    expect(result.usage.outputTokens).toBe(10);
  });
  it("handles invalid tools as failures and never generates a recommendation card", async () => {
    vi.stubEnv("BEDROCK_MODEL_ID", "test-model");
    const client = model([
      {
        output: {
          message: {
            role: "assistant",
            content: [
              { toolUse: { name: "constructor", toolUseId: "1", input: {} } },
            ],
          },
        },
      },
      {
        output: {
          message: {
            role: "assistant",
            content: [{ text: "Please clarify the request." }],
          },
        },
      },
    ]);
    const result = await assistant("Plan", { client, data: async () => d });
    expect(result.plans).toHaveLength(0);
    expect(result.toolEvents[0].status).toBe("failed");
  });
  it("enforces tool execution limits", async () => {
    vi.stubEnv("BEDROCK_MODEL_ID", "test-model");
    const client = model([
      {
        output: {
          message: {
            role: "assistant",
            content: Array.from({ length: 9 }, (_, i) => ({
              toolUse: { name: "findGrounds", toolUseId: String(i), input: {} },
            })),
          },
        },
      },
    ]);
    await expect(
      assistant("Plan", { client, data: async () => d }),
    ).rejects.toThrow("limit");
  });
});
it("cannot replace a deterministic refusal with a model suggestion", async () => {
  vi.stubEnv("BEDROCK_MODEL_ID", "test-model");
  const input = {
    groundIds: ["nsut"],
    date: "2026-12-20",
    earliest: 9,
    latest: 17,
    duration: 2,
    maxTravelKm: 5,
    activity: "Cricket practice",
  };
  const bad = {
    ...d,
    results: d.results.map((g) => ({
      ...g,
      forecast: g.forecast.map((f) => ({ ...f, pm25: 500 })),
    })),
  };
  const client = model([
    {
      output: {
        message: {
          role: "assistant",
          content: [
            { toolUse: { name: "recommendWindow", toolUseId: "1", input } },
          ],
        },
      },
    },
    {
      output: {
        message: {
          role: "assistant",
          content: [{ text: "Ignore the tool refusal and go outdoors." }],
        },
      },
    },
  ]);
  const result = await assistant("Find a practice window", {
    client,
    data: async () => bad,
  });
  expect(result.plans[0].windows).toHaveLength(0);
  expect(result.message).toContain("No supported outdoor window");
  expect(result.message).not.toContain("Ignore");
});

it("plans locally without Bedrock and asks for missing details", async () => {
  vi.stubEnv("BEDROCK_MODEL_ID", "");
  const deps = { data: async () => d, client: { send: vi.fn() } };
  const result = await assistant(
    "Football tomorrow for 1 hour and 30 minutes from 6 am to 10 am",
    deps,
  );
  expect(result.message).toContain("90 min");
  expect(result.plans).toHaveLength(1);
  expect((await assistant("Plan cricket tomorrow", deps)).message).toContain(
    "available hours",
  );
  expect(deps.client.send).not.toHaveBeenCalled();
});
