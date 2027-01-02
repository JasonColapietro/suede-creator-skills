# Several things moving at once

One effect is a choice of tool and time. Several at once are a question of order. Most
groups get better when fewer parts move and the rest move together.

## Give each part a job

| Job | How many | What it does |
|---|---|---|
| **Lead** | One | The thing to notice. Moves first and furthest |
| **Follow** | A few | Supports it. Shorter, smaller, slightly later |
| **Fade** | Any | Small extras. They fade in place |
| **Still** | Everything else | Doesn't move, including what sits inside a moving box |

If two parts both want to lead, the screen has a question to settle first. Motion can't
settle it.

## Choose the order

- **Together** is the default. Use it when the parts belong to one object or one moment:
  the panel and what is in it, the gap closing as an item leaves.
- **Overlapping** when order helps reading: title, then text, then buttons. The next
  starts while the last one is moving.
- **One after another** only when both at once would look broken, or when one causes the
  other: the box draws, then the tick.

## Numbers to start from

- 30 to 60 ms between items in a working screen, and about 300 ms for the whole group.
  After the fifth item, the rest arrive with it.
- 80 to 140 ms between items on a landing page that is seen once.
- Uneven gaps look natural. Let them shrink as the group goes on, and let the lead travel
  twice as far as the rest.
- No stagger in menus, command bars, tabs or lists that are opened all day.
- Everything can be clicked as soon as it can be seen.

```css
.intro > * {
  animation: arrive 420ms cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
  animation-delay: var(--wait, 0ms);
}
.intro > :nth-child(2) { --wait: 90ms; }
.intro > :nth-child(3) { --wait: 160ms; }
.intro > :nth-child(n + 4) { --wait: 210ms; }
@keyframes arrive {
  from { opacity: 0; transform: translateY(8px); }
}
@media (prefers-reduced-motion: reduce) {
  .intro > * { animation: none; }
}
```

`backwards` holds the first frame during the wait and leaves nothing behind afterward.

## When something leaves

- Take it out of the flow the moment it goes, so its neighbors close the gap while it
  fades. Otherwise everybody waits. In Motion, that is `AnimatePresence` with
  `mode="popLayout"`.
- Everything that closes goes at once. Nobody wants a staggered goodbye.
- Next and Back go opposite ways. The view that leaves must use the new direction, not the
  one it came in with.
- One component, one family of times. If its height takes 200 ms, its content doesn't
  take 500.

## Small accents

Tie an accent to the moment it belongs to: the ring spreads when the tick lands, not when
the button was pressed. If someone repeats the action, skip the build-up. An attention
loop waits a few seconds, runs rarely, and stops when the person starts.

## Check it

- Start it, then interrupt it halfway, twice. The old run stops before the new one starts.
- Record it and step through. A wave and a queue feel the same in the code.
- Imagine the fiftieth time today. If you would skip it, take it out.
- With reduced motion on, the group appears together, with no waits.
