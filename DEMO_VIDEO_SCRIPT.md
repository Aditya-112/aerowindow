# AeroWindow demo video

**Runtime: 2 minutes 45 seconds**

Record most of the walkthrough at the [public judge demo](https://demo.d29kpr7h69c1vt.amplifyapp.com/) in a fresh desktop browser. For the live section, open the [live app](https://main.d29kpr7h69c1vt.amplifyapp.com/) in another tab and sign in before recording. Keep the dashboard selected and credentials, session tokens, email, and AWS console screens out of the recording.

### 0:00–0:17 · The decision

**On screen.** Open the public dashboard with the map and its **SNAPSHOT** label visible.

**Narration.** “Your team has two hours for cricket practice. Which ground should you pick, and when should you go? A citywide air-quality reading can’t make that decision for you. AeroWindow brings the evidence down to the grounds and times your team can actually use.”

### 0:17–0:39 · The public snapshot

**On screen.** Point to the timestamp, select **NSUT Sports Ground**, and pan across the map and forecast.

**Narration.** “Judges can open this demo without signing in. It replays a timestamped snapshot from OpenAQ and Open-Meteo, with 367 observations across seven monitoring stations and 288 hourly forecast rows. Select a ground to see its local particulate estimate and the evidence behind it.”

### 0:39–1:05 · Inspect the estimate

**On screen.** Open **Compare grounds**. Show **NSUT Sports Ground** and **DDA District Park**, then choose **Inspect reliability**.

**Narration.** “Here I’m comparing the NSUT ground with DDA District Park. This is where the estimate earns its place on the screen. The Evidence Inspector shows how distance, reading age, and agreement between stations affect reliability. A nearby sensor can matter more, but an old reading or disagreement still changes how much confidence the estimate deserves.”

### 1:05–1:26 · Change one input

**On screen.** In the what-if simulation, adjust **Simulated station pollution** and show the updated local estimate.

**Narration.** “Now I can ask what would happen if pollution at a station were higher. The simulator updates the local estimate using that hypothetical input. The original measurements stay intact. That makes it easy to explore what changes the result without confusing a scenario with an actual reading.”

### 1:26–1:59 · Let the planner say no

**On screen.** Open **Activity planner**. Keep **Cricket practice**, **2 hours**, and **9 a.m.–5 p.m. IST**. Use the default replay date and grounds, then click **Find my clear air window**. Hold on the indoor recommendation and exclusion reasons.

**Narration.** “Let’s plan a two-hour cricket practice between nine and five, within the team’s travel limit. AeroWindow checks for a continuous stretch that meets the evidence, weather, and pollution criteria. In this replay, the planner recommends staying indoors. Open the exclusions and you can see why the grounds were ruled out. That’s the part I’d want as a captain: a clear decision and enough evidence to explain it to the team.”

### 1:59–2:29 · Show that live works

**On screen.** Switch to the signed-in dashboard and point to **LIVE DATA**. Cut briefly to a diagram showing **EventBridge → Lambda → DynamoDB** and **Cognito → API Gateway → Lambda**.

**Narration.** “This tab is the connected deployment. EventBridge starts ingestion hourly. Lambda collects station observations and weather forecasts, and DynamoDB stores the data. Cognito and API Gateway protect the live dashboard and account features. Both sites are on Amplify in Mumbai. We tested the live sign-in, dashboard, and sign-out on desktop and mobile, and confirmed the protected routes reject requests without valid authentication.”

### 2:29–2:45 · Give judges a place to start

**On screen.** Return to the public map. Hold the demo URL and project name on the end card.

**Narration.** “AeroWindow helps a team decide where to practice, when to go, and when to make a different plan. Open the public demo, compare two grounds, and see whether the evidence supports your next practice.”

**End card.** [demo.d29kpr7h69c1vt.amplifyapp.com](https://demo.d29kpr7h69c1vt.amplifyapp.com/)
