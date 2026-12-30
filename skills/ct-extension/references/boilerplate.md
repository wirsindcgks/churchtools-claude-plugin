# Traps in churchtools/extension-boilerplate

Marks: see the skill. State of the branch `main` in December 2026; check whether it has changed.

It is a fine start for the file layout. Fix these before the first release:

- `npm run deploy` stops with an error: `scripts/package.js` uses `os.platform()` but does not import `os`. Add
  `import os from 'os'`. [code]
- On Windows the script packs `dist/*`, so the ZIP lacks the folder `dist/`. Pack the folder itself. [code]
- `src/main.ts` reads `VITE_BASE_URL`, `VITE_USERNAME` and `VITE_PASSWORD`. The address of your instance gets into every
  release. The login is left out only as long as the bundler removes that branch. Use a proxy instead, see
  [testing](testing.md). [code]
- `src/utils/kv-store.ts` turns unreadable JSON into an empty object, so broken settings look like none, and the next save
  overwrites them. [code]
- The same file writes stored values to the console and loads all modules for each lookup. [code]
- `key-value-store.md` suggests "look for the value, then create or update it" and says nothing about two people saving at
  once, duplicates, rights or the limit of 10,000 characters. [code]
- `ct-types.d.ts` is a copy of old types; some fields do not exist any more. Compare with your instance. [measured 3.136]
- `height: 100vh` in the example makes the page scroll, because the bar of ChurchTools is above it. [measured 3.137]
