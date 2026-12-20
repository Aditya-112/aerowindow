# Test evidence, 20 December 2026

## Live providers, local server

The final npm run check:live reported 7 stations, 440 valid hours across sensors and 288 venue-hour forecasts (4 × 72). All four illustrative venues had PM2.5 evidence. Sources included NSIT Dwarka CPCB 5622 and Dwarka Sector 8 DPCC 6931. The expanded sample had 120 PM2.5, 101 PM10, 122 NO2 and 97 SO2 observations. No NH3 observations were present. Weather and air forecasts matched by timestamp. This response did not require a second station page.

A separate npm run ingest at 07:02:59 UTC produced 440 readings. Four of seven stations supported a numerical station index through 06:30 UTC. The other three correctly returned null. These are unofficial computations, not published government readings. Forecast issue time was unavailable. Venue coordinates remain illustrative.

Six consecutive local HTTP GET /api/dashboard requests using this file cache returned 200 in 167, 85, 74, 62, 54 and 57 ms including body parsing. Median 68 ms, 0/6 errors. No concurrency or cloud latency conclusion. An earlier six-hour provider refresh took 6,763 ms with the smaller dataset.

Two overlapping snapshots yielded 120 PM2.5 validation targets and zero eligible predictions with evidence available by target time. Nearest, persistence, static IDW and spatiotemporal IDW coverage were all zero. MAE and RMSE are undefined. Forecast accuracy and calibrated uncertainty remain unknown.

## Local and mocked checks

Vitest passed 47 tests in six files. AWS SDK mocks exercise subscription confirmation, opt-in, conditional duplicate suppression, user partition selection and assistant tool behavior. Playwright runs in synthetic demo mode with local API and Chrome. An initial 25/26 run timed out navigating to the phone transparency page. A subsequent expanded run passed 28/28, including save and calendar export on desktop and mobile. Test plans use a separate ignored local file.

AWS SAM CLI 1.175.0 from .tools validated both templates with lint. The main build packaged four Node 24 arm64 handlers. No resources were deployed.

## Read-only AWS checks

AWS CLI v2.44.5, profile aerowindow, Mumbai. STS succeeded. Bedrock reported the Nova Lite APAC profile active and the base model requires an inference profile. No model invocation. Inventory and SSM requests returned AccessDenied. Preflight exited 1. Origin and client settings were unavailable. Cloud smoke tests, token lifecycle, DynamoDB, ingestion schedule, SNS email, CloudWatch and hosted frontend remain unverified.

## Local build checks

ESLint passed. TypeScript and the Vite production build passed after correcting the mocked SDK overload in the alert tests. The Lambda bundle and SAM build succeeded. No AWS SDK call in a unit test establishes deployed permissions.

## Pilot recheck after updated SSO access

CLI identity, stack, Cognito pool, selected client and Amplify reads succeeded. No regional stacks or apps were listed. The existing app client has a CloudFront callback, no sign-out URL and code flow without a secret. The public discovery endpoint confirmed the issuer. SSM returned ParameterNotFound. The approved SecureString write and Amplify CreateApp both returned AccessDenied. The read-only PowerShell Check stopped on the missing parameter and origin. No stack or live hosted authentication could be tested. Bootstrap, Deploy, Publish and Verify have not been run end to end.

A fresh local live ingestion at 07:27:13 UTC returned 440 readings from 7 stations. The Vite proxy returned health in live mode with the assistant disabled, 288 forecast rows and a deterministic rejection of the 90-minute football scenario. Three overlapping snapshots still gave zero eligible historical predictions. Unit tests passed 47/47, frontend and Lambda builds succeeded and SAM built all four functions.

## 20 December, 07:45 UTC — Mumbai bootstrap retry

The approved bootstrap passed SAM lint and the provider check. SSM created version 1 of /aerowindow/openaq-api-key as a Standard SecureString. A separate process with OPENAQ_API_KEY removed fetched the encrypted parameter through the AWS SDK, decrypted it in memory and successfully queried OpenAQ and Open-Meteo.

The local .lambda/api.js bundle ran with the live provider and local file repository. At 07:45:50 UTC it ingested 422 hourly observations from 7 stations and 288 forecast rows. Health, dashboard and planning returned 200. Dashboard took 66 ms and the single planning call took 199 ms in process. For 90 minutes of football at NSUT on 21 December, 06:00–10:00 IST, the engine rejected every window. These timings exclude API Gateway and cloud execution. Four historical snapshots still yielded zero eligible time-separated predictions.

A PKCE authorization request against the real Cognito client and its existing CloudFront callback redirected to /login (302), and the hosted sign-in page responded 200. No credentials were submitted or tokens issued. Amplify rejected tagged creation due to missing amplify:TagResource. Creation without a tag was also denied. A fresh inventory showed no AeroWindow app or active stack. Cloud sign-in, public API, persistence, scheduler and end-to-end acceptance remain untested.

## Amplify creation and backend attempt

Amplify app dae75nezlvix created in ap-south-1. Existing public Cognito client updated and checked. All preflight checks passed for the backend. The provider check produced 422 measurements from 7 stations and 288 venue-hour forecasts. A PKCE authorization request with the new Amplify redirect returned 302 to /login and 200 on the hosted login page. No end-user sign-in or token exchange took place.

Amplify ListBranches and CreateBranch were denied. The assigned URL returned HTTP 404 without the application. SAM deploy stopped at cloudformation:GetTemplate for its managed packaging stack. An explicit private S3 bucket was absent and s3:CreateBucket was denied. CloudFormation ValidateTemplate was denied. The active stack list remained empty. The pilot prerequisite template passed local cfn-lint. The revised SAM template passed local lint validation and all four functions built. There is no deployed backend, authenticated dashboard, scheduled ingestion or cloud persistence result. The localhost health check returned 200 in live mode.

## Mumbai release recheck

The production branch was created. Amplify returned the default Welcome page, HTTP 200, with zero jobs. CreateDeployment was denied for the deployments child path. No public backend URL exists. AWS ValidateTemplate accepted both templates. Local SAM lint/build, ESLint, TypeScript, production frontend build and all 47 Vitest tests passed. Local browser checks at 1440 and 390 px rendered the live dashboard and 90-minute planner with no page errors or horizontal overflow. The local live API returned 440 observations and 288 forecast records. Both widths rendered the indoor alternative. The separate static preview was also browser-tested at both widths before its data refresh. The release archive uses the 08:31 UTC data refresh with 422 observations, 7 stations and 288 forecast records. No authenticated cloud test or hosted application success is claimed.

## Amplify job 1 — public release, 20 December 2026

Revision 0acfa59 on codex/local-setup matched the fetched GitHub branch. Amplify job 1 succeeded at 15:21:32 IST. Public URL https://main.dae75nezlvix.amplifyapp.com/ served AeroWindow, HTTP 200. The public build contains a snapshot from 15:21 IST with 7 stations, 422 hourly observations and 288 venue-hour forecasts. No automatic refresh or private features are enabled.

Chrome checks at 1440 and 390 pixels verified the application title, dashboard, ground selection, map markers, comparison, evidence, simulation controls, 90-minute planner, assistant unavailable state and transparency page. No page errors were observed. The planner returned the indoor alternative. The snapshot can age out of eligibility.

Locally executed SAM bundle using live SSM credentials and local file persistence returned 200 for health, dashboard and plan at 09:53 UTC. The local historical validator had 5 eligible targets out of 130. Its coverage of 3.85% is inadequate for calibration or performance claims.

Backend blocker: Mumbai CloudFormation DescribeStacks returned no stacks. The named prerequisite stack was absent in Mumbai and N. Virginia, and the 17-region inventory was empty. The dedicated Mumbai bucket and named deployment role were absent. The SSO role could not create the S3 bucket or prepare the prerequisite change set. Cloud API, persistent user plans, login callback completion and scheduled ingestion remain unverified.

## Amplify job 2 and Mumbai release retry

The existing Mumbai bucket was verified with the expected account owner. SAM uploaded the Lambda bundle and template. The backend change set failed before execution because CloudFormation could not assume AeroWindowPilotCloudFormation. IAM ListRoles omitted it. The role-only recovery template passed cfn-lint and AWS ValidateTemplate. The current SSO role was denied CreateChangeSet for the prerequisite stack. The new Check stage correctly fails on the role after passing other configuration and bucket checks.

Amplify job 2 succeeded. The public preview contains 439 observations at 7 stations and 288 venue-hour forecast records retrieved at 13:17 UTC (18:47 IST) on 20 December 2026. The newest hourly measurement ended at 11:30 UTC (17:00 IST). Chrome returned 200 for the actual dashboard at 1440 and 390 px. Both widths passed the ground selector, map, comparison, evidence, simulation, 90-minute planner, unavailable-assistant state and transparency checks with no page errors. No authenticated backend or scheduled refresh was tested.
