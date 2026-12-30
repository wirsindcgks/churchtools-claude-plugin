# churchtools-claude-plugin

A Claude Code plugin with knowledge about ChurchTools for people who build extensions and integrations.

## Project settings

- Issue tracker: GitHub issues
- Merge mode: pull request
- Pushing: own issue branches always; anything else only when the owner says so
- CI: GitHub Actions
- Review gates: security, test
- Security policy: SECURITY.md
- Protection: branches, tags

## Project rules

- Knowledge about ChurchTools only. No hooks, and no rules on code style, git, tests or ways of working: users have
  their own, and those win.
- Every platform fact carries its mark: `[measured <version>]`, `[documented]`, `[code]` or `[assumed]`. A measurement
  that contradicts a file replaces the old statement; do not keep both. In `references/` a bullet is a fact and the check
  wants its mark; write advice as prose or as a numbered list. Marks in `SKILL.md` and in tables are checked by
  people only.
- The repo is public. No instance address, token, person, group name or ID of a real church, and nothing from private
  forum sections. The check finds only part of that: names, IDs and own domains need a human eye.
- Skills are in English. Quote ChurchTools' own German texts where a reader has to recognise them.
- Each fact has one home. Other skills name the skill that holds it.
- Agents only read: no shell, no writing, no token.
- A skill's `description` says when to use it, not what is in it. `SKILL.md` holds what is needed every time, the rest
  goes to `references/`.
- Before review: `node --test tests/*.test.mjs`, `node scripts/check.mjs` and `claude plugin validate .`.
- A new or changed skill is tried with `claude plugin eval . --no-publish --allow-tools Agent WebSearch WebFetch` (costs tokens, so not in CI).
