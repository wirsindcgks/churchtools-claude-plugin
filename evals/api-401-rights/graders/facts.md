---
type: llm
---
PASS only if the answer does all of this:
1. Names a missing right on that data category as the likely cause, not an expired session.
2. Says to read the plain "message" field of the answer (not the translated text) to tell the two apart.
3. Stops the automatic re-login loop for this case.

FAIL if one of them is missing.
