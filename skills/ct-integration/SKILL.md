---
name: ct-integration
description: Use when a program outside ChurchTools works with it - a server, script, cron job, website, app, single sign-on or OAuth login, LDAP or RADIUS, sync adapter, home automation, presentation software - or a display, kiosk or info screen that runs unattended; also when an extension needs a backend, or when such a program loses its login, hits 429 or shows old data.
---

# Programs outside ChurchTools

ChurchTools does not call you: a program asks, with an account of its own, within a limit it shares with everyone behind the
same address, and has to survive that ChurchTools is away. This skill helps to choose the shape. Answers of the API: skill
`ct-api`.

It holds facts about ChurchTools. Language, structure, tests and git are up to the project.

Marks: `[measured 3.140]` seen on an instance of that ChurchTools version, `[documented]`, `[code]` read in published
source, `[assumed]` not checked.

## Choose the shape

| Task | Shape |
|---|---|
| Users work with it inside ChurchTools, no secrets, nothing in the background | an extension, no server: skill `ct-extension` |
| Copy or react to data regularly | a job with a service account and a login token |
| People log in to your program with ChurchTools | OAuth: [login with ChurchTools](references/oauth.md) |
| An extension needs secrets, background work or rights per entry | extension plus server; the user is proven by OAuth |
| A website shows calendars or groups | a server that fetches and caches; the browser of a visitor never calls ChurchTools with a token: every visitor could read it, and all share one limit of requests |
| A screen without a person | [displays](references/displays.md) |
| ChurchTools' own sync of persons or finance with another system | [sync adapter](references/sync-adapter.md), here ChurchTools calls you |

There are no webhooks and no push channel in the API. [measured 3.140] If somebody promises "at once", say how often the
program asks.

## The account

1. **An own account for each program**, with only the rights it needs, never the login of a person. How to create it and
   check its rights: skill `ct-permissions`.
2. Send `Authorization: Login <token>` with each request, without cookies, and `X-OnlyAuthenticated: 1`. Then no session
   can run out, and a failed login is an error instead of an empty list. [measured 3.137]
3. The token is a permanent password. Keep it in the secrets of the server, not in code, images, command lines (others can
   see them in the process list) or logs. An error object of an HTTP client often holds the request headers.
4. At the start compare `/whoami` with the expected person and check the rights, and say clearly what is missing.

**Never build a form that asks for the ChurchTools password.** Passing it to `POST /api/login` looks easy, but it trains
people to type their password elsewhere, and is easily wrong: with a second factor the answer is a success with
`status: "totp"`. [measured 3.136] Protocols that only know passwords (LDAP, RADIUS) are better served with a password made for
that purpose.

## Asking without hitting the limit

The limit is 600 requests per minute for the whole address, and after `429` a pause of at least 60 seconds. [documented]

1. **Let a job fetch, and let users read your copy.** The number of requests then depends on the clock, not on visitors.
2. **Never let someone who is not logged in trigger requests to ChurchTools**, for example with an unknown user name. Otherwise
   anybody can use up the limit of the church.
3. Ask one after the other or a few at a time, use calls that return many entries (`ids[]=`), and give each a time limit.
4. After `429` stop **all** requests of the program, not just the one, and start again with a random delay.

## Keeping a copy

- **Replace the copy only after a complete and plausible load.** On any error, also on page 7 of 9, keep the old one. An
  empty list where there were 300 entries yesterday is more likely a lost right than the truth: keep the copy and report it.
- Store when it was loaded, show or log its age, and decide **beforehand** how old it may get. For access (doors, Wi-Fi,
  accounts) an old copy means that somebody who left still gets in.
- Removing is the dangerous half of a sync. Before you delete or lock accounts because a person is missing, prove it: see
  "Persons" in the skill `ct-data`. Set a limit such as "never more than 10% in one run".
- Match by the ID of the person, not by name or e-mail: families share addresses.
- The copy holds personal data of church members. Fetch only the fields you need, and delete what is gone.

## Libraries

- JavaScript: `@churchtools/churchtools-client`; its traps are in the skill `ct-api`. `ct-utils` adds typed errors and waiting,
  also in Node.
- PHP: we found no official package on Packagist. `SimpleClient` in `github.com/lub90/ct-php-client` sets the header and the
  address, but does not handle `429`. [code] In Guzzle the base address
  has to end with a slash and paths must not begin with one, or `/api` gets lost. [measured 3.136]

Ask the user before a program writes to any instance, and try it on a test instance first.
