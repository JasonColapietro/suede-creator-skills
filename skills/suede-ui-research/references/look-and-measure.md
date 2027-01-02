# The sheet, and how to measure

Copy the sheet once for each reference. Leave a line blank rather than guess, and put a
mark after each fact: measured, seen, read or pictured. For code and published patterns,
fill only the lines they speak to.

## The sheet

```markdown
### [Product], [screen], [link], looked at on [date], [phone or desktop, width]
Why it is here:

Before anything is typed or pressed:
Loading:
Empty, and no results:
Error, and the way back:
One item, and very many:
Long text:

Opens with (mouse, key, gesture):
Keys that work (arrows, Enter, Escape, Tab, typing ahead):
Focus goes to, on open and on close:
On touch:

Size and spacing of the main part:
Text sizes:
What moves, how far, how long:
What happens if you change your mind halfway:
What doesn't move at all:

Exact words (title, button, placeholder, empty text, error):
For search and lists: what it matches, when suggestions start and how many, misspellings,
order of results, filters, what each row shows, paid placement:

What is missing that you expected:
The reason it is built this way, in one sentence:
```

The last two lines are the ones worth most. A missing feature is often the longest
argument the team had.

## Measure a part that is on screen

Paste into the browser console, with the part's own selector. It reads values and
changes nothing.

```js
((selector) => {
  const el = document.querySelector(selector);
  if (!el) return "Nothing matches " + selector;
  const s = getComputedStyle(el), r = el.getBoundingClientRect();
  return {
    size: `${Math.round(r.width)} x ${Math.round(r.height)}`,
    text: `${s.fontSize} / ${s.lineHeight}, weight ${s.fontWeight}`,
    padding: s.padding, gap: s.gap, corners: s.borderRadius,
    border: s.borderTopWidth === "0px" ? "none" : `${s.borderTopWidth} ${s.borderTopColor}`,
    shadow: s.boxShadow, background: s.backgroundColor,
    transition: `${s.transitionProperty} ${s.transitionDuration} ${s.transitionTimingFunction}`,
  };
})("dialog[open]");
```

## Catch a movement

Paste this, then open the menu or dialog by hand within ten seconds. It lists what ran.

```js
(() => {
  const found = new Map(), end = performance.now() + 10000;
  const look = () => {
    for (const a of document.getAnimations()) {
      const t = a.effect?.getTiming(), el = a.effect?.target;
      if (!t || !el || found.has(a)) continue;
      found.set(a, {
        part: el.tagName.toLowerCase() + (el.getAttribute("role") ? `[${el.getAttribute("role")}]` : ""),
        what: a.transitionProperty || a.animationName || Object.keys(a.effect.getKeyframes()[0] || {}).join(" "),
        ms: t.duration, delay: t.delay, easing: a.effect.getKeyframes()[0]?.easing || t.easing,
      });
    }
    performance.now() < end ? requestAnimationFrame(look) : console.table([...found.values()]);
  };
  look();
})();
```

It can't see motion drawn frame by frame by a script or on a canvas. If the table is
empty and something moved, write "seen" and describe it. If nothing moved, that is a
finding too: some of the best tools don't animate what people open all day.

## Compare counts fairly

- Same width for every reference. Use 1280 and 390 unless the product has a reason to
  differ. If your browser won't go that narrow, use the narrowest it has and write it down.
- A narrow window isn't a phone. Mark touch, the on-screen keyboard and the phone app as
  not checked. If people use the app, say that you saw the website.
- Same browser zoom, 100%.
- Same kind of content. A list of 4 and a list of 4,000 can't be judged together.
- A company shows different versions to different people. Note if you were signed out.
