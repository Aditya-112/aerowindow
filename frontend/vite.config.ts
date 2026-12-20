import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
const envDir = fileURLToPath(new URL("../", import.meta.url));

function validateHostedBuild(mode: string) {
  const env = loadEnv(mode, envDir, "VITE_");
  const urlKeys = [
    "VITE_API_URL",
    "VITE_AUTH_AUTHORITY",
    "VITE_COGNITO_LOGIN_ORIGIN",
  ];
  const publicKeys = [
    ...urlKeys,
    "VITE_AUTH_CLIENT_ID",
    "VITE_PUBLIC_DEMO_URL",
    "VITE_PUBLIC_SNAPSHOT",
  ];
  for (const key of Object.keys(env)) {
    if (env[key] && !publicKeys.includes(key)) {
      throw new Error(
        `Unexpected frontend environment variable in hosted build: ${key}`,
      );
    }
  }
  if (mode === "public-demo") {
    const connectedKeys = [...urlKeys, "VITE_AUTH_CLIENT_ID"];
    if (
      env.VITE_PUBLIC_SNAPSHOT !== "1" ||
      connectedKeys.some((key) => env[key])
    ) {
      throw new Error(
        "The public demo requires snapshot mode with no API or authentication configuration",
      );
    }
    return;
  }
  if (env.VITE_PUBLIC_DEMO_URL) urlKeys.push("VITE_PUBLIC_DEMO_URL");
  for (const key of urlKeys) {
    const value = env[key];
    const url = URL.parse(value ?? "");
    const allowPath = key === "VITE_AUTH_AUTHORITY";
    if (
      !url ||
      url.protocol !== "https:" ||
      value !== (allowPath ? url.href.replace(/\/$/, "") : url.origin) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      /(?:^|\.)localhost\.?$|^127\.|^\[::1\]$/.test(url.hostname)
    ) {
      throw new Error(
        `${key} must be a deployed HTTPS URL without a trailing slash`,
      );
    }
  }
  if (!env.VITE_AUTH_CLIENT_ID?.trim()) {
    throw new Error("VITE_AUTH_CLIENT_ID is required for an AWS build");
  }
  if (env.VITE_PUBLIC_SNAPSHOT === "1") {
    throw new Error(
      "An AWS build requires the connected API. Disable VITE_PUBLIC_SNAPSHOT.",
    );
  }
}

export default defineConfig({
  root: "frontend",
  envDir,
  plugins: [
    {
      name: "aws-build-configuration",
      apply: "build",
      config(_, { mode }) {
        if (mode === "aws" || mode === "public-demo") validateHostedBuild(mode);
      },
    },
    react(),
    tailwindcss(),
  ],
  server: {
    port: Number(process.env.WEB_PORT ?? 5173),
    strictPort: true,
    proxy: {
      "/api": process.env.VITE_DEV_API_TARGET ?? "http://127.0.0.1:3001",
    },
  },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          charts: ["recharts"],
          maps: ["leaflet", "react-leaflet"],
          motion: ["framer-motion"],
        },
      },
    },
  },
});
