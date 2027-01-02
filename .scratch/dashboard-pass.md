# Dashboard pass

Use this with the ten rules when the screen is a dashboard, admin panel, report
or other page full of numbers. The ten rules cut decoration. This pass makes the
numbers easy to read and compare without changing what the dashboard does.

It is a cleanup: same product, brand, data and features. A new look, a new
layout idea or matching another product is a restyle and belongs to
suede-design.

**Two limits hold throughout.**

- Nothing functional goes without the user's yes: no route, menu item, filter,
  sort, page control, export, action, permission or metric. List it as a
  suggested cut and leave it working.
- No number changes and none is added. Display formatting may change. Values,
  calculations, date ranges and sort results may not.

## 1. Before any edit

**See the real screen.** Render it, or ask for a screenshot or recording.
Without one you will tidy a dashboard you imagined. In a recording, ignore
cursors, editor outlines and half-finished animation frames. If code is all you
have, go on from the code and say the layout is unseen.

**Name its job.** In one or two sentences: who opens it, what they decide from
it and what they do next. Then trace each number to its source, the calculation
behind it and the filters that change it. That decides what comes first on the
page. If it isn't clear, state your assumption.

**Write the keep-list.** Record it before the first edit and save it outside the
product's files.

| Keep | Record |
|---|---|
| Places | Routes, menu items, tabs and links, and who may see each |
| Controls | Filters with their options and defaults, search, sorts, paging, date ranges, exports, row and bulk actions |
| Numbers | Every metric, total and chart value with default filters, then again with one filter changed |
| States | Loading, empty, no matches, error, no permission |
| Memory | Filters kept in the address, saved views and preferences |

## 2. Count the inconsistencies

Measure them. This snippet runs in the browser console and changes nothing:

```js
(() => {
  const root = document.querySelector('main') || document.body, n = {};
  const add = (k, v) => { (n[k] ??= {})[v] = (n[k][v] || 0) + 1; };
  for (const el of root.querySelectorAll('*')) {
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!r.width || !r.height || s.visibility === 'hidden' || el.closest('svg *')) continue;
    if (el.matches('svg, img')) { add('icon and image size', `${Math.round(r.width)}x${Math.round(r.height)}`); continue; }
    if ([...el.childNodes].some(c => c.nodeType === 3 && c.data.trim())) add('text size / weight', `${s.fontSize} / ${s.fontWeight}`);
    if (parseFloat(s.paddingTop) + parseFloat(s.paddingLeft)) add('padding', s.padding);
    if (s.borderTopLeftRadius !== '0px') add('radius', s.borderTopLeftRadius);
    if (s.boxShadow !== 'none') add('shadow', s.boxShadow);
    if (parseFloat(s.borderTopWidth) && s.borderTopStyle !== 'none') add('border', `${s.borderTopWidth} ${s.borderTopColor}`);
    if (el.matches('h1, h2, h3, section, table, form, canvas')) add('left edge', Math.round(r.left));
  }
  for (const k in n) console.log(k, Object.entries(n[k]).sort((a, b) => b[1] - a[1]));
})();
```

- Cut each list to the few values the project's tokens already define. With no
  tokens, keep the value used most.
- Fix the shared component or token that causes the difference, not each place
  it shows.
- Open the other screens that use that component. They must still look right. If
  the shared fix would visibly change a screen the user didn't ask about, scope
  it to this one and say so.
- A difference with a reason stays, such as a tight table beside a roomier form.

## 3. Line things up

- The page heading, filters, cards, charts and tables share one left edge and one
  right edge. Inside a card, the title, value and chart controls share the inner
  one.
- The content sets the number of columns. Let cards wrap at a sensible minimum
  width; don't force three or four. No card should be left alone in a row or
  stretched to fill one.
- Cards in a row are the same height, with their values on one line.
- No spacing rules in the project? Use suede-design-guides.

## 4. Menu and header

- Group destinations by what people come to do. Keep every one, and keep who can
  see it.
- Show clearly where the user is, in more than color, with `aria-current="page"`.
- One main action per screen looks like the main action. The rest are quieter,
  still visible and still in reach.
- A filter sits beside what it changes: page-wide filters under the heading, a
  chart's own controls in that chart's header.
- Two controls that do the same thing can become one, after you check that they
  really have the same scope. A date range for the page and one for a single
  table are two filters.
- Make a side panel collapsible only when it takes room from the main task, and
  keep a labeled way to bring it back.

## 5. Metric cards

- Each card has a clear label and one prominent value with its unit. Nothing
  else is required.
- Add a comparison, target or period only when the data already has it, and say
  what it compares with. "+12%" alone is a question; "+12% vs last month" is an
  answer. A period shared by every card is stated once, by the date control.
- Related cards use the same order, sizes and number format.
- Good and bad are not the same as up and down. Rising refunds are bad news.
  Color the meaning, and leave it neutral when you don't know.
- Remove the sentence that restates the label, the decorative icon tile, the
  sparkline nobody can read and the small cards inside a card.

## 6. Charts

Start from the question, then check that the data can answer it.

| Question | Use |
|---|---|
| How did it change over time? | A line, or bars for a few periods |
| Which is biggest? | Horizontal bars, sorted by value |
| How is the total made up? | One stacked bar, or a pie with about five parts at most |
| What are the exact values? | A table |
| What is the one number? | The number, without a chart |

- The title, axis, unit, legend, date range and tooltip all describe the metric
  that is selected. When the metric switches, all of them switch.
- Bars start at zero. A line may start higher if its axis is labeled.
- Missing data is a gap, not a zero and not a line drawn across. Mark a period
  that isn't finished yet.
- A series keeps its color in every chart and can be told apart without color.
  With four or fewer, label the lines directly.
- A chart too small for readable labels becomes a number or a table.
- Remove 3D, gradient fills, heavy gridlines and a value on every point.
- Changing the chart type is fine when the data and the question stay the same.
  Say that you did it.
- Never invent, smooth or extend points to fill space.

## 7. Tables

- Right-align numbers, and their headers with them. Use the same unit and
  decimals down a column, with `tabular-nums`. Align text left. Use one date
  format.
- Format where the value is shown. Sorting, totals and exports keep using the raw
  value: text sorts "$1,200" before "$90".
- Don't round away a difference people act on.
- The column that names the row is the strongest. IDs and other details are
  quieter, not gone.
- Write the status in words, and save badges for exceptions (rule 6).
- Zero, missing and not applicable look different: "0", "–" and "Not set", for
  example.
- Row actions share one column. Keep a destructive one apart from the one people
  use most.
- On a phone, either stack each row with its labels or let the table scroll
  inside its own box with the naming column pinned. Never drop a column silently.

## 8. Icons and color

- One existing icon library, one size and one line weight for each role. An icon
  next to a word that already says it can go. An icon that stands alone needs an
  accessible name.
- Color is for state, change and the selected series. If every card has its own
  accent, none of them means anything.
- Each section has one thing that stands out.

## 9. Put hard content in it

Use test data outside the product's files, then take it out. Try the longest
real label, 1,234,567.89, a negative, a zero, a missing value, one row, no rows
and a full page of rows. Look at desktop, tablet and phone widths and at 200%
zoom. The page never scrolls sideways, and no control is cut off. For a full set
of component states, use suede-component-lab.

## 10. Prove nothing was lost

1. Go through the keep-list on the finished screen. Every place, control and
   state is still there.
2. Compare every number with the one recorded, with default filters and with the
   same filter changed.
3. Use each filter, sort, page control, link and export. Check the no-matches
   message too.
4. Check the other screens that share what you changed.
5. Take the before and after pictures at the same width, in the same state, with
   the same data.

In the report, give the result of the number check, the suggested cuts and
anything you could not see or run.

## Looks wrong, may be right

Ask, or leave it, when you find one of these:

- **Two totals that disagree.** One may be before refunds or cover other dates.
  Label them if the code shows why; never "correct" one.
- **A dense table.** People who work in it all day may need it that way.
- **A red arrow pointing up,** on costs, refunds or wait time.
- **Negatives in parentheses** or unusual decimals, which finance teams use on
  purpose.
- **A colored strip that is the key** to a calendar or a chart series.
- **A metric you wouldn't keep.** Someone may report on it every month.
