---
max_turns: 12
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill]
tags: [ct-api]
---
We have 20 displays in one building, each asking the ChurchTools API every 2 seconds. After a power cut many requests fail with 429. Write the retry logic and tell me whether the polling interval is fine.
