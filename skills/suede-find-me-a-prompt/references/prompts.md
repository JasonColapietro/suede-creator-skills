# Nineteen prompts, and when each one fits

All written by Suede. Words in [brackets] are blanks: fill them in from the project.

Each entry gives the sign that it fits, the sign that it doesn't, what it does, and the
Suede skill to suggest first if it is installed.

## Contents

- People could lose something: [1](#1-what-cant-be-undone), [2](#2-who-can-see-this), [3](#3-quiet-failures), [4](#4-money-and-dates), [5](#5-does-it-come-back)
- People get stuck: [6](#6-first-visit), [7](#7-the-screens-nobody-drew), [8](#8-no-mouse), [9](#9-in-the-hand), [10](#10-two-names-for-one-thing), [11](#11-pretend-data-hunt)
- People wait: [12](#12-the-longest-wait), [13](#13-what-the-first-page-carries)
- The team slows down: [14](#14-the-test-that-was-missing), [15](#15-one-home-for-each-fact), [16](#16-what-nobody-uses), [17](#17-a-readme-that-works), [18](#18-my-own-change), [19](#19-pass-it-on)

## 1. What can't be undone

**Fits:** delete, remove, cancel, send or reset actions with no confirmation and no undo.
**Doesn't:** every one of them already has an undo.
**Does:** reports first. Changes files after a yes. **Skill:** none.

```text
List every action in this app that a person can't take back: deleting, sending, publishing, cancelling, overwriting. For each one, tell me what happens if they press it by mistake, and whether anyone could restore it. Then propose the lightest protection that fits: an undo, a clearer label, or a confirmation that names what will be lost. Prefer undo. Show me the list before you change anything.
```

## 2. Who can see this

**Fits:** server routes or queries that take an ID from the request and don't check whose it is.
**Doesn't:** there are no accounts.
**Does:** reports only. **Skill:** `suede-v2-simplifier` for an AI-built app, `suede-code` for one change.

```text
Go through every route and query that returns or changes someone's data. For each one, answer from the code: who is allowed to call it, where that is checked, whether someone could simply claim to be another person, and what happens if I change the ID in the request to someone else's. Put the ones with no check first. Use made-up accounts on a local copy if you want to prove one. Report only, change nothing, and don't print any real customer data.
```

## 3. Quiet failures

**Fits:** empty `catch` blocks, errors that are only logged, promises nobody waits for.
**Doesn't:** errors already reach the person and the team.
**Does:** changes files. **Skill:** none.

```text
Find every place where something can fail and nobody finds out: empty catch blocks, errors that only go to the console, results that are never checked, background work nobody waits for. Start with saving, paying, signing in and sending. For each one, decide what the person should see, what we should record, and whether trying again is safe. Fix those, and add one test that makes the most important one fail on purpose.
```

## 4. Money and dates

**Fits:** amounts rounded in more than one place, decimals added up without rounding, quantities with no check for zero, negative or text, dates built from strings or without a time zone.
**Doesn't:** no amounts and no bookings.
**Does:** reports with proof, then fixes after a yes. **Skill:** none.

```text
Check how this project handles money and dates. For money: how amounts are stored, where they are rounded, whether the total always equals its parts, and what a zero, a negative or a word in the quantity box does. For dates: which time zone each one is in, and what happens at midnight, at the end of a month and when the clocks change. Write small tests with awkward values for each and run them. Show me the ones that fail, with what a customer would have seen, before you fix anything.
```

## 5. Does it come back

**Fits:** data kept in memory or in the browser that people expect to keep, files written and never read back, IDs made by counting.
**Doesn't:** a real database holds everything, and two people can't change one thing at once.
**Does:** reports with proof, then fixes after a yes. Needs a local copy it can run. **Skill:** none.

```text
Find out whether this app keeps what people give it. On a local copy with made-up data: save something, restart, and look for it. Delete one thing, add another, and check that nothing was replaced. Save the same thing from two windows at once. Cut the connection halfway through a save. Tell me what was lost, doubled or overwritten each time, and where in the code it happens. Show me before you fix anything.
```

## 6. First visit

**Fits:** a sign-up or first screen with several steps, one that changed since the last release, or a readme that promises a result in minutes.
**Doesn't:** it is a library with no screens.
**Does:** reports only. Needs a browser or a running copy. **Skill:** `suede-onboarding`.

```text
Use this product as someone who has never seen it and is in a hurry. Start at [first page] and try to get to [first useful result]. Write down every moment you had to stop and think, every word you didn't know, and every step that didn't get you closer. Tell me how many steps and fields it took. Then give me the three changes that would save the most people, smallest first. Use test details only, and don't buy or send anything.
```

## 7. The screens nobody drew

**Fits:** lists and pages that fetch data with no empty, loading or error branch.
**Doesn't:** all three exist for the main screens.
**Does:** changes files. **Skill:** `suede-component-lab`.

```text
For each main screen, show me what a person sees when there is nothing yet, while it loads, when it fails, when there is one item, and when there are a thousand. Make those states happen with local test data. List the ones that are blank, broken or misleading. Then build the missing ones with the components we already have, so that each one says what happened and what to do next.
```

## 8. No mouse

**Fits:** click handlers on plain `div` or `span` elements, `outline: none` with nothing in its place, home-made menus.
**Doesn't:** a tested component library handles all of it.
**Does:** changes files. Needs a browser. Without one it can fix the code and leave you the keyboard run. **Skill:** `suede-design`.

```text
Put the mouse away and complete [main task] with the keyboard. Then do it again with the page zoomed to 200%. Note each place where you couldn't tell where you were, couldn't reach something, or couldn't get out. Fix the causes with real buttons, links, labels and dialogs, and leave a visible focus outline everywhere. Finish by doing the whole task once more without the mouse, and tell me what you still couldn't check.
```

## 9. In the hand

**Fits:** a page with no viewport tag, `100vh`, hover-only controls, field text under 16 px, `user-scalable=no`.
**Doesn't:** it is an internal tool used only at a desk.
**Does:** changes files. Finishing needs a real phone. **Skill:** `suede-phone-fixes`.

```text
Make [screen] work properly on a phone. Look for what a laptop hides: hover styles that stick, fields that zoom the page, a button behind the keyboard or the browser bar, targets that are too small, and swipes that scroll the wrong thing. Fix each at its cause and keep pinch zoom. Then give me a two-minute list of things to try on my own phone, because you can't feel those from here.
```

## 10. Two names for one thing

**Fits:** the same object or action has different names on buttons, messages, emails or help pages.
**Doesn't:** the words already match.
**Does:** reports, then changes words after a yes. **Skill:** `suede-copy`.

```text
Collect the words this product uses for its main things and actions, from buttons, headings, messages, emails and help pages. Show me where one thing has two names, or one name means two things. Recommend one word for each, the one customers would say. Once I agree, change the words people see and leave names in the code and the database alone.
```

## 11. Pretend data hunt

**Fits:** "lorem", "example.com", "John Doe", "TODO" or round made-up numbers in screens that are live.
**Doesn't:** they are only in tests and demos.
**Does:** reports only. **Skill:** none.

```text
Find everything a visitor can see that isn't real: placeholder text, sample names, stock reviews, made-up numbers, links that go nowhere, buttons that do nothing. Leave tests and clearly marked demos out. For each, give me the place, what it claims, and what true thing could stand there. Don't invent replacements. Mark the ones that could mislead a customer, and put those first.
```

## 12. The longest wait

**Fits:** a slow step someone has complained about, or requests that run one after another.
**Doesn't:** nobody waits for anything noticeable.
**Does:** measures, then changes files. **Skill:** none.

```text
Find the longest wait in [main task]. Measure it five times and show me where the time goes, step by step. Don't change anything until you can point to the step that takes the most. Then make the smallest change that shortens it, measure five times again, and show me both sets of numbers. If the wait can't be made shorter, make it honest: show what is happening and let people carry on.
```

## 13. What the first page carries

**Fits:** charts, editors, maps or whole icon sets loaded on the first page, or very large images.
**Doesn't:** the first page is already small.
**Does:** changes files. Needs to build the project. **Skill:** `suede-seo-audit` for search speed scores.

```text
Build the production version and list everything the first page makes people download, largest first, with sizes. For each of the top five, tell me whether the first screen needs it. Move, shrink or delay the ones it doesn't. Build again, show me both lists, and click through the page to make sure that nothing went missing.
```

## 14. The test that was missing

**Fits:** recent commits that change code to fix a bug and add no test. Open two of them. If the message says "fix" and no code changed, tell the user that instead.
**Doesn't:** fixes already come with tests.
**Does:** adds tests only. **Skill:** `suede-ci-gate` to run them on every change.

```text
Look at the last [20] bug fixes. For each, write the smallest test that would have caught it before a customer did. Check that it fails on the old code and passes on the new. Group them by cause, and if one cause keeps coming back, tell me what would stop it for good. Add the tests and leave the product code alone.
```

## 15. One home for each fact

**Fits:** a price, phone number, address, limit or product name typed in several files.
**Doesn't:** it already lives in one place.
**Does:** changes files. **Skill:** `suede-parity-contract`.

```text
Find the facts this project repeats: prices, limits, names, phone numbers, addresses, links, dates. Show me each one with every place it appears, and mark the copies that disagree. Ask me which value is right where they differ. Then give each fact one home, point the copies at it, and add a check that fails when someone types it again.
```

## 16. What nobody uses

**Fits:** files nothing imports, packages nothing calls, flags that have been on for months.
**Doesn't:** the unused parts belong to work in progress.
**Does:** removes after a yes. **Skill:** `suede-v2-simplifier`.

```text
Find what this project carries and doesn't use: files nothing imports, packages nothing calls, flags that are always on, code left as a comment, styles that match nothing. Prove each one, and check for names built at run time, scripts and settings files before you call it unused. Show me the list with your certainty. Remove the certain ones in small separate commits, and run the tests after each.
```

## 17. A readme that works

**Fits:** setup steps that name missing files or scripts, or a readme much older than the code.
**Doesn't:** you followed it and it worked.
**Does:** changes the readme. Needs a clean copy and an install. **Skill:** `suede-copy`.

```text
Follow this project's readme word for word in a clean copy, as someone on their first day. Write down each step that fails, each thing it assumes, and each thing it still describes that is gone. Then rewrite it so that the next person gets to [a running copy] without asking anyone. Keep it short, test every command you leave in, and never put a real key or password in it.
```

## 18. My own change

**Fits:** uncommitted work, or a branch about to be shared.
**Doesn't:** there is no change to look at.
**Does:** reports only. **Skill:** `suede-code`.

```text
Read my unsaved changes as if someone else wrote them and you have to support them next year. Tell me what they do in two sentences. Then list what could break and for whom, what I seem to have left in by accident, what is longer than it needs to be, and the one question a reviewer will ask. Put the thing that worries you most first. Don't change anything.
```

## 19. Pass it on

**Fits:** work that stops here and continues with another person, agent or day.
**Doesn't:** the work is finished.
**Does:** writes one note. **Skill:** `suede-workflow-skills`.

```text
Write the note I would want if I picked this up cold next week. Say what we are trying to get done, what works now and how you know, what was tried and dropped, what is half done and where, and the very next step. Link the files. Leave out the story. One page, and mark anything you are not sure about.
```
