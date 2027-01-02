# Small details that make a screen feel finished

For an authorized build or polish pass, after structure, words and states are right. In a
review these are suggestions, and only some are faults. The project's own rules win over
every value here.

## Text

- **Line length.** About 45 to 75 characters for reading text. `max-width: 65ch` is a fair
  start. It depends on the font.
- **Headings.** Large type often needs tighter lines (1.05 to 1.2) and slightly tighter
  letters (-0.01 to -0.03em). Set it size by size, until the letters look evenly packed, and leave
  reading text as the font was drawn.
- **Capitals.** Short labels in capitals read better with a little more letter spacing,
  such as 0.04em.
- **Line breaks.** `text-wrap: balance` stops one lonely word on the last line of a heading.
- **Cut text.** Let CSS add the dots with `text-overflow: ellipsis`, so the cut follows the
  box, and give a way to read the rest.
- **Underlines mean links.** Show importance with weight or color. Keep italics for titles
  and quotes.
- **Fallback font.** Choose one with a similar width and height, so that text doesn't jump
  when the real font arrives.

## Numbers, names and time

- Columns and changing numbers: `font-variant-numeric: tabular-nums`, and align right.
- Large numbers, money and percentages: `Intl.NumberFormat` with the person's locale.
- Counts: `Intl.PluralRules`, so nobody reads "1 reviews".
- Time: relative words while they help ("4 minutes ago"), then the weekday, then the date. Put
  the full date in a `<time>` element.
- Initials: take whole characters with `Intl.Segmenter`, from the first and last word.

## Press and pointer

- Every control has a visible pressed state and a visible focus state.
- Small icons get a larger touch area, 44 by 44 pixels where there is room.
- Hover styles run only where hovering is real: `@media (hover: hover) and (pointer: fine)`.
- Put the hover on a still parent and move the child, or it flickers at the edge.
- Labels are clickable, and the gap between a checkbox and its label is too.

## Edges, depth and color

- **Corners inside corners.** The inner radius is about the outer radius minus the gap.
- **Avatars and icons** get `flex-shrink: 0`, or a long name squashes them.
- **Pictures on a similar background** get a hairline inner outline in see-through black or
  white, so their edge shows.
- **Shadows.** Two soft ones usually look more natural than one dark one. Check dark mode,
  where a lighter surface shows height better than a shadow.
- **Fades.** If a fade shows a line where it starts, give it more than two stops, or use a
  mask.
- **See-through bars.** Use them only when content scrolls beneath. Check contrast over the
  worst background. One see-through layer at a time, because two together turn to fog. Give a
  solid version for `prefers-reduced-transparency` and `prefers-contrast: more`.

## Finding the way

Cover the page title. Would someone who came from a link in an email know where they are, and
which way is back? Then read the menu aloud. A word that could hold anything, such as "Tools",
needs splitting or renaming. When something can be restored, act at once and offer Undo. Ask
first only when it can't.

## Motion

Timings and the faults that are easy to miss are in `suede-animation-tools`, in its
motion defaults. Without that skill, keep the local motion and check that closed things
can't be reached by keyboard.
