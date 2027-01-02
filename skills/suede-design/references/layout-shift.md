# Layout shift: the page moves and nobody asked it to

Use this when things jump: on the way in, or later, when a message shoves the button that
someone is about to press. An audit stays read-only. A fix covers the named screens and
the shared part behind the jump.

Some movement is wanted. Open a section, and the rest makes room. The test is whether the
person caused it and saw it happen as they pressed.

## Look with a stranger's browser

Your own browser is the worst place to look, because it already holds half the page. Use a
private window on a slowed network, at one phone width and one desktop width, such as 412
and 1280. Film the load as well.

## Number the jumps

Put this in before the page's own scripts, through the browser tooling that the project
already has. It needs a Chromium browser, since the others don't report shifts. It draws
the old place dashed and the new one solid with a number. The browser names up to five parts
of each shift.

```js
(() => {
  const jumps = (window.__jumps = []);
  const label = (node) => {
    const el = node instanceof Element ? node : node?.parentElement;
    return el ? [el.tagName.toLowerCase(), el.id && `#${el.id}`, el.getAttribute("class")?.split(" ")[0]].filter(Boolean).join(" ") : "removed";
  };
  const draw = (rect, style, text) => {
    const box = Object.assign(document.createElement("i"), { textContent: text });
    box.style.cssText = `all:initial;position:absolute;box-sizing:border-box;pointer-events:none;z-index:2147483647;font:700 12px monospace;color:#b4005a;border:2px ${style} #b4005a;left:${rect.x + scrollX}px;top:${rect.y + scrollY}px;width:${rect.width}px;height:${rect.height}px`;
    document.documentElement.append(box);
  };
  const watch = new PerformanceObserver((batch) => batch.getEntries().forEach((shift) => shift.sources.forEach((part) => {
    const n = jumps.push({ part: label(part.node), ms: Math.round(shift.startTime), right: Math.round(part.currentRect.x - part.previousRect.x), down: Math.round(part.currentRect.y - part.previousRect.y), justAfterInput: shift.hadRecentInput });
    draw(part.previousRect, "dashed", "");
    draw(part.currentRect, "solid", String(n));
  })));
  watch.observe({ type: "layout-shift", buffered: true });
})();
```

Wait until nothing new has loaded for five seconds, then read `window.__jumps`. It keeps the
names of parts and no page text.

It reports a box whose corner moved on screen, and nothing else. A box that only grows
taller doesn't count, and neither does anything further down the page, inside an embedded map
or ad, or moved with `transform`. The film covers those.

## Then use the page

Do the main task slowly, with a finger resting on the next button. Did it stay under your
finger? Do it again with a mistake in the form, then while a price or a clock is running,
then with a window open over the page. Sweep the pointer along the menu and watch the words.

## Find what pushed

Start with the earliest jump, and in it the part nearest the top of the page. Whatever sits
just before that part pushed it. Fix that one and record again, because one logo with no height can move a whole page.

## Four ways to stop a push

Choose by what you know before the content arrives.

1. **You know the size.** Write it down: `width` and `height` on pictures, a size on the
   avatar's box, `aspect-ratio` on videos and frames, set widths for table columns. Let the
   server say who is signed in and which theme is on.
2. **You know the largest it can be.** Make room for that: the longest button label, the
   most digits (with `tabular-nums`), the bold version of a tab, one line for an error, the
   scrollbar's track (`scrollbar-gutter: stable`).
3. **You know something now and better later.** Keep the old rows while new ones load. Fit
   the fallback font to the web font with `size-adjust`, using values from a tool or the
   framework. Use the real row, in a waiting state, as its own placeholder.
4. **You don't know if it will come at all.** Keep it out of the flow: over the page, below
   the work, or behind a button that says how many there are.

If older chat messages load above what someone is reading, measure the height before and
after, and move the scroll by the difference. Set `overflow-anchor: none` on the list first,
because some browsers already make that correction.

## Prove it

Record again with the same window, network and steps. For each push, give what moved, how
far and when, what was changed and where, and both results. Lead with anything that moves a
button.

Time how long it takes until people can read the page, before and after. If that got longer,
you covered the jump up. Say plainly what is out of your hands, such as a partner's widget.
