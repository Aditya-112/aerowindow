# Testing

Run from the project root:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run build:lambda
npm run test:e2e
```

The unit and integration suite contains 38 tests covering spatial weighting, observation compatibility, station disagreement, partial particulate subindices, time conversion, continuous scheduling, forecast gaps, travel limits, provider failures, cache recovery, interrupted snapshot publication and bounded tool execution.

The browser suite contains 26 tests: eight interaction journeys on desktop and mobile, four viewport checks in each configuration, and a wide-screen resizing check in both configurations. It covers ground selection, comparison, simulation, successful and refused plans, retained results, command search and unavailable request services. Viewport tests check all main views for overflow and uncaught page errors. Screenshots and failure traces are saved under `test-results/`.

`make validate-infrastructure` validates and builds the SAM template when the local SAM tooling is installed. This does not deploy resources.

Real OpenAQ authentication, Bedrock inference, DynamoDB, OIDC account integration and deployed load/cost behavior still require configured services. Mocked AWS tests verify application behavior, not account permissions.

For historical evaluation, collect live ingestion snapshots, run `npm run export:history`, then `npm run validate:history -- .data/historical-observations.json`. No independent accuracy or calibration result is available yet. Synthetic records are excluded from historical export.
