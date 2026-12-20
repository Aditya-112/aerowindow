# Deployment guide

Use the Desktop checkout. Install Node 24, AWS CLI v2 and SAM CLI. Use a separate terminal for the UI. Keep the ignored .env local.

## PowerShell
~~~powershell
$env:AWS_PROFILE = "aerowindow"
$env:AWS_REGION = "ap-south-1"
$env:SAM_CLI_TELEMETRY = "0"
aws sso login --profile aerowindow
npm.cmd ci
npm.cmd run check:aws
npm.cmd run check:live
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e -- --workers=1
npm.cmd run build:lambda
$SAM = ".\.tools\Scripts\sam.exe"
& $SAM validate --lint -t infrastructure/template.yaml --region ap-south-1
& $SAM build -t infrastructure/template.yaml --region ap-south-1
node scripts/preflight.mjs
~~~

## Linux
~~~sh
export AWS_PROFILE=aerowindow AWS_REGION=ap-south-1 SAM_CLI_TELEMETRY=0
aws sso login --profile aerowindow
npm ci && npm run check:aws && npm run check:live
npm run lint && npm test && npm run build && npm run test:e2e
make build-lambda
sam validate --lint -t infrastructure/template.yaml --region ap-south-1
sam build -t infrastructure/template.yaml --region ap-south-1
node scripts/preflight.mjs
~~~
With a local .tools/bin/sam use make validate-infrastructure instead of the two SAM commands. On Windows use sam on PATH if no project virtual environment exists. Set process variables per ENV_SETUP.md. Stop on failure. An existing stack, pool or app must be reconciled before deployment.

## Release gate

No deployment authorized. Inventory and verify parameter, role, account, region, costs and exact Amplify origin first. A missing pool requires a separately approved bootstrap after successful inventory and identity template lint. Use the following only after approval, substituting the actual existing stack name where applicable.

~~~sh
sam deploy --guided -t infrastructure/identity.yaml --stack-name aerowindow-identity --region ap-south-1 --profile aerowindow --confirm-changeset
~~~

Skip that command for an existing pool. Set the identity outputs and ALLOWED_ORIGIN in the process environment and require node scripts/preflight.mjs to exit 0. Review the complete deployment change set before execution. In PowerShell substitute & $SAM for sam.

~~~sh
sam deploy --guided -t .aws-sam/build/template.yaml --stack-name aerowindow --region ap-south-1 --profile aerowindow --capabilities CAPABILITY_IAM --confirm-changeset
~~~

Enter AllowedOrigin without trailing slash, JwtIssuer and JwtAudience from Cognito, OpenAQParameter as the parameter name, and optional approved Bedrock settings. After the first successful ingestion set VITE_API_URL to the stack API origin, update Amplify and run node scripts/smoke.mjs with a temporary token in the environment. Verify browser login, logout and expiry, plan persistence across reload, isolation with another user, ICS download, scheduled review, CloudWatch logs and alarms. Check tool calls only if enabled. Keep EnableAlerts false until the separate SNS setup and delivery test are approved.
