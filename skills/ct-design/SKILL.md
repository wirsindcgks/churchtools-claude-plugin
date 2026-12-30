---
name: ct-design
description: Use when designing, building, styling or reviewing the user interface of a ChurchTools extension - pages, forms, dialogs, buttons, colours, dark mode, phone layout, German wording - or when it looks foreign in ChurchTools, breaks its layout, scrolls too far, hides behind the top bar or looks different from the local version.
---

# Design in the ChurchTools look and feel

The extension sits in the middle of the ChurchTools page and shares its CSS. A native look comes from taking the colours
and font of the page, and from keeping both style sheets apart. ChurchTools has no public design guide or component
package, so these values were read from the running page. [measured 3.136]

It covers looks and wording. Framework and code style are up to the project.

Marks: `[measured 3.140]` seen on an instance of that ChurchTools version, `[code]` read in published source, `[assumed]`
not checked. What has no mark is a design decision of existing extensions, not a rule of ChurchTools.

## Start here

- **Vue project:** `ct-extension-utils` (github.com/wirsindcgks/ct-extension-utils, MIT) has the theme and components ready:
  [components](references/components.md). Offer it; do not add it without asking.
- **Anything else, or no new dependency:** copy the token block below and build the parts after the same patterns.

Do not add Vuetify or Tailwind to the extension: ChurchTools uses the same variables and class names, and both sides
change each other. [measured 3.136]

## Tokens

Define own variables on one root class, each taken from ChurchTools **with a fallback**, and use only these.
Then colours follow ChurchTools, and the app still looks right in the demo. Rename `myext`.

```css
.myext {
    --my-text: var(--color-basic-primary, oklch(20.8% 0.042 265.755));
    --my-text-muted: var(--color-basic-secondary, oklch(44.6% 0.043 257.281));
    --my-surface: var(--color-basic-inverted, #fff); /* cards, fields, dialogs */
    --my-panel: var(--color-basic-b-pale, oklch(98.4% 0.003 247.858)); /* quiet areas, hover */
    --my-divider: var(--color-basic-divider, oklch(92.9% 0.013 255.508));
    --my-accent: var(--color-accent-bright, oklch(54.6% 0.245 262.881)); /* main button, focus */
    --my-accent-text: var(--color-accent-inverted, #fff);
    --my-accent-pale: var(--color-accent-b-pale, oklch(93.2% 0.032 255.585));
    --my-danger: var(--color-destructive-bright, oklch(57.7% 0.245 27.325));
    --my-danger-pale: var(--color-destructive-b-pale, oklch(93.6% 0.032 17.717));
    --my-warning: var(--color-warning-bright, oklch(76.9% 0.188 70.08));
    --my-warning-pale: var(--color-warning-b-pale, oklch(97.3% 0.071 103.193));
    --my-success: var(--color-success-bright, oklch(62.7% 0.194 149.214));
    --my-radius: var(--radius-lg, 0.5rem);
    --my-control-h: 40px;

    font-family: var(--font-sans, 'Lato', system-ui, sans-serif);
    font-size: var(--text-base, 0.875rem);
    line-height: 1.45;
    color: var(--my-text);
}
/* Needed: several host colours do not turn dark, or not in a usable way. */
.dark .myext {
    --my-surface: var(--color-foreground-primary, oklch(27.4% 0.006 286.033));
    --my-panel: var(--color-foreground-elevated, oklch(37% 0.013 285.805));
    --my-warning-pale: var(--color-yellow-950, oklch(28.6% 0.066 53.813));
    --my-danger-pale: var(--color-red-950, oklch(25.8% 0.092 26.042));
    color-scheme: dark; /* ChurchTools does not set it: checkboxes and scrollbars would stay bright */
}
@media (pointer: coarse) {
    .myext {
        --my-control-h: 44px;
    }
}
```

**The dark trap:** `--color-basic-inverted` stays white in dark mode, since it is the text on coloured buttons. A card with it
gets bright text on white. [measured 3.139]

Dark mode is a setting of each user, and ChurchTools puts the class `dark` on an element above the extension. Do not use
`prefers-color-scheme`. [measured 3.139]

## Keep the styles apart

- **Prefix every class** (`myext-card`), also in scoped styles. The page has rules for `.collapse`, `.select`, `.label`,
  `.hidden`, `.flex`, `.border`, `.container` and many more, and they hit your elements: a button named `collapse` was
  invisible. [measured 3.136]
- Select only below your root class, and never `body`, `:root` or bare tags. Write
  `.myext :where(button.myext-btn)`: low weight, easy to override.
- No `@layer` and no `!important`: the page puts its styles into layers, and styles outside a layer win.
  [measured 3.136] Some style sheets of the page load later with rules like `.cts .select`, so only own names are safe.
  [measured 3.136]
- No CSS reset for the whole page.
- Fonts: `--font-sans` is Lato with the weights 300, 400 and 700 only; 500 shows as 400, 600 as 700. Fonts from other
  servers are blocked. [measured 3.137]
- Icons: inline SVG, e.g. from `@mdi/js`. The icons of ChurchTools itself need a paid licence. [measured 3.136]

## Place on the page

- A **sticky bar of 56px** is above the extension, with z-index 1040. **It appears after your app has mounted**; on an iPad
  a banner of another 56px can come even later. Measured once at the start, the offset is 0 and wrong. [measured 3.137]
- So never `100vh`. Use `calc(100dvh - var(--my-top))` and keep measuring: [layout](references/layout.md) has the code.
- Dialogs need a z-index above 1040, e.g. 1100 for the dialog and 1200 for a hint above it. Move them to the end of `body`,
  into an element with your root class, or they lose the tokens. A native `<dialog>` with `showModal()` is above everything
  by itself.
- The menu of ChurchTools is there already. No second logo or header with the name of the app.

## How it should look

| Part | Pattern |
|---|---|
| Page | bright ground, cards with 1px divider, radius 0.5rem, a very soft shadow; content at most 40rem wide, admin pages with a sidebar of 15rem |
| Page head | a pale icon square of 44px, title, one or two sentences on what the page is for, actions on the right |
| Buttons | 40px high, bold; **one** filled main button in accent colour per view; the others with border; dangerous ones red with border, filled red never |
| "Create new" | green, but darkened to about 72% (`color-mix(in oklab, var(--color-constructive-b-bright) 72%, black)`): white text on the original green has a contrast of only 2.3 |
| Forms | label above the field, help below it, error below it in words and linked with `aria-describedby` |
| Notes | pale ground, coloured border or icon, **text in the normal text colour** |
| Status | a word with a coloured dot; colour never alone |
| Spacing | 4, 8, 12, 16, 24, 32px |

Every page needs four states: loading, empty, failed, and **not allowed**. The last one names the missing right and who can
give it. Never show an empty page or a bare error number.

## Phones and accessibility

- Church members mostly use phones. Check at 375px: no sideways scrolling, form buttons over the full width, the sidebar
  becomes a select or tabs.
- Touch targets of 44px. Text in fields at least 16px on touch devices, or iOS zooms in and stays there.
- Contrast 4.5 for text, a visible focus (2px outline in accent colour), `aria-label` on icon buttons.
- Dialogs keep the focus inside, close with Escape and give the focus back; for a dangerous question it starts on "Cancel".
- Honour `prefers-reduced-motion`.

## Wording

ChurchTools speaks German with an informal "du", and can be switched to other languages. If the project has a rule on language or
translations, follow it. For German texts:

- Short and calm, with "du" and „these quotes“. Say what happened and what to do next.
- Use the words of ChurchTools: Gruppe, Rolle, Berechtigung, Kalender, Termin, Event, Dienst, Ablaufplan, Person.
- Buttons say what they do: "Speichern", "Gruppe anlegen", not "OK".

| Not | But |
|---|---|
| Error 403 | Dafür fehlt dir in ChurchTools die Berechtigung „…“. Eure Administratoren können sie dir geben. |
| Keine Daten | Noch keine Buchungen. Lege die erste an. |
| Wirklich löschen? | „Saal“ löschen? Die 12 Buchungen darin gehen verloren. |

## Before you call it done

Look at it **inside ChurchTools**, or in the demo with all its style sheets loaded and the class `cts` on `body`: bright and
dark, at 375px and wide. The demo alone does not show what the page does to your styles.
