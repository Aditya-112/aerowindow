# Project status

## Implemented

- Responsive map, ground comparison, reliability inspector and activity planner.
- Continuous-window ranking with evidence checks, exclusion reasons and indoor alternatives.
- What-if simulation using the spatial, reliability and planning engines.
- OpenAQ/Open-Meteo adapters, atomic local caching, history export and immutable DynamoDB snapshots.
- Optional Bedrock requests with bounded tool execution, structured plans and evidence references.
- OIDC sign-in, protected production routes, SAM infrastructure and Amplify/CI configuration.

## Local verification

The test suite covers algorithms, providers, persistence, tool orchestration and browser interactions. Cloud transports are mocked in automated tests. See [testing notes](docs/testing.md) for commands and scope.

Latest local checks pass: lint, TypeScript, 38 backend tests, 26 browser tests, frontend and Lambda builds, and SAM validation/build.

## Pending

- Authenticated OpenAQ ingestion and Delhi station coverage checks.
- AWS profile, Bedrock permissions, DynamoDB and identity-provider integration tests.
- Deployment smoke tests, load testing and cost monitoring.
- Verified venue coordinates and access information; routed travel if required.
- Independent historical accuracy and uncertainty calibration.
- Full daily multi-pollutant AQI aggregation and optional alerts.

The local demo uses synthetic data. No cloud resources have been deployed. Regional forecasts may not distinguish adjacent grounds, and reliability scores are not calibrated probabilities.
