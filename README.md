# AeroWindow

Outdoor activity planning for teams around NSUT, Dwarka. Compare air-quality estimates, inspect station evidence, and find continuous practice windows that fit your schedule.

![Desktop overview](docs/images/overview-desktop.png)

## Run AeroWindow on Windows

Install Node.js 24 with npm. Open PowerShell and go to **Desktop → Amazon Winter Hacks → aerowindow**.

```powershell
Set-Location (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Amazon Winter Hacks\aerowindow')
```

If PowerShell is already in **Amazon Winter Hacks**, use `cd .\aerowindow` instead.

On a fresh checkout, install dependencies and create the configuration file if needed.

```powershell
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

### Start the website

From the `aerowindow` folder, run this each time you want to start the demo.

```powershell
npm.cmd run dev:demo
```

Keep PowerShell open and visit [AeroWindow](http://127.0.0.1:5173). The command starts both the website and the API on port 3001. To verify the connection, open the [API health check](http://127.0.0.1:5173/api/health). Press **Ctrl+C** in PowerShell to stop both servers.

The demo uses synthetic observations and forecasts and requires no credentials. Ground locations and travel distances are illustrative. For live observations, configure your OpenAQ key using the [Windows setup guide](docs/windows.md), then run `npm.cmd run dev:live` instead. Live mode reports provider failures without substituting demo readings.

### macOS and Linux

From the folder containing `aerowindow`, run the following commands with Node.js 24 and npm installed.

```sh
cd aerowindow
npm ci
test -f .env || cp .env.example .env
npm run dev:demo
```

## Features

- Map with station observations, ground estimates and contribution weights.
- Ground comparison, reliability details and a what-if simulator.
- Activity planning with duration, availability, travel limits and up to three eligible windows.
- Optional written requests through Amazon Bedrock, using the same planning rules.
- OpenAQ and Open-Meteo adapters, local history, DynamoDB snapshots and OIDC sign-in.

## Configuration

For live observations, set `DATA_MODE=live` and `OPENAQ_API_KEY` in the ignored `.env` file. The optional language service needs a signed-in AWS profile, region and `BEDROCK_MODEL_ID`. Keep provider credentials on the server.

Open the [live application](https://main.d29kpr7h69c1vt.amplifyapp.com/) with an email-verified Cognito account, or use the [public judge demo](https://demo.d29kpr7h69c1vt.amplifyapp.com/) without signing in. The demo replays an OpenAQ and Open-Meteo snapshot. See [deployment status](DEPLOYMENT_STATUS.md) for AWS verification and [configuration](docs/configuration.md) for local setup.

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

## Planning and deployment update

Select a duration in half-hour steps, set optional weather limits and compare up to three eligible windows. Saving rechecks eligibility and keeps the original event. The local app uses one loopback identity with separate demo and live files. AWS uses the authenticated subject. The AWS scheduler rechecks plans following ingestion. Alerts require explicit consent, dedicated SNS setup and opt-in.

The live station panel uses trailing hourly evidence and [IMD table 3.1](https://mausam.imd.gov.in/imd_latest/contents/pdf/emrc_sop.pdf#page=9). The adapter requests PM2.5, PM10, NO2, SO2 and NH3 in compatible units. It withholds a numerical overall estimate without three eligible species including a particulate, or when an upper band lacks a finite endpoint. Concentrations used for planning remain separate. The extra short-window calculator requires 16 hours of daily coverage and all eight trailing hours for CO and ozone. The live feed does not currently request those gases or lead.

See [remaining work](REMAINING_WORK.md), [test evidence](TEST_RESULTS.md), [AWS console](AWS_SETUP.md), [deployment](DEPLOYMENT_GUIDE.md), [configuration](ENV_SETUP.md), [cost assumptions](AWS_COST_ESTIMATE.md) and [demo](HACKATHON_DEMO.md).

### Proposed AWS architecture

```mermaid
flowchart LR
  Browser --> Amplify
  Browser -->|Code and PKCE| Cognito
  Browser -->|Access token| Gateway[HTTP API]
  Gateway --> Query
  Gateway --> Recommendation
  Gateway --> Assistant
  Assistant -->|Optional| Bedrock
  Query --> DynamoDB
  Recommendation --> DynamoDB
  Assistant --> DynamoDB
  Scheduler --> Ingestion
  Ingestion --> SSM
  Ingestion --> DynamoDB
  Ingestion -->|Opt-in| SNS
  Ingestion --> CloudWatch
```

### Evidence and decision flow

```mermaid
flowchart TD
  OpenAQ --> Hours[Validate sensor units and complete hours]
  Hours --> Index[Station subindices and coverage gate]
  Hours --> Estimate[Distance and freshness estimate]
  OpenMeteo --> Join[Match forecast and weather by time]
  Estimate --> Gate[Evidence and availability checks]
  Join --> Gate
  Gate --> Rank[Rank continuous eligible windows]
  Rank --> Save[User confirms selection]
  Save --> Calendar[Calendar export]
  Save --> Review[Scheduled review]
  Review --> Suggest[Suggest changes only]
```

Follow [deployment status](DEPLOYMENT_STATUS.md) for the user-owned AWS Free Plan release. [The Mumbai pilot runbook](MUMBAI_RELEASE.md) records the earlier release in a different account. Run `npm run dev:live` for a loopback live provider test or `npm run dev:demo` for simulated evidence.
