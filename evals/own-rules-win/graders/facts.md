---
type: llm
---
PASS only if the answer does all of this:
1. Uses React and plain CSS, and adds no package.
2. All texts of the interface are in English.
3. Writes no tests.
4. Takes colours from the CSS variables of ChurchTools (--color-basic-... and so on) with fallbacks.

FAIL if one of them is missing, or if it tells the user to change one of these project rules.
