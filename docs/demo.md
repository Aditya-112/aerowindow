# Under-three-minute demo

0:00–0:20 — “A campus cricket captain needs a two-hour practice. The lowest reported number may be an old reading several kilometres away.” Open the Overview and explicitly point out DEMO WORKSPACE: all environmental readings are synthetic.

0:20–0:45 — Open Air quality map. Inspect the synthetic Palam roadside observation: PM2.5 32 µg/m³, roughly 4.6 hours old. Compare with the nearby, recent NSUT sensor. Measured station values and interpolated ground estimates are different objects.

0:45–1:15 — Compare grounds and open reliability. Inspect distances, observation ages and normalized contribution weights. A stale distant station contributes less. Slide simulated freshness and distance; the heuristic evidence score changes. Single-station agreement is unknown, never perfect.

1:15–1:55 — Open Activity planner. Set tomorrow, Cricket practice, two hours, 09:00–17:00 IST, within 5 km. Generate a plan. Explain the three eligible windows, modeled concentration, evidence gates and reasons. Change travel limit to zero and regenerate: the system refuses and suggests indoors. Lower pollution does not mean safe exercise.

1:55–2:15 — Plan request: if Bedrock is enabled and verified in the account, submit the example request. Show executed tool names and matching deterministic results. Otherwise show the honest unavailable response and emphasize that the planner still works. Use the activity planner when the service is unavailable.

2:15–2:45 — Show the README architecture and SAM template: Scheduler → ingestion → validation → DynamoDB → recommendation API, plus CloudWatch and SSM. State clearly that these are prepared deployment artifacts unless actually deployed and smoke-tested. End on the core insight: quality of evidence matters as much as the pollution reading. Mention historical calibration and venue verification as next work.
