# Worked example: a bakery order page

**Request:** "Our order page works on my laptop but feels cheap on my phone. Fix it."

**Scan:** 12 leads in 3 files. Nine fixes, one line left alone, none waiting on a
decision.

## The report

The order page no longer traps people on a phone: the Place order bar stays reachable,
and they can zoom, scroll and copy the address again. I checked sizes in a browser at
390 by 844. Nobody has tried it on a real phone yet, and the list at the end takes
about two minutes.

**Blocked the task**

- **Pinch zoom was off.** Removed the limit from the viewport tag. `index.html:6`, in
  the code.
- **The page was taller than the screen.** The app shell now uses `100dvh`, so the last
  row isn't behind the browser bar. `styles.css:3`, needs a phone.
- **The order bar sat in the home-bar area.** Added safe-area space to the bar and the
  same amount to the end of the form. `styles.css:6, 24`, needs a phone.
- **Touching the bread row stopped the page from scrolling.** It is now a normal
  scrolling row that snaps, and the 4 lines of touch code are gone. `styles.css:8`,
  `src/app.js`, needs a phone.

**Caused mistakes**

- **Tapping a field zoomed the page.** Field text went from 14 to 16 px.
  `styles.css:21`, measured in the browser.
- **Email, phone and code opened the letter keyboard.** Each now asks for the right one,
  and the code can fill itself in. `index.html:23-25`, needs a phone.

**Felt off**

- **Add stayed dark after a tap.** Hover colors now apply only to a mouse or trackpad,
  and a tap has its own pressed color. `styles.css:12-17`, needs a phone.
- **The address couldn't be copied.** Selection is now off for buttons only.
  `styles.css:2`, measured in the browser.
- **The basket button was 28 px wide.** Its touch area is now 44 px and it looks the
  same. `styles.css:5`, measured in the browser.

**Left alone:** the Loaves slider keeps `touch-action: none`, because it handles its own
drag.

**Two-minute phone check**

1. Open the page. The Place order bar is fully above the home bar.
2. Swipe the breads sideways, then drag up from the same spot. The row moves, then the
   page does.
3. Tap Add and lift. The color goes back.
4. Tap Email. The page doesn't zoom, and the keyboard has an @ key.
5. Hold the address. You can copy it.
