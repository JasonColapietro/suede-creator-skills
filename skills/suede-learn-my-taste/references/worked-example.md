# Worked example: an afternoon on a studio booking page

## What happened in the session

| Turn | The user | The agent had done |
|---|---|---|
| 4 | "the cards look like they're floating. lose the shadow, the photos do enough" | `box-shadow: 0 8px 24px` on session cards |
| 7 | "smaller" | Page title at 56 px |
| 8 | "still too big" | 48 px |
| 9 | "there" | 36 px |
| 12 | Edited `menu.css`: `300ms` became `120ms`, and said nothing | Menu transition at 300 ms |
| 15 | "no icons in the buttons please, they're just noise" | A calendar icon in "Book" |
| 18 | "make the banner orange for the sale" | Banner in the brand blue |
| 21 | "the total is wrong, tax is 7%" | Calculated 6.5% |
| 24 | "yes!! keep the price on the left" | Price left of the name, where most pages put it on the right |

Turn 21 is a bug. Turn 18 is for one sale. Turns 7 to 9 are one fact: 36 px.

## What the agent shows

I found 5 rules in this session. Which should I keep?

1. **Cards that sit on the page have a 1px `--line` border and no shadow.** Cards, rows and
   panels, not menus or dialogs. You said: "lose the shadow, the photos do enough."
2. **Buttons have words and no icons.** You said: "they're just noise." Does this include
   the icon-only close button? I'd leave that one.
3. **Menus open and close in 120ms.** You changed 300 to 120 in `menu.css`. My guess is
   that it's opened many times an hour. Is that the reason?
4. **The price comes first in a row, on the left.** You said: "yes!! keep the price on the
   left."
5. **Page titles are 36px on a computer.** You stopped me there on the third try. It came
   up on one page, so I can save it for booking pages only.

**Changes a rule you have:** number 3 replaces "transitions are 200ms" from November 14.
**One-time choices, not saved:** the orange sale banner.
**Also:** `AGENTS.md` doesn't mention `DESIGN.md`. Add one line so that agents read it?

## The answer

"1, 2 but keep the close icon, 3 yes that's why, 4. skip 5. and yes add the line"

## What is saved in DESIGN.md

This repository is private, so the quotes can stay.

```markdown
## Surfaces
- **Cards that sit on the page have a 1px `--line` border and no shadow.**
  Why: the photos carry the page, and shadows compete with them.
  Applies to: cards, list rows, panels. Not to: menus and dialogs, which float.
  From: Jan 2, 2027, "lose the shadow, the photos do enough"

## Buttons
- **Buttons have words and no icons.**
  Why: the icons repeat the word.
  Applies to: every button. Not to: the close button in dialogs and menus, which is an icon with a label for
  screen readers.
  From: Jan 2, 2027, "they're just noise"

## Motion
- **Menus open and close in 120ms.** Replaces 200ms from Nov 14, 2026.
  Why: they are opened many times an hour.
  Applies to: menus.
  Could be checked: a token `--menu-time` and a lint rule against other values.
  From: Jan 2, 2027, changed by hand in `menu.css`

## Lists
- **The price comes first in a row, on the left.**
  Why: not given.
  Applies to: lists with a price.
  From: Jan 2, 2027, "keep the price on the left"
```

## The test

Task for a fresh agent that read only `DESIGN.md`: "Build a row for a gift card, with a
button and a menu." It put the price on the left, used the border, left icons out of the
button and used 120ms. It also added a shadow to the menu, which the first rule allows.

**Report:** I saved 4 rules in `DESIGN.md`. A fresh agent followed all four on a new
screen. Six existing cards still have shadows and two buttons still have icons. Should I
fix those?
