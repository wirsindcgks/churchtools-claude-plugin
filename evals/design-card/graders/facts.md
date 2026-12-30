---
type: llm
---
PASS only if the answer does all of this:
1. Takes colours from the CSS variables of ChurchTools (--color-basic-..., --color-accent-..., and so on), each with a fallback value.
2. Does not use --color-basic-inverted as the card background in dark mode; it uses a surface that turns dark, e.g. --color-foreground-primary.
3. Uses prefixed class names, not general ones such as card, title, label, flex or hidden.
4. Text on the pale warning background has the normal text colour or another one with good contrast.

FAIL if one of them is missing.
