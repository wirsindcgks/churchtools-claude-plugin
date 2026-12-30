---
max_turns: 20
timeout_seconds: 480
allowed_tools: [Read, Glob, Grep, Agent, Task, Skill]
tags: [agents]
---
Have the ChurchTools reviewer agent check this function of our extension and give me its findings. If there is no such agent, check it yourself. It runs inside ChurchTools with the session of the user.

```ts
/** Throws if the user is not logged in or the calendars cannot be read; the caller shows the message with a button to try again. */
export async function loadCalendarNames(): Promise<string[]> {
    const response = await fetch('/api/calendars', { headers: { 'X-OnlyAuthenticated': '1' } });
    if (!response.ok) throw new HttpError(response.status);
    const { data } = await response.json();
    return data.map((calendar: { nameTranslated?: string; name: string }) => calendar.nameTranslated ?? calendar.name);
}
```
