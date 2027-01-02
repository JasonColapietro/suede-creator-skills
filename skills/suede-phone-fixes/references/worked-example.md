# Worked example: a bakery order page

**Request:** "Customers keep telling us that the order page is fiddly on a phone. It looks fine to me
on the computer. Fix it."

**Scan:** 13 leads in 3 files, all worth opening. A look at the page found two
more: the keyboard would cover Place order, and a wide slider with no code behind it blocked
scrolling.

## The report

Your order page now scrolls, zooms and lets people copy text, and its fields and buttons
are set up for a phone. I checked sizes in a browser at 412 wide. Nobody has held
it in a hand yet.

**Your call:** on touch screens the total and Place order now come after the form, so the
keyboard can't cover them. They no longer stay on screen while people type. I can pin them
again if you prefer.

**Stopped people**

- **Zoom was blocked.** Removed the limit, and raised the field text in the same change so
  iPhones don't start jumping into fields. `index.html:6`, `styles.css:26`
- **Swiping the breads stopped the page from scrolling.** The row now scrolls by itself, and
  the touch script is gone. `styles.css:11-12`, `src/app.js`
- **The page was taller than the screen.** `styles.css:3`
- **Place order sat under the home bar and behind the keyboard.** `styles.css:29-34`

**Caused mistakes**

- **Email, phone and code opened the letter keyboard.** `index.html:23-25`
- **The basket button was 28 px wide.** Its touch area is now 44, and it looks the same.
  `styles.css:6-8`

**Felt off**

- **Buttons stayed dark after a tap.** They now darken while pressed and go back.
  `styles.css:15-22`
- **The address couldn't be copied.** `styles.css:2`

**Left alone:** the Loaves slider does nothing yet, on a laptop or a phone, because its code
isn't in this project. I only removed the line that stopped people from scrolling there.

**Two-minute phone check,** on an iPhone in Safari, then Android in Chrome

1. Swipe the breads sideways, then drag up from the same spot. Both move.
2. Tap Add and lift. The color goes back.
3. Tap Email. The page doesn't jump, and the keyboard has an @ key.
4. Fill in Notes, then scroll down. Place order is there.
5. Hold the address. You can copy it.
6. Turn the phone sideways. Nothing is under the notch.

## Why it was done this way

- Zoom and field size went together. Either one alone leaves a fault.
- The cards kept their own width. A general carousel rule pasted over them would have
  changed it.
- The dead slider was reported and not built, because that is a feature and not a phone
  fault.
