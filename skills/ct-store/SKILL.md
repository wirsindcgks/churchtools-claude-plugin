---
name: ct-store
description: Use when a ChurchTools extension stores data or settings (custom data, key-value store, /custommodules, customdatacategories, customdatavalues, kv-store.ts), when designing its categories and data format, or when stored data is lost, doubled, overwritten, too large, or visible to the wrong people.
---

# The store of ChurchTools extensions

Each extension has a small store: **module > categories > values**, and a value is one text, usually JSON. It is closer to a
shared folder of notes than to a database: nothing prevents two people from overwriting each other, and rights end at the
category.

It holds facts about ChurchTools. How to structure, test or commit code is up to the project.

Marks: `[measured 3.140]` seen on an instance of that ChurchTools version, `[documented]`, `[code]` read in published
source, `[assumed]` not checked.

## Does it fit?

| Need | Store? |
|---|---|
| Settings, templates, small lists that few people edit | yes |
| A value above 10,000 characters, or many hundred values that are read often | split it, or use a server |
| Pictures and files | no: use a wiki category, see the skill `ct-data` |
| Passwords, tokens, keys | **no**, not even in a category only administrators read |
| "Everybody sees or edits only their own entries" | **not possible** with the store alone: it needs a server with its own account in between |
| History, search, reports | no |

## What it does

- **10,000 characters per value**, counted as characters, not bytes; more answers `400`. [measured 3.137] A category's own
  `data` field takes 2,000. [documented]
- **A read always returns the whole category.** No reading of one value, no filter, no pages. [measured 3.136] So the size
  of a category decides how slow each read is.
- **No key, no version, no transaction.** Two writers overwrite each other silently, two first writes give two values.
  [measured 3.136]
- **Nothing is checked or logged.** ChurchTools accepts any text [measured 3.136], and writes to values do not appear in
  its log. [measured 3.137]
- **Rights count per category.** Who may read it reads all of it; who may write it can change everybody's values.
  [measured 3.137]
- **Deleting the extension deletes everything in it**, an update by uploading a new ZIP does not. [measured 3.136]

## Design it like this

1. **One category per audience**, not per data type: what administrators, editors, all users and devices may read or write
   differs, and the category is the only border. Then split further so that each stays small, and keep what you read in memory instead of asking again, except before a write. Nothing personal belongs in a
   category that many can read.
2. **Put your own envelope around the data:** `{ key, schema, revision, data }`. `key` is your ID, `schema` the version of
   the format, `revision` counts the saves. Do not use `id`, `dataCategoryId`, `name` or `shorty` for own fields if a helper
   mixes the value with the metadata, as the boilerplate's `kv-store.ts` does. [code]
3. **Read before each write and compare the revision.** If it changed, show the conflict. This makes a lost update rare,
   not impossible.
4. **Expect what should not happen:** two values with one key, broken JSON, a newer `schema` from a later release. Never treat
   any of them as "empty", since the next save would destroy the data. For settings that decide about security, such as the
   address of a server, two values are a reason to stop and show both: one may have been planted.
5. **Several values belong together?** Write the parts first and the one that points to them last.
6. **Offer an export and import of all categories** before the first church uses it.

Whoever can write a category that holds settings controls what the extension does for everyone. Only administrators should.

`ct-utils` (`ChurchToolsKv`, `RevisionedValue`) has this ready and is optional. Endpoints, a complete save function and
the traps of the calls: [reading and writing](references/reading-and-writing.md).

Which rights a role needs for the store, and how a setup page creates categories and gives rights: skill `ct-permissions`.
