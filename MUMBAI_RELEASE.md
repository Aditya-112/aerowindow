# AeroWindow Mumbai release

Use this procedure for the current account in place of the earlier new-account setup. The public preview at https://main.dae75nezlvix.amplifyapp.com/ uses a capture of real data. The production release replaces it with a Cognito-protected frontend that queries API Gateway. The scheduled backend performs ingestion every 30 minutes. Station measurements are hourly and can arrive late. A current retrieval time does not guarantee a current measurement.

## 1. Resolve the missing execution role once

The existing Mumbai bucket accepted the application archive and template. Keep the bucket, SSM parameter, Cognito pool, client and Amplify app. Do not deploy the original bucket-creating prerequisites template over them.

1. In the AWS account ending 3939 select Asia Pacific (Mumbai), ap-south-1. Open CloudFormation → Stacks. Inspect the stack marked CREATE_COMPLETE. Check its Resources and Outputs tabs. An S3 bucket by itself is insufficient. Look for DeploymentRole and PilotBoundary, plus ArtifactBucket and RoleArn outputs. If a different stack or account is in use, verify its ARN with the deployment operator before creating anything.
2. Open IAM → Roles and search for AeroWindowPilotCloudFormation. When present, verify Trust relationships allows service cloudformation.amazonaws.com to perform sts:AssumeRole. Check that its permissions cover the resources in infrastructure/template.yaml. If the role already exists, repair the existing role or stack instead of creating a duplicate.
3. If the role is absent, have the administrator open IAM → Policies and search for the customer-managed AeroWindowPilotRuntimeBoundary. If it exists, review it and copy its ARN. Otherwise leave the next parameter blank.
4. Open CloudFormation → Create stack → With new resources (standard) → Choose an existing template → Upload a template file. Select infrastructure/pilot-role-only.yaml from this checkout. This template creates the execution role and, only if necessary, its runtime permissions boundary. It references the existing bucket by name. It does not create, delete or replace that bucket.
5. Choose an unused stack name, e.g. aw-pilot-role. Set ExistingBoundaryArn only if that exact policy already exists. Choose Next, review the resources, acknowledge named IAM capabilities and submit. Wait for CREATE_COMPLETE. If it fails, inspect Events and resolve the first failed resource. Do not delete retained data or rerun against duplicate names.
6. Check Outputs. ArtifactBucket should be aerowindow-sam-509818463939-ap-south-1 and RoleArn should end in role/AeroWindowPilotCloudFormation. The administrator can share the stack ARN and these outputs. Never share credentials, tokens or keys. The deployment SSO role cannot create its own administrator prerequisites.

## 2. Permissions and local prerequisites

Use the existing Identity Center aerowindow profile. Keep the existing read permissions and the reviewed .data/pilot-release-access.json statements. They cover S3 artifact access, the aerowindow CloudFormation change set, passing the specific deployment role, invoking ingestion and publishing to Amplify. The checker also needs iam:ListRoles. No blanket administrator access is needed for the deployment operator. A CloudFormation execution role persists on its stack, so limit stack changes to trusted operators.

Use PowerShell 7, Node 24, AWS CLI v2, SAM CLI and Chrome. The Desktop checkout already has local dependencies. On a clean checkout run npm.cmd ci and restore the local ignored .env with the existing public VITE_AUTH_CLIENT_ID. Use the existing SecureString /aerowindow/openaq-api-key. Never put that key in a VITE variable. Check ENV_SETUP.md for optional settings. The PowerShell pilot explicitly disables the public snapshot, Bedrock, reserved concurrency and SNS for this account. Keep the deployment defaults unless separately approved.

## 3. Deploy in order

Run each command separately in PowerShell. Stop on any error. The Check stage validates configuration and the role listing. It does not guarantee all service permissions. Only sign in again if the current SSO session is expired.

~~~powershell
Set-Location "$HOME\OneDrive\Desktop\Amazon Winter Hacks\aerowindow"
aws sso login --profile aerowindow
aws sts get-caller-identity --profile aerowindow --query Account
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Check
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Deploy
~~~

Check the change set for the intended stack aerowindow, HTTP API, four Lambda functions, six DynamoDB tables, IAM resources, Scheduler, logging and alarm. Decline unexpected replacements or deletions. The first-create script disables automatic rollback. On failure inspect CloudFormation Events before continuing. A failed stack can retain chargeable resources. The script refuses to recreate an existing application stack. Do not create another stack when only the first ingestion failed.

The deployment prints the public health URL, invokes ingestion once and runs public smoke tests. Confirm that the initial ingestion succeeded and that the snapshot manifest exists before switching the frontend. Use the actual API origin from Outputs. The publishing script retrieves it automatically.

~~~powershell
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Publish
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Verify
~~~

Publish builds the current local checkout and uploads dist to the existing Amplify main branch. It does not push source or set up continuous deployment. Verify tests public health, CORS and unauthenticated rejection. With a short-lived test access token supplied securely in SMOKE_ACCESS_TOKEN it also checks authenticated reads. Do not post tokens in chat. Never use the old preview ZIP for the connected release.

## 4. Final acceptance on the actual site

- Open the Amplify URL in a private window. Confirm the preview banner has gone, Cognito sign-in returns to the same URL and the live dashboard loads. Use an existing consenting test account. Verify logout and token expiry.
- Check the network panel for HTTP 200 on the deployed /api/dashboard, live mode, non-empty observations, future forecasts, the latest retrieval and separate station measurement ages. Do not rely on the homepage status alone.
- Check the map, comparison and simulator on mobile and desktop. Try football tomorrow at NSUT for 90 minutes from 06:00 to 10:00 IST. A deterministic refusal is valid. Use a qualifying window if available to save a plan, reload, export the calendar and verify isolation with another account.
- At the next 30-minute cycle verify a newer ingestion time, a new DynamoDB manifest, saved-plan reviews and no unconfirmed changes. Inspect the ingestion function logs, API errors and CloudWatch alarm. Monitor AWS Billing. SNS delivery and Bedrock inference are outside this pilot.
- Keep illustrative venue and evidence-quality warnings visible. Do not represent a snapshot, stale data, or a heuristic score as a safety guarantee.
