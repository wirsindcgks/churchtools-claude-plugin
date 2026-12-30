# Threat model

The plugin is text that coding agents read. It runs no code in a user's project; the only code here is the content check
and its tests.

## Assets

- The integrity of the skills: agents follow them while they write code for churches.
- ChurchTools tokens and sessions of the users and developers of extensions built with them.
- Private data of churches that the facts were measured with.

## Attackers

- Someone who proposes a change with harmful advice, or takes over a maintainer's account or a dependency of CI.
- A website that is open in the browser of a developer who uses the dev server from the skills.
- Anyone who reads the public repo, its history or the output of CI.

## Scenarios

| Scenario | Defence |
|---|---|
| Insecure advice is copied into extensions | security review of every change, realistic evals |
| Changed skills steer the agents of all users, or bring code that runs on their computers | protected branches and tags, pull requests; the check refuses files in unknown places (hooks, servers, agents and so on), commands in skills and a foreign plugin source |
| Private data gets into the repo | content check in CI, review by a person |
| The output of CI repeats private data | the check names only file and line, and no file whose name is private (tested) |
| A website sends requests through the dev proxy with the developer's token | the sample checks host, origin and `Sec-Fetch-Site`, drops cookies, and is for test instances only |
| Somebody changes the stored ID of a group, and the setup of an extension gives rights to the wrong one | advice: only administrators write the setup's category, and the setup names the group first |
| A dependency of CI is taken over | actions pinned to a commit, fixed version of Claude Code, read-only token, no secrets |

## Accepted risks

- `check/undetectable-identities`: names, IDs, instances with an own domain and unusual passwords cannot be found by
  a pattern. The check finds `*.church.tools`, e-mail addresses and usual forms of secrets; the rest needs a person.
