# `ct-extension-utils`: ready components for Vue 3

Marks: see the skill. `[code]` is version 0.1.0.

The theme uses own variables (`--ceu-...`) and classes (`ceu-...`) below `.ceu`. It needs only `vue` and `@mdi/js`. All texts
come in as props, so it works with any translation setup.

## Set up

```sh
npm install github:wirsindcgks/ct-extension-utils#v0.1.0
```

It runs in the page with the session of the user, like every dependency. A tag can be moved, so commit the lockfile, which
holds the exact commit.

```ts
import 'ct-extension-utils/theme.css';
// vite.config.ts: without this, useConfirm() never reaches its dialog on the dev server
optimizeDeps: { exclude: ['ct-extension-utils'] },
// vitest.config.ts
test: { server: { deps: { inline: ['ct-extension-utils'] } } },
```

- The theme has no rules for dark mode of its own, and its card colour comes from `--color-basic-inverted`, which stays
  white. Until a newer version fixes that, add this to the extension: [code]

```css
.dark .ceu {
    --ceu-surface: var(--color-foreground-primary, oklch(27.4% 0.006 286.033));
    --ceu-panel: var(--color-foreground-elevated, oklch(37% 0.013 285.805));
    --ceu-warning-pale: var(--color-yellow-950, oklch(28.6% 0.066 53.813));
    --ceu-danger-pale: var(--color-red-950, oklch(25.8% 0.092 26.042));
    color-scheme: dark;
}
```

## Which one

| Need | Component |
|---|---|
| Frame around everything | `PageFrame` with `mode="card"` (members, 40rem) or `mode="sidebar"` (admins) |
| Top of a page | `PageHeader`: `icon`, `title`, `intro`, slot `actions` |
| Note, warning, error in the page | `Banner`: `kind` `info`, `warning` or `error` |
| Loading, empty, failed | `StatusLine`: `kind`, `text` |
| Short status | `Pill`: `kind` `ok`, `neutral`, `warning` or `error` |
| Entry of an overview | `LinkCard`; `disabledReason` says why it cannot be opened |
| Label, help and error around a field | `Field` |
| On or off | `Toggle` |
| Choice that needs explaining | `ChoiceCard` |
| Password or key | `SecretField` |
| Find a person | `PersonPicker`; you pass the search function |
| Question before a step | `ConfirmDialog` once in the app, then `useConfirm()` |

Buttons are classes on `button`: `ceu-btn`, with `ceu-btn--primary`, `--create`, `--danger`, `--ghost` or `--icon`. The
colours do not work on links (`a.ceu-btn`). `ct-extension-utils/guards` has tests that find class names of ChurchTools
in your sources.
