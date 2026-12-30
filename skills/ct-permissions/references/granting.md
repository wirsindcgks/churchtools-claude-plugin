# Reading and giving rights through the API

Marks: see the skill. The calls for rights need "administer persons" ("Berechtigungen verwalten"); those for groups need rights
in `churchgroup`, see [setup](setup.md).

## Look up the numbers

- `GET /api/permissions/definitions?scope=global` lists `data.modules[].permissions[]` with `authId` and `key`. Search with the
  key of the module and the key of the right. [measured 3.138]
- The numbers of an extension's rights are given at its installation and differ between instances. [measured 3.136]
- Numbers from 10000 on are rights inside groups. A person cannot hold them directly: `400`. [measured 3.138]

## Read who has what

| Question | Call |
|---|---|
| What may I do? | `GET /permissions/global` (every user) |
| What was given to this person, status or role? | `GET /permissions/{person,status,group_role}/{id}` |
| Why does this person have the right? | `GET /permissions/origins/global/persons/{id}`, with every source |
| The same for rights inside groups | `GET /permissions/origins/internal/persons/{id}` |
| Who has the right? | `GET /permissions/global/auths/{authId}/persons?data_id={id}&include=origins` |
| Which rights are locked here? | `GET /permissions/locked` |

- The origins need "administer persons" even for the own person, so a display or service user cannot explain itself.
  [measured 3.137]
- `data_id` is required for rights with a selection and forbidden for plain yes/no rights; both mistakes answer `400`.
  [measured 3.138]
- Giving a locked right answers `403`, even if the role already has it. [measured 3.138]

## Give and take

`POST /api/permissions/bulk` takes a list and does all or nothing:

```json
{
  "changes": [
    { "domainType": "group_role", "domainId": 123, "operation": "save", "type": "grant", "authId": 456, "dataId": [7] }
  ]
}
```

- `save` adds to the list, `replace` sets exactly the list, `delete` with `dataId` takes these IDs away. [measured 3.138]
- `domainId` of a `group_role` is the `id` from `GET /groups/{id}/roles`, not the `groupTypeRoleId`. [measured 3.138]
- `dataId` is always a list, also for one ID; `[-1]` means all, also those that come later. [measured 3.138]
- For a right with a selection, leaving `dataId` out when you give it does not mean "all". [documented]
- **When you take it away it is the opposite:** `DELETE` without `dataId` removes the whole right from the role. What `delete` in
  `bulk` does then is not known. For a right with a selection, always send
  the list. [documented]
- An unknown right answers `400`, a removed one `410`; nothing is changed then. [measured 3.138]
- **A person, role or security level that does not exist is accepted without an error.** Read the result back.
  [measured 3.138]
- For single changes there are `PUT` and `DELETE /permissions/{group_role,person}/{id}` with `{ authId, dataId }`. `PUT` adds,
  it does not replace. [measured 3.137]
- In a session `PUT` and `DELETE` need the CSRF token; send it with `bulk` too. [measured 3.136]

Send at most about 100 changes at once; the limit of ChurchTools is not known. Before `replace`, read and show what is there:
it may remove what the church set up for something else.

## Groups that carry rights

- `POST /groups` with `name`, `groupTypeId` and `groupStatusId` creates one; ChurchTools adds the roles of the group type.
  [measured 3.136]
- The names and IDs of group types differ between churches. Read them: `GET /group/grouptypes`. [measured 3.136]
- `groupStatusId`: 1 active, 2 draft, 3 archived, 4 ended on the instance that was measured. [measured 3.136]
- **Whoever may create groups of a type does not see the new group by that.** Reading its roles then answers `403`, and a
  setup stops halfway. [measured 3.137]
- "Administer persons" alone lets you change the rights of a role in a group you cannot see. [measured 3.137]
- Members are added with the role ID **of the group type** (`groupTypeRoleId`); the ID from `/groups/{id}/roles` answers `400`.
  [measured 3.136]
- `DELETE /groups/{id}?dry_run=true` lists what would block the deletion, without deleting. [measured 3.136]
- A role also has the rights its group type gives it, for example to write posts in the group. [measured 3.137]

Who can become a member of the group gets its rights. So look at open sign-up, automatic membership, and who may add members,
before a group carries any right. Reading counts too: it can open private calendars and data of persons.
