# Motion that follows a hand

Dragging, swiping, sheets, sliders and hold-to-confirm. While the finger is down, the
thing is the finger. When it lifts, the thing finishes the move by itself. Nearly every
gesture that feels wrong has mixed those two up.

## Contents

- [Build it or borrow it](#build-it-or-borrow-it)
- [While the finger is down](#while-the-finger-is-down)
- [When it lifts](#when-it-lifts)
- [A sheet you can pull down](#a-sheet-you-can-pull-down)
- [Hold to confirm](#hold-to-confirm)
- [Check it](#check-it)

## Build it or borrow it

A good sheet needs focus handling, Escape, scrolling inside it, a dimmed page, and a
release that reads speed. If the project's component library has a drawer or a slider,
use it and only style its motion. Build your own when no library has the gesture, such as
a card to swipe or a custom timeline.

Every gesture has a plain alternative: a close button, move up and down buttons, arrow
keys on a slider. Some people can't drag.

## While the finger is down

- **One to one.** No easing, no spring, no transition. Turn the transition off on press,
  or the thing trails behind.
- **Hold it where it was grabbed.** Remember the gap between the finger and the thing, so
  it doesn't jump to its center.
- **Wait for a direction.** Ignore the first 8 to 10 pixels, then decide whether this is
  a drag or a scroll, and keep to it.
- **Keep the pointer.** `setPointerCapture` once the drag starts, so it continues when the
  finger leaves the box. Ignore a second finger.
- **Tell the browser what it may keep.** `touch-action: pan-x` on a handle that moves up
  and down, `pan-y` on a row that moves sideways.
- **Write the style straight to the element.** App state on each move drops frames. So
  does a variable on a parent that many children read.
- **Resist past the end.** Move less the further it goes. A hard stop feels broken.
- **Tie the rest to it.** The dimmed page takes its opacity from how far the sheet has
  moved. Two separate animations drift apart.

## When it lifts

- **Distance or speed.** Past about a third of its size, it goes. A quick flick in the
  right direction also goes, however short.
- **The last direction wins.** If the finger was on its way back, it returns, even from
  far away.
- **Resting means zero.** If the finger stopped for about 80 ms before it lifted, the
  speed is zero. Otherwise use the last few moves, not the average of the whole drag.
- **Keep the speed.** Hand the release speed to the spring, so there is no seam.
- **With several stops,** work out where the throw would have ended, and go to the
  nearest stop from there.
- **A cancel isn't a release.** `pointercancel` means that the browser took over, so go
  back to rest.
- **Go all the way off.** Past the edge of the screen, not one width of the thing.
- **Let people catch it.** On the next press, read where it is now from
  `getComputedStyle(el).transform` and start from there.

Bounce belongs here and only here, after a throw. A sheet closed by a button has no
bounce.

## A sheet you can pull down

No library. Tested with touch and mouse input in Chromium, Firefox and WebKit on January
2, 2027. Change the names and times to the project's.

```css
.sheet {
  transform: translateY(0);
  transition: transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.sheet[data-dragging] { transition: none; }
.sheet-handle { touch-action: pan-x; }
@media (prefers-reduced-motion: reduce) {
  .sheet { transition-duration: 1ms; }
}
```

```js
export function pullToClose(sheet, handle, { onClose, onMove = () => {} }) {
  let drag = null;
  const now = () => new DOMMatrixReadOnly(getComputedStyle(sheet).transform).m42;
  const place = (y) => {
    const shown = y < 0 ? y / (1 + Math.abs(y) / 60) : y;
    sheet.style.transform = `translateY(${shown}px)`;
    onMove(Math.min(1, Math.max(0, shown / sheet.offsetHeight)));
  };
  const rest = () => { sheet.style.transform = ""; onMove(0); };

  handle.addEventListener("pointerdown", (event) => {
    if (drag || event.button > 0) return;
    const at = now();
    drag = { id: event.pointerId, from: event.clientY - at, y: at, moves: [] };
    handle.setPointerCapture(event.pointerId);
    sheet.dataset.dragging = "";
    place(at);
  });
  handle.addEventListener("pointermove", (event) => {
    if (event.pointerId !== drag?.id) return;
    drag.y = event.clientY - drag.from;
    drag.moves.push({ y: event.clientY, t: event.timeStamp });
    drag.moves = drag.moves.filter((move) => event.timeStamp - move.t < 80);
    place(drag.y);
  });
  const end = (event) => {
    if (event.pointerId !== drag?.id) return;
    const { y, moves } = drag;
    drag = null;
    delete sheet.dataset.dragging;
    const first = moves.find((move) => event.timeStamp - move.t < 80);
    const last = moves.at(-1);
    const speed = first && last && last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0;
    const goingBack = speed < -0.1;
    const leaves = event.type === "pointerup" && !goingBack && (speed > 0.4 || y > sheet.offsetHeight / 3);
    if (!leaves) return rest();
    sheet.style.transform = "translateY(100%)";
    onMove(1);
    onClose();
  };
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
}
```

`onClose` changes the app's state at once. Remove the sheet after its transition, with a
timer as a backup, and clear the style before it opens again. Speed is in pixels per
millisecond.

## Hold to confirm

For an action that is easy to press by mistake and hard to undo.

- The fill is `linear`, because it shows time passing.
- A timer runs the action, and the fill only shows it.
- Lifting, sliding off, `pointercancel`, Escape and losing focus all stop it, and the fill
  empties quickly.
- It works by keyboard too: holding Space or Enter repeats `keydown`, so start once and
  ignore the repeats.
- It needs a plain way as well, such as a confirm dialog, for people who can't hold.

## Check it

1. Drag slowly and let go early. It returns.
2. Flick a short way. It goes.
3. Drag far, turn back, let go while moving back. It returns.
4. Drag far, stop, wait a second, let go. Distance decides, not speed.
5. Grab it while it is still moving. It doesn't jump.
6. Put a second finger down. Nothing changes.
7. Drag sideways on it. The page does what it would have done.
8. Do the same job without dragging.

A mouse can show most of this. The feel needs a real phone.
