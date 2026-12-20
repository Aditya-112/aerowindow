import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
const region = process.env.AWS_REGION || "ap-south-1";
const profile = process.env.AWS_PROFILE || "aerowindow";
const aws = (...args) =>
  JSON.parse(
    execFileSync(
      "aws",
      [...args, "--profile", profile, "--region", region, "--output", "json"],
      {
        encoding: "utf8",
        timeout: 30000,
        env: { ...process.env, AWS_PAGER: "" },
      },
    ),
  );
const sam =
  [".tools/Scripts/sam.exe", ".tools/bin/sam"].find((p) => existsSync(p)) ||
  "sam";
const checks = {
  identity: () => aws("sts", "get-caller-identity", "--query", "Account"),
  stacks: () =>
    aws(
      "cloudformation",
      "list-stacks",
      "--query",
      "StackSummaries[].StackName",
    ),
  pools: () =>
    aws(
      "cognito-idp",
      "list-user-pools",
      "--max-results",
      "60",
      "--query",
      "UserPools[].Name",
    ),
  hosting: () => aws("amplify", "list-apps", "--query", "apps[].name"),
  parameter: () => {
    const type = aws(
      "ssm",
      "get-parameter",
      "--name",
      process.env.OPENAQ_PARAMETER || "/aerowindow/openaq-api-key",
      "--no-with-decryption",
      "--query",
      "Parameter.Type",
    );
    if (type !== "SecureString") throw Error("Expected SecureString");
  },
  config: async () => {
    const origin = process.env.ALLOWED_ORIGIN;
    if (
      !origin ||
      new URL(origin).origin !== origin ||
      !origin.startsWith("https://")
    )
      throw Error("Invalid origin");
    const issuer = process.env.VITE_AUTH_AUTHORITY;
    const poolPrefix = `https://cognito-idp.${region}.amazonaws.com/${region}_`;
    if (
      !issuer?.startsWith(poolPrefix) ||
      !/^\w+$/.test(issuer.slice(poolPrefix.length)) ||
      !process.env.VITE_AUTH_CLIENT_ID
    ) {
      throw Error("Cognito outputs required");
    }
    const pool = issuer.split("/").pop();
    const metadata = await fetch(issuer + "/.well-known/openid-configuration", {
      signal: AbortSignal.timeout(10000),
    }).then((r) => r.json());
    if (
      metadata.issuer !== issuer ||
      new URL(metadata.authorization_endpoint).origin !==
        process.env.VITE_COGNITO_LOGIN_ORIGIN
    )
      throw Error("Check Cognito issuer and login domain");
    const discovery = aws(
      "cognito-idp",
      "describe-user-pool-client",
      "--user-pool-id",
      pool,
      "--client-id",
      process.env.VITE_AUTH_CLIENT_ID,
      "--query",
      "UserPoolClient.{secret:ClientSecret!=null,flows:AllowedOAuthFlows,callbacks:CallbackURLs,logout:LogoutURLs,scopes:AllowedOAuthScopes,oauth:AllowedOAuthFlowsUserPoolClient,providers:SupportedIdentityProviders}",
    );
    if (
      discovery.secret ||
      !discovery.oauth ||
      !discovery.providers?.includes("COGNITO") ||
      !["openid", "email"].every((scope) =>
        discovery.scopes?.includes(scope),
      ) ||
      discovery.flows.length !== 1 ||
      discovery.flows[0] !== "code" ||
      ![discovery.callbacks, discovery.logout].every((a) =>
        a?.includes(origin + "/"),
      )
    )
      throw Error("Invalid OIDC configuration");
  },
  model: () => {
    if (!process.env.BEDROCK_MODEL_ID && !process.env.BEDROCK_MODEL_ARN) return;
    const p = aws(
      "bedrock",
      "get-inference-profile",
      "--inference-profile-identifier",
      process.env.BEDROCK_MODEL_ID,
    );
    const allowed = [
      p.inferenceProfileArn,
      ...p.models.map((m) => m.modelArn),
    ].sort();
    if (
      p.status !== "ACTIVE" ||
      allowed.join(",") !==
        process.env.BEDROCK_MODEL_ARN.split(",").sort().join(",")
    )
      throw Error("Profile mismatch");
  },
  templates: () => {
    for (const file of ["identity", "template"])
      execFileSync(
        sam,
        [
          "validate",
          "--lint",
          "-t",
          "infrastructure/" + file + ".yaml",
          "--region",
          region,
        ],
        { env: { ...process.env, SAM_CLI_TELEMETRY: "0" } },
      );
  },
};
for (const [name, check] of Object.entries(checks)) {
  try {
    await check();
    console.log(name, "OK");
  } catch (error) {
    console.error(
      name,
      "BLOCKED",
      error.status !== undefined
        ? "Check AWS CLI or SAM diagnostics"
        : error.message,
    );
    process.exitCode = 1;
  }
}
console.log(
  "Read-only checks only. Review inventory, costs and changes before any deployment.",
);
