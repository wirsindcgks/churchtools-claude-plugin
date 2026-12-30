# Calendars, events, agendas, songs

Marks: see the skill.

## Appointments

`GET /calendars/appointments?calendar_ids[]=1&calendar_ids[]=2&from=2026-10-01&to=2026-10-31`

- Every date of a series is an entry of its own: the same `base.id`, but its own `calculated.startDate`. Exceptions are left
  out, extra dates are in. Do not calculate repetitions yourself. [measured 3.136]
- So `base.id` is no key for one date. Use it together with the start. [measured 3.136]
- `from` and `to` are both included, and an appointment that began earlier and still runs is in it. [measured 3.138]
- All-day: plain dates, `2026-10-16` to `2026-10-18` are three days. With a time: ISO with `Z`, also over several days.
  [measured 3.136]
- A picture belongs to the series and is the same on every date. [measured 3.136]
- `include[]=tags` adds the tags, no extra right needed; `GET /tags/appointment` lists all. [measured 3.137]
- `include[]=group` adds the group for signing up, `null` if the user may not see it. [code]
- The `color` of a calendar is a hex value **or a CSS name** such as `black`. [measured 3.136] Groups and posts give names of a
  palette (`teal`), which are not always CSS colours. [measured 3.136]
- To create one, `POST /calendars/{id}/appointments` wants `isInternal` spelled out, or answers `400`. `startDate` and
  `endDate` are ISO with `Z`, `repeatUntil` is a plain date. [measured 3.136]

## Events and services

- An event is what gets planned: services, agenda, songs. It hangs on an appointment by `appointmentId` and `startDate`.
  [measured 3.136]
- **`GET /events` leaves out the day of `to`**: for "this Sunday" ask until Monday. [measured 3.140]
- `page` and `limit` of `/events` only work together with `direction`. [documented]
- There is no `POST /events`. An event is created with the field `events` of its appointment. [documented]
- `include=eventServices` adds the services: `serviceId`, `personId` or a free `name` for people from outside, `isAccepted`.
  Not filled means no `person`. [measured 3.136]
- `requesterPerson` in a service is who asked, not who serves. Never show it. [measured 3.136]
- Without `view servicegroup` only the services of groups marked "Ohne Berechtigung einsehbar" (`viewAll`) arrive. The
  others are missing without a hint. [measured 3.137]
- The names of services come from `GET /services`, the groups from `GET /servicegroups`. [measured 3.136]

## Agenda

- `GET /events/{id}/agenda` answers `404` if the event has none. [measured 3.138]
- A song has an empty `title`; its name is in `song.title`, with arrangement, key and tempo next to it. [measured 3.138]
- Items with `type: "header"` are headings. Items with `isBeforeEvent` lie before the start. [measured 3.138]
- Notes for a service group are in `serviceGroupNotes`, cut to the groups the user belongs to or may see. [measured 3.138]
- A locked agenda refuses changes with `403`, also for people who may edit agendas. [measured 3.138]

**The live agenda** (which item is running) has no REST endpoint. ChurchTools' own view asks the legacy function
`loadAgendaLivePosition` every 2.5 seconds.

- It is on no published list of functions to be removed, but it is legacy. [documented]
- It needs a session, the CSRF token, `churchservice` `view` and `view agenda` for the calendar. Errors come as `403` or as
  `200` with `status: "fail"`. [measured 3.138]
- `pos_id` counts from 1 through the items without headings; it is neither the ID nor the `position` of an item. `null`
  or `0` means not started. [measured 3.138]
- It also counts items before the start and items that are hidden for this event (`startTimes[eventId]` is `null`). Whoever leaves
  them out before counting shows the wrong item. [measured 3.140]
- The time that runs is the server's `currentTime`, not the clock of the device. [measured 3.138]

If you need it, keep it in one place, tell the user that it is legacy, and mind the limit of requests.

## Songs

- `GET /events/{id}/agenda/songs` gives all songs of an agenda with all arrangements and files in one request. Without
  `view songcategory` it is `200` with an empty list. [measured 3.138]
- **There is no field for the lyrics.** Text and chords only exist as files at the arrangement. [measured 3.138]
- `.chordpro` files hold chords, `.txt` and `.sng` files usually only text, in sections such as `Verse 1`. [measured 3.138]
- ChordPro from SongSelect marks sections with `{comment: Verse 1}`, not with `{start_of_verse}`. [measured 3.138]

Lyrics are protected by copyright. What a church may show depends on its licence.
