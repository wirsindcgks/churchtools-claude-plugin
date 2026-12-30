---
name: ct-extension
description: Use when creating, changing, building, packaging, installing, updating, testing or reviewing a ChurchTools extension (custom module, CCM, extension-boilerplate, /ccm/<key>/), or when one misbehaves - a white page, 404 on its assets, a missing menu entry, lost data after an update, blocked scripts or videos, or works locally but not in ChurchTools.
---

# ChurchTools extensions

An extension is a web app that ChurchTools loads **into its own page**: no iframe, no own server, the rights of the
logged-in user. Its key is fixed for life, and deleting it deletes its data. Most trouble follows from these facts.

It holds facts about ChurchTools. Framework, code style, tests and git are up to the project.

Marks: `[measured 3.140]` seen on an instance of that ChurchTools version, `[documented]`, `[code]` read in published
source, `[assumed]` not checked.

## Decide first

- **Key** (German "Kürzel", in the API `shorty`): lowercase letters and digits, **no hyphen**. With a hyphen the lookup
  `GET /custommodules/{key}` fails. It is built into every address of the app and cannot be changed after the
  installation: the API answers `200` and changes nothing. [measured 3.140]
- **Is an extension enough?** It runs only while someone has it open. No background jobs, no secrets, no push. For those a
  program outside ChurchTools is needed.
- **Where is the data?** ChurchTools has a small store for extensions: JSON values of at most 10,000 characters in
  categories, rights per category, no versions. Use the skill `ct-store` before you design data, and `ct-permissions` before
  you design roles or a setup page. Secrets, or rights per entry, need a server: skill `ct-integration`.
- **Expect the platform to change.** ChurchTools has announced a new base for extensions with its own storage, rights and
  store, without a date. Today's extensions get security fixes only and will have to be adapted at some point. [documented]
  Keep every call to the store and the rights behind one interface. Ask ChurchTools for the state before a large project.

## Build

- `base: '/ccm/<key>/'` in Vite. Relative addresses do not work: the page has a `<base>` that points to the root of the
  instance. [measured 3.140]
- **One JavaScript file.** No `manualChunks`, no lazy routes. File names carry a hash, and after an update an open tab asks
  for files that no longer exist. [measured 3.136]
- **No inline scripts** in `index.html`; the security policy of ChurchTools blocks them. Also switch off Vite's preload
  polyfill (`build.modulePreload.polyfill: false`), a single file does not need it. [measured 3.136]
- **Everything named `VITE_...` ends up readable in the bundle**, if the code uses it, also in
  `window.settings?.base_url ?? import.meta.env.VITE_BASE_URL`, where the second part never runs in production. Keep the
  instance address and logins in variables without the prefix, used only by the dev server's proxy. [code]
- An inline `<style>` in the `<head>` of `index.html` is dropped; linked style sheets and text in the `<body>` arrive. A line there such as "This extension was
  not loaded. Is its key <key>?" turns a white page into a message. [measured 3.140]
- **ZIP:** the folder `dist/` is at the top level, with its content below. Leave out source maps. [measured 3.136]
- After the build look into `dist/`: one script, no `<script>` without `src`, no `*.church.tools`, no login name or token, no
  demo data. A small script that fails the build saves you from leaks.

Starting from `churchtools/extension-boilerplate`? Read [its traps](references/boilerplate.md) first: packing is broken and
the login of its dev mode is unsafe as it stands.

## Install, update, delete

- **Two conditions first:** extensions are enabled on the instance (`feature_custommodule` is `"1"` in `GET /api/config`;
  otherwise ask ChurchTools), and the person has the right "administer custom modules". Other administrator rights are not
  enough. [measured 3.136]
- Install under System settings > Extensions (`/custom/modules/overview`): name, key, description, menu entry, ZIP. A
  key that differs from the build installs without an error and gives a **white page with `404` for `/ccm/<other
  key>/assets/...`**. [measured 3.137]
- To fix a wrong key: build with the installed key, or delete and install again with the right one. Deleting
  is harmless only while nothing is stored yet.
- After the installation **nobody sees the extension, not even administrators**, until someone gives rights on it in the
  rights administration. The super admin is the exception. [measured 3.137]
- **Update = edit the existing entry and upload the new ZIP.** Data and rights stay. [measured 3.136]
- **Never delete it to update.** Deleting removes all stored data, all rights given on it and the ZIP; a new installation
  starts empty with a new module ID. Groups and accounts that the extension created stay behind. [measured 3.136]
  Write this into every admin guide, and offer an export and import of the data.
- ChurchTools does not fetch updates. Show the version in the app. [assumed]

## In the page

- The base address is `window.settings.base_url`. The user is `GET /whoami`. The page also holds a copy of the user's
  rights: do not use it, it is shortened. Ask `GET /api/permissions/global`. [measured 3.136]
- Every path below `/ccm/<key>/` returns the app, so normal routes and reloads work. Add a route for unknown paths.
  [measured 3.136]
- Without the right to see the extension its addresses answer `500` "Keine ausreichende Berechtigung". [measured 3.140]
- Your CSS reaches the page of ChurchTools and the other way round. Before you write a user interface, use the skill
  `ct-design`; for answers of the API the skill `ct-api`, for calendars, groups or files `ct-data`.
- **Blocked by the security policy:** inline scripts, scripts, fonts and videos from other servers. Allowed: images from
  anywhere, inline styles, `fetch` to anywhere, iframes. [measured 3.136]
- Texts from ChurchTools or the store were typed by people: show them as text, not as HTML. The page has the full session
  of the user, so any script that gets in can do what the user can.

## Try it without ChurchTools, and against it

- **Demo mode:** the app with made-up data and no network. Best for the user interface. It lies in one direction: the
  styles of ChurchTools are missing.
- **Dev server against a test instance:** a proxy for `/api` that adds the login token on its side. The browser never sees
  it, and CORS and Safari's cookie rules do not matter.
- **Contract tests:** the same test cases run against a fake (every time) and against a real test instance (by hand, before
  a release). Offer them when the extension **writes** to ChurchTools or its setup **creates groups or rights**: there a
  wrong fake hides real errors. For an extension that only reads and shows, they are not worth it.

Setups and code for all three: [testing](references/testing.md). They extend the project's own tests and replace no rule
the project has.

## Extension points

`@churchtools/extension-points` and the branch `entry-points` of the boilerplate describe tabs in other modules
(appointment dialog, finance) with a `manifest.json`. None of the projects behind this skill has seen them work in a
released ChurchTools. [assumed] Check on the target instance before you plan with them.
