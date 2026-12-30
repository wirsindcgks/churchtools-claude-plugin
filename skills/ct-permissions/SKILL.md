---
name: ct-permissions
description: Use when ChurchTools rights matter - which right a user, extension, display or service account needs, reading /permissions/global, giving or taking rights through the API, building a setup page or wizard that creates groups and roles, creating a service user - or when somebody sees too much, too little or nothing, or a changed right does not work yet.
---

# ChurchTools rights

Rights in ChurchTools **only add up**. There is no "deny", and one person gets them from many places. So "does this account have
the right?" is easy to answer, and "does it have only this right?" needs a look at all sources.

It holds facts about ChurchTools. How to structure, test or commit code is up to the project.

Marks: `[measured 3.140]` seen on an instance of that ChurchTools version, `[documented]`, `[code]` read in published
source, `[assumed]` not checked.

## Where rights come from

- Sources: person, status of the person, role in a group, role in a group type, "every logged-in user", the **public user**,
  super admin. [measured 3.137]
- **A logged-in person also has the rights of the public user** (person `-1`, everyone who is not logged in).
  [measured 3.137]
- What the status gives, no group takes away. Even a new person with the lowest status can have some rights. [measured 3.136]
- Rights of a group work while its status is "active" or "ended", not as a draft and not when archived. Archiving a group is
  a way to switch all its rights off. [documented] Whether that works at once was not measured, so expect the delay described below.
- **Global rights and rights inside a group are two systems.** The latter have names with a `+` (`+see persons`) and count only
  for that group. They cannot be given to a person directly. Subgroups inherit them if the right is given that way and the parent group has
  inheritance switched on. [measured 3.138]
- Give rights to a role **in one group**. The same role in the group type covers all groups of that type, and
  ChurchTools itself advises against rights on single persons. [documented]
- **Being an administrator is not enough.** Normal administrators have no rights on an extension until someone gives
  them. The super admin has nearly all, but not the calendars and, in one measurement, not `view group`. [measured 3.137]

## Check rights in code

`GET /api/permissions/global` is the truth for the logged-in user: one object per module, and for an extension one with its key.

```ts
/** A right is `true`/`false`, or a list of the IDs it covers (calendars, categories, groups ...). Security levels are the
 *  exception: a level includes the lower ones, so compare with the highest in the list. */
type Rights = Record<string, Record<string, boolean | (number | string)[]> | undefined>;

/** Has the right, or has it for at least one ID. */
export function may(rights: Rights, module: string, right: string): boolean {
    const value = rights[module]?.[right];
    return Array.isArray(value) ? value.length > 0 : value === true;
}

/** Has the right for this ID. A function of its own, so that a missing ID is never taken for "any". */
export function mayFor(rights: Rights, module: string, right: string, id: number): boolean {
    const value = rights[module]?.[right];
    return Array.isArray(value) && value.map(Number).includes(id);
}

// may(rights, 'myextension', 'view')
// mayFor(rights, 'churchcal', 'view category', calendarId)
```

- Check all needed rights at the start and **name the missing one**, in the words of the rights administration. A list that
  stays empty tells nobody anything.
- The server decides, always. Hiding a button only spares the user an error.
- Do not use the copy of the rights in the page, it is shortened. [measured 3.136]

## How fast does a change work?

- A right that is given works at once, also in a running session. [measured 3.137]
- **A right that is taken away can keep working for up to 45 minutes.** [measured 3.137] On 3.138 one taken from a group role
  ended at once; that was tried with a calendar right only. [measured 3.138]
- `DELETE /permissions/...` does not clear the cache of rights, `POST /permissions/bulk` (since 3.138) does. [documented]

So take rights away through `bulk` where it exists, and still plan for the delay. A new password ends the login token of an account; whether it
ends open sessions is not known, and OAuth tokens stay valid after a reset by an administrator.

## Which right for what

Names are the keys in the API. The module is the first part.

| To read | Right |
|---|---|
| appointments of a calendar | `churchcal`: `view category`, not needed for public calendars [measured 3.137] |
| events of a calendar, with the names of assigned people | `churchservice`: `view events` [measured 3.136] |
| services of a closed service group | `churchservice`: `view servicegroup` [measured 3.138] |
| songs and their files | `churchservice`: `view songcategory` [measured 3.138] |
| bookings of a resource | `churchresource`: `view resource` [measured 3.136] |
| a group with names and pictures of its members | `churchgroup`: `view group` [measured 3.138] |
| e-mail, phone and other fields of those persons | also `churchdb`: `security level person` up to that level [measured 3.138] |
| files of a wiki category | `churchwiki`: `view category` [measured 3.137] |
| the values of an extension's category | the extension: `view custom data`; to find the category by name also `view custom category` [measured 3.136] |

- **`view alldata` in `churchdb` is something else:** it shows all persons of a department. [documented]
- For the agenda of an event, `view events` was enough on 3.138. [measured 3.138] A program that needs it should also ask for `view
  agenda`: later notes name both. [assumed]
- The right `view` of a module ("Kalender sehen") rules what the interface shows. For reading through the API it is not needed
  for calendars, events and the wiki; the live agenda needs it. [measured 3.138]
- For an extension it is needed: without `view` the page does not open. [measured 3.140]
- Deleting a value of the store checks `edit custom data`; the right to delete data has no effect. [measured 3.137]
- **Who may see an event also sees who serves in it** and who asked them. [measured 3.136] Show names only where that is wanted.

## Giving rights and setup pages

The numbers of rights (`authId`) differ between instances for extensions, so look them up by module and key, never write
them into code. Endpoints and their traps: [reading and giving rights](references/granting.md).

A setup page that creates categories, groups, a service user or an OAuth client, and how it survives an interruption:
[setup](references/setup.md).

Ask the user before you change rights on any instance, and never try it on the one the church uses.
