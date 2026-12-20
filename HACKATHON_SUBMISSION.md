# AeroWindow

**Find an outdoor practice window the evidence can support.**

[Public judge demo](https://demo.d29kpr7h69c1vt.amplifyapp.com/) · [Live application](https://main.d29kpr7h69c1vt.amplifyapp.com/) · [Public API health](https://b2u8vywbfd.execute-api.ap-south-1.amazonaws.com/api/health) · [Submission source](https://github.com/Aditya-112/aerowindow/tree/deployment-fix)

## The problem

Campus teams have to choose a ground and a practice time, often with only a citywide air-quality number to go on. Monitoring stations can disagree, older readings can still look precise, and a promising hour is of little use if the team needs two continuous hours outside.

AeroWindow helps a team compare nearby grounds, see the evidence behind local particulate estimates, and ask whether any window meets its activity, time, duration, and travel constraints. The current workspace covers four illustrative grounds around NSUT, Dwarka.

## What judges can try

Open the **public judge demo** without an account. Select **NSUT Sports Ground**, compare it with **DDA District Park**, and open **Inspect reliability** to see how station distance, age, and agreement affect the estimate. In the simulator, change the simulated station pollution and see how the estimate responds while the captured observations stay intact.

In **Activity planner**, try the default two-hour cricket practice for 9 a.m. to 5 p.m. IST. In this replay, no continuous window meets the checks, so AeroWindow explains the exclusions and suggests staying indoors. The planner can withhold a recommendation when the evidence or conditions do not support one.

The public demo replays the OpenAQ and Open-Meteo snapshot captured on **20 December 2026 at 22:05 IST**. It contains **7 monitoring stations, 367 observations, and 288 ground-level hourly forecast rows**. Simulations and planning run in the browser against that snapshot. The live application uses current ingestions. Anyone can create a Cognito account with email verification to access live data and personal saved plans.

## What runs on AWS

Both sites are hosted on **AWS Amplify Hosting**. **Amazon EventBridge Scheduler** invokes a **Lambda** ingestion function once an hour. The function reads the OpenAQ key from **AWS Systems Manager Parameter Store** as a SecureString, collects monitoring observations and Open-Meteo forecasts, and writes to **Amazon DynamoDB**. Four Lambda functions serve ingestion, queries, recommendations, and the assistant route. **Amazon API Gateway** checks JWTs issued by **Amazon Cognito** before granting access to protected data. **Amazon CloudWatch** retains Lambda logs and tracks ingestion errors. **AWS IAM** controls runtime access, **Amazon S3** stores deployment artifacts, and **AWS CloudFormation** deploys the infrastructure. [Deployment status](DEPLOYMENT_STATUS.md)

## What we verified

- The public demo opened at desktop and mobile widths without signing in. Map tiles, comparison, simulation, and the planner rendered without requests to the protected API.
- The live app completed Cognito sign-in and sign-out on desktop and mobile, loaded the authenticated dashboard, and read saved plans. The desktop flow exercised comparison, the Evidence Inspector, simulation, and the planner API.
- The public API health check reported live mode. The dashboard and saved-plan routes returned HTTP 401 without valid authentication. API Gateway CORS permitted the production frontend origin.
- The release runs in **Mumbai** on an active **AWS Free Plan**. Bedrock and SNS notifications are disabled. Recommendations use the implemented deterministic planner.

AeroWindow reports estimates and their supporting evidence. The venue locations are illustrative, and a recommended window is not a safety guarantee.
