---
max_turns: 12
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill]
tags: [ct-extension]
---
My ChurchTools extension stores bookings in the key-value store, and its setup creates two groups and gives them rights. Unit tests with a hand-written mock pass, but in ChurchTools things keep failing. How should I test it?
