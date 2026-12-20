import assert from "node:assert/strict";
const api = new URL(process.env.VITE_API_URL);
const origin = new URL(process.env.ALLOWED_ORIGIN).origin;
assert.equal(api.protocol, "https:");
assert.equal(api.origin, process.env.VITE_API_URL);
const token = process.env.SMOKE_ACCESS_TOKEN;
async function check(path, status, headers = {}, method = "GET") {
  const start = performance.now();
  const r = await fetch(new URL("/api/" + path, api), {
    headers: { Origin: origin, ...headers },
    method,
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  console.log(
    method,
    path,
    r.status,
    Math.round(performance.now() - start),
    "ms",
  );
  assert.equal(r.status, status);
  return r;
}
assert.equal((await (await check("health", 200)).json()).status, "ok");
await check("dashboard", 401);
const pre = await check(
  "dashboard",
  204,
  {
    "Access-Control-Request-Method": "GET",
    "Access-Control-Request-Headers": "authorization",
  },
  "OPTIONS",
);
assert.equal(pre.headers.get("access-control-allow-origin"), origin);
await check("plans", 401);
await check("dashboard", 401, { Authorization: "Bearer deliberately-invalid" });
const rejected = await fetch(new URL("/api/dashboard", api), {
  method: "OPTIONS",
  headers: {
    Origin: "https://example.invalid",
    "Access-Control-Request-Method": "GET",
  },
  redirect: "error",
  signal: AbortSignal.timeout(15000),
});
assert.ok(
  !["*", "https://example.invalid"].includes(
    rejected.headers.get("access-control-allow-origin"),
  ),
);
if (process.argv.includes("--public")) {
  console.log("Public checks passed. Authenticated checks skipped.");
  process.exit(0);
}
if (!token)
  throw new Error(
    "Authenticated checks require SMOKE_ACCESS_TOKEN in the process environment",
  );
for (const path of ["dashboard", "plans"]) {
  const r = await check(path, 200, { Authorization: "Bearer " + token });
  assert.equal(r.headers.get("access-control-allow-origin"), origin);
  const data = await r.json();
  if (path === "dashboard") {
    assert.equal(data.mode, "live");
    assert.ok(data.observations.length && data.forecasts.length);
    const age = Date.now() - Date.parse(data.updatedAt);
    assert.ok(age >= -60000 && age < 3600000, "Stale ingestion");
    assert.ok(
      data.forecasts.some((f) => Date.parse(f.forecastTime) > Date.now()),
      "No upcoming forecasts",
    );
  } else assert.ok(Array.isArray(data));
}
