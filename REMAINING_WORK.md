# AeroWindow remaining work

See the implementation record below for current status. Unchecked items still require work or verification.

## Initial audit before changes, 20 Dec 2026

1. Providers. Live OpenAQ and both Open-Meteo feeds responded. Existing bounded HTTP and venue metadata. Fix discovery pagination, validate hours, inspect freshness and obtain verified venue sources.
2. AWS. SSO works. SAM has four Lambdas, JWT HTTP API, DynamoDB, parameter lookup, scheduler, logs and ingestion alarm. Inventory resources, add Cognito and smoke checks, verify model permissions and hosting.
3. Science. IDW and historical evaluation exist. Partial particulate subindices only. Complete CPCB coverage, independent evaluation and exposure comparisons.
4. Scheduling. Continuous planner exists. Add private persistence, preferences, calendar, reevaluation and opt-in alerts.
5. Assistant. Audit bounded tools, add plan retrieval, structured validation and fallback tests.
6. UI and quality. Existing dashboard, map, evidence and timeline. Test freshness, expiry, mobile and cloud integrations. Run full suite.
7. Release. Document setup, costs, diagrams, demo and measured outcomes. Approval and preflight before deployment. Verify deployed flows.

## Implementation record

- [x] Phase 1. Real provider responses checked. Positive sensor IDs, location pagination, duplicate removal, hour validation, bounded retries and Retry-After checks. Expanded to 26 hours of station history. Preserve venue metadata and explicitly unknown forecast issue time.
- [ ] Supply authoritative venue sources and access checks. No verified venue file was supplied. Open-Meteo issue times remain null. Exercise multi-page discovery against an actual multi-page region.
- [x] Phase 2. Verified CLI v2 Identity Center session, active Bedrock inference profile, SAM lint and build. Added optional Cognito stack, scoped plans access and preflight/smoke scripts.
- [ ] Reconcile inventory and verify permissions, Cognito, parameter, routing approval and hosting. Preflight is blocked. Do not deploy.
- [x] Phase 3. Added station breakpoints, completeness checks, partial-hour exposure, recent-hour coverage adjustment and persistence baseline. Four stations eligible in live sample.
- [ ] Independently validate against reference values, collect time-separated snapshots and historical forecasts. Do not calibrate on these two overlapping ingestions. Numeric severe-band extrapolation withheld.
- [x] Phase 4. Reusable saved inputs, weather limits, 90-minute sessions, ICS, local persistence, DynamoDB implementation, scheduled review and optional SNS preferences. Original events unchanged.
- [ ] Test concurrent cloud saves, expiry, forecast changes and SNS delivery. Review scans are suitable only for a pilot. No automatic subscription provisioning.
- [x] Phase 5. Bounded verified tool responses, saved plan retrieval, simulator and deterministic recommendation text.
- [ ] Verify model invocation, missing-constraint dialogue and natural-language comparisons in the deployed app. User intent extraction still depends on model tool arguments.
- [x] Phase 6. Desktop and mobile planner, calendar download, evidence source, session and alert controls with local tests.
- [ ] Run live Cognito sign-in, renewal, expiry and logout, CORS, data isolation, ingestion, model, SNS and monitoring integration checks. Complete accessibility review and load test.
- [x] Phase 7. Setup, environment, usage estimate, release instructions, diagrams and demo script drafted.
- [ ] Confirm account-specific costs and obtain permission before changes. Verify all ten deployed flows in the release guide.


## Current pilot status

- [x] Read inventory and discover the existing AeroWindow Cognito client and hosted sign-in domain. User approved Mumbai pilot only, Bedrock and SNS disabled.
- [ ] Administrator to authorize the missing writes in PILOT_DEPLOYMENT.md. Resolve standalone inventory and confirm deployment role and packaging bucket.
- [ ] Bootstrap missing SSM and hosting, add callback and sign-out URLs, pass the read-only Check, deploy once, publish and verify. The earlier generic approval and inventory notes describe the initial pass.

## Mumbai bootstrap retry

- [x] SSM Standard SecureString version 1 created. Verified server-side retrieval with no local key fallback, live providers, local Lambda bundle and Cognito login-page redirect.
- [ ] Add amplify:TagResource to the existing AeroWindowHostingCreate statement. See the updated local .data/pilot-bootstrap-review.json. Keep the tag and region conditions. Provision the branch and deployment actions described in PILOT_DEPLOYMENT.md. Resume Bootstrap. No app or stack exists yet.
- [ ] Complete Check, Deploy, Publish and Verify. Use a real consenting test user to verify login, expiry, persistence and logout.

## Deployment progress

- [x] Amplify app created. Cognito updated without removing the existing callback. PKCE login page verified. Backend preflight passed.
- [ ] Administrator review of infrastructure/pilot-prerequisites.yaml and .data/pilot-release-access.json. See the final section of PILOT_DEPLOYMENT.md.
- [ ] Create main branch, deploy backend, publish and verify. The assigned site returned 404. There are no active CloudFormation stacks.

## Release attempt after main branch creation

- [x] Main branch created. Validated both templates with AWS and adjusted concurrency settings for the ten-execution quota.
- [ ] Resolve missing administrator prerequisite stack in account ending 3939, Mumbai. Verify CREATE_COMPLETE and the role and bucket outputs. Prerequisite change-set access denied.
- [ ] Apply corrected AeroWindowMain statement for deployments and jobs in .data/pilot-release-access.json. Publish, then verify application identity in addition to HTTP status. The current HTTP 200 is the Amplify welcome page.

## Public release follow-up

- [x] Publish snapshot build and verify the actual AeroWindow site on the main branch in Chrome at 1440 and 390 pixels. Branch and deployment permissions now work.
- [ ] Confirm the actual prerequisite stack ARN and outputs in the deployment account. No matching stack or role was visible on the latest check. Deploy the backend, replace the snapshot with the authenticated production build and verify cloud flows.

## Current release gate

- [x] Verify Mumbai artifact bucket, upload artifacts, refresh preview job 2 and test desktop and mobile.
- [ ] Confirm or create the CloudFormation execution role through the administrator procedure in MUMBAI_RELEASE.md. Run Check, Deploy, Publish and Verify. Confirm authenticated reads, persistent plans and the next ingestion cycle.
