import { spawn } from "node:child_process";
const mode = process.argv[2];
if (!["live", "demo"].includes(mode)) throw Error("Choose live or demo");
const child = spawn(
  process.execPath,
  [process.env.npm_execpath, "run", "dev"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      DATA_MODE: mode,
      REPOSITORY: "local",
      PORT: "3001",
      WEB_PORT: "5173",
      VITE_DEV_API_TARGET: "http://127.0.0.1:3001",
      VITE_API_URL: "",
      VITE_AUTH_AUTHORITY: "",
      VITE_AUTH_CLIENT_ID: "",
      BEDROCK_MODEL_ID: "",
      PLANS_TABLE: "",
      ALERT_TOPIC_PREFIX: "",
    },
  },
);
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
