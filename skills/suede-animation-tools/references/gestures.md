# Motion that follows a hand

Dragging, swiping, sheets, sliders and hold to confirm. A drag has an owner. Until the
finger lifts, the person owns the position and the code only copies it. After that the code
owns it, and has to guess what they meant. Bad gestures come from code that takes over too
early or too late.

## Contents

- [Another way to do it](#another-way-to-do-it)
- [Look for a ready one](#look-for-a-ready-one)
- [The person owns it](#the-person-owns-it)
- [The code owns it](#the-code-owns-it)
- [A sheet you can pull down](#a-sheet-you-can-pull-down)
- [Hold to confirm](#hold-to-confirm)
- [Check it](#check-it)

## Another way to do it

Some people can't drag, so build the plain way first: a close button, move up and move down
in a menu, arrow keys on a slider. The gesture is a shortcut for it.

## Look for a ready one

Try the one in the project's component library on your phone for a minute. Pull halfway and
let go, flick it, scroll inside it, leave with Escape. If it passes, style it and stop. Write
your own for something special to your product, such as trimming a clip on a timeline.

## The person owns it

- **Copy, don't chase.** If it lags behind, look for a transition that is still on.
- **Hold it where they took it.** Keep the distance between the finger and the thing's own
  edge. Without that it jumps on the first move.
- **Wait to see which way.** Under 8 to 10 pixels it could still be a tap or a scroll.
- **Follow one pointer,** by its id. Call `setPointerCapture` on press. Without it, a
  fast mouse outruns the handle. It also takes the click, so leave out presses that start on a
  button inside.
- **Share with the browser.** `touch-action: pan-x pinch-zoom` on a handle that goes up and
  down, `pan-y pinch-zoom` on a row that goes sideways.
- **Skip the framework.** Write the position straight to the element on each move.
- **Past the end, give way, then give less.** In the code below, 60 px of pull shows as 30.
- **Work out the dimming from the sheet's position,** in the same function.

## The code owns it

Decide in this order.

1. Did the browser end it (`pointercancel`)? Put it back.
2. Was the finger on its way back, faster than 0.1 px in a millisecond? Put it back.
3. Was it a quick push toward closed, over 0.4 px in a millisecond? Close it.
4. Otherwise only the position counts. Past a third closes it.

Measure the speed over the last 80 ms, so a finger that rested has none. With a spring, start
it at that speed. Aim for a point off the screen, because a card that stops at its own width
can leave an edge showing. With several stops, add the distance the throw would still have
covered, and take the nearest stop to that.

If someone grabs it on the way, start from where it is drawn now.

A thrown card may overshoot a little, if that suits the product. When the Close button shuts
it, don't overshoot.

## A sheet you can pull down

No library. Tested with a mouse in Chromium, Firefox and WebKit, and with touch in Chromium,
on January 2, 2027. Change the names and times to the project's.

```css
.sheet {
  transform: translateY(0);
  transition: transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.sheet[data-dragging] { transition: none; }
.sheet-handle { touch-action: pan-x pinch-zoom; }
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
  const take = () => {
    drag.on = true;
    sheet.dataset.dragging = "";
    place(drag.y);
  };
  const rest = () => { sheet.style.transform = ""; onMove(0); };

  handle.addEventListener("pointerdown", (event) => {
    if (drag || event.button > 0 || event.target.closest("button, a, input")) return;
    handle.setPointerCapture(event.pointerId);
    const at = now();
    drag = { id: event.pointerId, from: event.clientY - at, start: event.clientY, y: at, moves: [], on: false };
    if (Math.abs(at) > 1) take();
  });
  handle.addEventListener("pointermove", (event) => {
    if (event.pointerId !== drag?.id) return;
    if (!drag.on) {
      const moved = event.clientY - drag.start;
      if (Math.abs(moved) < 8) return;
      drag.from += Math.sign(moved) * 8;
      take();
    }
    drag.y = event.clientY - drag.from;
    drag.moves.push({ y: event.clientY, t: event.timeStamp });
    drag.moves = drag.moves.filter((move) => event.timeStamp - move.t < 80);
    place(drag.y);
  });
  const end = (event) => {
    if (event.pointerId !== drag?.id) return;
    const { y, moves, on } = drag;
    drag = null;
    if (!on) return;
    delete sheet.dataset.dragging;
    const first = moves.find((move) => event.timeStamp - move.t < 80);
    const last = moves.at(-1);
    const speed = first && last && last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0;
    const goingBack = speed < -0.1;
    const leaves = event.type === "pointerup" && !goingBack && (speed > 0.4 || y > sheet.offsetHeight / 3);
    if (!leaves) return rest();
    sheet.style.transform = "translateY(100%)";
    sheet.inert = true;
    onMove(1);
    onClose();
  };
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
}
```

Under 8 px nothing moves yet. A sheet that is already moving is taken at once. Buttons, links
and fields inside the handle keep their own presses.

`onClose` changes the app's state at once. `inert` keeps a second grab from pulling back a
sheet that the app has closed. Remove the sheet after its transition, with a timer as a
backup, and clear both the style and `inert` before it opens again. Speed is in pixels per
millisecond.

## Hold to confirm

For an action that is easy to hit by mistake and hard to undo.

- Fill at a steady rate, so half full means that half the wait is over.
- A clock runs the action, and the bar only draws it.
- Lifting, sliding off, `pointercancel`, Escape and losing focus all stop the clock. Clear the
  bar in about 100 ms.
- Holding Space or Enter repeats `keydown`. Start on the first one and ignore the rest.
- Keep another route to the same action, such as a dialog, for people who can't hold.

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
