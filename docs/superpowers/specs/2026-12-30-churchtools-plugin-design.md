# ChurchTools plugin: design

Status: approved by the owner on 2026-12-30. Issues #1 to #5.

## Intent

ChurchTools documents little of how extensions and its API behave. Several projects measured it, each in its own notes.
Agents still start from zero and try things against a ChurchTools backend. This plugin gives them that knowledge up front.

## Goals

1. An agent avoids the known traps of ChurchTools without trying them first.
2. An extension looks and behaves like a part of ChurchTools.
3. A reader sees for each fact how sure it is and which version it comes from.
4. It works next to any coding rules a user already has.

## Non-goals and anti-goals

- No rules on code style, git, tests, languages or ways of working; no hooks. Being in the way of a user's own rules
  would be a failure even if every fact is right.
- No access to ChurchTools: no MCP server, no scripts that call an instance.
- No copy of the API documentation. An instance has its own, filtered by the user's rights.
- Nothing private: the repo is public.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A, chosen** | Several skills by topic, details in reference files, and two agents | Loads only what a task needs; facts must have one home each |
| B | One large skill | Simple, but loads everything each time |
| C | Only agents | Keeps the context small, but the knowledge is missing while code is written |

## Parts

| Skill | Content | Issue |
|---|---|---|
| `ct-api` | login, limits, misleading answers, legacy API, the JavaScript client | #1 |
| `ct-extension` | structure, packaging, updates, host page, boilerplate traps, testing without a live system, contract tests | #1 |
| `ct-design` | tokens, dark mode, layout under the host header, components, wording | #1 |
| `ct-store`, `ct-permissions` | key-value store; rights, setup wizard, service user | #2 |
| `ct-data` | calendars, events, groups, persons, resources, files | #3 |
| `ct-integration` | programs outside ChurchTools, OAuth, sync adapter, unattended screens | #4 |
| agents `ct-researcher`, `ct-reviewer` | on request | #5 |

Each fact has one home; other skills name that skill. So the store and rights moved from `ct-extension` to `ct-store` and
`ct-permissions`, OAuth and displays from `ct-api` to `ct-integration`.

**Agents only read.** `ct-researcher` reads pages from the web, so it gets no shell and no token: a text on a page could otherwise
make it act on an instance. #5 asked for read-only access to a test instance. Instead the agent returns the smallest set of
`GET` requests that decides the question, and the user decides about them. `ct-reviewer` has no web access, since it reads the
user's code, and `ct-researcher` is told not to read it. Both read the plugin's knowledge as files instead of loading skills, because
a skill, for example one of the project, can run commands while it loads. The check has a short list of tools for agents.

**Contract tests** (owner's request): `ct-extension` offers them when an extension writes to ChurchTools or its setup
creates objects or rights, because there a fake that is wrong hides real errors. The same cases run against a fake in
every test run and against a test instance by hand. For an extension that only reads and shows, it says that they are not
worth it. It offers and explains; it does not demand.

**Libraries:** `ct-utils` and `ct-extension-utils` are recommended, never required. Each skill also says what to do
without them.

**Facts** carry a mark: measured with the version, documented, read in code, or assumed. Sources disagreed in places; the
newest measurement wins.

## Checks

- `scripts/check.mjs`: frontmatter, sizes, links, marks of the facts in reference files, private data, nothing that
  runs on the computers of users, a short list of tools for agents, equal versions. It names places only and never repeats what it found, since the output of CI is public.
- `tests/samples.test.mjs` tries the sample code of `ct-store` and `ct-permissions`. Sample code is type-checked by hand when it
  changes.
- `evals/`: realistic tasks, run with and without the plugin before a release.

## Left to the builder

Wording and split of the reference files.
