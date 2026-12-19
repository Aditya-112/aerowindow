# Algorithms

## Spatial estimate

Haversine uses Earth radius 6371 km. For each pollutant keep the latest compatible hourly reading per station. Reject negative/nonfinite values, invalid coordinates, wrong units, future/older-than-six-hour timestamps and incompatible averaging periods. Sort by geographical distance, restrict to 10 km and keep up to five stations.

`w_i = exp(-ageHours_i / 2) / (distanceKm_i + 0.5)^2`

Return weighted concentration, normalized contributions, distance, age and measurement timestamps. Empty support returns structured insufficient evidence. The starting values are engineering choices, not established scientific constants.

## Reliability

`D = Σ normalizedWeight × exp(-distance / 5)`

`F = Σ normalizedWeight × exp(-age / 2)`

`C = min(1, stationCount / 3)`

`A = exp(-2 × stddev / max(mean, 1))`

Agreement uses unweighted dispersion of comparable hourly measurements so a dominant spatial weight cannot hide station disagreement. Single-station agreement is null and receives zero agreement credit. Score: `100 × (.35D + .35F + .15C + .15A)`. High ≥75; Moderate ≥50; Low <50. Score weights/coverage targets and dispersion decay are heuristic and uncalibrated. Missing stations reduce completeness. A single otherwise excellent station can qualify with a moderate score, but unknown agreement is explicitly exposed.

## Scheduling

Work in the Asia/Kolkata calendar and hour. Reject travel bounds, missing estimates and local evidence below 50 first. Keep only future hourly intervals in the user’s availability with forecasts fetched within six hours. Use rolling sums and a monotonic maximum queue to evaluate every duration-length continuous window. Gaps invalidate windows. Evidence decays with forecast horizon as `localQuality × exp(-horizon/96)`; require ≥50 after decay. Peak PM2.5 engineering ceilings: 60 µg/m³ for Cricket practice/Football/Running; 90 for Walking. These are product screening rules, not medically validated safe limits.

Eligible cost: `.60 × mean/ceiling + .25 × (1-quality/100) + .15 × travel/maxTravel`. Air preference: .80/.15/.05; nearby: .45/.20/.35. Sort costs and return top three. The selection itself is linear per ground/time sequence after sorting inputs; ranking is O(W log W). Alternatives can overlap; they represent choices, not a combined schedule.

Exposure proxy is mean concentration × duration, in µg·h/m³. It is not inhaled dose. No assumed ventilation rates or medical risk probabilities.

## CPCB subindices

Only PM2.5/PM10 finite concentration bands are implemented as a standalone partial subindex utility. Require a 24-hour average and at least 16 valid hourly samples supplied by a trusted daily-aggregation pipeline. Round concentration to an integer and interpolate within CPCB bands. Unsupported severe open-ended bands return null. No UI presents these hourly observations as full AQI. Full Indian AQI, additional pollutants and a verified daily completeness pipeline remain outside this MVP.

## Validation

`npm run validate:history -- observations.json` performs retrospective leave-one-station-out comparisons against nearest station and standard IDW on identical supported targets. It reports MAE, RMSE, period, sample count and missing rate. Both measuredAt and fetchedAt must precede the held-out cutoff; the held-out station is excluded completely. Store original availability timestamps during ingestion; backfilled historical retrieval times cannot stand in for historical availability. No empirical improvement is claimed.
