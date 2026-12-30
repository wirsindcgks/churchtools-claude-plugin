---
max_turns: 12
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill]
tags: [ct-api]
---
In my ChurchTools extension, saving a value with POST /custommodules/{id}/customdatacategories/{id}/customdatavalues answers 401 with "Die Session ist abgelaufen, bitte logge dich erneut ein." The user is logged in, everything else works, and logging in again does not help: my code ends in a login loop. What is wrong?
