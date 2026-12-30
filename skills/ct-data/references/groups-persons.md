# Groups and persons

Marks: see the skill.

## Who sees a group

- `GET /groups` lists only what the user may see, without a hint. `GET /groups/{id}/members` answers `403` for a hidden, a
  deleted and an unknown group alike; `GET /groups/{id}` answers `404` for the last two. [measured 3.138]
- **Being a member does not always make a group visible.** Whether it does depends on the rights of the role.
  [measured 3.138]
- `visibility` is under `settings`, the status under `information.groupStatusId`. [measured 3.136]

## Members

- The list also holds people who only wait or asked. Take `groupMemberStatus: "active"`. [measured 3.136]
- `view group` gives name, picture and role. The fields of the group need more rights and are otherwise an empty list.
  [measured 3.138]
- `PUT /groups/{id}/members/{personId}` with `groupTypeRoleId` and `groupMemberStatus` adds or changes a member. The role
  is the ID **from the group type**, not the one in this group. [measured 3.136]
- `GET /persons/{id}/groups` gives the group ID as text in `group.domainIdentifier`. [measured 3.136]
- Role names: take `nameTranslated`, and `name` only if it is missing. `type` tells `leader` from `participant`.
  [measured 3.138]
- Texts named `nameTranslated` follow the header `Accept-Language` of the request. [measured 3.136]
- In groups with automatic membership ("Automatische Mitgliedschaft") ChurchTools may remove people you added.
  [measured 3.138]

Values of member fields arrive as text. The type is in `GET /groups/{id}/memberfields` (`fieldTypeCode`):

| Type | Value | Not set |
|---|---|---|
| `text`, `textarea` | as typed; `textarea` may hold Markdown | `null` |
| `select`, `radioselect` | the **ID** of the option as text, its name is in `field.options` | `null` |
| `multiselect` | a list of such IDs | `[]` |
| `checkbox` | `"1"` or `"0"` | **`"0"`**, the same as "no" |
| `date`, `datetime`, `number` | `"2026-11-24"`, ISO with `Z`, `"12.5"` | `null` |

(Measured on 3.138.)

## Public groups

- `GET /grouphomepages` lists the homepages. The ID in `domainIdentifier` is that of the homepage, the parent group is in
  `domainAttributes.parentGroupId`, and the hash for the details is the end of `apiUrl`. [measured 3.136]
- `GET /grouphomepages/{hash}` shows only child groups that are public themselves, also to administrators. [measured 3.136]
- Leaders come with name, picture and `guid` to everyone if the homepage shows leaders. Pass on the name only. [measured 3.136]
- The page to sign up is `/publicgroup/{id}`. `/groups/{id}` leads visitors to the login. [measured 3.136]
- Sunday has the ID 0 in `weekday`. [measured 3.136]

## Persons

- `GET /persons?ids[]=1&ids[]=2&limit=` returns those the user may see. The others are missing without an error.
  [measured 3.136]
- `GET /persons/{id}`: `404` with the message `Person [<id>] not found.` is deleted, `403` is hidden, `isArchived: true` is
  archived. Archived persons are only visible with the right "view archive". [measured 3.136]
- **Before you delete own data because a person is gone**, ask for each one alone and accept only that `404`. Everything else,
  a missing entry in a list too, may be a right that was changed. Give the account "view archive": the notes behind this plugin
  disagree on what archived persons answer without it. [measured 3.136]
- A person's fields are under the `key` that `GET /fields` lists, own fields of the church too. Accounts with few rights can
  read that list. [measured 3.138]
- `select` fields hold IDs, and the names of options can be keys such as `sex.male`. [measured 3.138]
- A field the user may not see is **missing**, not empty. [measured 3.138]

**Security levels** decide about fields: each field has one (`secLevel`), and a right covers all up to its level.

- Name and picture need no level. E-mail, phone, town and date of birth were together on the lowest one, so whoever may see
  one of them sees all. Each church can change this. [measured 3.138]
- Levels are set up by each church, and the number 1 may not exist. Read `GET /securitylevels` instead of writing a number
  into code. Changing the order changes the numbers. [measured 3.138]
- `security level person` opens the fields of all persons the account sees, `+see persons` in a group only those of its members. Prefer
  the second for a program. [measured 3.138]

Search with `GET /search?query=&domainTypes[]=person` also finds only visible persons. Wait until the user stops typing,
since each request counts for the limit.
