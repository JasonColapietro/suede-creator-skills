# Data that breaks a component, and what to do about it

A mock-up holds names that its designer made up. A real account holds the ones nobody
would. Use this page to fill the fixtures in the
[state matrix](state-and-stress-matrix.md) and to fix what falls over.

Use values that a support agent has seen: copied from an ID card, pasted from Word, typed
in a hurry. For the longest case, go by the length that the form or the table allows. If
there is no limit, that is the first bug to report. Keep them invented, with
`example.com` addresses.

Put the hardest values near the top of the list, one in each record, so you can tell which
one did the damage.

## Values to try, by kind of trouble

| Trouble | Try |
|---|---|
| Too long | `Philippa Arbuthnot-Cavendish-Rhys`, `reception.desk@lakeside-veterinary-partners.example.com`, 48,210,066, every badge at once |
| Too short | `Bo`, 0, 1, a title made of spaces |
| Another script | `Trần Quốc Đạt`, `田中`, `יעל בן-דוד`, then the whole page right to left |
| Pasted in | `D'Angelo`, `⭐ Lou`, a line break, `<i>hi</i>`, `&lt;` |
| Past the edge | -17.25, 118%, February 29, a minute from now, last night at 12:04 AM, one full page of rows and then one extra |
| Missing | No name, no photo, no date, a person whose account is gone |
| Nearly the same | `Lease 2026 signed FINAL (2).pdf` above `Lease 2026 signed FINAL (3).pdf` |
| Odd pictures | A broken link, a tall thin photo, a white logo on a white card |
| Odd places | 344 px wide, a 300 px side panel, 3,440 px wide, 200% zoom, no mouse |
| Odd readers | The signed-in person in their own list, someone who may look and not edit |

## Four defaults cause most breaks

**Things in a row give way in the wrong order.** Pictures, icons, badges and buttons need
`flex-shrink: 0`. The text between them needs `min-width: 0`, or `minmax(0, 1fr)` in a grid.
Set both sides, or the problem moves next door. This is the one behind squashed avatars,
badges on two lines and a last button that leaves the card.

**A line breaks only at a space.** Give emails, links and IDs `overflow-wrap: anywhere`. Take
out `word-break: break-all`, which also cuts ordinary words.

**The box was sized for one language.** Use padding and a minimum width on buttons, start and
end in place of left and right, `dir="auto"` on text that people typed, and enough line
height for the marks above letters.

**The code guessed.** Take initials with `Intl.Segmenter`, and use an icon when there is no
name. Leave out the line for a missing fact. Escape typed text one time, when it is shown,
and never insert it as HTML.

## What to do when it doesn't fit

Ask two questions of each field.

1. **Where is the difference?** If two rows could look alike once shortened, shorten
   somewhere else. A serial number keeps its end, and a street keeps its start.
2. **What is the reader doing?** Someone choosing from a list can live with one line.
   Someone checking an order can't.

Money and times get the width they need, even if a name gives way. Wherever something is
cut, people with a keyboard or a touchscreen need a way to the whole text, not only a
tooltip.

## Report

Send two lists. **Fix now:** someone is stuck or misinformed. **Tidy:** they would only
frown. Each entry has the value, what shows, the file and line, and the change. Then ask the
one or two questions that only the owner can answer. Add the fixture to the tests, so the
same value is tried next time.
