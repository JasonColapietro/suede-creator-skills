# Suede Skills Design System

## Register And Scene

Brand register. A builder is evaluating an agent toolkit on a laptop or phone,
often in a dark workspace, and needs confidence before running install commands.
The interface should feel like a compact release dossier: dark, precise,
evidence-led, and easy to scan.

## Palette

Homepage (Linear pass, 2026-11-29): the same surface ladder, hairlines and
Geist type as suedeai.directory, so the two Suede sites read as one product.
Panels and cards use 12px corners and a faint inset top highlight; labels are
sentence case. Suede lime is reserved for the primary action and small
signals (the "New" chips, eyebrow dots, the first lane bar). Styles live in
`docs/assets/linear.css`, loaded last.

| Role | Value | Use |
| --- | --- | --- |
| Canvas | `#08090a` | Page background |
| Paper | `#0f1011` | Panels and cards |
| Paper 2 | `#141516` | Raised controls, secondary buttons |
| Hairline | `#23252a` | Borders and section rules |
| Line | `#34343a` | Hover borders, link underlines |
| Ink | `#f7f8f8` | Headings and essential text |
| Text | `#d0d6e0` | Body text and code |
| Muted | `#8a8f98` | Supporting text, labels |
| Suede lime | `#d9ff5c` | Primary action and small signals |

## Typography

- Homepage (since the 2026-11-29 Linear pass): Geist 600 headings with
  tight tracking, Geist body, Geist Mono for commands and skill names. The
  Fraunces notes below apply to the other pages.
- Display headings are set in Fraunces, a variable editorial serif,
  self-hosted at `docs/assets/fonts/fraunces-var.woff2` (roman, ~66KB) with
  an italic cut used on the homepage hero (`fraunces-var-italic.woff2`).
  OFL-licensed; the license text lives in `licenses/fraunces-OFL.txt`.
  Weight sits between 560 and 650 with `-0.01em` to `-0.02em` tracking and
  `font-optical-sizing: auto`, so the face gains contrast at poster sizes.
- The pairing is deliberate tension: editorial serif display over the
  operator-grade mono/terminal layer. Component titles (cards, rows, TOC
  entries) stay on the system sans stack so the serif keeps section-level
  authority; body copy never uses the serif.
- System sans stack for body: dependable loading and a product-native feel.
- Body copy stays between 65 and 75 characters per line with `1.6-1.7`
  line-height.
- Monospace is reserved for commands, code, terminal labels, and the proof
  tape.

## Spacing And Shape

- Four-point spacing foundation exposed as `--space-*` tokens.
- Corners remain tight: 2-4px for controls and panels.
- Each neon is used as a decision, not spread evenly across every surface.

## Motion

- Content is visible by default. Motion may translate or soften content into
  place but must never gate visibility.
- Use exponential ease-out and provide a reduced-motion path.
- Marquee and ambient hero motion are decorative and must not carry meaning.

## Interaction

- Primary actions and mobile controls provide at least a 44px target.
- Every link, button, and summary has a visible lime focus ring.
- Labels describe state changes, including open/close mobile navigation.
- Install commands remain selectable and copyable without hiding the raw text.

## Components

- Global navigation and mobile menu.
- Proof tape: full-width telemetry strip between nav and hero. A CSS-only
  marquee of real, on-page numbers (skills, commits, dollars recovered,
  uploads). Numbers in gold, labels in dim mono. Pauses on hover; the
  reduced-motion variant freezes into a centered wrapping row. Every figure
  on the tape must appear, sourced, further down the page.
- Proof-led hero with terminal install panel. The headline reserves the
  Fraunces italic plus a red underline for the single risk phrase; red stays
  a border/fill color and the text remains cream. Film grain at low opacity
  keeps the near-black canvas from reading as a flat fill.
- Catalog toolbar on the skills index: hidden until JS reveals it, then a
  bordered panel that sticks under the nav at desktop and stays static on
  phones so it never eats the viewport. One row at desktop: search glyph, a
  short mono input with a `/` hint and clear button, the six specialty chips
  that track the section under the bar (`aria-current="location"`), and a
  live count via `aria-live`. Below 980px the input takes the full width and
  the chips drop to a second line. Every query term must match; matches wrap
  in `<mark class="hl">`; empty lanes and specialties collapse; the query
  round-trips through `?q=`; `/` or Ctrl/Cmd+K focuses, Esc clears, Enter
  opens a lone match, and the arrow keys walk the visible rows.
- Catalog ledger: three heading sizes and nothing else. Each specialty has a
  Fraunces head in cream, a muted "N skills" count, and a single gold rule;
  each lane has a sans head with a muted count and a hairline; each row is
  the skill name in cream mono beside its one-line description, with a quiet
  `src` link to its GitHub folder always visible at the right. Gold appears
  only on the specialty rule and on hover or focus, so a 76-row list does not
  read as 76 accents. No ordinals, row numbers, or arrows.
- Lane map: one SVG bar per specialty, each a link to its section, filling
  from the axis on first view (`.js-on` gated, so no-JS and reduced-motion
  visits see full bars). Bar length is proportional to skill count.
- Scroll reveal and entrance: `.reveal` / `.reveal-group` translate into place
  on first intersection; the hero rises in on load. Both are transform and
  blur only, never opacity, and both switch off under reduced motion.
- Back-to-top pill after the first screen of catalog; the nav gains a shadow
  once scrolled; the catalog changelog carries the homepage ledger's
  type-coded spine nodes via `:has()`.
- Mobile navigation is one `<details class="nav-disclosure">` pattern on every
  page, including the generated book. The markup ships `open`, so a visit with
  JavaScript disabled still reaches every link; JS collapses it at 768px and
  under, and keeps the summary's `aria-label` swapping between "Open
  navigation menu" and "Close navigation menu". The summary carries
  `.nav-hamburger` at a 44px square with the three bars crossing into an X
  when open. Desktop keeps the inline row: the disclosure is
  `display: contents` and the summary is hidden, so layout is unchanged.
  This replaced a homepage menu that could not open without JS and an interior
  nav that simply wrapped its links, giving three different nav heights and
  eating roughly a fifth of a phone viewport on the catalog.
- Changelog ship log: timeline ledger of real commits with type-coded spine
  nodes, commit-activity sparkline, last-shipped freshness pill, and type
  filter chips. Entries carry real dates and short hashes linking to GitHub;
  filters and relative time are progressive enhancement.
- Benchmark tiles and disclosed scorecard.
- Skill catalog lanes and rows.
- Install terminals and alternative install paths.
- Evidence panels, FAQ disclosures, and footer identity.

## Skills Catalog: Fly Theme

The catalog at `/skills/` runs a light theme modeled on the Fly.io design
system, layered by `docs/assets/skills-fly.css` and the `skills-fly` body
class. The dark register above still governs every other page.

| Role | Value | Use |
| --- | --- | --- |
| Primary / ink | `#281950` | Headings, body text, terminal and install band |
| On-primary | `#ffffff` | Text on indigo and violet |
| Background | `#ffffff` | Page canvas under a pastel pink, lavender, and blue wash |
| Accent | `#7c3aed` | Actions, active chips, links, the headline underline |
| Tint | `#f6f2fe` | Hover rows, inputs, count badges |
| Line | `#e3daf6` | Borders and hairlines |

- Display is the Mackinac stack, served by the self-hosted Fraunces at a book
  weight (420). Body and controls are Bricolage Grotesque, self-hosted at
  `docs/assets/fonts/bricolage-grotesque-{400,700}-latin.woff2` (OFL, license
  in `licenses/bricolage-grotesque-OFL.txt`). Mono stays on commands only.
- Four-point spacing. Controls are pills; cards and the toolbar round to
  16-20px with a soft indigo shadow.
- The nav gathers its links in a floating white pill with a filled violet
  Install button. The install terminal and the closing install band are the
  two indigo surfaces.
