---
name: ct-api
description: Use when code reads from or writes to the ChurchTools API (church.tools, /api/..., churchtools-client), or when ChurchTools answers with something puzzling - an empty list, 401 although logged in, 403, 404, 429, a CSRF error, "Die Session ist abgelaufen" - or when choosing how a program logs in to ChurchTools.
---

# ChurchTools API

The API often answers "successfully" when something is wrong. Most lost hours come from believing an empty list or a
status code. This skill says what the answers really mean.

It holds facts about ChurchTools. How to structure, test or commit code is up to the project.

Marks: `[measured 3.140]` seen on an instance of that ChurchTools version, `[documented]` said by ChurchTools,
`[code]` read in published source, `[assumed]` not checked. Hosted instances update by themselves, so measure again
before you rely on an old fact for something critical.

## What an answer really means

| You get | It may mean |
|---|---|
| `200` with an empty list | nobody is logged in; or a right is missing; or there is nothing [measured 3.136] |
| `200` with some entries | the list is silently cut to what this user may see [measured 3.136] |
| `200` from `/whoami` with `id: -1` | anonymous: the login failed [measured 3.136] |
| `401`, text "Die Session ist abgelaufen" | not logged in, **or a missing right on an extension's data**: read `message`, which names the right; `translatedMessage` misleads [measured 3.137] |
| `403` | a missing right, or one single forbidden ID in the request (one forbidden calendar fails the whole request) [measured 3.137] |
| `400 validation.integer` from `/custommodules/{key}` | extension not found or not visible, or its key has a hyphen [measured 3.140]; for hidden ones also `401` [measured 3.137] |
| `404` | gone, or hidden from you, or no such route [measured 3.136] |
| `429` | over the limit of the whole IP address, not of this program [documented] |

So, in every program:

1. **Make anonymous requests fail.** Send the header `X-OnlyAuthenticated: 1` (or `?only_allow_authenticated=true`). Then
   ChurchTools answers `401` instead of an empty `200`. Any value switches it on, even `0`; leave it out to allow
   anonymous access. [measured 3.137]
2. **Check who you are** once after the start: `/whoami` must return the expected person ID.
3. **Check the rights** you need with `GET /api/permissions/global` and name the missing one in the error. An empty list
   alone never proves "nothing there".
4. **Tell a `401` apart before you log in again.** If `message` names a right, or the same request fails again right after
   a fresh login, report a missing right. Log in again at most once per request, or it becomes a loop.

```ts
async function ct<T>(path: string): Promise<T> {
    const response = await fetch(`${baseUrl}/api${path}`, {
        headers: { Authorization: `Login ${token}`, 'X-OnlyAuthenticated': '1' },
    });
    const body = await response.json().catch(() => null);
    // `message` names a missing right; `translatedMessage` may say "session expired" for the same answer.
    if (!response.ok) throw new Error(`ChurchTools ${response.status} on ${path}: ${body?.message ?? 'no message'}`);
    return body.data as T;
}

const me = await ct<{ id: number }>('/whoami');
if (me.id !== expectedPersonId) throw new Error('Logged in as somebody else');
```

## Limits

- **600 requests per minute and IP address**, and ChurchTools reserves the right to lower it. Everyone behind the same
  router shares it: all displays, the phones in the church Wi-Fi, the office. A server that calls for all users
  counts as one address. [documented]
- After `429` wait **at least 60 seconds**. [documented] Do not wait for a header to tell you: normal answers
  carry no `X-RateLimit-*`. [measured 3.136] If a `Retry-After` is there and longer, use it.
- Add a random part to every wait and to the first request after a start. After a power cut all devices start at once.
- Do the sum before you choose an interval: devices x requests per round x rounds per minute, and stay far below 600.
  Example: 20 displays every 2 seconds are 600 per minute, the whole limit. Every 20 to 30 seconds is fine.
- There is no push channel (no webhooks, server-sent events or web sockets) in the API; programs have to poll.
  [measured 3.140]

## Shape of answers

- The payload is in `data`; long lists come in pages with `meta.pagination.lastPage`. Ask with `page` and `limit`, and read
  all pages. `GET /config` has no `data` wrapper, and a `DELETE` answers `204` without a body. [measured 3.136]
- Lists in a query are `ids[]=1&ids[]=2`. [measured 3.136]
- The last day is treated differently: `GET /events?from=&to=` leaves out the day of `to`, `/calendars/appointments` and
  `/bookings` include it. [measured 3.140]
- IDs can start at 0 (statuses, campuses), so do not test an ID for truth. [measured 3.136]
- Some IDs come as text, e.g. `group.domainIdentifier`. [measured 3.136]
- An instance has its own API description, **cut to what the logged-in user may do**. `/custommodules` is missing in it
  even for admins, although it works. [measured 3.140]

## Do not use the legacy API

`/?q=<module>/ajax` and `index.php?q=...` are being switched off step by step; ChurchTools publishes the dates.
[documented] Use `/api/...`. If only the old way
exists for something, say so to the user and keep the call in one place.

## Never put in code, logs or requests to others

A **login token is a permanent password** of that person. It ends only when the password changes, and no admin can
revoke it. [measured 3.136] An error object of axios holds the token in its request headers, so do not log it whole. Give a
program its own ChurchTools account with only the rights it needs.

## References

- [Login, tokens, sessions, CSRF](references/login.md): read it when you write or debug a login, or an upload.
- [The JavaScript client](references/js-client.md): read it when the project uses `@churchtools/churchtools-client`.

Not sure how ChurchTools behaves? Look in the Academy (churchtools.academy) and the forum (forum.church.tools): the API
shows states, the documentation shows rules. Then measure, logged in and with enough rights, on a test instance. Ask the
user before you write to any instance, and never try things out on the one the church uses.
