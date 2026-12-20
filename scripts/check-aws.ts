import "dotenv/config";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
if (!process.env.AWS_PROFILE?.trim()) delete process.env.AWS_PROFILE;
const binary =
  [".tools/aws/bin/aws", ".tools/bin/aws"].find((path) => existsSync(path)) ??
  "aws";
const result = spawnSync(
  binary,
  [
    "sts",
    "get-caller-identity",
    "--output",
    "json",
    ...(process.env.AWS_REGION ? ["--region", process.env.AWS_REGION] : []),
  ],
  { encoding: "utf8", timeout: 20000, env: { ...process.env, AWS_PAGER: "" } },
);
if (result.status !== 0) {
  console.error(
    JSON.stringify({
      status: "blocked",
      profile: process.env.AWS_PROFILE ?? "default credential chain",
      region: process.env.AWS_REGION ?? "not configured",
      message:
        (result.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT"
          ? "AWS CLI missing. Install AWS CLI v2 and reopen PowerShell."
          : "AWS identity could not be verified. Sign in with your existing AWS CLI/Identity Center workflow; never put access keys in source.",
    }),
  );
  process.exitCode = 1;
} else {
  const identity = JSON.parse(result.stdout) as { Account?: string };
  console.log(
    JSON.stringify({
      status: "verified",
      profile: process.env.AWS_PROFILE ?? "default credential chain",
      region: process.env.AWS_REGION ?? "not configured",
      accountSuffix: identity.Account?.slice(-4),
      resourcesCreated: false,
    }),
  );
}
