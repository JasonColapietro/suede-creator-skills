# Worked example: a harbor office's dock schedule

**Request:** "Improve the animations. This is used all day by the harbor office. It feels
slow, and clicks get lost."

**What the scan gave:** 18 leads for eight effects. What it couldn't give: the command bar
opens dozens of times a day, and "Saved" shows on every save.

## The list, with verdicts

| What moves | How often | Verdict |
|---|---|---|
| Whole page slides up on load, 600ms | Every visit | Remove. It says nothing, and it unfixed the Help button |
| Command bar scales in, 400ms | Dozens of times a day, by shortcut | Remove. It opens at once |
| Account menu grows from zero, 450ms, slow start | A few times a day | Keep at 150ms, from its button |
| Buttons animate everything on hover | All day | Keep the shadow. Stop the padding, which pushed the next button |
| Side panel, width | Rarely | Delete the line. An undefined variable had switched it off, so nobody had seen it |
| "Saved" slides up, one for each save | All day | A short fade, and one message that restarts its clock |
| Live dot pulses without end | It was never visible | Remove |
| Dialog fades, 200ms | A few times a week | Keep, and let clicks through as it closes |

## The report

The lost clicks had three causes, and all three are fixed. Two entrances made people wait for
nothing and two effects did nothing at all, so those four are gone.

**Lost clicks**

- **Account menu:** it ignored presses for 450ms. Now two quick presses close it again.
- **Cancel slot dialog:** its dark layer kept taking clicks while it faded. Clicks now reach
  the schedule at once.
- **"Saved":** three saves left three messages over the page. Now there is one, and clicks
  pass through it.

**Removed:** the page slide, the command bar's entrance, the pulsing dot and the dead panel
line.

**Kept and retimed:** the menu now takes 150ms, using the speed and curve that your styles
already name. It can't be reached with Tab while it is closed. The dialog's 200ms fade is
unchanged. The command bar now puts the cursor in its box, so nobody has to click before
typing. People who ask for less motion get the fades without the growing.

**How it was checked:** the same presses, before and after, in three browsers. Two quick
presses left the menu open before and closed after. Help moved with the page before and
stays put after. The scan went from 18 leads to one, a shadow on a small button, which is
fine.

**Noticed and left alone**

1. The green Live dot never shows, because it needs one more line of style. Should I add it?
2. Clicking outside the Account menu doesn't close it.

## The menu, before and after

```css
/* before */
.menu { transform: scale(0); opacity: 0; transition: transform 450ms ease-in, opacity 450ms ease-in; }
.menu.open { transform: scale(1); opacity: 1; }

/* after */
.menu {
  transform: scale(.97); transform-origin: top left;
  opacity: 0; visibility: hidden; pointer-events: none;
  transition: transform var(--fast) var(--ease-out), opacity var(--fast) var(--ease-out), visibility 0s var(--fast);
}
.menu.open {
  transform: none; opacity: 1; visibility: visible; pointer-events: auto;
  transition-delay: 0s;
}
```

```js
// before: presses were thrown away until the animation ended
if (isAnimating) return;

// after: the state changes at once, and the motion catches up
const setMenu = (open) => {
  menu.classList.toggle("open", open);
  button.setAttribute("aria-expanded", open);
};
button.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
```
