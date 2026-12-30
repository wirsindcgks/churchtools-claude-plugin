# Testing an extension

No platform facts: this file shows setups. Pick what helps; the project's own rules on tests win.

## Dev server with a proxy

The login token stays in the dev server. Variables have no `VITE_` prefix, so they cannot reach the page. Any website open in
the same browser can call `localhost`, so the proxy forwards only what comes from the app's own page.

```ts
// vite.config.ts
import type { IncomingHttpHeaders } from 'node:http';
import { defineConfig, loadEnv } from 'vite';

/** Whether a request comes from the dev server's own page on this computer. */
function isOwnPage({ host = '', origin, 'sec-fetch-site': site }: IncomingHttpHeaders): boolean {
    if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return false;
    const ownOrigin = origin === `http://${host}` || origin === `https://${host}`;
    // A picture on a foreign page sends no origin, so without `Sec-Fetch-Site` a missing origin is not enough.
    return site === undefined ? ownOrigin : site === 'same-origin' && (origin === undefined || ownOrigin);
}

export default defineConfig(({ command, mode }) => {
    // Only `npm run dev` reads .env.local: CT_BASE_URL and CT_LOGIN_TOKEN, never committed.
    const env = command === 'serve' ? loadEnv(mode, process.cwd(), 'CT_') : {};
    return {
        base: '/ccm/songplanner/',
        build: { modulePreload: { polyfill: false } },
        server: {
            proxy: env.CT_BASE_URL
                ? {
                      '/api': {
                          target: env.CT_BASE_URL,
                          changeOrigin: true,
                          // `false` answers 404 and forwards nothing.
                          bypass: ({ headers }) => (isOwnPage(headers) ? undefined : false),
                          configure: (proxy) => {
                              proxy.on('proxyReq', (request) => {
                                  // The token is the only login. With a cookie ChurchTools would ask for a CSRF token.
                                  request.removeHeader('cookie');
                                  request.removeHeader('origin');
                                  request.setHeader('Authorization', `Login ${env.CT_LOGIN_TOKEN}`);
                              });
                          },
                      },
                  }
                : undefined,
        },
    };
});
```

In the app: `const baseUrl = window.settings?.base_url ?? window.location.origin;`. That works in ChurchTools and with the
proxy, and no address gets into the bundle. Everything you click then happens on that instance with the rights of the
token, so use a test instance and an account with few rights. Do not start the dev server with `--host`: others in the
network could use the token. Do not proxy `/oauth`.

## One place for ChurchTools

Whatever the project's structure is, tests get easy when all calls go through one interface. The app gets the real one, the
demo and the tests get a fake. `createFakeChurchTools` from `ct-utils/fake` is a ready one with persons, groups, rights and the
store. Keep it out of the release: load it with a dynamic import only in demo mode, and let the build check search for its
marker (`FAKE_MARKER`).

## Contract tests

**Worth it if** the extension writes to the store, or its setup creates categories, groups, accounts or rights, or it relies
on how ChurchTools refuses something. **Not worth it** for a page that only reads and shows: a few recorded answers do.

The idea: one list of test cases, two subjects.

```ts
// bookings.contract.ts: the cases, written once
import { afterEach, expect, it } from 'vitest';

export interface Subject {
    /** An account that may write. */
    editor: BookingStore;
    /** An account that may only read. */
    reader: BookingStore;
    /** Removes everything the cases created. */
    cleanUp(): Promise<void>;
}

export function defineBookingContract(name: string, make: () => Promise<Subject>) {
    let subject: Subject | undefined;
    afterEach(async () => {
        await subject?.cleanUp();
        subject = undefined;
    });

    it(`${name}: a saved booking can be read by others`, async () => {
        subject = await make();
        const id = await subject.editor.save({ room: 'Hall' });
        expect(await subject.reader.get(id)).toMatchObject({ room: 'Hall' });
    });
    it(`${name}: a reader cannot save`, async () => {
        subject = await make();
        await expect(subject.reader.save({ room: 'Hall' })).rejects.toThrow(MissingRightError);
    });
}
```

- `bookings.test.ts` calls it with the fake and runs with the unit tests.
- `bookings.instance.test.ts` calls it with real accounts of a test instance. It has its own Vitest config and command
  (`npm run test:contract`), so it never runs by accident or in CI.

When a case passes on the fake and fails on the instance, the fake is wrong: correct it, and both stay honest. Mark what
the fake only guesses with a comment.

Rules that keep a real instance clean:

1. **Only a test instance**, never the one the church uses. Compare the host with an allowed one from the local settings
   and stop if it differs. ChurchTools gives developers test instances; ask them for one.
2. **Ask the user** before the first run: it writes to that instance.
3. If an address, account or right is missing, stop before the first case and list everything that is missing. A
   skipped run must not look like a passed one.
4. Use at least two accounts: one with the rights, one without. An administrator sees no missing rights.
5. Give all created objects one recognisable name. Remove leftovers of a crashed run at the start, and clean up at the
   end, newest first, even after a failure. Note how to undo a step before you do it.
6. Run one file at a time (`fileParallelism: false`): the cases share the instance and its request limit.
7. Rights can take some seconds to work. Repeat the check for up to 30 seconds instead of sleeping.
8. Never log tokens or passwords, and clean recorded answers of names before you keep them.

`ct-utils/testing` has ready cases for the store, rights and groups (`defineCtContract`, `defineKvContract`) and helpers
(`eventuallyCt`, `throwawayPerson`). They need Vitest.

## Before a release

- Look at the app inside ChurchTools once, not only in the demo: bright, dark, and on a phone.
- Try it as a person with few rights, not as an administrator.
- Update an installed older version with the new ZIP, and see that its data is still there.
