# Motion defaults, and faults that are easy to miss

Use the project's own timings first, always. This page is for a project that has none,
and for the faults at the end, which apply to everyone. The numbers are starting points
from Suede, not a standard. Put them in one place, tell the user they are your pick, and
change them by eye.

## Contents

- [What it costs in a day](#what-it-costs-in-a-day)
- [Starting values](#starting-values)
- [The way in and the way out](#the-way-in-and-the-way-out)
- [Faults that are easy to miss](#faults-that-are-easy-to-miss)
- [Ready to paste](#ready-to-paste)

## What it costs in a day

Multiply the length by how many times one person sees it in a day. Suede's limit for one
effect is about five seconds a day.

| Effect | Length | Times a day | Cost |
|---|---|---|---|
| Switching tabs | 250 ms | 150 | 37.5 s. Remove it |
| A row's menu at a front desk | 200 ms | 40 | 8 s. Shorten it, or drop it |
| "Saved", on every save | 220 ms | 60 | 13 s, but nobody waits for it. Fade it and let clicks through |
| Cancel-booking dialog | 220 ms | 6 | 1.3 s. Fine |
| Welcome screen | 900 ms | Once ever | Fine |

Anything opened with a shortcut gets none, and neither do numbers that people are reading,
unless the movement shows what changed. A color change under the pointer costs nobody
anything, so leave it out of the sum.

## Starting values

```css
:root {
  --time-press: 100ms;
  --time-small: 140ms;
  --time-leave: 160ms;
  --time-panel: 220ms;
  --time-sheet: 320ms;
  --ease-arrive: cubic-bezier(0.2, 0.8, 0.2, 1);
  --ease-travel: cubic-bezier(0.65, 0, 0.35, 1);
}
```

| What | In | Out | Curve |
|---|---|---|---|
| Press | 100ms | 140ms | arrive |
| Hover, color, focus | 140ms | 140ms | `ease` |
| Tooltip | 140ms, after a 400ms wait | 100ms | arrive |
| Menu, popover, select | 140ms | 100ms | arrive |
| Dialog, toast | 220ms | 160ms | arrive |
| Full-width sheet | 320ms | 220ms | arrive |
| Section opening | 220ms | 160ms | travel |
| Something moving across the screen | 220 to 320ms | | travel |
| Landing page, once | Up to 600ms | | arrive |
| Progress, marquee, hold to confirm | As long as it takes | | `linear` |

- **Size and distance.** Bigger things and longer trips take longer. A small floating
  sheet uses the dialog's time, not the full-width one's.
- **Slower than the full-width sheet** needs a note in the code that says why.
- **`ease-in`** holds still at first and rushes at the end, so a menu seems to hesitate.
- **Springs** are for things that can be caught halfway. Tune one with a real drag: raise the
  damping until the wobble stops.

## The way in and the way out

- **Start almost there.** Scale from 95 to 98%, not from zero, and pair it with a fade. A
  menu at zero size can't be clicked, and one at 97% can, so hide the closed state
  properly in the same change ([below](#a-closed-menu-can-still-be-reached)).
- **Point at the button.** Set a menu's `transform-origin` to the corner that touches its
  button. A dialog has no button beside it, so leave its origin in the middle.
- **Go back the same way,** a little faster.
- **Contents ride along.** Don't give rows their own entrance inside a panel that is already
  moving.
- **Tooltips in a row share one wait.** Once one label shows, the rest appear with no delay
  while the pointer stays in the row.
- **Two speeds in one control.** A hold-to-delete bar fills over the whole hold, so people can
  stop. Once they let go, clear it in 100 ms.

## Faults that are easy to miss

Each of these passes a quick look.

### A missing variable turns the motion off

If `--ease-arrive` isn't defined, `transition: opacity 200ms var(--ease-arrive)` is
thrown away whole, and the change is instant. No error appears, and an earlier valid
`transition` line doesn't step in.

Before you repair it, remember that people have been seeing an instant change. Ask
whether it should move at all. If not, or if it animates size, delete the line. If so,
define the variable beside the rule or give a fallback: `var(--ease-arrive, ease-out)`.

### A closed menu can still be reached

A faded-out menu is still a menu. A screen reader reads it, Tab stops in it, and its links
work if someone presses the spot. Take it out at the end of the fade:

```css
.menu {
  transition: opacity 140ms, visibility 0s;
}
.menu[data-closed] {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 100ms, visibility 0s 100ms;
}
```

Opening shows it at once, so focus can move in. Closing keeps it visible until the fade
ends, but clicks go through to the page from the first moment. Turning off pointer events
deals with the mouse and nothing else, so both lines are needed.

If a child has `transition: all`, it runs its own `visibility` change after the parent's. It
can't take focus at first, and it is still there after the menu has gone. Name that child's
properties.

Removing it from the page also works. So does `hidden`, if no rule such as
`.menu { display: flex }` beats it. Both skip the closing fade. `inert` stops clicks and
focus, but you still have to hide it from the eye.

### Keyframes start over when people change their mind

A transition turns around from where the thing is now. A keyframe animation starts again
at its first frame, so a menu closed halfway jumps open first. Use transitions or springs
for anything that can be toggled, dragged or sent twice. Keep keyframes for loops and
one-way entrances.

### A fixed button scrolls away

`position: fixed` is fixed to the screen only while no parent has a `transform`,
`translate`, `rotate`, `scale`, `filter`, `backdrop-filter`, `perspective`, `contain`
with layout or paint, or a `will-change` that names one of them. A transform that does
nothing counts too, because the browser checks that it is set and not what it does.

An entrance on the whole page is the usual culprit. With `animation-fill-mode: forwards`
or `both` it counts as transformed forever, even if it ends at `transform: none`, so a
help button inside scrolls away. Drop that entrance, or move the button out of the
animated parent. `backwards` only helps after the animation ends, so the button still
rides along during it. A `<dialog>` opened with `showModal()` and a popover sit above the
page and aren't affected.

### Faster isn't calmer

A loop cut to 1ms spins, it doesn't rest, unless the same rule also limits it to one run. For
people who ask for less motion, stop it: `animation: none`. Then look for code that waits
for `animationend` or `transitionend`. With the motion off, that event never comes, and
whatever waited is stuck.

Keep a short fade or a color change where it carries meaning. Then switch the setting on and
open the menu. If it still grows, another rule is beating yours. Copy that rule's selector
into the reduced block.

### `all` animates things you didn't choose

Leave the property name out, as in `transition: 200ms`, and the browser fills in `all`. Then
size, spacing and color animate too, the day someone changes them on hover. Name the
properties.

### The delete button that fires early

Let a clock decide, and let the bar only draw it. The clock starts on press, and lifting or
sliding off stops it. If the bar's own end event ran the delete, an emptying bar could fire
it. So could a quick second press, because a half-empty bar has less far to go. From the
keyboard, holding works too, if you ignore the repeats. Offer a dialog to people who can't
hold.

### Hover that moves the thing away

If a card lifts under the pointer, its bottom edge can leave the pointer, so it drops and
lifts again. Put the hover on a still parent and move the child.

### The effect that never showed

A transform does nothing on an inline element such as a plain `<span>`, and an empty one
has no size either. Check that the thing is visible before you judge how it moves.

### A held key or a second save

Holding a shortcut repeats it many times a second, so a toggle flickers. Call
`preventDefault()` first, and then return if `event.repeat` is true. Saving three times shouldn't stack three messages. Keep one
and restart its clock.

## Ready to paste

```css
@media (hover: hover) and (pointer: fine) {
  .card:hover { background: var(--hover); }
}

@media (prefers-reduced-motion: reduce) {
  .menu, .menu[data-closed] { transform: none; }
  .live { animation: none; }
}

/* A fade for something that was not on the page a moment ago */
.toast { opacity: 1; transition: opacity 160ms; }
@starting-style {
  .toast { opacity: 0; }
}
```

Without `@starting-style`, a new element has no earlier state to move from, so it just
appears.
