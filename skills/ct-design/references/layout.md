# Layout under the bar of ChurchTools

Marks: see the skill.

- The page is a column: the bar `#navigation` (sticky, 56px, z-index 1040), then `#page` with your app. [measured 3.137]
- The bar is not there yet when the app mounts. Later the size of `body` changes. [measured 3.137]
- With the user agent of an iPad or phone, a banner for the ChurchTools app (56px) can come above the bar, later still, and
  without a change of the size of `body`. So watch the children of `body` too. [measured 3.137]

## Measure the offset

Plain TypeScript; call `stop` when the app unmounts.

```ts
/** Keeps `--my-top` on `root` at the distance between the top of the page and the app. */
export function watchTop(root: HTMLElement): () => void {
    const measure = () => {
        const top = Math.max(0, root.getBoundingClientRect().top + window.scrollY);
        root.style.setProperty('--my-top', `${top}px`);
    };
    const sizes = new ResizeObserver(measure);
    const watchChildren = () => [...document.body.children].forEach((child) => sizes.observe(child));
    // The bar and the app banner are added after the app has mounted.
    const added = new MutationObserver(() => {
        watchChildren();
        measure();
    });
    sizes.observe(document.body);
    watchChildren();
    added.observe(document.body, { childList: true });
    window.addEventListener('resize', measure);
    measure();
    return function stop() {
        sizes.disconnect();
        added.disconnect();
        window.removeEventListener('resize', measure);
    };
}
```

## Full height with a sidebar

```css
.myext-frame {
    display: grid;
    grid-template-columns: 15rem minmax(0, 1fr);
    height: calc(100dvh - var(--my-top, 56px));
}
.myext-frame__nav,
.myext-frame__main {
    overflow-y: auto;
}
@media (max-width: 48rem) {
    .myext-frame {
        display: block;
        height: auto;
    }
}
```

Use a fixed height only for tools such as an editor. A normal page may simply grow and scroll; then give the sidebar
`position: sticky; top: 56px`, since the bar stays when the page scrolls. A banner above the bar scrolls away.

## Dialog

```html
<body>
  ...
  <div class="myext">                      <!-- the root class again, for the tokens and `.dark` -->
    <div class="myext-overlay">            <!-- position: fixed; inset: 0; z-index: 1100 -->
      <div class="myext-dialog" role="alertdialog" aria-modal="true" aria-labelledby="..." aria-describedby="...">
```

- The class `dark` has to be on an element above the dialog too. It is on one that also contains `body`'s children.
  [assumed] Check it once in dark mode.
- Limit the height with `max-height: calc(100dvh - 2rem)` and let the content scroll, so the buttons can be reached on a
  phone. [assumed]
