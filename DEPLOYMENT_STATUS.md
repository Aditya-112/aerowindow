# AeroWindow deployment status

## Release and target

| Item                       | Status                                                                                                                                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Upstream baseline          | `237ddaebbcd7d29f205c993a5bd59b625f670fd5` from `origin/main`                                                                                                                            |
| Candidate                  | Local `deployment-fix` branch                                                                                                                                                            |
| AWS target                 | New user-owned AWS Free Plan account. Account verification and the deployment region depend on the signed-in profile.                                                                    |
| Stack                      | Proposed `aerowindow` backend and `aerowindow-identity` if a suitable Cognito pool is absent                                                                                             |
| Production commit and URLs | Pending                                                                                                                                                                                  |
| Verified public preview    | [AeroWindow snapshot](https://main.dae75nezlvix.amplifyapp.com/) in the former pilot account. Captured 20 Dec 2026 at 13:57 UTC with 7 stations, 420 observations and 288 forecast rows. |
| Production authentication  | Cognito public app client with authorization code and PKCE. API Gateway checks JWTs. Only `GET /api/health` is public.                                                                   |
| Planned production data    | OpenAQ via SSM SecureString and Open-Meteo via scheduled ingestion. The deterministic planner works with Bedrock and SNS disabled.                                                       |

## Account and region verification

Use the new account for provisioning. The previous Mumbai release documentation and `scripts/pilot.ps1` describe the old account ending in `3939`. Their pool, role, bucket, parameter and Amplify resource identifiers belong to that deployment. The previous CloudFormation role-assumption failure is historical. [Previous Mumbai release](MUMBAI_RELEASE.md)

AWS CLI 2.44.5 is installed from the signed macOS package. Run from the checkout with the project CLI first on `PATH`. The AWS CLI opens the browser for account selection, sign-in and authorization. Follow the local CLI login prompts in the browser. Login may use an enabled regional sign-in endpoint. Confirm the deployment region separately. [AWS CLI browser login](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sign-in.html)

The Agent Toolkit wizard installed 28 default AWS skills and configured the AWS MCP server for Codex, Claude Code and Gemini CLI. Each server uses the `aerowindow` profile. The public skills catalog was verified in `us-east-1`. The CLI profile is configured for `ap-south-1`. Project authentication is still pending: STS reported `NoCredentials` after the browser authorization was reported complete. For a failed browser callback, use `aws login --remote --profile aerowindow --region ap-south-1` and return the code to the waiting local terminal.

```sh
export PATH="$PWD/.tools/aws/bin:$PATH"
aws login --profile aerowindow
aws sts get-caller-identity --profile aerowindow
aws freetier get-account-plan-state --profile aerowindow --region us-east-1 \
  --query '{Plan:accountPlanType,Status:accountPlanStatus}'
aws account get-region-opt-status --profile aerowindow --region us-east-1 \
  --region-name ap-south-1 --query RegionOptStatus
aws cloudformation list-stacks --profile aerowindow --region ap-south-1 \
  --query "StackSummaries[?StackStatus!='DELETE_COMPLETE'].[StackName,StackStatus]"
```

Mumbai is enabled by default in standard commercial AWS accounts. AWS project accounts from the new sign-up flow use an assigned deployment region and may deny regional resource operations in Mumbai even when STS succeeds. Verify a regional service such as CloudFormation in the candidate region. If the account is region-restricted, find its region under **AWS Settings → Regions**. Use that region in the CLI profile, Cognito pool, backend stacks, artifact storage and Amplify configuration. [Default AWS Regions](https://docs.aws.amazon.com/accounts/latest/reference/manage-acct-regions.html), [AWS project regions](https://docs.aws.amazon.com/accounts/latest/reference/project-regions.html)

### Deployment approval and Free Plan

- Inventory CloudFormation, Cognito, Amplify, Lambda, API Gateway, DynamoDB, IAM, Scheduler, S3 and the OpenAQ parameter in the verified account. Validate the templates there and review deployment permissions for the signed-in principal. A read-only check or policy simulation cannot confirm successful writes.
- Reuse compatible resources in the new account. Where needed, the proposed release uses an S3 artifact bucket, a Cognito Lite user pool and classic hosted sign-in, and a manual Amplify app. The backend stack includes an HTTP API, four ARM64 Node 24 Lambdas, six on-demand DynamoDB tables, IAM runtime roles and policies, a 30-minute EventBridge schedule, four 14-day Lambda log groups and an ingestion alarm.
- Keep Bedrock, SNS sending, reserved concurrency and paid DynamoDB continuous backups disabled for the Free Plan release. Pass `EnableStationPitr=false` when preparing its backend change set. The existing API throttle is 5 requests per second with burst 10. A 30-minute schedule runs about 1,440 times per month. The existing planning estimate is about 2.13 million monthly DynamoDB item writes before accounting for item size. Verify the Free Plan status and available credit, and review costs before cloud changes. [Usage assumptions](AWS_COST_ESTIMATE.md), [AWS Free Plan](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html), [DynamoDB backup pricing](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Backup-and-Restore.html)
- Require explicit approval before creating chargeable resources or preparing changes that upload artifacts. Keep the AWS account on its Free Plan.

## Release candidate verification

- Apple Silicon macOS with Node.js 24.14.0, npm 11.9.0, AWS CLI 2.43.5, SAM CLI 1.175.0 and PowerShell 7.6.6. Lint, TypeScript, 48 unit tests, 28 Playwright tests, the frontend build and Lambda bundling passed.
- SAM lint passed in Mumbai and built Query, Recommendation, Assistant and Ingestion for `nodejs24.x` on ARM64. An isolated build artifact loaded both handler exports and served its health response without workspace dependencies. The identity and both pilot prerequisite templates passed CloudFormation lint.
- The connected frontend build rejected a missing API URL and an enabled snapshot flag. In a local browser with an identity-provider fixture, it held API requests before sign-in and generated an authorization-code redirect with PKCE. A real Cognito sign-in remains pending.
- The live-data check reported the missing OpenAQ credential and withheld a live result. The credential-free demo was exercised separately. The patched shared data schema accepted the existing public snapshot.
- After the OpenAQ credential was provided, the local live check retrieved 384 observations across 7 stations and 288 forecast rows. The ignored `.env` holds the OpenAQ value with owner-only permissions. The connected build rejected an unexpected `VITE_` setting, and a check of its compiled assets found no match for the actual OpenAQ value.
- The updated lockfile installed with `npm ci` and npm reported zero known advisories at review time. A pattern scan of fetched Git history found no matches for AWS access key IDs, private key markers, GitHub tokens or hardcoded AWS and OpenAQ credential assignments.

## Build, deploy and verify

Run from the repository root with Node 24, AWS CLI v2 and SAM CLI.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
make validate-infrastructure
```

After account inspection and approval, create or reuse the Amplify app and production branch to establish the HTTPS origin. Use `infrastructure/identity.yaml` to create a pool and client only if needed. Supply the exact hosting origin and a unique Cognito domain prefix. To load the OpenAQ key into a standard SSM SecureString, set `AEROWINDOW_EXPECTED_ACCOUNT_ID` to the verified new project account ID and `AWS_REGION` to the verified deployment region. Run `node scripts/secure-parameter.mjs` with the project AWS CLI first on `PATH`. The script checks the identity and uses the named profile. Use the identity stack outputs for the application's JWT issuer, audience and hosted login origin.

Build and package the backend in the verified region using `infrastructure/template.yaml` and the approved private artifact bucket. Review the SAM change set with `CAPABILITY_IAM`, the exact frontend origin, the Cognito configuration and the OpenAQ parameter path. Use `EnableAlerts=false ReserveConcurrency=false EnableStationPitr=false` and leave the optional Bedrock parameters at their blank defaults. Use an approved execution role if required by the deployment identity. Inspect actual CloudFormation status and events before a retry.

After the stack completes, invoke the ingestion function using its stack output and verify the observation count and logs. Run `node scripts/smoke.mjs --public` with `VITE_API_URL` and `ALLOWED_ORIGIN` from the verified release. Build with `npm run build -- --mode aws` and upload a ZIP of the contents of `dist/` to the new account's Amplify branch after the API checks pass.

The connected frontend must use `VITE_API_URL` from the stack's `ApiUrl` output with no trailing slash, plus `VITE_AUTH_AUTHORITY`, `VITE_AUTH_CLIENT_ID` and `VITE_COGNITO_LOGIN_ORIGIN`. Set CORS to the exact Amplify origin and Cognito callback and logout to that origin followed by `/`. The app navigates within one document and the OAuth callback is at `/`. Review existing Amplify rewrites before adding a rule.

Verified locally through Vite: `GET /api/health` returned `200` with demo mode and the assistant disabled. `GET /api/dashboard` returned `200` with 4 demo grounds, 4 stations, 8 observations and 288 forecast records. Browser tests exercise `POST /api/plan`, `POST /api/simulate`, plan requests, saved plans and calendar export. Preview checks in fresh desktop and mobile Chrome contexts confirmed the map tiles, ground selection, comparison, evidence, simulation and 90-minute planning without browser errors.

Post-deploy verify health, dashboard, alert preferences, plan/simulation, saved plans and deterministic assistant fallback. Run the smoke script against the stack output to check exact-origin CORS and unauthorized requests. Complete Cognito sign-in and logout in a fresh browser session with a consenting test user. Check token expiry, plan isolation and calendar export. Verify the first and next scheduled snapshots, plan review and Lambda/CloudWatch logs. Record actual results and deployed commit after release. [API reference](docs/api.md)

## Architecture for judges

AeroWindow serves a React app from Amplify and uses Cognito for campus sign-in. API Gateway sends authorized requests to Lambda for the dashboard, comparison, simulations and recommendations. EventBridge Scheduler starts ingestion, Lambda reads the OpenAQ credential from Systems Manager Parameter Store and joins station observations with Open-Meteo forecasts. DynamoDB stores snapshots and user plans, and CloudWatch records ingestion and errors.

## Cleanup after approval

Confirm ownership of each physical resource and export any required data. Disable the ingestion schedule and stop new hosting releases. Have an authorized administrator remove only the approved application stack after checking its CloudFormation service role can perform the required deletions. Retained tables, including Plans, require separate review, export and deletion. Review application log groups, S3 artifacts, Amplify and related backups for ongoing charges. Keep shared Cognito, SSM, S3 and IAM resources unless their owner approves removal. Check billing after cleanup.
