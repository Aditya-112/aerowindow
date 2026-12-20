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
