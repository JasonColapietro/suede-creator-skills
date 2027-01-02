# Data that breaks a component, and what to do about it

Designs are drawn with "Jane Doe" and "12 members". Real accounts hold other things. Use
this page to fill the fixtures in the [state matrix](state-and-stress-matrix.md) with
values that a real person could have, and to name each break and its usual fix.

A value is fair if someone could plausibly have it, or if the form or database accepts it.
Two hundred letter A's prove nothing. If the code sets no limit, say so, because that is a
finding too. Use `example.com` and `.test` addresses, and never a real customer's data.

Put one problem in each row, and spread them over the first rows, where people look.

## Values to try

| Field | Values | What they find |
|---|---|---|
| Name | `Bartholomew Featherstonehaugh-Cholmondeley`, `Jo`, `Nguyễn Thị Ánh Tuyết`, `李雷`, `سارة عبد الله`, `O'Neill-Dupré`, `🌻 Sunny`, only an email | Wrapping, an empty column, clipped marks above letters, one-word names, direction, escaping, broken initials, no fallback |
| Email, link, ID | `accounts.payable@southeastern-distribution.example.com`, a link with a long query, a 36-character ID | Text with no place to break, pushing buttons off the row |
| File name | `Lease 2026 signed FINAL (2).pdf` beside `Lease 2026 signed FINAL (3).pdf` | Cutting the end hides the only difference |
| Label or badge | The longest status, all statuses at once, German or Finnish text, twelve tags | Fixed widths, badges on two lines, a wall of tags |
| Text someone typed | A line break, `<b>hi</b>`, `&amp;`, 2,000 characters, only spaces | Escaping, double height, a blank title |
| Number | 0, 1, 1,284, 12,845,900, -42.5, 100%, 140%, missing | "1 items", "NaN", bars past their end, columns too narrow |
| Date | Now, yesterday at 11:58 PM, in three days, 11 months ago, none | "0 seconds ago", wrong day by time zone, "-3 days ago", 1970 |
| List | 0, 1, one full page, one more than a page, 1,000 | No empty state, an empty second page, slow scrolling |
| Picture | None, a broken link, very wide, very tall, a dark logo on dark | Broken icon, stretched faces, a logo nobody can see |
| Person | The signed-in user in the list, someone with no access, someone deleted | Actions that make no sense on yourself |
| Place | 320 px wide, 2,560 px wide, a 280 px side panel, 200% zoom, right to left, touch only | Overflow, endless lines, clipped text, actions that only show on hover |

## What you see, and the usual fix

| What you see | Why | Usual fix |
|---|---|---|
| Round picture squashed into an oval | It is allowed to shrink | `flex-shrink: 0` |
| Text runs out of its box and won't shorten | A flex or grid child won't go below its content | `min-width: 0`, or `minmax(0, 1fr)` |
| Long address runs past the edge | Nowhere to break | `overflow-wrap: anywhere` on that text |
| Last button pushed off the row | The middle took all the space | `min-width: 0` on the middle, `flex-shrink: 0` on the button |
| Badge on two lines | It shrinks first | `white-space: nowrap; flex-shrink: 0`, then choose what gives way |
| Words cut in odd places | `word-break: break-all` | `overflow-wrap: anywhere` breaks only when it must |
| Tops of letters cut off | Tight lines with hidden overflow | More line height, or no clipping |
| Wrong or broken initials | Code takes the first byte of each word | Whole characters with `Intl.Segmenter`, first and last word, and an icon when there is no name |
| A dash or a gap where a fact is missing | The line is drawn anyway | Leave the line out, or say "No phone yet" if it can be added |
| Button text spills in another language | A fixed width | `min-width` and padding |
| Icon and arrow on the wrong side | Left and right are fixed | Logical properties, `dir="auto"` on typed text |
| `<b>` or `&amp;` shown as text | Escaped twice, or never decoded | Escape once, when it is shown. Never insert typed text as HTML |

## Shorten, wrap or show in full

Decide for each field:

- **Wrap** what identifies the thing: names, titles on its own page.
- **Cut the end** of extra information where the start says enough: a role, a preview. Give
  a way to read the rest that works by keyboard and touch.
- **Cut the middle** when the end tells things apart: files, IDs, emails at one company.
- **Limit to two lines** in cards that should be the same height.
- **Never cut** amounts, dates, quantities or anything people compare.

## Report

For each break: the field and the value, what a person sees, how bad it is (can't do the
task, looks wrong, or will break soon), the place to fix it, and the fix. List separately
the choices that belong to the user, such as wrap or shorten, with your pick. Name what
held up too, so nobody "fixes" it. Keep the fixture, because it is the test for next time.
