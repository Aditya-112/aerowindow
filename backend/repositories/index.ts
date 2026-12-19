import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";
import { datasetSchema, type Dataset } from "../../packages/shared/index";
export interface Repository {
  load(): Promise<Dataset | null>;
  save(data: Dataset): Promise<void>;
}
function normalized(data: Dataset): Dataset {
  const valid = datasetSchema.parse(data);
  return {
    ...valid,
    observations: [
      ...new Map(
        valid.observations.map((o) => [
          `${o.stationId}#${o.pollutant}#${o.measuredAt}`,
          o,
        ]),
      ).values(),
    ],
  };
}
export class LocalRepository implements Repository {
  private data: Dataset | null = null;
  async load() {
    return this.data ? structuredClone(this.data) : null;
  }
  async save(data: Dataset) {
    this.data = structuredClone(normalized(data));
  }
}
export class FileRepository implements Repository {
  constructor(private directory = ".data") {}
  async load(): Promise<Dataset | null> {
    try {
      return datasetSchema.parse(
        JSON.parse(
          await readFile(join(this.directory, "current.json"), "utf8"),
        ),
      );
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }
  async save(input: Dataset) {
    const data = normalized(input);
    await mkdir(join(this.directory, "history"), { recursive: true });
    const version = randomUUID();
    const temp = join(this.directory, `${version}.tmp`);
    const content = JSON.stringify(data);
    await writeFile(
      join(
        this.directory,
        "history",
        `${data.updatedAt.replace(/:/g, "-")}-${version}.json`,
      ),
      content,
      { mode: 0o600 },
    );
    await writeFile(temp, content, { mode: 0o600 });
    await rename(temp, join(this.directory, "current.json"));
  }
}
export class DynamoRepository implements Repository {
  constructor(
    private db = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
      marshallOptions: { removeUndefinedValues: true },
    }),
    private tables = {
      stations: process.env.STATIONS_TABLE!,
      observations: process.env.OBSERVATIONS_TABLE!,
      grounds: process.env.GROUNDS_TABLE!,
      forecasts: process.env.FORECASTS_TABLE!,
      snapshots: process.env.SNAPSHOTS_TABLE!,
    },
  ) {}
  private async write(table: string, items: Record<string, unknown>[]) {
    for (let i = 0; i < items.length; i += 25) {
      let pending = items
        .slice(i, i + 25)
        .map((Item) => ({ PutRequest: { Item } }));
      for (let attempt = 0; pending.length && attempt < 5; attempt++) {
        const result = await this.db.send(
          new BatchWriteCommand({ RequestItems: { [table]: pending } }),
        );
        pending = (result.UnprocessedItems?.[table] ?? []) as typeof pending;
        if (pending.length)
          await new Promise((r) => setTimeout(r, 100 * 2 ** attempt));
      }
      if (pending.length)
        throw new Error(
          "DynamoDB ingestion incomplete; previous snapshot remains published",
        );
    }
  }
  async save(input: Dataset) {
    const data = normalized(input),
      version = randomUUID(),
      datasetId = `snapshot#${version}`,
      ttl = Math.floor(Date.now() / 1000) + 7 * 86400;
    const rows: Record<string, unknown>[] = [];
    const counts: Record<string, number> = {};
    for (const section of [
      "stations",
      "observations",
      "grounds",
      "forecasts",
    ] as const) {
      const records = data[section];
      counts[section] = records.length;
      await this.write(
        this.tables[section],
        records.map((record) => ({
          ...record,
          ...("pollutant" in record
            ? { stationPollutant: `${record.stationId}#${record.pollutant}` }
            : {}),
          datasetUpdatedAt: data.updatedAt,
          ttl,
        })),
      );
      records.forEach((record, i) =>
        rows.push({
          datasetId,
          itemId: `${section}#${String(i).padStart(8, "0")}`,
          section,
          record,
          ttl,
        }),
      );
    }
    await this.write(this.tables.snapshots, rows);

    await this.db.send(
      new PutCommand({
        TableName: this.tables.snapshots,
        Item: {
          datasetId: "active",
          itemId: "manifest",
          version,
          mode: data.mode,
          updatedAt: data.updatedAt,
          warnings: data.warnings,
          counts,
        },
        ConditionExpression:
          "attribute_not_exists(updatedAt) OR updatedAt <= :updatedAt",
        ExpressionAttributeValues: { ":updatedAt": data.updatedAt },
      }),
    );
  }
  async load(): Promise<Dataset | null> {
    const manifest = (
      await this.db.send(
        new GetCommand({
          TableName: this.tables.snapshots,
          Key: { datasetId: "active", itemId: "manifest" },
          ConsistentRead: true,
        }),
      )
    ).Item;
    if (!manifest) return null;
    const sections: Record<string, unknown[]> = {
      stations: [],
      observations: [],
      grounds: [],
      forecasts: [],
    };
    let start: Record<string, unknown> | undefined;
    do {
      const result = await this.db.send(
        new QueryCommand({
          TableName: this.tables.snapshots,
          KeyConditionExpression: "datasetId = :id",
          ExpressionAttributeValues: { ":id": `snapshot#${manifest.version}` },
          ExclusiveStartKey: start,
          ConsistentRead: true,
        }),
      );
      for (const item of result.Items ?? []) {
        if (typeof item.section !== "string" || !(item.section in sections))
          throw new Error("Invalid snapshot section");
        sections[item.section].push(item.record);
      }
      start = result.LastEvaluatedKey;
    } while (start);
    for (const [section, count] of Object.entries(
      manifest.counts as Record<string, number>,
    ))
      if (sections[section]?.length !== count)
        throw new Error(
          "Published snapshot is incomplete or expired; ingestion is required",
        );
    return datasetSchema.parse({
      mode: manifest.mode,
      updatedAt: manifest.updatedAt,
      warnings: manifest.warnings,
      ...sections,
    });
  }
}
export const repository: Repository =
  process.env.REPOSITORY === "dynamo"
    ? new DynamoRepository()
    : process.env.DATA_MODE === "live" || process.env.REPOSITORY === "file"
      ? new FileRepository()
      : new LocalRepository();
