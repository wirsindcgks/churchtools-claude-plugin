# The store of an extension and its rights

Marks: see the skill. The minimum for a first design.

## Store (`/custommodules`)

Module > categories > values. A value is one string, usually JSON.

- `GET /custommodules/{key}` finds the module, or the list `GET /custommodules` with a matching `shorty`; the list works for
  every key. Then `/custommodules/{id}/customdatacategories` and
  `.../customdatacategories/{id}/customdatavalues`, each with `POST`, `PUT /{id}` and `DELETE /{id}`. [measured 3.140]
- A value holds at most 10,000 characters, counted as characters, not bytes. More answers `400`. [measured 3.137]
- There is no way to read one value, to filter or to page: a read always returns the whole category. Keep categories
  small and cache them. [measured 3.136]
- There is no key, version or transaction. Two writers overwrite each other silently, and two first writes give two
  values. Put your own ID and a `revision` into the JSON, read again before you write, and expect duplicates.
  [measured 3.136]
- ChurchTools does not check the content. Validate on reading, and never treat a broken value as "empty": the next save
  would destroy it. [measured 3.136]
- Do not name own fields `id`, `dataCategoryId`, `name` or `shorty` if a helper mixes the value with the metadata, as the
  boilerplate does. [code]

Give the stored format a version number from the start, so that a later release can read old data.

## Rights

- They count **per category, never per value**. Who may read a category reads all of it, and who may write it can change
  everybody's values. So one category per audience, and nothing personal in a category that many can read.
  [measured 3.137]
- "Only their own entries" is not possible with the store alone. It needs a server with its own account in between.
  [measured 3.137]
- Finding a category by name needs "view custom category", reading its values "view custom data". Most roles need
  both. [measured 3.136]
- Deleting a value needs the right to **edit** data, not the one to delete data. [measured 3.137]
- Whoever creates a category gets all rights on it personally, so test with another person. [measured 3.137]
- Rights only add up: person, status and group roles together. There is no "deny". [documented]
- A right that was taken away can keep working for up to 45 minutes. [measured 3.137] On 3.138 one taken from a group role
  ended at once; that was tried with a calendar right only. [measured 3.138] Plan for the delay.
- A missing right answers `401` or `403`; `message` names it. [measured 3.137]
- The numbers of an extension's rights differ on each instance. Look them up in
  `GET /api/permissions/definitions?scope=global` (needs "administer persons"). [measured 3.136]

Keep passwords and tokens out of the store, even out of a category that only administrators can read: rights change, and
every script in the page of a reader can read it too.

The server enforces rights; hiding a button only spares the user an error. Tell users which right they lack.

## Setup page

- The extension creates its categories itself, which needs "create custom category" once. [measured 3.136]
- It can also create groups and give rights through the API (`POST /api/permissions/bulk`). [measured 3.138]
- Setting rights ("administer persons") does not include seeing or creating groups. Check all needed rights before the first
  step, or the setup stops halfway. [measured 3.137]
- `bulk` with `save` adds to what a role has, `replace` replaces it. The ID of a person or role that does not exist is
  accepted without an error, so read the result back. An unknown right answers `400` and nothing is changed.
  [measured 3.138]

Store the ID of each created object at once, so that an interrupted setup can go on. Reuse an object by its **stored ID**. If
only the name matches, somebody else may have made it: show the group with its members and let the administrator decide
before it gets any rights.
A stored ID is only as safe as its category: whoever may write there can point the setup at their own group. So only
administrators get the right to write to the setup's category, and the setup names the group before it gives rights.
