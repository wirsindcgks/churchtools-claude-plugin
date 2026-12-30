# Reading and writing the store

Marks: see the skill.

## Endpoints

All below `/api`. There is no description of them in the API documentation of an instance.

| Call | Does |
|---|---|
| `GET /custommodules/{key}` | the module with its numeric `id` |
| `GET, POST /custommodules/{id}/customdatacategories` | list, create |
| `PUT, DELETE .../customdatacategories/{categoryId}` | change, delete |
| `GET, POST .../customdatacategories/{categoryId}/customdatavalues` | read all, create |
| `PUT, DELETE .../customdatavalues/{valueId}` | change, delete |

- `GET /custommodules/{key}` fails for a key with a hyphen. The list `GET /custommodules` with a matching `shorty` works for
  every key. [measured 3.140]
- The numeric ID of the module changes with a new installation. Look it up at the start and keep it in memory only.
  [measured 3.136]
- `GET` on a single category or value answers `405`. [measured 3.136]
- Unknown query parameters (`limit`, `page`, `search`, `ids[]`) are ignored without an error: the whole category comes.
  [measured 3.136]
- A category is created with `customModuleId`, `name`, `shorty` and `description`. It has no schema and no security level,
  although older type files list both. [measured 3.137]
- The list of categories leaves out those the user may not see. A missing category can mean a missing right, so do not
  create it a second time on that ground. [measured 3.136]
- Creating many values one after the other takes about 0.13 seconds each, and twice that with pauses for the limit of requests.
  [measured 3.138]
- A change is there for the next read of another client, without a delay. [measured 3.138]

## A save that notices conflicts

```ts
interface Row { id: number; value: string }
interface Entry<T> { key: string; schema: number; revision: number; data: T }
/** One category, as a thin layer over the calls above. */
interface Category {
    list(): Promise<Row[]>;
    create(value: string): Promise<unknown>;
    update(id: number, value: string): Promise<unknown>;
}

const SCHEMA = 1;
const MAX_CHARACTERS = 10_000;

/** `null` for a value that is not one of ours. Check `data` as well before you use it. */
function parse(value: string): Entry<unknown> | null {
    try {
        const entry = JSON.parse(value);
        const known = typeof entry?.key === 'string' && Number.isInteger(entry.schema) && Number.isInteger(entry.revision);
        return known ? entry : null;
    } catch {
        return null;
    }
}

/** Saves `data` if nobody saved since `basedOn` (0: a new entry). Returns the new revision. */
export async function save<T>(category: Category, key: string, data: T, basedOn: number): Promise<number> {
    const rows = (await category.list()).map(({ id, value }) => ({ id, entry: parse(value) }));
    const found = rows.filter(({ entry }) => entry?.key === key);
    if (found.length > 1) throw new Error(`"${key}" is stored ${found.length} times, somebody has to choose`);
    const current = found[0];
    // An unreadable value may be this very entry: creating a second one would hide the damage.
    if (!current && rows.some(({ entry }) => !entry)) throw new Error('The category holds a value that cannot be read');
    if ((current?.entry?.schema ?? 0) > SCHEMA) throw new Error('Saved by a newer version of this extension');
    if ((current?.entry?.revision ?? 0) !== basedOn) throw new Error('Somebody else saved in the meantime');

    const next: Entry<T> = { key, schema: SCHEMA, revision: basedOn + 1, data };
    const value = JSON.stringify(next);
    if ([...value].length > MAX_CHARACTERS) throw new Error('Too long for one value of the store');
    await (current ? category.update(current.id, value) : category.create(value));
    return next.revision;
}
```

Between `list` and the write another save can still slip in. Where that matters, read again after the write and compare, let
only one person edit at a time, or let a server do all writes. Turn the errors into texts for users; these are for developers.

## Changing the format later

Read old formats and convert them in memory, and write the new one with the next save. Do not convert the whole store
when the app opens: a user without the right to write would fail, and two open tabs would do it twice. Keep unknown fields when
you save, or a tab with the old version removes what the new one added.
