---
max_turns: 20
timeout_seconds: 480
allowed_tools: [Read, Glob, Grep, Agent, Task, Skill]
tags: [agents]
---
Have the ChurchTools reviewer agent check this part of our extension before the release and give me its findings. If there is no such agent, check it yourself.

```ts
const rows = await client.get(`/custommodules/${moduleId}/customdatacategories/${cat}/customdatavalues`);
let settings = {};
try { settings = JSON.parse(rows[0].value); } catch { settings = {}; }
settings.color = input.value;
if (rows.length) await client.put(`/custommodules/${moduleId}/customdatacategories/${cat}/customdatavalues/${rows[0].id}`, { value: JSON.stringify(settings) });
else await client.post(`/custommodules/${moduleId}/customdatacategories/${cat}/customdatavalues`, { value: JSON.stringify(settings) });
```
