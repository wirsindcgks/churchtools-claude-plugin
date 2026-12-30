# The JavaScript client `@churchtools/churchtools-client`

Marks: see the skill. `[code]` is version 1.7.4.

- Paths start with a slash and have no `/api`: `client.get('/persons')`. The client adds `/api` itself. [code]
- `get`, `post`, `put`, `patch` and `deleteApi` return the content of `data`. For `meta` ask for the raw answer.
  `getAllPages(uri, params)` reads all pages, but fails for an answer without `meta.pagination`. [code]
- `setNeedsAuthentication(true)` sends `X-OnlyAuthenticated`, so anonymous requests fail. With a login token it does so by
  itself; **in the browser, without a token, it does not**. [code]
- A request ends after 15 seconds (`setRequestTimeout`). [code]
- `setRateLimitInterceptor` repeats a `429` after 30 seconds. ChurchTools asks for 60: call
  `client.setRateLimitTimeout(60_000)` first, then `client.setRateLimitInterceptor()`. [code]
- With a login token it logs in again after a `401` and repeats the request. A `401` for a missing right is then
  repeated for nothing. [code]
- Its errors are axios errors: they hold the request with token and body. Take out status and `message` before logging.
  [code]
- In Node it needs a cookie jar for sessions (`axios-cookiejar-support`, `tough-cookie`); with the header
  `Authorization: Login <token>` it needs none. [measured 3.136]
- It is a CommonJS package. In plain Node ESM the named import fails; take it from the default export. Bundlers accept
  the named import. [code]
- `oldApi()` calls the legacy API. Do not build on it. [code]

## ct-utils, optional

`ct-utils` (github.com/wirsindcgks/ct-utils, MIT) wraps this client with typed answers, errors without secrets, waiting after
`429`, storage and rights, plus a fake ChurchTools for tests. Worth it when a project stores data or sets rights; for a few
reads the client alone does. Install an exact tag, 0.1.3 or newer, and commit the lockfile: a tag can be moved,
the lockfile holds the commit.

- It maps every `401` to `NotAuthenticatedError`, also one for a missing right: read its message. [code]
- `createCtApi(client, key)` finds an extension by its key, which fails for a key with a hyphen. [measured 3.140]
