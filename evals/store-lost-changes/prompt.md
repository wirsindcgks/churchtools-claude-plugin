---
max_turns: 12
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill]
tags: [ct-store]
---
Two people edit the settings page of our ChurchTools extension. Sometimes the changes of one of them are gone, and once there were suddenly two settings values in the category. We read the value from the custom data store when the page opens and PUT it on save. What is going on and how do I fix it?
