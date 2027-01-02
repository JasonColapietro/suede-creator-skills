# Layout shift: the page moves and nobody asked it to

Use this to find and fix content that jumps: as fonts, pictures and data arrive, or later,
when a message pushes the button that someone is about to press. An audit stays
read-only. A fix covers the named screens and the shared part that causes the jump.

Movement that answers the person at once, such as a section they opened, isn't a shift.
Content that arrives a second after the press is.

## Why developers don't see it

Their fonts are cached, their network is fast, and their test data returns at once. So
look the way a new visitor does: an empty cache, a slow connection, 390 and 1440 wide.

## Record it

Run this before the page's own scripts, with the project's existing browser tooling (an
init script in Playwright, or a local override). It needs a Chromium browser, because
Firefox and Safari don't report shifts. It lists what moved and outlines it in red.

```js
(() => {
  const name = (el) => !el ? "gone" : el.nodeType === 3 ? name(el.parentElement) + " text"
    : el.localName + (el.id ? "#" + el.id : "") + (el.classList[0] ? "." + el.classList[0] : "");
  window.__shifts = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      for (const { node, previousRect: a, currentRect: b } of entry.sources) {
        window.__shifts.push({ at: Math.round(entry.startTime), score: +entry.value.toFixed(4),
          afterPress: entry.hadRecentInput, moved: name(node),
          by: `${Math.round(b.x - a.x)}, ${Math.round(b.y - a.y)}`, size: `${Math.round(a.width)}x${Math.round(a.height)} to ${Math.round(b.width)}x${Math.round(b.height)}` });
        const box = document.createElement("div");
        box.style.cssText = `position:fixed;left:${b.x}px;top:${b.y}px;width:${b.width}px;height:${b.height}px;outline:3px solid red;pointer-events:none;z-index:2147483647`;
        document.documentElement.append(box);
        setTimeout(() => box.remove(), 900);
      }
    }
  }).observe({ type: "layout-shift", buffered: true });
})();
```

Wait three seconds after the page goes quiet, then read `window.__shifts`. Element names
only, never the text, since pages hold people's data.

It misses movement made with `transform`, anything inside another site's frame, anything
off screen, and a box that grows without pushing its neighbors. So watch a recording too.

Then press things, because these come after loading and cause wrong taps:

- Submit the form with a mistake. Does the message push the button?
- Press each button whose label changes. Does it change width?
- Let numbers, timers and prices update. Does anything beside them move?
- Move over tabs and links. Does anything turn bold or gain a border?
- Open a dialog. Does the page behind it jump sideways? Turn always-visible scrollbars on
  first, or a Mac hides this.
- Filter a list. Does it collapse and grow back?

## Find the cause

The record names what moved. The cause is usually above it or beside it, and it changed
size. Group by cause: twenty moved rows are often one avatar with no size.

| What changed size | Fix |
|---|---|
| Web font replaces the fallback | A fallback `@font-face` with `size-adjust` and, where supported, `ascent-override`, with values worked out from the two font files. Many frameworks do this. Preload the one or two fonts on the first screen |
| Picture, video or frame | `width` and `height` attributes, with `height: auto` in CSS, or `aspect-ratio`. Save the sizes of uploads when they arrive |
| Avatar or icon | A fixed size on its box, not on the picture. The fallback uses the same box |
| A block that appears once data is known | Keep its space from the start, put it where it pushes nothing, or decide on the server |
| Skeleton shorter than the content | Use the real component in a loading state. A line of text is as tall as its line height, not its letters |
| List cleared while it reloads | Keep the old rows on screen, marked as updating |
| Error or help line | One reserved line under the field |
| Button label | All labels in one grid cell, with the unused ones at `visibility: hidden` |
| Spinner in place of a label | Keep the label in place, hidden, with the spinner over it |
| Changing number | `font-variant-numeric: tabular-nums`, plus a `min-width` in `ch` if it can gain a digit |
| Bold or border on hover or selection | A hidden bold copy holds the width. A transparent border is there from the start |
| Scrollbar appears or goes | `scrollbar-gutter: stable` on `html` |
| Table columns | `table-layout: fixed` with set widths |
| Banner, cookie notice, toast | There from the first paint, or over the page |
| Signed-in header, theme, saved sidebar | Read it on the server or before first paint. Until then show the same size |
| Rows added above what someone is reading | A "3 new" button that adds them when pressed |
| Chat loading older messages | Measure the height before and after, and move the scroll by the difference |

## Not fixes

Hiding the page until it is ready, fading the jump, delaying the content, or a giant
minimum height on a wrapper. Each one makes people wait longer for the same jump.

## Prove it

Run the same record again with the same network, widths and steps. Report each cause with
what moved, by how many pixels and when, the fix and its place, and both results. Put
anything that moves a control first, since that is what causes wrong taps. Name what
can't be fixed here, such as an ad slot, and how to lessen it.
