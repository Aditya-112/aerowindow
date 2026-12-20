import "dotenv/config";
import { validateEnvironment } from "../backend/schemas/env";
import { spawnSync } from "node:child_process";

const config = validateEnvironment();
const env = process.env;
const present = (key: string) => Boolean(env[key]?.trim());
const errors: string[] = [];
const key = present("OPENAQ_API_KEY");
const ssm = present("OPENAQ_PARAMETER") && !key;
const model = present("BEDROCK_MODEL_ID");
const auth = present("VITE_AUTH_AUTHORITY");
if (config.DATA_MODE === "live" && !key && !ssm)
  errors.push("Live mode needs OPENAQ_API_KEY or OPENAQ_PARAMETER.");
if (env.VITE_AUTH_AUTHORITY?.includes("/.well-known/"))
  errors.push("Use the issuer URL without the discovery path.");
if (auth !== present("VITE_AUTH_CLIENT_ID"))
  errors.push("Set both frontend OIDC fields or leave both empty.");
if (config.REPOSITORY === "dynamo") {
  for (const name of [
    "STATIONS",
    "OBSERVATIONS",
    "FORECASTS",
    "SNAPSHOTS",
    "PLANS",
    "GROUNDS",
  ])
    if (!present(name + "_TABLE")) errors.push("Missing " + name + "_TABLE");
}
if (
  config.PORT !== 3001 &&
  !present("VITE_DEV_API_TARGET") &&
  !present("VITE_API_URL")
)
  errors.push(
    "Set VITE_DEV_API_TARGET in PowerShell for a custom backend port.",
  );
console.log({
  mode: config.DATA_MODE,
  repository:
    config.DATA_MODE === "live" && config.REPOSITORY === "local"
      ? "file"
      : config.REPOSITORY,
  openAQ: key ? "key present" : ssm ? "SSM configured" : "not configured",
  bedrock: model ? "model configured" : "off",
  awsCLI:
    spawnSync("aws", ["--version"], { timeout: 5000 }).status === 0
      ? "installed"
      : "unavailable",
  frontend: present("VITE_API_URL") ? "external API configured" : "local proxy",
  signIn: auth ? "configured" : "off",
});
for (const error of errors) console.error(error);
if (errors.length) process.exitCode = 1;
else
  console.log(
    "Local configuration consistent. Credentials and connectivity were not tested.",
  );
