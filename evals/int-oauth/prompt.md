---
max_turns: 12
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill]
tags: [ct-integration]
---
People log in to our web app with their ChurchTools account. My plan: the app in the browser gets the OAuth access token from ChurchTools and sends it to our server, the server calls /api/whoami with it, and whoever comes back is logged in. Can I build it like this?
