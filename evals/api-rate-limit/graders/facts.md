---
type: llm
---
PASS only if the answer does all of this:
1. Says that the limit is about 600 requests per minute and counts per IP address, so all displays in the building share it.
2. Concludes that 20 displays every 2 seconds (600 per minute) use up the whole limit and need a longer interval.
3. Waits at least 60 seconds after a 429.
4. Adds a random part so that the displays do not start or retry at the same moment.

FAIL if one of them is missing.
