# Motion terms, sorted by what you see

Each entry has the term, what it looks like, and words that work in a request. Names in
brackets are other names for the same thing.

## Contents

- [Something arrives or leaves](#something-arrives-or-leaves)
- [One thing becomes another](#one-thing-becomes-another)
- [Several things, in order](#several-things-in-order)
- [It follows my hand](#it-follows-my-hand)
- [It answers a press or a pointer](#it-answers-a-press-or-a-pointer)
- [It moves with the page](#it-moves-with-the-page)
- [Words and numbers](#words-and-numbers)
- [It never stops](#it-never-stops)
- [Depth](#depth)
- [How the speed feels](#how-the-speed-feels)
- [Springs](#springs)
- [Something is wrong](#something-is-wrong)
- [Easy to mix up](#easy-to-mix-up)

## Something arrives or leaves

| Term | What you see | Ask for it |
|---|---|---|
| **Fade in, fade out** | It turns from invisible to solid, in place | "fade in over 150ms" |
| **Slide in** | It comes in from an edge of the screen or its box | "slide in from the right edge" |
| **Rise** (fade up) | It fades in while moving up a few pixels | "fade in with an 8px rise" |
| **Scale in** (zoom in) | It grows slightly into full size, usually with a fade | "scale in from 96%" |
| **Pop** | It scales in, goes a little too big, then settles | "pop in with a small overshoot" |
| **Grow from the button** (origin-aware) | A menu opens out of the thing you pressed, not from its own middle | "scale in with the origin at the button" |
| **Reveal** (wipe) | An edge passes over it and uncovers it, and nothing inside moves | "reveal from left to right" |
| **Bounce in** | It overshoots, comes back and does it again, smaller each time | "bounce in, two small bounces at most" |
| **Blur in** | It goes from soft to sharp as it appears | "blur in from 6px with a fade" |
| **Exit** | What plays on the way out, before it is removed | "give it an exit: fade out in 120ms" |

## One thing becomes another

| Term | What you see | Ask for it |
|---|---|---|
| **Cross-fade** (dissolve) | The old one fades out while the new one fades in on the same spot | "cross-fade between the two pictures" |
| **Shared element transition** (hero transition) | One item travels and resizes into its place on the next view | "the card's photo becomes the page header" |
| **Morph** | The outline itself changes from one shape to the other | "morph the play icon into pause" |
| **Layout animation** | Things glide to their new places when the arrangement changes | "when I filter, slide the cards to their new spots" |
| **Sliding highlight** | One marker moves from the old tab to the new one | "one highlight that slides between tabs" |
| **Expand and collapse** (accordion) | A section opens to its full height and pushes the rest down | "expand the answer, and push the rest down" |
| **Directional transition** | Next comes from one side, Back from the other | "slide left for Next and right for Back" |
| **Flip** (card flip) | It turns over and shows its back | "flip the card to show the answer" |
| **Page transition** | The whole view changes with one movement | "cross-fade between pages" |
| **Skeleton** | Gray shapes in the layout of what is loading | "a skeleton with the same rows as the real list" |
| **Loading swap** | Gray shapes stand in, then the real thing replaces them | "a skeleton, then one cross-fade to the content" |

## Several things, in order

| Term | What you see | Ask for it |
|---|---|---|
| **Stagger** (cascade) | The same move on each item, each starting a little later | "stagger the cards 40ms apart" |
| **Sequence** | One finishes, then the next begins | "the box draws, then the tick" |
| **Overlap** | The next starts before the last one ends | "start the text halfway through the panel" |
| **Choreography** (orchestration) | Many moves planned so that they read as one | "one sequence: panel, title, then buttons" |
| **Lead and follow** | The main item moves most, and the rest follow with less | "title leads, the rest only fade" |
| **Delay** | A wait before it starts | "wait 400ms before the tip shows" |

## It follows my hand

| Term | What you see | Ask for it |
|---|---|---|
| **Drag** (one to one) | It stays exactly under the finger | "track the finger one to one" |
| **Fling** (throw, momentum) | Let go while moving and it keeps going | "carry the speed of the release" |
| **Rubber band** (overscroll resistance) | Past the end, it moves less and less, then comes back | "resist past the edge, then spring back" |
| **Snap** | Let go anywhere and it goes to the nearest stop | "snap to half or full height" |
| **Swipe to dismiss** | Push it off the edge to close it | "swipe down to close" |
| **Drag to reorder** | Lift one item and the others make room | "drag to reorder, with a gap opening" |
| **Snap back** | Not far enough, so it returns | "return to rest if released early" |
| **Trailing** (follow, lag) | It follows the pointer a little behind | "follow the cursor with a soft spring" |

## It answers a press or a pointer

| Term | What you see | Ask for it |
|---|---|---|
| **Press feedback** | It dips or darkens the moment you press | "scale to 97% while pressed" |
| **Lift** | It rises with more shadow under the pointer | "lift 2px on hover" |
| **Ripple** | A circle spreads from where you touched | "a ripple from the touch point" |
| **Shake** | A quick side-to-side, usually for "no" | "shake the field once on an error" |
| **Hold to confirm** | A fill grows while you hold, and acts at the end | "fill over 1.5s while held, and cancel on release" |
| **Magnetic** | A button leans toward the pointer | "pull the button toward the cursor within 40px" |
| **Tilt** | A card leans as the pointer moves over it | "tilt up to 6 degrees toward the pointer" |
| **Spotlight** | A soft light follows the pointer across a surface | "a soft highlight that follows the cursor" |

## It moves with the page

| Term | What you see | Ask for it |
|---|---|---|
| **Scroll reveal** | It animates once, when it comes into view | "fade in once when it enters the screen" |
| **Scroll-linked** (scrubbing) | Scrolling is the play bar: stop, and it stops | "tie the animation to scroll position" |
| **Parallax** | Near and far layers move at different speeds | "the background moves at half speed" |
| **Pinning** (sticky scene) | A section stays put while its content changes | "pin the phone while the steps change" |
| **Progress bar** | A line fills as you read | "a bar that fills with reading progress" |
| **Smooth scroll** | A link glides down the page rather than jumping | "scroll smoothly to the section" |

## Words and numbers

| Term | What you see | Ask for it |
|---|---|---|
| **Typewriter** | Letters appear one at a time | "type the line out, 30ms a letter" |
| **Rolling number** (slot machine, odometer) | Each digit rolls up or down to the new one | "roll the digits when the price changes" |
| **Count up** | The number runs through the values in between | "count up to 1,240 once" |
| **Split text** | A line comes in by word or letter | "bring the headline in word by word" |
| **Text swap** | One word in a sentence is replaced by the next | "swap the last word every 3 seconds" |
| **Scramble** | Random letters settle into the word | "scramble, then settle on the word" |
| **Line drawing** | A line draws itself along its path | "draw the signature, start to end" |

## It never stops

| Term | What you see | Ask for it |
|---|---|---|
| **Marquee** | A row slides past without an end | "a slow logo marquee that pauses on hover and has a pause button" |
| **Pulse** (breathe, when it is slow and soft) | It swells or glows and fades, again and again | "pulse the dot while recording" |
| **Shimmer** | A band of light crosses gray shapes while loading | "a shimmer across the skeleton" |
| **Spinner** | Something turns while you wait | "a spinner after 400ms of waiting" |
| **Float** (bob) | It drifts up and down a little | "float 6px over 4 seconds" |
| **Orbit** | One thing circles another | "the icons orbit the logo" |
| **Ping-pong** (alternate, yoyo) | A loop that plays forward, then backward | "loop back and forth" |
| **Ambient motion** | Slow background movement that means nothing | "very slow ambient movement" |

Decoration that runs by itself for more than five seconds needs a way to pause it. Loading
signs don't.

## Depth

| Term | What you see | Ask for it |
|---|---|---|
| **Perspective** | How strong the 3D looks. A lower number looks closer | "perspective of 800px" |
| **Push back** | The page shrinks a little behind a sheet | "scale the page to 96% behind the sheet" |
| **Dim** (scrim) | The page darkens behind a dialog | "fade in a 40% black scrim" |
| **Frosted glass** (backdrop blur) | What is behind shows through, blurred | "a translucent bar with a 20px blur" |

## How the speed feels

| Term | What it means | Use it for |
|---|---|---|
| **Easing** | How the speed changes on the way | Everything except steady loops |
| **Ease-out** | Quick start, soft landing | Things that arrive, and answers to a press |
| **Ease-in** | Slow start, then fast | Rarely in an interface, because it feels late |
| **Ease-in-out** | Soft at both ends | Things that go from one place to another |
| **Linear** | The same speed throughout | Progress, spinners, marquees |
| **Cubic-bezier** | Four numbers that draw a custom curve | When the built-in ones feel weak |
| **Steps** | Jumps from frame to frame | Pixel art, clocks |
| **Duration** | How long it takes | Shorter for small things and for things seen often |
| **Keyframes** | Named stops along the way | Moves with more than a start and an end |
| **In-between** (tween) | The frames that fill the gap | Talking to animators |

## Springs

A spring has no fixed end time. It is pulled to its target and settles.

| Term | What it means |
|---|---|
| **Stiffness** (tension) | How hard it pulls. More is snappier |
| **Damping** (friction) | How fast it calms down. Less means more swinging |
| **Mass** | How heavy it feels. More is slower to start and to stop |
| **Overshoot** | It goes past the target once, then comes back |
| **Bounce** (the setting) | How much overshoot there is, often set from 0 to 1 |
| **Critically damped** | As fast as possible with no overshoot |
| **Velocity** | Speed and direction now. A good spring keeps it when the target changes |
| **Settle** | The last small movements before it rests |

## Something is wrong

| Term | What you see |
|---|---|
| **Jank** (stutter, dropped frames) | It skips or hitches |
| **Layout shift** | The page moves and nobody asked it to |
| **Flash of the end state** | The finished version shows for an instant, then the animation starts |
| **Jump cut** (snap) | It jumps when you interrupt it |
| **Jitter** | It trembles when it should be coming to rest |
| **Hover flicker** | It jumps up and down at one edge, because lifting moves it out from under the pointer |
| **Ghosting** | Two versions show through each other during a cross-fade |
| **Wrong origin** | It grows from its middle when it should come from the button |
| **Pixel snap** | It shifts by one pixel when the motion ends |
| **Sticky hover** | The hover look stays after a tap on a phone |

## Easy to mix up

- **Pop or bounce:** a pop overshoots once. A bounce comes back more than once. In a
  spring's settings, "bounce" is only the amount of overshoot.
- **Ticker:** some people mean rolling digits, and others mean a marquee of news. Go by the
  picture they describe.
- **Cross-fade or morph:** in a cross-fade, two pictures swap. In a morph, one outline
  changes shape.
- **Shared element or layout animation:** a shared element connects two views. A layout
  animation moves things around inside one.
- **Rolling number or count up:** rolling turns the digits that changed. Counting shows
  every value on the way.
- **Scroll reveal or scroll-linked:** a reveal plays by itself once it has started.
  Scroll-linked motion stops when you stop.
- **Reveal or slide:** in a reveal, the thing stays still and its cover moves. In a
  slide, the thing moves.
- **Stagger or sequence:** in a stagger the moves overlap. In a sequence they wait.
- **Snap (good) or snap (fault):** a sheet snapping to a stop is meant. A menu that jumps
  mid-move isn't.
- **Duration or response:** a duration is an end time. A spring's response is how quickly
  it heads for the target, and it can still be settling afterward.
