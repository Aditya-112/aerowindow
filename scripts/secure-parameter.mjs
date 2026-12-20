import {
  SSMClient,
  GetParameterCommand,
  PutParameterCommand,
} from "@aws-sdk/client-ssm";
import { fromSSO } from "@aws-sdk/credential-provider-sso";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { execFileSync } from "node:child_process";
const profile = "aerowindow",
  region = "ap-south-1";
const account = JSON.parse(
  execFileSync(
    "aws",
    [
      "sts",
      "get-caller-identity",
      "--profile",
      profile,
      "--region",
      region,
      "--output",
      "json",
    ],
    { encoding: "utf8" },
  ),
);
if (
  !account.Account.endsWith("3939") ||
  !account.Arn.includes("assumed-role/AWSReservedSSO_AeroWindowDeveloper_")
)
  throw Error("Unexpected SSO identity");
const client = new SSMClient({ region, credentials: fromSSO({ profile }) });
const Name = "/aerowindow/openaq-api-key";
try {
  const result = await client.send(
    new GetParameterCommand({ Name, WithDecryption: false }),
  );
  if (result.Parameter?.Type !== "SecureString")
    throw Error("Existing parameter has the wrong type. No overwrite.");
  console.log("Using existing SecureString.");
} catch (e) {
  if (e.name !== "ParameterNotFound")
    throw Error("SSM lookup failed: " + e.name);
  const Value = parse(readFileSync(".env")).OPENAQ_API_KEY;
  if (!Value) throw Error("Local key missing.");
  try {
    await client.send(
      new PutParameterCommand({
        Name,
        Value,
        Type: "SecureString",
        Tier: "Standard",
        Overwrite: false,
      }),
    );
    console.log("SecureString created.");
  } catch (err) {
    throw Error("SSM PutParameter failed: " + err.name);
  }
}
