# AeroWindow deployment status

## Release and target

| Item                               | Status                                                                                                                                                                                                                                  |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Upstream baseline                  | `237ddaebbcd7d29f205c993a5bd59b625f670fd5` from `origin/main`                                                                                                                                                                           |
| Candidate                          | Local `deployment-fix` branch                                                                                                                                                                                                           |
| Production commit and API URL      | Pending AWS access and approval                                                                                                                                                                                                         |
| Proposed AWS target                | Account ending `3939`, Asia Pacific (Mumbai), `ap-south-1`, stack `aerowindow`                                                                                                                                                          |
| Public hosting                     | [AeroWindow preview](https://main.dae75nezlvix.amplifyapp.com/) on existing Amplify app `dae75nezlvix`, branch `main`                                                                                                                   |
| Snapshot                           | OpenAQ and Open-Meteo capture retrieved 20 Dec 2026 at 13:57 UTC. Contains 7 stations, 420 observations and 288 forecast rows. The preview uses the capture for in-browser planning. It has no automatic ingestion or account features. |
| Planned production authentication  | Reuse the public Cognito app client with code flow and PKCE. The HTTP API checks JWTs. Only `GET /api/health` is public.                                                                                                                |
| Planned data and optional services | Live OpenAQ through encrypted SSM and Open-Meteo through scheduled ingestion. The Mumbai pilot leaves Bedrock and SNS off and uses deterministic planning. Live AWS ingestion and Bedrock invocation are unverified.                    |

Verified hosted assets include the preview and its snapshot. Account inventory, production API, Cognito callback completion, DynamoDB persistence, scheduled ingestion and user isolation remain pending. The only release currently suitable for sharing is the snapshot preview.

## Deployment blockers and fixes

| Evidence                                                                                                                                                                                                                               | Cause and affected configuration                                                                                                                                                               | Action and verification                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AWS CLI returned `The config profile (aerowindow) could not be found`. The default chain returned `Unable to locate credentials`.                                                                                                      | This Mac has no AWS profile or temporary AWS credentials.                                                                                                                                      | Installed AWS CLI v2 and reproduced the failure at STS in the pilot Check stage. Configure the assigned Identity Center role using the steps below.                                                                                                               |
| The previous release reports that CloudFormation could not assume `AeroWindowPilotCloudFormation` after accepting artifacts in S3. IAM inventory reportedly omitted the role. The operator was denied a prerequisite stack change set. | The previous operator could upload to the artifact bucket and lacked a working CloudFormation execution role. The precise error text and current CloudFormation events require account access. | Verify the intended account, stack events and role trust. If the role is absent, have an administrator review and apply the role-only template in [MUMBAI_RELEASE.md](MUMBAI_RELEASE.md). The template passed local lint.                                         |
| The pilot invoked `npm.cmd` and detected only the Windows location of a local SAM venv.                                                                                                                                                | The release entry point assumed Windows, including on the requested Apple Silicon host.                                                                                                        | Select npm for the host and discover both venv layouts. Check parses and reaches STS on PowerShell 7.6.6.                                                                                                                                                         |
| The hosting build used the build image's default Node and accepted empty API and Cognito configuration.                                                                                                                                | The initial local build and the connected frontend used the same unchecked configuration.                                                                                                      | Amplify selects Node 24 and caches npm downloads while installing from the lockfile. The AWS build rejects absent or malformed HTTPS settings and snapshot mode. A valid test fixture built successfully. Manual Amplify publishing uses the same AWS build mode. |
| A new schedule could start ingestion before CloudFormation created the ingestion log group.                                                                                                                                            | The schedule had no dependency on its CloudWatch log group. Lambda can create its own group on first invocation.                                                                               | The schedule now waits for the managed log group. SAM lint and build pass. Stack creation remains unverified.                                                                                                                                                     |
| `npm audit` reported four advisories across Zod and the Vitest toolchain.                                                                                                                                                              | Installed versions were below patched releases.                                                                                                                                                | Updated Zod and Vitest, retained the original app checks, and regenerated the lockfile.                                                                                                                                                                           |

## Account checks and approval

1. In your AWS access portal, open **AWS accounts**, select the account ending `3939`, and open **Access keys** for the `AeroWindowDeveloper` assignment. Copy the IAM Identity Center start URL and home region from the recommended credentials section. The home region can differ from Mumbai. [AWS Identity Center CLI credentials](https://docs.aws.amazon.com/singlesignon/latest/userguide/howtogetcredentials.html)
2. Run `aws configure sso --profile aerowindow`. Enter the portal URL and Identity Center home region, accept `sso:account:access`, and complete authorization in the browser. Select the account ending `3939` and the assigned `AeroWindowDeveloper` role. Set the CLI default service region to `ap-south-1`. For an existing profile renew with `aws sso login --profile aerowindow`. Keep credentials in the CLI session. [AWS CLI SSO setup](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sso.html)
3. Run these read-only checks. Record the earliest resource failure from stack events and compare its timestamp with the latest attempt. If creation failed before CloudFormation created stack events, inspect the failed change set's status reason and the SAM error. An absent service role requires the administrator procedure in the release runbook. An existing role needs the correct CloudFormation trust and scoped policy. [CloudFormation service role](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-iam-servicerole.html)

```sh
aws configure list --profile aerowindow
aws sts get-caller-identity --profile aerowindow --region ap-south-1 --query Account
aws cloudformation list-stacks --profile aerowindow --region ap-south-1 \
  --query "StackSummaries[?StackStatus!='DELETE_COMPLETE'].[StackName,StackStatus]"
aws cloudformation describe-stack-events --stack-name aerowindow \
  --profile aerowindow --region ap-south-1 \
  --query 'StackEvents[].[Timestamp,LogicalResourceId,ResourceStatus,ResourceStatusReason]'
aws iam list-roles --profile aerowindow \
  --query "Roles[?RoleName=='AeroWindowPilotCloudFormation'].Arn"
```

4. Confirm the full account ID and region, current stack states and role/bucket outputs before cloud writes. Verify the exact Cognito callback and logout URL, the SecureString's key configuration, the existing Amplify branch and the caller's scoped CloudFormation, S3, `iam:PassRole`, ingestion and Amplify rights. Prior notes describe a first-create role. Confirm its update or cleanup privileges separately if an application stack already exists. Review any missing write in the correct Identity Center permission set and reprovision it for the target account. [Mumbai pilot permissions and recovery](MUMBAI_RELEASE.md)

### Proposed change and costs

- Reuse the existing Mumbai artifact bucket, OpenAQ SecureString, Cognito pool and app client, and manual Amplify app. Review any required role-only stack with the AWS administrator. Check for an existing `aerowindow` stack or standalone resources before creating anything.
- Review the exact SAM change set for the HTTP API, four Node.js 24 ARM64 Lambdas, six on-demand DynamoDB tables, IAM roles and policies, an EventBridge schedule, four 14-day Lambda log groups and an ingestion alarm. Reject unexpected replacements or deletions. After a successful first ingestion, publish the connected build to the existing Amplify branch.
- Around 1,440 scheduled ingestions per 30 days at the default interval make DynamoDB writes the main usage item to review. The repository models about 2.13 million item writes per month before item-size adjustments. Also account for reads, storage and recovery, Lambda, API Gateway, CloudWatch, Scheduler, Cognito, S3 and Amplify hosting traffic. The existing API limit is 5 requests per second with burst 10. Review a proposed USD 10 budget with alerts. Alerts do not cap spending. [Usage assumptions](AWS_COST_ESTIMATE.md), [AWS Pricing Calculator](https://calculator.aws/)
- Confirm AWS access and get explicit cloud-change approval before uploading artifacts, preparing the change set or modifying hosting. The existing manual Amplify app can receive the built ZIP without GitHub authorization. If account inventory reveals a connected app, review that app and its repository settings before changing it.

## Release candidate verification

- Apple Silicon macOS with Node.js 24.14.0, npm 11.9.0, AWS CLI 2.43.5, SAM CLI 1.175.0 and PowerShell 7.6.6. Lint, TypeScript, 48 unit tests, 28 Playwright tests, the frontend build and Lambda bundling passed.
- SAM lint passed in Mumbai and built Query, Recommendation, Assistant and Ingestion for `nodejs24.x` on ARM64. An isolated build artifact loaded both handler exports and served its health response without workspace dependencies. The identity and both pilot prerequisite templates passed CloudFormation lint.
- The connected frontend build rejected a missing API URL and an enabled snapshot flag. In a local browser with an identity-provider fixture, it held API requests before sign-in and generated an authorization-code redirect with PKCE. A real Cognito sign-in remains pending.
- The live-data check reported the missing OpenAQ credential and withheld a live result. The credential-free demo was exercised separately. The patched shared data schema accepted the existing public snapshot.
- The updated lockfile installed with `npm ci` and npm reported zero known advisories at review time. A pattern scan of fetched Git history found no matches for AWS access key IDs, private key markers, GitHub tokens or hardcoded AWS and OpenAQ credential assignments.

## Build, deploy and verify

Run from the repository root with Node 24, AWS CLI v2, SAM CLI and PowerShell 7. On this Mac use `.tools/powershell/pwsh` in place of `pwsh`. Set the existing public `VITE_AUTH_CLIENT_ID` in the shell or ignored `.env`. Store the provider key only in the existing SSM SecureString. Use the approved service role and bucket outputs or the matching defaults checked by the release script.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
make validate-infrastructure
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Check
```

After account inspection and approval, run the first-create release stages individually. Inspect CloudFormation events before retrying any failed rollout. A failed first creation may leave billable resources because the pilot preserves failed resources for inspection.

```sh
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Deploy
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Publish
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Verify
```

The connected frontend must use `VITE_API_URL` from the stack's `ApiUrl` output with no trailing slash, plus `VITE_AUTH_AUTHORITY`, `VITE_AUTH_CLIENT_ID` and `VITE_COGNITO_LOGIN_ORIGIN`. Set CORS to the exact Amplify origin and Cognito callback and logout to that origin followed by `/`. The app navigates within one document and the OAuth callback is at `/`. Review existing Amplify rewrites before adding a rule.

Verified locally through Vite: `GET /api/health` returned `200` with demo mode and the assistant disabled. `GET /api/dashboard` returned `200` with 4 demo grounds, 4 stations, 8 observations and 288 forecast records. Browser tests exercise `POST /api/plan`, `POST /api/simulate`, plan requests, saved plans and calendar export. Preview checks in fresh desktop and mobile Chrome contexts confirmed the map tiles, ground selection, comparison, evidence, simulation and 90-minute planning without browser errors.

Post-deploy verify health, dashboard, alert preferences, plan/simulation, saved plans and deterministic assistant fallback. Run the smoke script against the stack output to check exact-origin CORS and unauthorized requests. Complete Cognito sign-in and logout in a fresh browser session with a consenting test user. Check token expiry, plan isolation and calendar export. Verify the first and next scheduled snapshots, plan review and Lambda/CloudWatch logs. Record actual results and deployed commit after release. [API reference](docs/api.md)

## Architecture for judges

AeroWindow serves a React app from Amplify and uses Cognito for campus sign-in. API Gateway sends authorized requests to Lambda for the dashboard, comparison, simulations and recommendations. EventBridge Scheduler starts ingestion, Lambda reads the OpenAQ credential from Systems Manager Parameter Store and joins station observations with Open-Meteo forecasts. DynamoDB stores snapshots and user plans, and CloudWatch records ingestion and errors.

## Cleanup after approval

Confirm ownership of each physical resource and export any required data. Disable the ingestion schedule and stop new hosting releases. Have an authorized administrator remove only the approved application stack after checking its CloudFormation service role can perform the required deletions. Retained tables, including Plans, require separate review, export and deletion. Review application log groups, S3 artifacts, Amplify and related backups for ongoing charges. Keep shared Cognito, SSM, S3 and IAM resources unless their owner approves removal. Check billing after cleanup.
