# Phone faults and their fixes

Grouped by what the person is doing. Browser support was checked on January 2, 2027
against the MDN compatibility data. "iPhone" means any browser on iOS, since they
share Safari's engine in most countries.

## Contents

- [Opening the page](#opening-the-page): size, height, notch, bar color
- [Tapping](#tapping): stuck hover, flash, slow taps, long press, small targets
- [Typing](#typing): zoom, keyboard type, covered button
- [Scrolling and swiping](#scrolling-and-swiping): reload by accident, page moves behind, carousels
- [On the home screen](#on-the-home-screen)
- [Starter lines for a new app](#starter-lines-for-a-new-app)

## Opening the page

### Everything is tiny, or wider than the screen

The page has no viewport tag, so the phone lays it out at desktop width.

```html
<meta name="viewport" content="width=device-width, initial-scale=1">
```

If the tag says `user-scalable=no` or `maximum-scale=1`, remove that part. It stops
people who need larger text from zooming on Android and inside other apps. Safari on
iPhone has ignored it for pinching for years, but still obeys `maximum-scale=1` when a
field opens. That is usually why someone added it. So raise the field text to 16 px in
the same change ([Typing](#typing)), or removing the limit starts the jump it was hiding.

### The bottom of the screen is cut off

On a phone, `100vh` is the height with the browser bar hidden. When the page opens
the bar is showing, so a `100vh` box is too tall and its last row sits behind it.

| The box | Use | Because |
|---|---|---|
| App screen, drawer, full-screen menu | `100dvh` | Follows the bar as it shows and hides |
| Hero or first section of a scrolling page | `100svh` | Always fits, and doesn't change size while someone scrolls |

Both units have worked in every major browser since December 2022. Keep a `100vh`
line above them only if the project still supports older ones.

### Content hides under the notch or the home bar

Two parts, and either one alone does nothing useful. First let the page fill the
whole screen, then push the content back in.

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
```

```css
.bottom-bar {
  padding-bottom: calc(12px + env(safe-area-inset-bottom, 0px));
}
```

Without `viewport-fit=cover` the inset is zero. Apply the insets to whatever touches
an edge: top bars, bottom bars, sheets, toasts and, in landscape, the left and right
of the page. Two mistakes to check for: a fixed `height` on the bar, which squeezes
the row when the padding grows, and a page whose last item hides behind the bar
because the space at the end of the page didn't grow with it.

If the app is a fixed-height shell with a box that scrolls inside it, the end padding
goes on that inner box. Rules about scrolling that you put on `html` don't reach it.

### The browser bar is the wrong color

`theme-color` sets it in Chrome on Android. On iPhone it only counts for installed
apps from iOS 26, where the browser's own bar takes its color from the page. So set
the tag for each color scheme, and give `html` a background that matches the top of
the page. Skip the background if a colored sticky header already sits up there. It
would show past the bottom of the page when someone pulls.

```html
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#fffaf3">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#17120e">
```

Use the color at the top of the page, which is often not the brand color. If the app
has its own theme switch, update the tag when it changes.

## Tapping

### A button stays lit after the finger lifts

There is no hovering on a touchscreen, so the browser applies `:hover` on tap and
leaves it until the next tap somewhere else. Keep hover styles for devices that can
hover.

```css
@media (hover: hover) and (pointer: fine) {
  .add:hover { background: var(--brand-strong); }
}
```

Both halves matter: some Android phones claim they can hover. Tailwind 4 already
wraps `hover:` in the first half. In version 3, set `hoverOnlyWhenSupported` under
`future`. If something is only reachable on hover, such as row actions, show it all
the time on touch.

### A gray or blue box flashes on tap

The flash is the browser's own sign that the tap landed. Replace it, don't only
remove it.

```css
.add { -webkit-tap-highlight-color: transparent; }
.add:active { background: var(--brand-strong); }
```

The property passes down to children, so on `html` it silences every control in the
app. Do that only when they all have an `:active` style. If that style never shows on
an older iPhone, add `document.addEventListener("touchstart", () => {}, { passive: true })`.

### Taps feel late

Look at two things. If feedback waits for `click`, it starts when the finger leaves,
so put it on `:active`. If the browser is waiting to see a second tap, tell it there
won't be one:

```css
button, a, label, summary { touch-action: manipulation; }
```

Pinch zoom still works. With a correct viewport tag most browsers have already
dropped the wait, so don't promise a big change from this line alone. It has a second
use: two quick taps on a plus button no longer zoom the page.

### Holding a button selects its label

Turn selection off on controls, and only there.

```css
button, [role="button"], [role="tab"] {
  -webkit-user-select: none;
  user-select: none;
}
```

Keep the prefixed line, because Safari needed it until version 27.3. Never put this on
`body`. People copy addresses, order numbers and error messages. For a link or image
used as a control, `-webkit-touch-callout: none` stops the iPhone preview menu.

### The target is too small

Aim for 44 by 44 pixels. To grow the touch area without moving anything:

```css
.icon-button { position: relative; }
.icon-button::after {
  content: "";
  position: absolute;
  inset: 50% auto auto 50%;
  width: max(100%, 44px);
  height: max(100%, 44px);
  transform: translate(-50%, -50%);
}
```

Check the neighbors. Two enlarged areas that overlap are worse than one small button.

An icon button that looks lopsided or blue only on iPhone is wearing the system's own
button style. Give it `color: inherit; padding: 0`.

## Typing

### The page zooms in when a field opens

iPhone zooms to any field whose text is under 16 px, and leaves the page zoomed
afterward.

```css
@media (pointer: coarse) {
  input, textarea, select { font-size: max(1rem, 16px); }
}
```

If the fields can be 16 px everywhere, drop the media query. Check that a later rule
doesn't win, such as `.form-control { font-size: 14px }`.

### The wrong keyboard opens

| Field | Attributes |
|---|---|
| Email | `type="email" autocomplete="email"` |
| Phone | `type="tel" autocomplete="tel"` |
| Code sent by text | `inputmode="numeric" autocomplete="one-time-code"` |
| Amount of money | `inputmode="decimal"` |
| Username, promo code | `autocapitalize="none" autocorrect="off" spellcheck="false"` |

`enterkeyhint="next"`, `"send"`, `"search"` or `"done"` changes the label of the
return key. Avoid `type="number"` for codes, cards and phone numbers. It drops leading
zeros and adds stepper behavior.

### The keyboard covers the button

By default the keyboard slides over the page and the page doesn't get shorter. So a
bar fixed to the bottom ends up behind it.

Try these in order:

1. **Let the button scroll with the form.** On a phone it is often the better design. If
   the bar is fixed, move it to the end of the form and make it static on touch. The
   total then leaves the screen while people type, so tell the person who owns the
   design. If it has to stay in view, use 2 and 3.
2. **Ask for a shorter page.** Add `interactive-widget=resizes-content` to the
   viewport tag. Then `100dvh` and bottom bars move up with the keyboard. It works in
   Chrome on Android, Firefox on Android and iOS from 27.3, so older iPhones need
   step 3.
3. **Follow the visible area.** `window.visualViewport` reports the part of the page
   that can still be seen.

```js
const view = window.visualViewport;
function liftBar() {
  const hidden = view.scale > 1.01 ? 0 : Math.max(0, window.innerHeight - view.height - view.offsetTop);
  document.documentElement.style.setProperty("--keyboard", `${hidden}px`);
}
if (view) {
  view.addEventListener("resize", liftBar);
  view.addEventListener("scroll", liftBar);
  liftBar();
}
```

```css
.bottom-bar { bottom: var(--keyboard, 0px); }
.form-scroller { scroll-padding-bottom: calc(var(--keyboard, 0px) + 80px); }
```

The second line keeps the focused field clear of the raised bar. Use the bar's real
height. With the phone on its side there is hardly any room above the keyboard, so let
the bar drop back there: wrap the first line in `@media (min-height: 400px)`.

Then test the long version of the task: open the last field, submit with a mistake,
fix it, submit again. The error must be visible, the field keeps focus, and the
keyboard shouldn't close and reopen on the way.

## Scrolling and swiping

### Pulling down reloads the page by accident

On a page people read, pull-to-refresh is a feature. Turn it off only where a downward
drag means something else, such as a map, a drawing area or a sheet.

```css
html { overscroll-behavior-y: none; }
```

A half-filled form is the other case where a reload hurts. There, keep the gesture and
save what was typed, because the page can also be closed or dropped from memory.

### The page moves behind an open sheet

A scroll that reaches the end of the sheet carries on into the page behind it.

```css
.sheet-body { overflow-y: auto; overscroll-behavior: contain; }
```

In Safari this has no effect on a box that has nothing to scroll, so a short sheet can
still move the page. Chrome changed the same case in version 144. For a modal, use
`<dialog>` with `showModal()`, stop the page from scrolling while it is open, and check
the short version on an iPhone.

Don't use a `touchmove` listener that calls `preventDefault()`. It blocks scrolling,
pinch zoom and text selection together.

### A sideways swipe drags the page up and down

If the carousel is only a row that scrolls, let the browser do it:

```css
.track { display: flex; overflow-x: auto; scroll-snap-type: x proximity; overscroll-behavior-x: contain; }
.track > * { flex-shrink: 0; scroll-snap-align: start; }
```

Keep the width that the items already have. Delete the script that moved the row, with
any transform it set. The `contain` keeps a swipe at the end of the row from also
turning the browser back a page.

If a script moves it, say which directions the browser may keep:

| The element handles | `touch-action` |
|---|---|
| Sideways swipes (carousel, swipe to delete) | `pan-y pinch-zoom` |
| Up and down drags (sheet handle) | `pan-x pinch-zoom` |
| Every direction (map, slider thumb, drawing) | `none`, on that element only |

First check that some code really handles the drag. `none` on a wide slider with no
drag code is a strip where nobody can scroll. For a full-width sideways slider,
`pan-y pinch-zoom` is usually enough.

Listen for `pointercancel` too. It means that the browser took the gesture over, so
put the element back where it was.

## On the home screen

An installed app has no browser bar, so check what the bar used to provide.

- The manifest has a `name`, icons, `start_url`, `display: "standalone"`, and a
  `background_color` and `theme_color` that match the first screen.
- Every screen has its own way back. There is no back button on iPhone.
- Links to other sites open somewhere the person can return from.
- The top bar clears the clock. With `viewport-fit=cover`, the insets do this.
- Opening it with no connection shows something useful.

## Starter lines for a new app

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
```

```css
html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
input, textarea, select { font-size: max(1rem, 16px); }
button, a, label, summary { touch-action: manipulation; }
button, [role="button"] { -webkit-user-select: none; user-select: none; }
```

The first rule stops iPhone from enlarging text by itself when the phone turns
sideways. Add the insets to bars as you build them, and write every `:hover` inside
`@media (hover: hover) and (pointer: fine)` from the first component on.
