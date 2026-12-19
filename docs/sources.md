# Official documentation reviewed

- [OpenAQ API v3 reference](https://api.openaq.org/docs): locations, station sensors and `/v3/sensors/{id}/measurements`.
- [OpenAQ measurement periods](https://docs.openaq.org/resources/measurements): original measurement period timestamps, not retrieval time.
- [OpenAQ examples and authentication](https://docs.openaq.org/examples/examples): X-API-Key on the backend.
- [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api): hourly PM2.5/PM10, units, regional modeled forecasts and CAMS attribution.
- [Open-Meteo Weather API](https://open-meteo.com/en/docs): temperature, humidity, wind speed/direction, precipitation and unix-time options.
- [AWS Lambda Node runtimes](https://docs.aws.amazon.com/lambda/latest/dg/lambda-nodejs.html): Node.js 24 is supported; use nodejs24.x. Explicitly bundle SDK v3 rather than rely on a runtime-pinned minor version.
- [Bedrock Converse](https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html): messages, toolConfig, tool results and inference configuration. Model availability is account/region-specific and must be verified at configuration time.
- [CPCB National AQI](https://www.cpcb.gov.in/National-Air-Quality-Index/) and [About AQI PDF](https://www.cpcb.gov.in/displaypdf.php?id=bmF0aW9uYWwtYWlyLXF1YWxpdHktaW5kZXgvQWJvdXRfQVFJLnBkZg%3D%3D): averaging periods, pollutant bands and minimum completeness. The PDF could not be fetched by the web reader; the implementation intentionally exposes only guarded finite-band partial particulate subindices and concentration-based UI.

Connectivity: public Open-Meteo PM endpoint returned 24 hourly records and explicit particulate concentration units during implementation. No authenticated OpenAQ or Bedrock call has been verified. Standard OpenStreetMap tiles replaced a third-party tile service that returned an API-key requirement during browser inspection. Map use must respect OpenStreetMap tile usage policy; use a suitable tile provider for scaled deployment.
