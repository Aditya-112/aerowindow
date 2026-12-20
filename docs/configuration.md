# Configure real services

No secret needs to be posted in chat. Use the ignored root `.env` file for local server configuration and AWS's normal credential chain. Vite reads `.env` from the project root and exposes only variables prefixed `VITE_`.

## OpenAQ and live mode

Copy `.env.example` to `.env` if you have not already created one. Set `OPENAQ_API_KEY` locally, `DATA_MODE=live`, and `AWS_REGION` if using AWS. Leave frontend variables free of secrets. Run `npm run check:live`. It performs actual validated provider requests and writes `.data/live-report.json` and `.data/live-dataset.json` after a provider response, including incomplete coverage. Check the exit status before enabling live mode. An empty station result is reported as insufficient evidence; it is not replaced by fabricated observations.

The preferred OpenAQ `/v3/sensors/{id}/hours` endpoint provides comparable hourly averages. Flagged/invalid/null records and incompatible units are rejected. The original period end and retrieval timestamp remain separate.

Restart `npm run dev` after changing `.env`. Live local data is cached atomically in `.data/current.json`; ingestion snapshots are recorded in `.data/history/`. On provider refresh failure, the application labels cached data with its timestamp. Evidence still ages, so stale readings cannot qualify indefinitely.

## AWS identity and Bedrock

Use an existing signed-in AWS profile and set `AWS_PROFILE` and `AWS_REGION` locally. For IAM Identity Center login, use AWS CLI **v2** (`aws configure sso` / `aws sso login --profile <name>`) or your organization's existing workflow. Use AWS CLI v2 for local login. See the [Windows guide](windows.md). Do not create plaintext access keys for this project.

`npm run check:aws` checks STS identity and prints only profile/region and the account suffix. It creates no resources. Set `BEDROCK_MODEL_ID` only after verifying a tool-capable model or inference profile is enabled in your region. SAM also needs its permitted ARN. No model identifier is invented or hardcoded. Missing Bedrock leaves the deterministic planner fully operational.

The Makefile expects a separately installed Unix SAM binary at `.tools/bin/sam`. Build and validate without account resources:

```sh
npm run build:lambda
make validate-infrastructure
```

## Production sign-in

The SAM API requires `JwtIssuer` and `JwtAudience` for an existing campus OIDC provider or Cognito user pool. All environmental/planning/assistant routes require a valid JWT; `/api/health` is public.

Set `VITE_AUTH_AUTHORITY` to the same issuer and `VITE_AUTH_CLIENT_ID` to its public application client ID. Register the frontend's exact origin plus `/` as an allowed redirect and logout URI. Enable authorization-code flow with PKCE, openid/email/profile scopes, and no client secret. `oidc-client-ts` manages sign-in and callback state, session storage, token expiry and renewal. The frontend sends an access token in the Authorization header; API Gateway validates issuer, audience and signature. Provider credentials never enter frontend configuration.

Blank identity variables keep the **local** demo open. A deployed protected API still rejects unauthenticated calls; blank frontend variables do not disable server authorization. Verify login/expiry/logout with your provider before deployment acceptance.

## Venue metadata

Optional `GROUNDS_FILE` points to a JSON array, at most ten venues. Each entry requires:

```json
{
  "groundId": "venue-id",
  "name": "Verified venue name",
  "area": "Campus sector",
  "latitude": 28.6091,
  "longitude": 77.0373,
  "type": "Cricket",
  "sourceUrl": "https://example.org/official-venue-map",
  "verifiedAt": "2026-12-19T00:00:00Z"
}
```

This is a schema example, not verified venue evidence. Supply your own sourced records. Live travel distances are computed as straight-line distances from the campus coordinates, not routed travel. Without a file, ground coordinates remain explicitly illustrative.

## Historical validation

After collecting actual live ingestions, run `npm run export:history`, then `npm run validate:history -- .data/historical-observations.json`. Export excludes synthetic datasets and retains the earliest recorded fetchedAt for each measurement. The evaluator excludes future-unavailable records and the held-out station. A successful script execution does not establish adequate sample size or scientific validity. No accuracy improvement is claimed without sufficient independent data.
