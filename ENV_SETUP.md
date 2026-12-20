# Environment

Only VITE_ values are exposed to the client. Keep .env and .data out of Git.

| Name | Source and purpose | Classification |
|---|---|---|
| DATA_MODE | demo or live, SAM sets live | configuration |
| REPOSITORY | local, file or dynamo, SAM sets dynamo | configuration |
| PORT | local API, default 3001 | public |
| OPENAQ_API_KEY | OpenAQ account, local server only | secret |
| OPENAQ_PARAMETER | Parameter Store path /aerowindow/openaq-api-key | internal name |
| GROUNDS_FILE | server JSON path per docs/configuration.md | internal path |
| AWS_PROFILE / AWS_REGION | Identity Center profile aerowindow / ap-south-1 | internal |
| BEDROCK_MODEL_ID / BEDROCK_MODEL_ARN | verified inference profile ID and comma-separated allowed ARNs, optional | internal |
| STATIONS_TABLE / OBSERVATIONS_TABLE / GROUNDS_TABLE / FORECASTS_TABLE / SNAPSHOTS_TABLE / PLANS_TABLE | SAM references to DynamoDB tables | internal |
| VITE_API_URL | API Gateway origin without final slash, empty locally | public |
| VITE_AUTH_AUTHORITY / VITE_AUTH_CLIENT_ID | pool Issuer / Audience | public |
| VITE_COGNITO_LOGIN_ORIGIN | LoginOrigin for hosted logout | public |
| ALLOWED_ORIGIN | exact Amplify origin for preflight, smoke and SAM AllowedOrigin | public |
| SMOKE_ACCESS_TOKEN | temporary test user access token in process memory only | secret |
| ALERT_TOPIC_PREFIX | SAM computes the account, region and stack prefix when EnableAlerts is true | internal |
| PLAN_TEST_MODE | Playwright sets 1 to isolate local schedule files | test only |
| SAM_CLI_TELEMETRY / AWS_PAGER | CLI controls, 0 and empty string | local |

Preflight and smoke read process variables. PowerShell uses $env:NAME = "value" and Linux uses export NAME=value for non-secret configuration. Never paste tokens into shell history, Git, build logs or chat.
