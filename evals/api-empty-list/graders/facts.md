---
type: llm
---
PASS only if the answer does all of this:
1. Says that a failed or missing login can answer 200 with empty data (an anonymous user) instead of 401.
2. Makes anonymous requests fail loudly with the header X-OnlyAuthenticated or the parameter only_allow_authenticated.
3. Says that missing rights also give a silently filtered or empty list, and checks the rights, e.g. with /api/permissions/global.

FAIL if one of them is missing.
