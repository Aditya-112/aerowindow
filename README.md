# AeroWindow

Outdoor activity planning for teams around NSUT, Dwarka. Compare air-quality estimates, inspect station evidence, and find continuous practice windows that fit your schedule.

![Desktop overview](docs/images/overview-desktop.png)

## Local setup

Requires Node.js 24 and npm.

```sh
cd aerowindow
npm ci
cp .env.example .env
npm run dev
```

Open http://localhost:5173. The API runs on port 3001; Vite proxies `/api` requests.

The default demo uses synthetic observations and forecasts. No credentials are needed. Ground locations and travel distances are illustrative. Live mode reports provider failures without substituting demo readings.

## Features

- Map with station observations, ground estimates and contribution weights.
- Ground comparison, reliability details and a what-if simulator.
- Activity planning with duration, availability, travel limits and up to three eligible windows.
- Optional written requests through Amazon Bedrock, using the same planning rules.
- OpenAQ and Open-Meteo adapters, local history, DynamoDB snapshots and OIDC sign-in.

## Configuration

For live observations, set `DATA_MODE=live` and `OPENAQ_API_KEY` in the ignored `.env` file. The optional language service needs a signed-in AWS profile, region and `BEDROCK_MODEL_ID`. Keep provider credentials on the server.

See [configuration](docs/configuration.md) for setup and readiness checks, and [deployment](docs/deployment.md) for SAM and Amplify. Cloud deployment and account integration have not been verified.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run build:lambda
```

Browser tests use Google Chrome and isolated ports 5174/3002. Screenshots and traces go to `test-results/`.

## Project layout

| Directory          | Contents                                              |
| ------------------ | ----------------------------------------------------- |
| `frontend/`        | React views, components and styles                    |
| `backend/`         | API handlers, providers, storage and planning engines |
| `packages/shared/` | Request schemas and shared types                      |
| `infrastructure/`  | SAM template and deployment settings                  |
| `scripts/`         | Ingestion, readiness checks and historical evaluation |
| `e2e/`             | Browser tests                                         |
| `docs/`            | Configuration, methods and operating notes            |

Read the [API reference](docs/api.md), [architecture](docs/architecture.md), [algorithms](docs/algorithms.md), [testing notes](docs/testing.md), [design notes](docs/design.md), and [sources](docs/sources.md).

Reliability scores and activity ceilings are engineering heuristics, not medical safety guarantees. Hourly particulate concentrations are not full Indian AQI. Historical accuracy and uncertainty calibration remain unverified; nearby grounds may share the same regional forecast. Remaining work is listed in [PROGRESS.md](PROGRESS.md).
