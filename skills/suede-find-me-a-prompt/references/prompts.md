# Nineteen prompts, and when each one fits

All written by Suede. Words in [brackets] are blanks: fill them in from the project.

Each entry says what to look for, when to skip it, what to expect from a run, and the Suede
skill that does the same job, if there is one.

## Contents

- People could lose something: [1](#1-what-cant-be-undone), [2](#2-who-can-see-this), [3](#3-quiet-failures), [4](#4-money-and-dates), [5](#5-does-it-come-back)
- People get stuck: [6](#6-first-visit), [7](#7-the-screens-nobody-drew), [8](#8-no-mouse), [9](#9-in-the-hand), [10](#10-two-names-for-one-thing), [11](#11-pretend-data-hunt)
- People wait: [12](#12-the-longest-wait), [13](#13-what-the-first-page-carries)
- The team slows down: [14](#14-the-test-that-was-missing), [15](#15-one-home-for-each-fact), [16](#16-what-nobody-uses), [17](#17-a-readme-that-works), [18](#18-my-own-change), [19](#19-pass-it-on)

## 1. What can't be undone

**Look for:** delete, remove, cancel, send or reset actions with no confirmation and no undo.
**Skip if:** every one of them already has an undo.
**Expect:** reports first. Changes files after a yes. **Skill:** none.

```text
List every action in this app that a person can't take back: deleting, sending, publishing, cancelling, overwriting. For each one, tell me what happens if they press it by mistake, and whether anyone could restore it. Then propose the lightest protection that fits: an undo, a clearer label, or a confirmation that names what will be lost. Prefer undo. Show me the list before you change anything.
```

## 2. Who can see this

**Look for:** server routes or queries that take an ID from the request and don't check whose it is.
**Skip if:** there are no accounts.
**Expect:** reports only. **Skill:** `suede-v2-simplifier` for an AI-built app, `suede-code` for one change.

```text
Go through every route and query that returns or changes someone's data. For each one, answer from the code: who is allowed to call it, where that is checked, whether someone could simply claim to be another person, and what happens if I change the ID in the request to someone else's. Put the ones with no check first. Use made-up accounts on a local copy if you want to prove one. Report only, change nothing, and don't print any real customer data.
```

## 3. Quiet failures

**Look for:** empty `catch` blocks, errors that are only logged, promises nobody waits for.
**Skip if:** errors already reach the person and the team.
**Expect:** changes files. **Skill:** none.

```text
Find every place where something can fail and nobody finds out: empty catch blocks, errors that only go to the console, results that are never checked, background work nobody waits for. Start with saving, paying, signing in and sending. For each one, decide what the person should see, what we should record, and whether trying again is safe. Fix those, and add one test that makes the most important one fail on purpose.
```

## 4. Money and dates

**Look for:** amounts rounded in more than one place, decimals added up without rounding, quantities with no check for zero, negative or text, dates built from strings or without a time zone.
**Skip if:** no amounts and no bookings.
**Expect:** reports with proof, then fixes after a yes. **Skill:** none.

```text
Check how this project handles money and dates. For money: how amounts are stored, where they are rounded, whether the total always equals its parts, and what a zero, a negative or a word in the quantity box does. For dates: which time zone each one is in, and what happens at midnight, at the end of a month and when the clocks change. Write small tests with awkward values for each and run them. Show me the ones that fail, with what a customer would have seen, before you fix anything.
```

## 5. Does it come back

**Look for:** data kept in memory or in the browser that people expect to keep, files written and never read back, IDs made by counting.
**Skip if:** a real database holds everything, and two people can't change one thing at once.
**Expect:** reports with proof, then fixes after a yes. Needs a local copy it can run. **Skill:** none.

```text
Find out whether this app keeps what people give it. On a local copy with made-up data: save something, restart, and look for it. Delete one thing, add another, and check that nothing was replaced. Save the same thing from two windows at once. Cut the connection halfway through a save. Tell me what was lost, doubled or overwritten each time, and where in the code it happens. Show me before you fix anything.
```

## 6. First visit

**Look for:** a sign-up or first screen with several steps, one that changed since the last release, or a readme that promises a result in minutes.
**Skip if:** it is a library with no screens.
**Expect:** reports only. Needs a browser or a running copy. **Skill:** `suede-onboarding`.

```text
Use this product as someone who has never seen it and is in a hurry. Start at [first page] and try to get to [first useful result]. Write down every moment you had to stop and think, every word you didn't know, and every step that didn't get you closer. Tell me how many steps and fields it took. Then give me the three changes that would save the most people, smallest first. Use test details only, and don't buy or send anything.
```

## 7. The screens nobody drew

**Look for:** lists and pages that fetch data with no empty, loading or error branch.
**Skip if:** all three exist for the main screens.
**Expect:** changes files. **Skill:** `suede-component-lab`.

```text
For each main screen, show me what a person sees when there is nothing yet, while it loads, when it fails, when there is one item, and when there are a thousand. Make those states happen with local test data. List the ones that are blank, broken or misleading. Then build the missing ones with the components we already have, so that each one says what happened and what to do next.
```

## 8. No mouse

**Look for:** pressing Tab on the main page shows no sign of where you are, or the code has click handlers on plain `div` or `span` elements.
**Skip if:** someone finished the main task by keyboard since the last change.
**Expect:** changes files. Needs a browser. Without one it can fix the code and leave you the keyboard run. **Skill:** `suede-design`.

```text
Someone with a broken wrist has to finish [main task] today, with no mouse and the text at 200%. Do it the way they would, and tell me the first moment they would give up. Repair that, start again from the beginning, and repeat until they reach the end. Use the browser's own controls where one exists. Close with what you couldn't try.
```

## 9. In the hand

**Look for:** a page with no viewport tag, `100vh`, hover-only controls, field text under 16 px, `user-scalable=no`.
**Skip if:** it is an internal tool used only at a desk.
**Expect:** changes files. Finishing needs a real phone. **Skill:** `suede-phone-fixes`.

```text
Make [screen] work properly on a phone. Look for what a laptop hides: hover styles that stick, fields that zoom the page, a button behind the keyboard or the browser bar, targets that are too small, and swipes that scroll the wrong thing. Fix each at its cause and keep pinch zoom. Then give me a two-minute list of things to try on my own phone, because you can't feel those from here.
```

## 10. Two names for one thing

**Look for:** the same object or action has different names on buttons, messages, emails or help pages.
**Skip if:** the words already match.
**Expect:** reports, then changes words after a yes. **Skill:** `suede-copy`.

```text
Collect the words this product uses for its main things and actions, from buttons, headings, messages, emails and help pages. Show me where one thing has two names, or one name means two things. Recommend one word for each, the one customers would say. Once I agree, change the words people see and leave names in the code and the database alone.
```

## 11. Pretend data hunt

**Look for:** "lorem", "example.com", "John Doe", "TODO" or round made-up numbers in screens that are live.
**Skip if:** they are only in tests and demos.
**Expect:** reports only. **Skill:** none.

```text
Find everything a visitor can see that isn't real: placeholder text, sample names, stock reviews, made-up numbers, links that go nowhere, buttons that do nothing. Leave tests and clearly marked demos out. For each, give me the place, what it claims, and what true thing could stand there. Don't invent replacements. Mark the ones that could mislead a customer, and put those first.
```

## 12. The longest wait

**Look for:** a slow step someone has complained about, or requests that run one after another.
**Skip if:** nobody waits for anything noticeable.
**Expect:** measures, then changes files. **Skill:** none.

```text
Find the longest wait in [main task]. Measure it five times and show me where the time goes, step by step. Don't change anything until you can point to the step that takes the most. Then make the smallest change that shortens it, measure five times again, and show me both sets of numbers. If the wait can't be made shorter, make it honest: show what is happening and let people carry on.
```

## 13. What the first page carries

**Look for:** the page most people land on is over about 1 MB, or shows no text until a script has run.
**Skip if:** it opens in about a second on a slow phone.
**Expect:** changes files. Needs to build the project. **Skill:** `suede-seo-audit` for search speed scores.

```text
Picture someone on a slow phone outside our door who wants [one fact]. How much do they download before they can read it? Give that moment a budget, show me what is spending it, and cut until the page fits. For each cut, say what a visitor on a fast computer would lose. Then walk through the page once more to make sure that nothing went missing.
```

## 14. The test that was missing

**Look for:** recent commits that change code to fix a bug and add no test. Open two of them. If the message says "fix" and no code changed, tell the user that instead.
**Skip if:** fixes already come with tests.
**Expect:** adds tests only. **Skill:** `suede-ci-gate` to run them on every change.

```text
Every bug that a customer met got past our tests. Take the [20] newest. For each one, write the smallest test that would have met it first, and show that it fails on the old code and passes on the new. Then tell me which kind of mistake turns up most, and the one check that would end it. Add the tests and leave the product code alone.
```

## 15. One home for each fact

**Look for:** a price, phone number, address, limit or product name typed in several files.
**Skip if:** it already lives in one place.
**Expect:** changes files. **Skill:** `suede-parity-contract`.

```text
Find the facts this project repeats: prices, limits, names, phone numbers, addresses, links, dates. Show me each one with every place it appears, and mark the copies that disagree. Ask me which value is right where they differ. Then give each fact one home, point the copies at it, and add a check that fails when someone types it again.
```

## 16. What nobody uses

**Look for:** files nothing imports, packages nothing calls, flags that have been on for months.
**Skip if:** the unused parts belong to work in progress.
**Expect:** removes after a yes. **Skill:** `suede-v2-simplifier`.

```text
Find what this project carries and doesn't use: files nothing imports, packages nothing calls, flags that are always on, code left as a comment, styles that match nothing. Prove each one, and check for names built at run time, scripts and settings files before you call it unused. Show me the list with your certainty. Remove the certain ones in small separate commits, and run the tests after each.
```

## 17. A readme that works

**Look for:** setup steps that name missing files or scripts, or a readme much older than the code.
**Skip if:** you followed it and it worked.
**Expect:** changes the readme. Needs a clean copy and an install. **Skill:** `suede-copy`.

```text
Follow this project's readme word for word in a clean copy, as someone on their first day. Write down each step that fails, each thing it assumes, and each thing it still describes that is gone. Then rewrite it so that the next person gets to [a running copy] without asking anyone. Keep it short, test every command you leave in, and never put a real key or password in it.
```

## 18. My own change

**Look for:** uncommitted work, or a branch about to be shared.
**Skip if:** there is no change to look at.
**Expect:** reports only. **Skill:** `suede-code`.

```text
Read my unsaved changes as if someone else wrote them and you have to support them next year. Tell me what they do in two sentences. Then list what could break and for whom, what I seem to have left in by accident, what is longer than it needs to be, and the one question a reviewer will ask. Put the thing that worries you most first. Don't change anything.
```

## 19. Pass it on

**Look for:** work that stops here and continues with another person, agent or day.
**Skip if:** the work is finished.
**Expect:** writes one note. **Skill:** `suede-workflow-skills`.

```text
Write the note I would want if I picked this up cold next week. Say what we are trying to get done, what works now and how you know, what was tried and dropped, what is half done and where, and the very next step. Link the files. Leave out the story. One page, and mark anything you are not sure about.
```
