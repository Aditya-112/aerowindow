import { afterEach, it, expect, vi } from "vitest";
import { SNSClient } from "@aws-sdk/client-sns";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { notify, preferences } from "../repositories/alerts";
import { route } from "../functions/api";
import { listPlans } from "../repositories/plans";
const owner = "1410eb68-380d-41ca-9c94-e3c08db9d238";
type AsyncClient = { send: (command: { input: unknown }) => Promise<unknown> };
function setup() {
  vi.stubEnv("PLANS_TABLE", "test");
  vi.stubEnv("ALERT_TOPIC_PREFIX", "test-");
  return {
    sns: vi.spyOn(SNSClient.prototype as unknown as AsyncClient, "send"),
    db: vi.spyOn(
      DynamoDBDocumentClient.prototype as unknown as AsyncClient,
      "send",
    ),
  };
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it("does not contact SNS without opt-in", async () => {
  const { db, sns } = setup();
  db.mockResolvedValue({ Item: { enabled: false } });
  await notify(owner, "a", 1);
  expect(sns).not.toHaveBeenCalled();
});
it("rejects pending subscriptions before writing preferences", async () => {
  const { db, sns } = setup();
  sns.mockResolvedValue({
    Subscriptions: [
      { Protocol: "email", SubscriptionArn: "PendingConfirmation" },
    ],
  });
  await expect(preferences(owner, { enabled: true })).rejects.toThrow(
    "Confirm",
  );
  expect(db).not.toHaveBeenCalled();
});
it("sends once when a concurrent cooldown claim fails", async () => {
  const { db, sns } = setup();
  const subscribed = {
    Subscriptions: [
      { Protocol: "email", SubscriptionArn: "test-" + owner + ":confirmed" },
    ],
  };
  sns.mockResolvedValue(subscribed);
  db.mockResolvedValueOnce({ Item: { enabled: true } })
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({ Item: { enabled: true } })
    .mockRejectedValueOnce(
      Object.assign(new Error(), { name: "ConditionalCheckFailedException" }),
    );
  await notify(owner, "plan", 100000000);
  await notify(owner, "plan", 100000001);
  expect(
    sns.mock.calls.filter(([cmd]) => cmd.constructor.name === "PublishCommand"),
  ).toHaveLength(1);
  expect(db.mock.calls[1][0].input).toMatchObject({
    ExpressionAttributeValues: { ":before": 78400000, ":p": "plan" },
  });
});
it("binds plan queries to the supplied identity and rejects anonymous access", async () => {
  const { db } = setup();
  await expect(route("GET", "/api/plans", undefined)).rejects.toThrow(
    "Sign in",
  );
  db.mockResolvedValue({ Items: [] });
  await listPlans(owner);
  expect(db.mock.calls[0][0].input).toMatchObject({
    ExpressionAttributeValues: { ":o": owner },
  });
});
