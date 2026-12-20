# AeroWindow on Windows

## Start locally

Open PowerShell in the folder containing package.json. Install Node.js 24. On the first checkout run `npm.cmd ci`. For subsequent starts use the following commands.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run check:config
npm.cmd run dev
```

Open http://127.0.0.1:5173 and check http://127.0.0.1:5173/api/health. Use Ctrl+C to stop the server. Restart after editing configuration. If the port is busy, check whether the app is already running. Chrome is required for browser tests.

The demo works offline for planning with synthetic observations. Map tiles may need internet. Git ignores .env, but OneDrive may sync it. To keep the OpenAQ key outside the project, leave OPENAQ_API_KEY empty in the file and use this prompt in the same PowerShell session before checks and startup.

```powershell
$env:OPENAQ_API_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'OpenAQ key' -AsSecureString)).Password
```

Close the shell after stopping the app to clear the session variable. Existing shell variables override .env. Never put credentials in VITE_ variables, screenshots, Git or chat.

## Enable observations independently

1. [Create an OpenAQ account](https://explore.openaq.org/register), verify your email if requested and sign in. Copy the key from [account settings](https://explore.openaq.org/account).
2. Set the key using the prompt above or the server-only OPENAQ_API_KEY field. Leave DATA_MODE=demo during the first check.
3. Run `npm.cmd run check:live`. This directly contacts OpenAQ and Open-Meteo even in demo mode. Inspect .data/live-report.json for coverage, timestamps and warnings. A 401 or 403 suggests checking access. Wait before retrying a 429. Empty or stale coverage cannot support a recommendation.
4. Once coverage is available, set DATA_MODE=live and leave REPOSITORY=local. Run `npm.cmd run check:config`, then `npm.cmd run dev`. Confirm live mode and inspect the dashboard sources. Live local runs use file storage automatically. Set DATA_MODE=demo to return to synthetic data.

## Enable Bedrock independently

1. Use a non-root account or a hackathon role. Check spending limits with the account owner. Model calls can incur charges. Install [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) and reopen PowerShell. Verify with `aws --version`.
2. For a console account with SignInLocalDevelopmentAccess and CLI 2.32+ run `aws login --profile aerowindow` and complete browser login. For organization SSO use `aws configure sso --profile aerowindow` with the administrator's start URL, SSO region and assigned account/role, then `aws sso login --profile aerowindow`. Use the event's instructions for temporary lab credentials.
3. In the [Bedrock console](https://console.aws.amazon.com/bedrock/home) select a permitted region and open Model catalog. Choose a model supporting Converse, system messages and tool use. Check its supported regions and whether it requires an inference profile. Complete any provider access requirements with the account owner. Request bedrock:InvokeModel for the selected target and any required underlying models or project. Avoid broad administrator access.
4. Set AWS_PROFILE=aerowindow and AWS_REGION to the exact region used. Run `npm.cmd run check:aws`. This verifies identity only. Copy the model ID or supported inference profile ID into BEDROCK_MODEL_ID. Do not use the display name.
5. Restart in demo mode first. In Plan request try "Plan cricket at NSUT tomorrow between 8 am and noon for one hour, within 5 km." Verify actual tool activity and evidence or a reason for rejection. Health reports configuration only. For AccessDenied check permissions and subscription. For invalid model IDs check the region and profile. Renew an expired login using step 2. Clear BEDROCK_MODEL_ID to turn off paid requests.

## All example fields

| Variable | Local value or source |
| --- | --- |
| PORT | 3001 for the built-in proxy |
| DATA_MODE | demo or live |
| REPOSITORY | local by default, file for explicit persistence, dynamo for provisioned tables |
| OPENAQ_API_KEY | OpenAQ account or shell prompt above |
| OPENAQ_PARAMETER | Optional AWS SSM SecureString parameter name instead of direct key. Requires GetParameter and applicable decryption permission |
| AWS_REGION | ap-south-1 by default. Match your model region |
| AWS_PROFILE | Name of the local signed-in CLI profile |
| BEDROCK_MODEL_ID | Bedrock model or inference profile identifier |
| BEDROCK_MODEL_ARN | Leave blank locally. Supply the real resource ARN as the SAM BedrockModelArn parameter for deployment |
| VITE_API_URL | Blank for local proxy. Otherwise use deployed API base without /api or trailing slash |
| VITE_AUTH_AUTHORITY | Blank locally. OIDC issuer URL for production |
| VITE_AUTH_CLIENT_ID | Blank locally. Public OIDC app client ID with PKCE and registered callback/logout URLs |
| GROUNDS_FILE | Optional path to verified JSON venue data per [configuration](configuration.md) |

No Open-Meteo credential is required by this adapter. For AWS deployment see [deployment](deployment.md). Local login and model access are separate from deployed Lambda permissions.

[OpenAQ key documentation](https://docs.openaq.org/using-the-api/api-key) · [AWS login](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sign-in.html) · [SSO](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sso.html) · [Bedrock access](https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html) · [Converse](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html)

## Validate infrastructure locally on Windows

Install the [SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html) if a local copy is unavailable. From the project directory run each command in order and check for success before continuing.

```powershell
$env:SAM_CLI_TELEMETRY = '0'
$sam = if (Test-Path .tools\Scripts\sam.exe) { '.\.tools\Scripts\sam.exe' } else { 'sam' }
npm.cmd run build:lambda
& $sam validate --lint --template-file infrastructure/template.yaml --region ap-south-1
& $sam build --template-file infrastructure/template.yaml --region ap-south-1
```

These commands validate and package locally. They do not deploy the stack.
