import {
  SNSClient,
  ListSubscriptionsByTopicCommand,
  PublishCommand,
} from "@aws-sdk/client-sns";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { z } from "zod";
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const sns = new SNSClient({ maxAttempts: 1 });
const key = (owner: string) => ({
  TableName: process.env.PLANS_TABLE!,
  Key: { owner, id: "alerts" },
});
async function confirmed(owner: string) {
  if (
    !process.env.ALERT_TOPIC_PREFIX ||
    !z.string().uuid().safeParse(owner).success
  )
    return null;
  const TopicArn = process.env.ALERT_TOPIC_PREFIX + owner;
  const page = await sns.send(
    new ListSubscriptionsByTopicCommand({ TopicArn }),
  );
  const sub = page.Subscriptions?.[0];
  return !page.NextToken &&
    page.Subscriptions?.length === 1 &&
    sub?.Protocol === "email" &&
    sub.SubscriptionArn?.startsWith(TopicArn + ":")
    ? TopicArn
    : null;
}
export async function preferences(owner: string, body?: unknown) {
  if (!process.env.ALERT_TOPIC_PREFIX || !process.env.PLANS_TABLE)
    return { available: false, enabled: false };
  if (body !== undefined) {
    const { enabled } = z.object({ enabled: z.boolean() }).strict().parse(body);
    if (enabled && !(await confirmed(owner)))
      throw Object.assign(
        new Error("Confirm your dedicated email subscription first."),
        { statusCode: 409 },
      );
    await db.send(
      new UpdateCommand({
        ...key(owner),
        UpdateExpression: "SET enabled = :e",
        ExpressionAttributeValues: { ":e": enabled },
      }),
    );
    return { available: true, enabled };
  }
  const result = await db.send(
    new GetCommand({ ...key(owner), ConsistentRead: true }),
  );
  return { available: true, enabled: result.Item?.enabled === true };
}
export async function notify(owner: string, planId: string, now: number) {
  if (!(await preferences(owner)).enabled) return;
  const TopicArn = await confirmed(owner);
  if (!TopicArn) return;
  try {
    await db.send(
      new UpdateCommand({
        ...key(owner),
        UpdateExpression: "SET lastSent = :t, lastPlan = :p",
        ConditionExpression:
          "enabled = :yes AND (attribute_not_exists(lastSent) OR lastSent <= :before) AND (attribute_not_exists(lastPlan) OR lastPlan <> :p)",
        ExpressionAttributeValues: {
          ":yes": true,
          ":t": now,
          ":before": now - 21600000,
          ":p": planId,
        },
      }),
    );
  } catch (e) {
    if ((e as Error).name === "ConditionalCheckFailedException") return;
    throw e;
  }
  await sns.send(
    new PublishCommand({
      TopicArn,
      Subject: "AeroWindow plan review",
      Message:
        "Conditions have changed. Open Saved plans in AeroWindow. Your schedule is unchanged. Disable alerts in the planner or use the unsubscribe link below.",
    }),
  );
}
