# Mumbai pilot runbook

The pilot uses the Desktop working tree, including uncommitted changes. It packages a static Amplify build directly. No GitHub push, repository connection, second Cognito pool, SNS or model invocation is part of this release.

## 1. Check access

The existing Identity Center session can list stacks, pools and Amplify apps, inspect the selected app client and look up the OpenAQ parameter. The SecureString now exists. AWS rejected tagged CreateApp because amplify:TagResource is missing. In the local review JSON, merge the revised AeroWindowHostingCreate action list into the existing statement, retaining its tag and region conditions. An existing AWS administrator must authorize the missing writes. Approval in chat does not change IAM.

In the IAM Identity Center home region open Permission sets → AeroWindowDeveloper → Permissions → Inline policy. Have the administrator preserve existing statements and review the additional actions below. Apply to the correct account, reprovision the permission set and wait for completion. Alternatively an administrator can create the parameter and blank hosting app directly, configure the client as described below and proceed to Check. Never send a key or SSO session token in chat.

| Stage | Additional actions for the administrator to review | Scope |
|---|---|---|
| Bootstrap | ssm:PutParameter | Only /aerowindow/openaq-api-key in ap-south-1. Script refuses overwrite. |
| Bootstrap | amplify:CreateApp, amplify:TagResource, amplify:ListBranches, amplify:CreateBranch | Mumbai. Restrict branch access to the new manual AeroWindow app as soon as its ID is known. |
| Bootstrap | cognito-idp:UpdateUserPoolClient | Existing pool ap-south-1_BSq395Bw7 only. The script preserves the existing CloudFront callback. |
| Deploy | cloudformation:CreateChangeSet, DescribeChangeSet, ExecuteChangeSet, DescribeStacks, DescribeStackEvents, GetTemplate, GetTemplateSummary, ListStackResources and access to the Serverless transform | Approved aerowindow stack and its change sets. Inspect the proposed changes before confirming. |
| Deploy | s3:GetBucketLocation, ListBucket, GetObject and PutObject as applicable, plus iam:PassRole for the approved CloudFormation service role | Prefer a dedicated packaging bucket and service role. Scope passing to cloudformation.amazonaws.com. |
| Deploy | lambda:InvokeFunction | Only the deployed ingestion function for its first load. |
| Publish | amplify:CreateDeployment, amplify:StartDeployment, amplify:GetJob | Selected app and main branch in Mumbai. |

The service role must trust CloudFormation and be authorized to provision the resources declared in infrastructure/template.yaml, including scoped runtime roles and their pass permissions, Scheduler, four Lambdas, HTTP API, DynamoDB, CloudWatch Logs and alarm. Ask the account administrator for the role ARN and bucket name. Without a role CloudFormation uses the caller's rights. Without a bucket SAM may create its managed packaging stack. No admin-wide policy is required by the project. The list above is a planning checklist, not a tested IAM policy. Confirm quotas for Lambda reserved concurrency and identify any standalone resources before creating the stack.

## 2. Local live check

From PowerShell 7 in the Desktop checkout run npm.cmd run dev:live. Open http://127.0.0.1:5173/ and inspect /api/health and /api/dashboard. This mode uses the local OpenAQ key, a shared loopback identity and deterministic planning. Use npm.cmd run dev:demo for synthetic examples. Stop the active process before switching. The normal dev command reads all .env settings including Cognito. The local BEDROCK_MODEL_ID is a base model name and cannot be used as the Mumbai inference profile.

## 3. Approved AWS stages

Use a separate PowerShell 7 process for each stage. Stop at the first failure. Do not run the alternate generic deployment in DEPLOYMENT_GUIDE.md as well.

~~~powershell
Set-Location "$HOME\OneDrive\Desktop\Amazon Winter Hacks\aerowindow"
aws sso login --profile aerowindow
pwsh -NoProfile -File .\scripts\pilot.ps1 -Stage Bootstrap
pwsh -NoProfile -File .\scripts\pilot.ps1 -Stage Check
~~~

Bootstrap validates SAM, checks live evidence, stores the key from ignored .env with no overwrite, creates or reuses the manual app and main branch, then adds the exact HTTPS origin plus slash to callback and sign-out URLs. It preserves the other client settings. Check only reads AWS metadata and lints templates. Both require the public Cognito client ID in .env. The pilot deliberately disables Bedrock and alerts.

If doing setup in the console instead, use Systems Manager → Parameter Store → Create parameter → Standard SecureString. In Amplify Hosting use a manual app named AeroWindow with branch main. Use its real HTTPS URL. In Cognito → User pools → ap-south-1_BSq395Bw7 → App clients → AeroWindow → Login pages add that URL with a final slash to both allowed callback URLs and allowed sign-out URLs. Preserve existing callbacks, use code flow with openid and email and no client secret. Run Check.

~~~powershell
# Set these only to real values supplied by your AWS administrator.
$env:AEROWINDOW_DEPLOY_ROLE = Read-Host "CloudFormation service role ARN"
$env:AEROWINDOW_ARTIFACT_BUCKET = Read-Host "Existing Mumbai packaging bucket name"
pwsh -NoProfile -File .\scripts\pilot.ps1 -Stage Deploy
~~~

Review the SAM change set. Decline unexpected replacements, deletes, broad policies or unexpected resources. Deploy is for the first stack creation only. It disables automatic rollback, so a failed stack may retain billable resources. Inspect the stack events before further action. If only the ingestion invocation failed on an otherwise complete stack, inspect the next scheduled run instead of creating another stack.

~~~powershell
pwsh -NoProfile -File .\scripts\pilot.ps1 -Stage Publish
pwsh -NoProfile -File .\scripts\pilot.ps1 -Stage Verify
~~~

Publish reads the actual stack API URL, checks public health and CORS, builds the local frontend and uploads only dist. It prints the Amplify address after success. Verify runs public checks by default. With SMOKE_ACCESS_TOKEN supplied securely in the process environment it also checks authenticated endpoints. Never paste credentials into a command or share them in a screenshot.

## 4. Final acceptance

Open the printed Amplify URL in a private browser window. Use a consenting existing Cognito test account. Confirm the dashboard shows live mode, current ingestion time, station evidence and weather. Try football for 90 minutes tomorrow from 06:00 to 10:00 IST near NSUT. A refusal is valid if conditions fail. Save an eligible window, reload, inspect Saved plans and import its ICS into a test calendar. Check logout and expired sessions. Verify that another user cannot see the first user's plans. After 30 minutes confirm a newer capture and plan review in DynamoDB and inspect logs and alarms. Bedrock and email are intentionally disabled for this pilot.

References: [Cognito update semantics](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_UpdateUserPoolClient.html), [Amplify actions](https://docs.aws.amazon.com/service-authorization/latest/reference/list_awsamplify.html), [SAM deploy](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-cli-command-reference-sam-deploy.html).

### Account-specific review file

The local ignored .data/pilot-bootstrap-review.json contains candidate additional statements for the initial SSM creation, tagged Amplify app creation in Mumbai and the selected pool client update. Have the administrator review and merge only the required statements, preserving existing access. These statements do not grant SAM deployment access or branch writes. After the app ID is available, scope branch and publishing actions to that app as described above. The script prints the ID before listing branches. Resume Bootstrap after provisioning. See [Systems Manager action conditions](https://docs.aws.amazon.com/service-authorization/latest/reference/list_ssm.html) and [Amplify actions](https://docs.aws.amazon.com/service-authorization/latest/reference/list_amplify.html).

## Current Mumbai pilot state and next steps

The app dae75nezlvix exists. The intended URL https://main.dae75nezlvix.amplifyapp.com/ currently returns HTTP 404. Cognito now accepts this exact URL as a callback and logout URL. The former CloudFront callback was retained. Do not create another app, parameter or pool.

### Administrator handoff

1. If an existing approved CloudFormation execution role and Mumbai artifact bucket are available, use those instead and adjust the resource names in the review policy. Otherwise, in the Mumbai CloudFormation console choose Create stack → With new resources → Upload a template file. Review infrastructure/pilot-prerequisites.yaml and use stack name aw-pilot-prerequisites. The stack creates a private bucket, a named CloudFormation role and a maximum permissions policy for pilot runtime roles. Review named IAM capability before submission. Only a trusted administrator should execute this setup. It was linted locally and has not been deployed.
2. Review the ignored account-specific .data/pilot-release-access.json. Merge the Statement entries into the existing AeroWindowDeveloper permission set without duplicating any Sids. This file already contains the statements from .data/pilot-amplify-access.json. Retain the previous read access. The release file permits passing only the named service role to CloudFormation, deploying the aerowindow stack and publishing the main branch. Provision the updated permission set to the account. The policy has not been validated against a completed AWS deployment. The service role is for first creation and does not authorize resource deletion. A stack created with a service role retains that role for subsequent operations. Restrict stack operators accordingly.
3. Share only the completed prerequisites stack name or the ArtifactBucket and RoleArn outputs. No credentials are needed. The release script automatically passes the runtime boundary for the named role. Check regional Lambda concurrency headroom for three reserved executions before deployment.
4. Run the following from the repository root with PowerShell 7. Stop if a command fails. The role and bucket below must exist first. Review the SAM change set before confirming it.

~~~powershell
aws sso login --profile aerowindow
$account = aws sts get-caller-identity --profile aerowindow --query Account --output text
$env:AEROWINDOW_DEPLOY_ROLE = "arn:aws:iam::${account}:role/AeroWindowPilotCloudFormation"
$env:AEROWINDOW_ARTIFACT_BUCKET = "aerowindow-sam-$account-ap-south-1"
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Bootstrap
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Check
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Deploy
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Publish
pwsh -NoProfile -File scripts/pilot.ps1 -Stage Verify
~~~

The ConfigureClient stage can reconcile Cognito separately when the app exists and its branch is unavailable. Check validates API prerequisites, not the ability to publish. Follow the final acceptance checks above. See [CloudFormation service role considerations](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-iam-servicerole.html).

## Latest release attempt — 20 December, 14:01 IST

Amplify main is now a PRODUCTION branch. Its public URL responds 200 with the default AWS Welcome page, zero deployment jobs and no AeroWindow application. CreateDeployment was denied for the main/deployments/* child ARN. Replace the AeroWindowMain statement using the corrected .data/pilot-release-access.json, retaining existing access. Do not create a duplicate Amplify app or branch.

The signed-in AWS account ending 3939 reported no active CloudFormation stacks across 17 regions checked. In ap-south-1, DescribeStacks reported aw-pilot-prerequisites missing, S3 returned NoSuchBucket for the expected bucket and IAM ListRoles did not include AeroWindowPilotCloudFormation. Both templates passed AWS ValidateTemplate. The current SSO role was denied CreateChangeSet for the administrator prerequisite stack. Confirm the administrator console account, region, stack status and outputs before proceeding. The pilot defaults ReserveConcurrency to false because this account reported only ten unreserved concurrent executions. API throttling remains enabled.

The public preview ZIP in .data/public-preview.zip contains only frontend assets and a dated environmental snapshot. It has no automatic data refresh or user accounts. It is a temporary preview only. Use the standard authenticated Publish stage after the backend is running. Do not set VITE_PUBLIC_SNAPSHOT in a production build.
