# Several things moving at once

One moving part is easy to get right. Trouble starts when a panel, its title, four rows
and a button all want to arrive.

## Say what they should see

Finish this sentence before you set a time: "They should see the ___."

- That one thing moves. Every other part starts out still.
- Try the screen. If people would lose their bearings when a part simply appears, give
  that part a plain fade in the same moment.
- If the blank needs two things, the layout is asking for attention twice. Fix that first.

## Start together, then look

Run everything at the same time first. Add a wait only for a problem you can point at, such
as two lines of text that cross, or a result that shows before its cause. A receipt line
should appear after the total has stopped counting, for example.

## Share out the time

Choose the total and divide it, in place of choosing a gap and letting it add up.

| Screen | Total for the group |
|---|---|
| People work in it | A quarter of a second |
| People visit it once | Up to half a second |
| Opened every few minutes, such as a menu or a tab | No waits at all |

Three parts inside 250 ms can start at 0, 75 and 150, if each fade lasts 100 ms. Ten parts are three groups, not ten
waits. Buttons take a press from their first frame, even while they are still arriving.

This one takes 450 ms, for a screen that people visit once:

```css
.intro > * { transition: opacity 300ms ease-out, translate 300ms ease-out; }
.intro > .second { transition-delay: 90ms; }
.intro > .third { transition-delay: 150ms; }
@starting-style {
  .intro > * { opacity: 0; translate: 0 10px; }
}
@media (prefers-reduced-motion: reduce) {
  .intro > * { transition: none; }
}
```

An older browser skips the `@starting-style` block and shows the finished screen, which is
the right thing to lose.

## Closing

Closing is one move, with no waits and no order.

- Lift a removed row out of the flow before it fades, so the rows below can start at once.
  In Motion for React, `AnimatePresence` with `mode="popLayout"` does that.
- In a wizard, press Back and watch the page that leaves. If it goes the way Next goes, it
  kept an old direction.
- Time a box and its contents from the same variable, so neither is left waiting.

## Small extras

Play an extra once, and only when the result is true. Confetti belongs on "Paid", after the
server has answered. A hint that waves for attention stops for good after the first use.

## Check it

- Interrupt it halfway, two times in a row. Only the newest run is left.
- Pause a recording in the middle. One glance tells you where to look.
- Do ten minutes of real work in the screen. If you catch yourself noticing it twice, that
  is once too many.
- Turn reduced motion on. Everything is there, with no waiting.
