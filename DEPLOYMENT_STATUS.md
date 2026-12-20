# AeroWindow deployment status

## Live release

| Item                  | Verified value                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------- |
| Connected website     | [AeroWindow live application](https://main.d29kpr7h69c1vt.amplifyapp.com/)                              |
| No-login website      | [Hackathon judge demo](https://demo.d29kpr7h69c1vt.amplifyapp.com/)                                     |
| Backend               | [Production API health](https://b2u8vywbfd.execute-api.ap-south-1.amazonaws.com/api/health)             |
| AWS target            | User-owned project ending in `2945`, Mumbai `ap-south-1`, using the `aerowindow` CLI profile            |
| Plan                  | Free Plan, active before and after backend deployment                                                   |
| CloudFormation stacks | `aerowindow` for the API and data pipeline, `aerowindow-identity` for Cognito                           |
| Deployed source       | Backend `2d836986c4543b2989c6921a4dd2e63f5bb02a1c`, connected frontend `c2e49cc`, public demo `c0c6b91` |
| Upstream baseline     | `237ddaebbcd7d29f205c993a5bd59b625f670fd5` from `origin/main`                                           |

The live application uses Cognito Lite hosted self-registration with email verification and authorization code login with PKCE. API Gateway requires JWTs for application data. Health is public. The production origin is the only browser origin allowed by API Gateway CORS.

The judge demo is a separate Amplify branch. It serves an environmental snapshot captured on 20 Dec 2026 at 16:35 UTC with 7 stations, 367 observations and 288 forecast rows. Ground comparison, simulation and activity planning replay conditions at the capture time. Account features and plan writes require the connected service. The demo build has no live API endpoint, authentication configuration or private environment values.

## Verification

- CloudFormation completed in Mumbai. The first ingestion Lambda invocation succeeded and loaded 367 observations. The hourly EventBridge schedule is enabled. DynamoDB point-in-time recovery for Stations is disabled. Bedrock, SNS sending and reserved concurrency are disabled.
- `GET /api/health` returned HTTP 200 in live mode. The protected dashboard and plans endpoints returned 401 without valid credentials. Preflight returned 204 with the exact production origin. The connected frontend was built from actual deployment outputs, and the artifact contained no matches for private environment credentials.
- Live browser checks verified Cognito sign-in and sign-out, an authenticated dashboard and plans read at 1440 px and 390 px, plus desktop ground comparison, the Evidence Inspector, simulation and the planner API. The temporary test login was removed.
- The public demo build was checked for private environment values, API and Cognito endpoints. Its replay was verified to use the snapshot capture time and refuse saved-plan writes. The main sign-in screen links to the public demo. Both desktop and mobile Chrome verified the public dashboard, comparison, simulation and activity planner without requests to API Gateway or Cognito. Amplify completed job 3 on `main` and job 1 on `demo`.
- A fresh browser session used Create Account, completed Cognito email verification, and then verified sign-in, the live dashboard, comparison, simulation, planning and sign-out. The test user was confirmed with a verified email and an empty personal plan list. Live conditions supplied no eligible window, so the API rejected an unsupported save. Local desktop and mobile browser tests passed saving and calendar export. API Gateway retained its 5 requests per second limit and burst of 10.
- Lint, TypeScript, 48 unit tests and SAM validation passed. The earlier local release checks also passed all 28 Playwright tests.

## Operational details

The backend runs four ARM64 Node.js 24 Lambda functions and six on-demand DynamoDB tables. EventBridge invokes ingestion once per hour with the OpenAQ key stored as a standard SSM SecureString. Open-Meteo supplies forecasts. CloudWatch log groups retain 14 days and an alarm tracks ingestion errors. API Gateway throttling is 5 requests per second with a burst of 10. [AWS Free Plan](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html)

The local ignored `.env` stores the provider key with owner-only permissions and the deployed public API and Cognito settings. Frontend builds contain only public configuration. AWS CLI 2.44.5 and the Agent Toolkit are configured locally. The previous pilot account ending in `3939` belongs to an earlier release. [Previous pilot runbook](MUMBAI_RELEASE.md)

## Redeploy after approval

Run from the checkout with Node 24, AWS CLI v2 and SAM CLI. Revalidate the project identity and Free Plan before cloud writes.

```sh
export PATH="$PWD/.tools/aws/bin:$PATH"
aws sts get-caller-identity --profile aerowindow
aws freetier get-account-plan-state --profile aerowindow --region us-east-1 \
  --query '{Plan:accountPlanType,Status:accountPlanStatus}'
npm ci
npm run lint
npm run typecheck
npm test
make validate-infrastructure AWS_REGION=ap-south-1
```

Package `infrastructure/template.yaml` through SAM in Mumbai using the existing private artifacts bucket. Review the CloudFormation change set for `aerowindow`. Keep `EnableAlerts=false`, `EnableStationPitr=false`, `ReserveConcurrency=false`, `IngestionRate=rate(1 hour)` and blank Bedrock model parameters. Use the same Cognito issuer, client ID, OpenAQ parameter path and exact Amplify origin. For a replacement OpenAQ key, verify the project first and update its SecureString without logging the value.

For the connected frontend, set `VITE_API_URL`, `VITE_AUTH_AUTHORITY`, `VITE_AUTH_CLIENT_ID`, `VITE_COGNITO_LOGIN_ORIGIN` and `VITE_PUBLIC_DEMO_URL` to the verified release values. Run `npm run build -- --mode aws`, scan the output for secrets and deploy a ZIP of the contents to Amplify's `main` branch. Run `scripts/smoke.mjs --public` with the actual API and production origin.

For a fresh public demo, capture a validated environmental dataset from OpenAQ and Open-Meteo. Build with `npm run build -- --mode public-demo` and `VITE_PUBLIC_SNAPSHOT=1`, explicitly clearing the API and Cognito variables. Include only the built assets and the public `environment.json` in the ZIP for the `demo` branch. Verify the capture timestamp and confirm the browser sends no traffic to the protected API.

## Cleanup after approval

Review the physical resource inventory and export required data. Disable the ingestion schedule and stop hosting releases. Delete only approved project resources. Retained DynamoDB tables and the protected Cognito pool require separate review. Check SSM, S3 package artifacts, Amplify and CloudWatch for resources that may remain after stack deletion.
