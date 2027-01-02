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

`100vh` measures the screen as if the browser bar weren't there. It is there when the page
opens, so the last row ends up behind it.

Start with `100svh`. It is the height with the bar showing, so it always fits. Move to
`100dvh` only where a gap would look wrong once the bar slides away, such as a map, a chat
or a full-screen menu. If you support browsers from before 2023, put a `100vh` line first.

### Content hides under the notch or the home bar

Let the page use the whole screen, then push its content back in.

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
```

```css
.bottom-bar {
  padding-bottom: calc(12px + env(safe-area-inset-bottom, 0px));
}
```

If the padding does nothing, look for the missing `viewport-fit=cover`. To find what needs
it, turn the phone both ways: anything stuck to the edge of the screen does. Then scroll to
the very end, where the last item must clear the bar. If the bar's icons look crushed,
change its `height` to `min-height`.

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

Take the value from whatever touches the top of the screen, usually the header. The media
query knows only the phone's setting, so a site with its own dark mode button must rewrite
the tag in the same code.

## Tapping

### A button stays lit after the finger lifts

After a tap, the phone acts as if a mouse were still resting on the button. The hover color
goes only when something else is touched. So give the style to people who have a mouse.

```css
@media (hover: hover) and (pointer: fine) {
  .add:hover { background: var(--brand-strong); }
}
```

`pointer: fine` is there for a few Android phones that pass the hover test. In Tailwind,
`hover:` adds the hover test by itself from version 4. In version 3 that is a setting,
`future.hoverOnlyWhenSupported`. If something is only reachable on hover, such as row actions, show it all
the time on touch.

### A gray or blue box flashes on tap

The flash is the browser's own sign that the tap landed, so recolor it before you think of
removing it:

```css
.add { -webkit-tap-highlight-color: color-mix(in srgb, var(--brand) 20%, transparent); }
```

`transparent` takes it away, and then the control needs an `:active` style of its own.
Children inherit this property. Before you set it high up, search for controls with no
`:active` style, because those would show nothing when tapped. If that style never shows on
an older iPhone, add `document.addEventListener("touchstart", () => {}, { passive: true })`.

### Taps feel late

Watch the button. Does it change while you are still pressing? If not, move the style from
`click` to `:active`. If the color is prompt and the action is slow, the wait is usually in
your own code, so measure that.

```css
.stepper button { touch-action: manipulation; }
```

Add this line to controls that people tap quickly, such as a plus button. It stops two taps
from zooming the page, and pinch zoom still works.

### Holding a button selects its label

Turn selection off on controls, and only there.

```css
button, [role="button"], [role="tab"] {
  -webkit-user-select: none;
  user-select: none;
}
```

Keep the prefixed line, because Safari needed it until version 27.3. Leave the rest of the page
selectable, so a customer can still copy a tracking number into another app. For a link or image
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
button style. Set `padding: 0` and a `color` that shows on the button's own background.

## Typing

### The page zooms in when a field opens

Safari on iPhone enlarges the page until small field text is readable, and doesn't undo it.
Sixteen pixels is the line.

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
return key. Avoid `type="number"` for codes, cards and phone numbers. Code that reads the
value as a number loses the leading zeros, and scrolling over the field can change it.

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

Then leave a required field empty and send the form. Can you see the message, and is the
cursor in that field? If the keys drop and come back, something moved the focus away. Find
it before you add a delay.

## Scrolling and swiping

### Pulling down reloads the page by accident

Ask what a downward drag does on this screen. If it only scrolls, leave it, because some
people reload this way. If it moves a map or closes a sheet, turn the reload off there.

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

If an old script cancels `touchmove` to hold the page still, take it out once the `<dialog>`
works. While it runs, nobody can zoom or select text.

### A sideways swipe drags the page up and down

If the carousel is only a row that scrolls, let the browser do it:

```css
.track { display: flex; overflow-x: auto; scroll-snap-type: x proximity; overscroll-behavior-x: contain; }
.track > * { flex-shrink: 0; scroll-snap-align: start; }
```

Keep the width that the items already have. Delete the script that moved the row, with
any transform it set. The `contain` keeps a swipe at the end of the row from also
turning the browser back a page.

If a script moves it, name the direction that the browser keeps, then add `pinch-zoom`. A row dragged sideways keeps
`pan-y`. A handle pulled down keeps `pan-x`. A map keeps nothing, so leave a strip beside it
to scroll past.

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
:root {
  --edge-top: env(safe-area-inset-top, 0px);
  --edge-bottom: env(safe-area-inset-bottom, 0px);
  --edge-left: env(safe-area-inset-left, 0px);
  --edge-right: env(safe-area-inset-right, 0px);
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
}
input, textarea, select { font-size: max(1rem, 16px); }
```

The last two lines of `:root` stop iPhone from enlarging text by itself when the phone turns
sideways. Use the top and bottom values in bars as you build them, and the side ones on the
page itself: `padding-inline: max(16px, var(--edge-left)) max(16px, var(--edge-right))`. Add anything else when a screen
needs it.
