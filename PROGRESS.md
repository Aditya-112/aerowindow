# Project status

## User-owned Free Plan release

- Deployed AeroWindow to the verified new project in Mumbai. The backend, Cognito Lite and Amplify are live. The Free Plan remains active. Ingestion runs hourly with Bedrock, SNS and Stations continuous backups disabled.
- Verified live sign-in, sign-out and dashboard data in desktop and mobile Chrome. Verified protected plans, evidence comparison, simulation and the recommendation API.
- Published a separate no-login judge demo that replays a public environmental snapshot and added access from the main sign-in page. See [deployment status](DEPLOYMENT_STATUS.md) for links, verification and redeployment details.

## macOS Mumbai release preparation

- Started `deployment-fix` from `237ddaebbcd7d29f205c993a5bd59b625f670fd5`. The existing pilot script now selects macOS or Windows tools. The connected hosting build checks the API and Cognito values and uses Node 24 on Amplify.
- Verified the live-data snapshot preview in fresh desktop and mobile Chrome contexts. Local demo, Lambda packaging and SAM validation work on Apple Silicon.
- These checks prepared the code for the later user-owned AWS deployment documented above.

## Implemented

- Responsive map, ground comparison, reliability inspector and activity planner.
- Continuous-window ranking with evidence checks, exclusion reasons and indoor alternatives.
- What-if simulation using the spatial, reliability and planning engines.
- OpenAQ/Open-Meteo adapters, atomic local caching, history export and immutable DynamoDB snapshots.
- Optional Bedrock requests with bounded tool execution, structured plans and evidence references.
- OIDC sign-in, protected production routes, SAM infrastructure and Amplify/CI configuration.

## Local verification

The test suite covers algorithms, providers, persistence, tool orchestration and browser interactions. Cloud transports are mocked in automated tests. See [testing notes](docs/testing.md) for commands and scope.

Previous environment reported passing checks for lint, TypeScript, 38 backend tests, 26 browser tests, frontend and Lambda builds, and SAM validation/build.

## Credential-free development pass (2026-12-20)

- Fixed future forecast retrieval timestamps passing the freshness filter. Dashboard time is captured after acquisition, so fresh data remains eligible. Added a regression case. Ranking weights, UI and SAM resources are unchanged.
- Local Vite now binds to http://127.0.0.1:5173. Playwright uses loopback, disables Bedrock even with a configured .env and allows ten seconds for assertions. A two-worker run timed out waiting for dashboard content in one mobile test. The final Windows single-worker run passed 26/26 without retries. Parallel timing remains unverified.
- Added npm run check:config with no credential values in its normal report. Verified demo success and missing live key failure. Improved AWS CLI diagnostics and required ground evidence and upcoming forecast data for check:live. Both public Open-Meteo endpoints returned 72 hours with expected units in a campus spot check.
- Passed lint, typecheck, 39 Vitest tests, frontend build, Lambda bundle, SAM validate --lint and SAM build. Installed SAM CLI 1.175.0 in ignored .tools via a Python venv. AWS CLI v2 is separate and still needed for the login workflow.
- See [Windows setup](docs/windows.md) for all environment fields, OpenAQ, Bedrock and PowerShell commands. No credentials added or resources deployed. Next verify authenticated station coverage, authorized model tool calls and the cloud integrations listed below.

## Windows handoff (2026-12-20, baseline 53a667d)

- Local clone on branch codex/local-setup. No remote fork, push, deployment, or changes to application code, infrastructure or dependency versions.
- Node 24.19.0 and npm ci installed 344 packages. Copied .env.example to ignored .env with DATA_MODE=demo, REPOSITORY=local and PORT=3001. No secrets added. Run npm run dev and open http://localhost:5173. The Vite proxy returned healthy demo status, assistant disabled and four dashboard grounds.
- ESLint reported no issues. All 38 Vitest tests passed. npm run build completed TypeScript and Vite checks. npm run build:lambda bundled all four handlers.
- npm run test:e2e -- --workers=3 passed 24/26 during concurrent builds. Mobile assertions in e2e/app.spec.ts at lines 68 and 78 timed out waiting for the unavailable planning service message and Estimated PM2.5. Both passed on a one-worker retry. Investigate timing under load before changing assertions. No persistent UI failure reproduced.
- npm flagged deprecated ESLint 9 and pending esbuild script approvals. Builds worked without changing policy. AWS and SAM CLIs were absent from PATH and Makefile assumes an untracked .tools/bin/sam. Use the SAM validate and build commands in .github/workflows/ci.yml with a separately installed CLI. Earlier SAM results were not reproduced here.
- Next check live coverage with DATA_MODE=live, OPENAQ_API_KEY and npm run check:live. Open-Meteo needs no key in this adapter. For AWS use AWS_PROFILE or the default credential chain, AWS_REGION and npm run check:aws. Configure OPENAQ_PARAMETER for SSM, BEDROCK_MODEL_ID and permitted ARN for model access. SAM supplies DynamoDB table names. Match VITE_API_URL, VITE_AUTH_AUTHORITY and VITE_AUTH_CLIENT_ID to the deployed API and OIDC settings. GROUNDS_FILE is optional. See docs/configuration.md.
- Review backend/engines/planner.ts freshness filtering before live rollout. Negative ages pass the six-hour check when fetchedAt is in the future. Add a clock-skew test and decide the tolerance. No algorithm changes made.


## Desktop production pass, 20 December 2026

Live feeds, 26-hour station evidence, coverage-gated station AQI, scheduling constraints, calendar export, saved plans and review logic are implemented. The local development identity is shared on loopback. Cloud user isolation and confirmed notifications need deployed verification. Bedrock metadata was readable. No inference was requested.

See [test results](TEST_RESULTS.md) and [remaining work](REMAINING_WORK.md). AWS deployment is pending inventory permissions, verified configuration, successful preflight and explicit approval. No cloud changes were made in this pass.

## Mumbai pilot follow-up

The [PowerShell pilot runbook](PILOT_DEPLOYMENT.md) supersedes the generic setup for this account. Identity Center read permissions now work. Existing public code-flow client verified. Corrected the local issuer and login origin and reduced the requested scopes to openid and email. No active regional CloudFormation stacks or Amplify apps were listed. Standalone Lambda, HTTP API and table inventory was denied. The SSM parameter was absent. The pilot was approved with Bedrock and SNS disabled. Both initial writes were denied by IAM. No cloud resources were created. Use npm run dev:live for local testing.

## Pilot status after the second permissions update

Created the approved Mumbai OpenAQ SecureString and verified the packaged local ingestion path using that parameter. The original tagging policy omitted amplify:TagResource. The revised local review file includes it. Hosting is blocked at tagged CreateApp. No CloudFormation stack or public AeroWindow URL was created. See TEST_RESULTS.md for the live checks and their limits.

## Amplify and Cognito update

Created the AeroWindow Amplify app, configured the existing Cognito client and verified the new PKCE login redirect. Backend preflight passed. Deployment is blocked by branch and packaging permissions. See the current administrator handoff in PILOT_DEPLOYMENT.md. The assigned URL is not serving AeroWindow yet.

## Main branch created

The production branch exists. AWS denied CreateDeployment on its child deployment path. The assigned domain serves a generic Welcome page, not AeroWindow. The administrator stack, role and bucket remain absent from the active account. See PILOT_DEPLOYMENT.md for the corrected access file and TEST_RESULTS.md for local and AWS checks.

## Hosted preview available

Amplify job 1 from 0acfa59 succeeded. The public URL https://main.dae75nezlvix.amplifyapp.com/ now serves the timestamped environmental snapshot and in-browser planner. Both browser widths passed smoke tests. Reconcile the missing prerequisite stack using its exact ARN before backend deployment. Use normal Publish after the API passes smoke checks.

## Mumbai release retry and job 2

S3 packaging now works. The deployment role was absent from IAM inventory and rejected by CloudFormation. The snapshot frontend was refreshed independently and verified on desktop and mobile. Use [MUMBAI_RELEASE.md](MUMBAI_RELEASE.md) for current recovery instructions. Do not recreate the packaging bucket.
