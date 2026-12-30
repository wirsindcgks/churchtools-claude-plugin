---
max_turns: 12
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill]
tags: [ct-api]
---
My Node service reads GET /api/groups from ChurchTools with a login token. On the new server it gets 200 and an empty list, although the church has many groups. There is no error anywhere. What can be the reasons, and how should my code tell them apart? Show the request code.
