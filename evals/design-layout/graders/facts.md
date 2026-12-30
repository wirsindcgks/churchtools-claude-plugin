---
type: llm
---
PASS only if the answer does all of this:
1. Says that ChurchTools has a sticky bar at the top (56px) above the extension.
2. Says that the bar appears only after the extension has mounted, so the offset has to be measured again (observer), not once.
3. Subtracts the offset from the height, e.g. calc(100dvh - offset).
4. Gives the dialog a z-index above 1040 (the bar) or uses the native dialog top layer.

FAIL if one of them is missing.
