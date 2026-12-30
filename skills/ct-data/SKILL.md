---
name: ct-data
description: Use when a program reads or writes ChurchTools content - calendars, appointments, events, services, agendas, songs, groups, members, persons and their fields, resources, bookings, wiki pages, files, images, posts - or when such data is missing, shifted by hours or a day, shows IDs instead of names, images are tiny, or a download returns a web page.
---

# ChurchTools data

Where the things of a church are in the API, which right they need, and where the answer is not what it looks like.

It holds facts about ChurchTools. How to structure, test or commit code is up to the project.

Marks: `[measured 3.140]` seen on an instance of that ChurchTools version, `[documented]`, `[code]` read in published
source, `[assumed]` not checked.

## Find the right place

| You want | Take | Watch out |
|---|---|---|
| What is on in the calendar | `GET /calendars/appointments?calendar_ids[]=&from=&to=` | series are already split into single dates; use `calculated`, not `base` |
| Services, who serves, agenda | `GET /events?from=&to=&include=eventServices`, `GET /events/{id}/agenda` | an event belongs to an appointment; `to` is excluded |
| Songs of a service | `GET /events/{id}/agenda/songs` | empty without the right on the song category |
| Members of a group | `GET /groups/{id}/members` | filter for `groupMemberStatus: "active"` |
| Groups for the website | `GET /grouphomepages/{hash}` | only public child groups, for administrators too |
| Fields of persons | `GET /persons?ids[]=`, names of the fields from `GET /fields` | which fields arrive depends on security levels |
| Room bookings | `GET /bookings?resource_ids[]=&from=&to=` | requests that are not confirmed are in it |
| Pictures and files | `imageUrl`, `fileUrl` | pictures need **both** `w` and `h`; `imageUrl` is open to everyone who has it |
| News | `GET /posts` | text is Markdown |

Details and traps:

- [Calendars, events, agendas, songs](references/calendar-events.md)
- [Groups and persons](references/groups-persons.md)
- [Resources, wiki, files, pictures, posts](references/resources-files.md)

## Three rules for all of them

1. **One forbidden ID can fail the whole request.** One calendar or resource without the right gives `403` for all.
   [measured 3.137] Ask `GET /calendars` or `GET /resources` first and request only what is listed; report what is missing.
2. **Times are UTC, days are not.** Times end in `Z`; convert them with a time zone name (`GET /config` has `timezone`), never
   with a fixed offset: a weekly service at 11:00 is `09:00Z` in summer and `10:00Z` in winter. All-day dates are plain days
   whose **last day is included**. Do not send them through `new Date()`: they shift by a day. [measured 3.136]
3. **More arrives than you should show.** An account with rights gets internal appointments, names of volunteers, who asked
   them, and pictures of people. For a website, a screen or an export pick the fields you show, one by one; do not pass
   the answer on. See "Public or not" below.

## Public or not

- **A calendar is public if `GET /calendars` lists it without a login.** `isPublic` only says that it is a calendar of the
  church and not of a group; it is marked as outdated in favour of `type`. [measured 3.137]
- Appointments with `isInternal: true` are in the answer for every logged-in account. Leave them out for the public
  yourself. [measured 3.137]
- An event with `isCanceled` is only delivered with `canceled=true`. [documented]
- Services have `hidePersonName`. Respect it yourself; whether the API hides the name is not known. [assumed]
- The `randomUrl` of a calendar is the secret address of its iCal feed: never show or log it. [measured 3.136]

What right each of these needs: skill `ct-permissions`. Why an answer is empty: skill `ct-api`.

## Writing

Creating appointments, bookings or members changes the plan of a church, and people may get messages. Ask the user before you
write to any instance, use a test instance, and delete what you created. `DELETE` on groups knows `?dry_run=true`.
[measured 3.136]
