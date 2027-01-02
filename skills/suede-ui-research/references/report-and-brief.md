# The one-page answer, and the brief

## The one-page answer

```markdown
**Build this:** [two to four sentences: what it does, in what order, with the words that
matter]
[Up to five short lines for sizes, order and exact wording, if a builder needs them]

| What we found | Who | How we know | So we |
|---|---|---|---|

**Needs from you:** [information the design depends on, and what to do without it]
**Leave out:** [what looks good there and doesn't fit here, with the reason]
**Still open:** [the one thing that only a trial settles, and how to try it]
**Couldn't check:** [what you didn't see, and why]
```

Put the link on the name in the "Who" column. Six rows at most. Merge rows that lead to the same decision. A finding that changes
nothing stays in your notes.

## Filled in

The products and numbers below are made up to show the form. Don't reuse them as facts.

Question: what should the job search in a repair shop's app show before anyone types?
It is opened at the counter, about 30 times a day, mostly for jobs from this week.

**Build this:** Open the search on the slash key and from the bar at the top. Before
typing, show the eight jobs touched last, newest first, with the customer's name, the
bike and the status. Typing filters by name, phone or job number at once. Enter opens the
first result. It appears with no animation.

| What we found | Who | How we know | So we |
|---|---|---|---|
| Recent items show before typing | 4 of 5 | Seen | Do it. Most visits are for this week's jobs |
| Opens with no movement | The two used all day | Measured, 0 ms | Do it. It is opened 30 times a day |
| A tip row teaches one shortcut | 1 of 5 | Seen | Skip. The staff are trained once |
| Arrow keys move, focus stays in the field | 5 of 5, and the [ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) | Seen, read | Do it |
| "No results" offers to create the item | 2 of 5 | Seen | Do it: "New job for 'Alvarez'" |

**Needs from you:** each job's last-touched time. Without it, show the newest jobs.
**Leave out:** grouping by type. The references mix people, files and settings. Ours has
jobs only.
**Still open:** whether eight recent jobs are enough. Try it at the counter for a day and
count how often people still type.
**Couldn't check:** the phone version of two products, which need an account.

## The brief for whoever builds it

Write it for someone skilled who wasn't here. Give them what they can't find out alone,
and leave the how to them.

```markdown
# [What to build, as an outcome]

[Who it is for, how often, and why now. Three sentences.]

## Start here
[The files, parts and tokens in the project that matter, with paths.]

## Decided
[Each decision, its exact value, and the reason.]

## What we saw
[The findings behind those decisions, each with a link and how it was checked.]

## Yours to decide
[What is open, and what a good answer would feel like to the person using it.]

## Done when
[Two to five things someone can check on the screen.]
```

Full paths and links, no "as discussed", under 500 words. Leave out an empty section.
Put it in the format the user asked for. Hand it to the user; don't send it or start the
next agent unless they ask.
