# Worked example: an afternoon on a clinic's booking screens

## What happened in the session

| Turn | The user | The agent had done |
|---|---|---|
| 3 | "write the dates out. nobody knows which one is the month" | `1/9/2027` on the confirmation |
| 6 | "more" | Map 180 px tall |
| 7 | "almost" | 240 px |
| 8 | "there" | 280 px |
| 11 | Edited `booking-list.css`: `gap: 24px` became `12px`, and said nothing | Roomy rows |
| 14 | "say Book, not Submit. and no 'successfully' anywhere, it's always successful" | "Submit", "Successfully booked" |
| 17 | "red header till we close the Oak Street branch" | White header |
| 20 | "the reminder went out twice" | A bug in the send job |
| 23 | "oh nice, the map above the list. leave it like that" | Map first, where most pages put the list first |

Turn 20 is a bug. Turn 17 ends with the closing. Turns 6 to 8 are one fact: 280 px.

## What the agent shows

I found 5 rules in this session. Which should I keep?

1. **Dates are written in words, "Sat Jan 9", never 1/9.** Every screen and email. Not the
   spreadsheet export. You said: "nobody knows which one is the month."
2. **Buttons name the act,** such as Book or Cancel, never Submit. You said: "say Book, not
   Submit."
3. **Messages say what happened and leave out "successfully".** You said: "it's always
   successful."
4. **Rows in the booking list sit 12px apart.** You changed 24 to 12 in `booking-list.css`.
   My guess is that a whole day then fits on one screen. Is that the reason?
5. **The map comes before the list, 280px tall.** (Weak: one page. Narrow version: only the
   branch page.) You said: "oh nice, the map above the list."

**Changes a rule you have:** number 4 would replace "roomy rows, 24px" from
November 14. Is 12px right now?
**One-time choices, not saved:** the red header.
**Also:** `AGENTS.md` doesn't mention `DESIGN.md`. Add one line so that agents read it?

## The answer

"1 2 3 yes. 4 yes that's why. 5 only the branch page. and add the line"

## What is saved in DESIGN.md

This repository is private, so the quotes can stay.

```markdown
## Words on screens and in emails
- **Dates are written in words, "Sat Jan 9", never 1/9.**
  Where: every screen and email. Not: the spreadsheet export.
  Reason: people can't tell which number is the month.
  From: Jan 2, 2027, "nobody knows which one is the month"
- **Buttons name the act, such as Book or Cancel, never Submit.**
  Where: every form.
  Reason: not given.
  Could be checked: a test that fails on the word "Submit" in a button.
  From: Jan 2, 2027, "say Book, not Submit"
- **Messages say what happened and leave out "successfully".**
  Where: every confirmation.
  Reason: the message already means that it worked.
  From: Jan 2, 2027, "it's always successful"

## Booking list
- **Rows sit 12px apart.** Replaces 24px from Nov 14, 2026.
  Where: the booking list.
  Reason: a whole day fits on one screen.
  From: Jan 2, 2027, changed by hand in `booking-list.css`

## Branch page
- **The map comes before the list, 280px tall.**
  Where: the branch page only.
  Reason: not given.
  From: Jan 2, 2027, "leave it like that"
```

## The test

Task for a fresh agent that read only `DESIGN.md`: "Build the screen for moving a booking to
another day." It wrote "Sat Jan 9" and "Booking moved", and the button said "Move booking".
It asked whether the day picker may use numbers, which the first rule doesn't say, so the
words "Not: a calendar grid" were proposed.

**Report:** I saved 5 rules in `DESIGN.md` and added one line to `AGENTS.md`. A fresh agent
followed the three that applied on a new screen. Nine places still show dates as numbers, and
two buttons still say Submit. Should I fix those?
