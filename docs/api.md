# API contract

Base URL: local `/api` via Vite, or the SAM `ApiUrl` output. JSON request bodies. All successful routes return status 200. Malformed JSON and invalid Zod inputs return 400. Unknown routes return 404. Provider/Bedrock/service failures return 503 with `{ "error": "..." }`. Local adapter limits request bodies to 16 KiB. HTTP API applies CORS to the exact configured Amplify origin and throttles requests.

## GET /health

Returns `status: ok`, `mode: demo|live`, `assistant: boolean`. This is process/configuration health, not an upstream provider probe.

## GET /dashboard

Returns mode, ingestion timestamp, request timestamp (`now`), warnings, stations, observations, grounds, forecasts and per-ground results. Each result includes PM2.5 and PM10 estimates, classification, score breakdown, contributions and exclusions. `value: null` means insufficient evidence, never zero pollution. `measuredAt` and `fetchedAt` are distinct. All timestamps are UTC ISO strings; presentation and availability use Asia/Kolkata.

## POST /plan

```json
{
  "groundIds": ["nsut", "dda", "park"],
  "date": "2026-12-20",
  "earliest": 9,
  "latest": 17,
  "duration": 2,
  "maxTravelKm": 5,
  "activity": "Cricket practice",
  "preference": "balanced"
}
```

Use an available future forecast date. Duration is 1–8 integer hours. Earliest 0–23, latest 1–24; duration must fit. Maximum ten ground IDs. Activity: Cricket practice, Football, Running, Walking. Preference: balanced, air, nearby. The UI exposes common 1–4 hour durations.

Returns `{windows, excluded, message, policy}`. Windows include ground ID/name, UTC start/end, mean/peak PM2.5, horizon-adjusted evidence, travel, normalized ranking cost, concentration-time exposure proxy and reasons. Empty windows are a successful, explicit refusal. Unknown ground IDs and unsupported forecast dates cannot produce a recommendation.

## POST /assistant

Body `{ "message": "Find a two-hour cricket window tomorrow..." }` with 1–2000 characters. Returns `{available, message, tools}`. Without a model identifier returns available=false, never a fabricated LLM response. Configured but inaccessible Bedrock returns 503. No conversation history is stored. Each request is independent.

Seven tools: findGrounds, getAirQuality, getForecast, getReliability, compareGrounds, recommendWindow, compareExposure. Tool schemas are runtime-validated. Selection tools accept `groundIds`; recommendation uses the planner contract. compareExposure accepts bounded nonnegative concentrations and a positive duration, returning a concentration-time proxy only. It does not estimate inhalation or health risk.

## POST /simulate

Body: `{groundId, stationId, ageHours, distanceKm, concentration, planner?}`. Returns simulated=true, before/after estimates including contributions, and before/after deterministic plans. Supports up to 12 hours/20 km/1000 µg/m³. No persistent observations change. Regional forecasts remain unchanged. Production routes require a valid JWT except health.

Assistant responses now include plans (deterministic tool output), toolEvents (completed/failed and duration), evidence references, data mode, and token usage. No structured plan is produced unless recommendWindow actually executed.
