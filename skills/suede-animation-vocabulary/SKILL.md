---
name: suede-animation-vocabulary
description: "Use when asked \"what's it called when\" something moves, fades, bounces, snaps or slides on a screen, or when someone describes a motion effect loosely and needs the right word to ask an AI, a designer or a developer for it. Gives the exact term in plain words, how it differs from its look-alikes, and a sentence to paste into a prompt. Also explains a motion term the user has heard. NOT FOR: choosing a tool or building the motion (use suede-animation-tools), judging or fixing motion that exists (use suede-improve-animations), tracing how an effect on a page works (use suede-interface-explain), or camera moves in film and AI video (use suede-camera-tricks)."
metadata:
  display-name: "Suede Animation Vocabulary Skills"
---

# Suede Animation Vocabulary Skills

"Make it pop in like the thing on that other site" gets ten different results. "Scale in
from the button, with a small overshoot" gets one.

This skill turns the loose version into the exact one.

## Compatibility

Any agent. No tools are needed. If the user shares a recording or a page, looking at it
beats guessing from the description.

## Steps

### 1. Picture it

Work out four things from what they said. Don't ask unless two terms fit equally well and
the difference matters.

- **What moves:** one thing, several, the whole page, text, a line.
- **What sets it off:** it arrives, a click, a drag, scrolling, a change in a number, or
  nothing.
- **Where it goes:** on, off, from the button, along the page, into something else.
- **How it feels:** even, quick then soft, bouncy, heavy, springy, mechanical.

### 2. Find the word

Look in [references/terms.md](references/terms.md), which is sorted by what people see.
Match the picture, not the words they used. People say "bounce" for an overshoot, and
"fade" for nearly everything.

### 3. Answer in three short parts

The name, what you see, and the sentence to paste:

```markdown
**Shared element transition.** The small picture itself travels and grows into the big
one, so you can see they are the same thing.
Ask for it: "When I click a card, use a shared element transition: the thumbnail grows
into the header image of the detail page, and goes back the same way on close."
```

- Give one answer. Add the nearest look-alike, in one line, only if they could mean it.
- Put their own things in the sentence to paste: their card, their menu, their number.
- If several effects run together, name each part: "a stagger of fades with a short rise".
- Movement that repeats or fills the screen needs a way out, so put it in the sentence: "add
  a pause button" for a loop, "and use a plain fade for people who ask for less motion" for
  parallax, page moves and things that chase the pointer.
- If no term fits, say so, describe it with the closest two, and still give the sentence to
  paste. Don't make up a word.

### If they ask what a term means

One plain sentence, one place they have probably seen it, and when to use it or avoid it. Leave
out the code unless they ask.

### If they describe a fault

"It shakes at the end" and "it jumps when I click twice" are faults. Name it from **Something
is wrong** in the reference, give the likely cause, and write a sentence that asks for the
fix. Say "likely" unless you have seen it. Then point to `suede-improve-animations`.

## Boundaries

- Naming an effect isn't a reason to add it. If they sound unsure whether to use it, say
  in one line when it helps and when it gets in the way.
- Don't name a product or a site as the source of an effect unless the user did, or you
  have seen it there.
- Different tools use different names. Give the common one first, and the tool's own name
  if you know which tool they use.

## Routing

- Build it: `suede-animation-tools`.
- Fix or judge what is there: `suede-improve-animations`.
- Learn how a page does it: `suede-interface-explain`.

If one of these isn't installed, the sentence to paste still works on its own.
