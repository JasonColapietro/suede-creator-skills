# Motion defaults, and faults that are easy to miss

Use the project's own timings first, always. This page is for a project that has none,
and for the faults at the end, which apply to everyone. The numbers are starting points
from Suede, not a standard. Put them in one place, tell the user they are your pick, and
change them by eye.

## Contents

- [How often is it seen?](#how-often-is-it-seen)
- [Starting values](#starting-values)
- [The way in and the way out](#the-way-in-and-the-way-out)
- [Faults that are easy to miss](#faults-that-are-easy-to-miss)
- [Ready to paste](#ready-to-paste)

## How often is it seen?

Ask this before choosing a time. An effect that is charming once is a delay by lunch.

| Seen | Examples | Movement |
|---|---|---|
| **All day,** or opened with a shortcut | Command bar, typing results, switching tabs, moving down a list | None. Change at once |
| **Many times a day** | Hover, press, menus, small toggles | Color, a tiny press, or a fade with a 2 to 5% scale |
| **Now and then** | Dialogs, sheets, opening a section | A short move that shows where it came from |
| **Once** | First run, a big success, a landing page | Room for a longer moment |

Count how often this one fires, not what kind of thing it is. A "Saved" message on every
save belongs in the second row, and a menu one person opens fifty times a day belongs in
the first.

Data that people are reading, such as a chart or a table, changes at once or shows the
change itself. It doesn't perform on each load.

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
- **Past 300ms** in a working screen needs a reason you can say out loud.
- **`ease-in` on something that arrives** hides the first moment, which is the one people
  are watching. Use it for nothing in an interface unless a designer asked.
- **Springs** suit what a hand can grab or reverse. Start with no bounce. Add a little
  only after a throw: `bounce: 0.15` where the library has that setting, or damping just
  under the point where it stops overshooting.

## The way in and the way out

- **Start almost there.** Scale from 95 to 98%, not from zero, and pair it with a fade. A
  menu at zero size can't be clicked, and one at 97% can, so hide the closed state
  properly in the same change ([below](#a-closed-menu-can-still-be-reached)).
- **Come from the cause.** A menu grows from its button: set `transform-origin` to that
  side. A dialog belongs to the whole page, so it grows from its own middle.
- **Leave the way it came,** a little faster. Something that came from the right goes back
  to the right.
- **One entrance per box.** If the panel slides in, its contents are already inside.
- **Next to each other, skip the wait.** After the first tooltip in a toolbar, the others
  open at once until the pointer leaves.
- **Slow where people decide, quick where the screen answers.** A hold-to-delete fills
  slowly and evenly. Letting go empties it at once.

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

`opacity: 0` hides a thing from the eye only. It can still be tabbed to, read aloud and
clicked. Take it out at the end of the fade:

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
ends, but clicks go through to the page from the first moment. `pointer-events: none`
alone leaves it in the tab order.

If a child has `transition: all`, it runs its own `visibility` change after the parent's,
and stays clickable after the menu has gone. Name that child's properties.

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
with layout or paint, or a `will-change` that names one of them. Even
`transform: translateY(0)` counts.

An entrance on the whole page is the usual culprit. With `animation-fill-mode: forwards`
or `both` it counts as transformed forever, even if it ends at `transform: none`, so a
help button inside scrolls away. Drop that entrance, or move the button out of the
animated parent. `backwards` only helps after the animation ends, so the button still
rides along during it. A `<dialog>` opened with `showModal()` and a popover sit above the
page and aren't affected.

### Faster isn't calmer

Cutting a loop to 1ms for people who ask for less motion makes it flicker, unless the same
rule also limits it to one run. Stop it: `animation: none`. Then look for code that waits
for `animationend` or `transitionend`. With the motion off, that event never comes, and
whatever waited is stuck.

Keep a short fade or a color change where it carries meaning, and check
that your reduced rule wins. Movement often sits in a longer selector, such as
`.menu[data-closed]`, that beats a plain `.menu`.

### `all` animates things you didn't choose

`transition: all`, or a transition with no property such as `transition: 200ms`, also
animates size, spacing and color when a later change touches them. Name the properties.

### The delete button that fires early

If hold-to-confirm acts on `transitionend`, letting go can set it off too, because the
emptying bar also ends a transition. And a second press can finish sooner, because
browsers shorten a transition that turns around. Use a timer that starts on press and
clears on release, and check that the finger is still on the button. From the keyboard,
ask for a second press to confirm instead.

### Hover that moves the thing away

If a card lifts under the pointer, its bottom edge can leave the pointer, so it drops and
lifts again. Put the hover on a still parent and move the child.

### The effect that never showed

A transform does nothing on an inline element such as a plain `<span>`, and an empty one
has no size either. Check that the thing is visible before you judge how it moves.

### A held key or a second save

Holding a shortcut repeats it many times a second, so a toggle flickers. Ignore the event
when `event.repeat` is true. Saving three times shouldn't stack three messages. Keep one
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
