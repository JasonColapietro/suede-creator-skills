# The sheet, and how to measure

Copy the sheet once for each product. Leave a line blank rather than guess, and put a mark
after each fact: checked, watched or told. The lines follow a visit, from finding the thing
to closing it.

## The sheet

```markdown
### [Product], [screen], [link], seen on [date], [phone or desktop, width, signed in or out]

Finding it: where it sits, what it is called, how many presses away
First look: size, spacing and text size of the main part, what comes first
The words: title, button, placeholder, help, message
Using it with a mouse, with keys, with a finger:
Changing your mind:
Waiting: what shows, and for how long
When it goes wrong: the message, and the way back
A very full one, and an empty one:
Closing it: what is kept, and where you land
What moves, how far and how long, and what never does:

For search and lists: what it matches, when suggestions start and how many, misspellings,
order of results, filters, what each row shows, paid placement:

What you expected and didn't find:
Why it is built this way, as far as you can tell:
```

If you can't fill the last line, you aren't ready to copy the thing.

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
        ms: t.duration, delay: t.delay, easing: [a.effect.getKeyframes()[0]?.easing, t.easing].find((e) => e && e !== "linear") || "linear",
      });
    }
    performance.now() < end ? requestAnimationFrame(look) : console.table([...found.values()]);
  };
  look();
})();
```

It can't see motion drawn frame by frame by a script or on a canvas. If the table is
empty and something moved, mark it "watched" and describe it. If nothing moved, write that
down too, because leaving motion out is a choice.

## Compare fairly

- Same width for every reference. 1280 and 412 suit most. If your browser won't go that narrow, use the
  narrowest it has and write it down.
- A narrow window isn't a phone. Mark touch, the on-screen keyboard and the phone app as
  not checked. If people use the app, say that you saw the website.
- Same browser zoom, 100%.
- Same kind of content. A list of 4 and a list of 4,000 can't be judged together.
- A company shows different versions to different people. Note if you were signed out.
