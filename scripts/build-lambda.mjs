import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
await mkdir(".lambda", { recursive: true });
await build({
  entryPoints: ["backend/functions/api.ts"],
  bundle: true,
  platform: "node",
  target: "node24",
  format: "cjs",
  outfile: ".lambda/api.js",
  minify: true,
});
await writeFile(
  ".lambda/package.json",
  JSON.stringify({
    name: "aerowindow-lambda",
    version: "1.0.0",
    type: "commonjs",
  }),
);
console.log("Bundled .lambda/api.js for all four Lambda resources.");
