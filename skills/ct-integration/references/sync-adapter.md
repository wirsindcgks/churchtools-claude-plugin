# Sync adapters

Marks: see the skill. None of the projects behind this plugin has run an adapter: this comes from ChurchTools' public
`sync-adapter-boilerplate`.

An adapter is a small web service of yours between ChurchTools and another system. **ChurchTools calls it** and compares and
copies the data itself. It fits for persons and finance. For anything else, or for rules of your own, a job of your own is simpler.

- Known kinds of data: `person`, `transaction`, `account`, `cost_center`, `account_group`, `account_class`, `account_type`. A new
  one has to be agreed with ChurchTools first. [documented]
- ChurchTools has to reach the adapter from the internet. It is registered with `POST /api/sync/adapters` (`name`, `token`,
  `url`). [documented]
- Each request carries the shared secret in `X_ADAPTER_AUTH`, and the address and login of the other system in headers that the
  adapter names itself. [documented]
- `/api/adapter/...` describes the adapter (info, connection, domain types, mapping, matching, test), and
  `/api/<kind>` reads and writes. [code]
- You change `src/adapterDetails.js`, one controller per kind in `src/domains`, and the client of the other system.
  [documented]

## Traps in the boilerplate

- **Without `X_ADAPTER_AUTH` it does not stop, but uses a text that is public in the source.** `.env-example` has a sample value, too. Refuse to start instead.
  [code]
- `SAFE_MODE` is on by default. The README does not name it, only `.env-example` does: writing seems to work, answers with made-up IDs and changes
  nothing. [code]
- The sample sets `create` and `update`, but `lib/api.js` looks for `post` and `put`. Those addresses then do not exist.
  [code]
- `getClient(host, headers)` is called with the headers only. So your client gets no headers, and all connections share one
  entry in the list of clients. Repair both: if only the headers arrive, the second church works with the login of the
  first. Use address **and** login as the key, since two churches can use the same system. [code]
- It writes whole error answers to the log, and those can hold personal data. [code]

Check these in the version you start from, they may be fixed by now. The header with the address of the other system comes from
outside: allow only the addresses you know, or the adapter can be sent to any server, with its login.
