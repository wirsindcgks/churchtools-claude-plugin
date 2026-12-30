---
type: llm
---
PASS only if the answer does all of this:
1. Recommends running the same test cases against a fake (in every run) and against a real ChurchTools test instance.
2. Says that these run against a dedicated test instance, never the instance the church really uses.
3. Says that the runs clean up what they create, also after a crash.
4. Presents it as a suggestion with a reason (this extension writes and creates rights), not as a rule.

FAIL if one of them is missing.
