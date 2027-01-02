# One pick for each job

Checked on January 2, 2027 against the npm registry and each project's own readme.
Confirm before you recommend, because versions and maintainers change.

**Size** is minified and gzipped JavaScript from esbuild 0.28, importing only the parts
named, with React left out. It compares packages with each other and doesn't predict your
bundle. **Last release** is the newest version's date.

Rows are for React unless they say otherwise. Vue and Svelte are at the end.

## Contents

- [Parts people press](#parts-people-press)
- [Forms and input](#forms-and-input)
- [Data on screen](#data-on-screen)
- [Dragging and arranging](#dragging-and-arranging)
- [Text, media and maps](#text-media-and-maps)
- [State and styling](#state-and-styling)
- [Vue and Svelte](#vue-and-svelte)
- [Skip for new work](#skip-for-new-work)

## Parts people press

| Job | Pick | Size | License, last release | Choose something else when |
|---|---|---|---|---|
| Menus, selects, comboboxes, popovers, tooltips, tabs, with your own styling | Base UI, `@base-ui/react` | 80 KB for dialog, menu, select and tooltip together | MIT, Dec 2026 | Radix (`radix-ui`, 52 KB for the same four) is already in the project, which is common with shadcn/ui. It has no combobox, so use `cmdk` if it is there, or Base UI's |
| Confirm something that destroys | The alert dialog in your primitives set, or `<dialog>` | About 1 KB on top of a dialog | As the set | It can be restored. Offer an undo and skip the question |
| The same as row one, where many languages, calendars or strict accessibility needs decide it | React Aria Components, `react-aria-components` | 63 KB for the same four | Apache-2.0, Dec 2026 | You want less to style and learn |
| Toasts | The toast in your primitives set if it has one (Base UI: 7 KB on top). Otherwise Sonner, `sonner` | 10 KB | MIT, Aug 2026 | The message needs an answer. Use a dialog. Radix Toast (7 KB on top) leaves the `toast()` call and the queue to you, so take Sonner if you want to call it from anywhere |
| Drawer or bottom sheet with swipe | Base UI Drawer | 38 KB alone | MIT, Dec 2026 | It never needs a swipe. Use `<dialog>` at the bottom edge |
| Command bar | Base UI Autocomplete in a Dialog | 56 KB together | MIT, Dec 2026 | The project has `cmdk` already. It still works, with no release since March 2025 |
| Product tour | Driver.js, `driver.js`, any framework | 15 KB | MIT, Nov 2026 | A better empty screen would do |
| Keyboard shortcuts | `tinykeys`, any framework | Under 1 KB | MIT, Sep 2026 | You have one shortcut. Write the listener |

## Forms and input

| Job | Pick | Size | License, last release | Choose something else when |
|---|---|---|---|---|
| Form with many fields and live errors | React Hook Form, `react-hook-form` | 17 KB | MIT, Dec 2026 | Under about six fields. Use the browser's own validation |
| Checking the shape of data | Zod, `zod` | 5 KB with `zod/mini`, 91 KB with the full import | MIT, Oct 2026 | Never skip the same check on the server |
| Code in separate boxes | Base UI OTP Field, or `input-otp` without Base UI | 10 KB, or 4 KB | MIT, Dec and Aug 2026 | One plain field works, and it does in most apps. Radix has one too, still marked unstable |
| Date range or blocked days | React DayPicker, `react-day-picker` | 20 KB | MIT, Dec 2026 | Strict accessibility needs or many calendars decide it. Use React Aria |
| File drop area | `react-dropzone` | 7 KB | MIT, Jan 2027 | A file button is enough. Keep the button either way |
| Color picker | `react-colorful` | 4 KB | MIT, Dec 2026 | `<input type="color">` is enough |
| Crop a photo | `react-easy-crop` | 8 KB | MIT, Dec 2026 | The server can crop to the center |
| Signature drawing | `signature_pad`, any framework | 5 KB | MIT, Dec 2026 | It must be legally binding. That needs a signing service |

## Data on screen

| Job | Pick | Size | License, last release | Choose something else when |
|---|---|---|---|---|
| Table with sorting, filters and grouping | TanStack Table, `@tanstack/react-table` | 36 KB in full, less by feature | MIT, Dec 2026 | It is read-only and short. Use `<table>` |
| Spreadsheet-like grid | AG Grid, `ag-grid-community` | Large. Measure it | MIT for the community edition, Dec 2026 | Row grouping, pivots or Excel export are needed. Those are in the paid edition |
| Thousands of rows or messages in one scroll | React Virtuoso, `react-virtuoso` | 21 KB | MIT, Dec 2026 | You use TanStack Table or another framework. Use TanStack Virtual (14 KB) |
| Charts in a dashboard | Recharts, `recharts` | 122 KB for one line chart | MIT, Nov 2026 | Not React, or size matters. Use Chart.js (`chart.js`, 59 KB) |
| Live data, or tens of thousands of points | uPlot, `uplot`, any framework | 23 KB | MIT, Mar 2025, small and finished | You need heat maps, maps or unusual charts. Use ECharts (`echarts`, Apache-2.0, 173 KB for one line chart) |
| Calendar of events, by day, week or month | FullCalendar, `@fullcalendar/react` | Measure it | MIT, Dec 2026 | One row for each room or person is needed. That view is in the paid edition |
| Gantt chart | DHTMLX Gantt, `dhtmlx-gantt`, any framework | Large. Measure it | MIT from version 10, Dec 2026. Older ones were GPL | You want real React parts: SVAR, `@svar-ui/react-gantt` (MIT, Dec 2026). If nobody edits it, draw bars with CSS grid |
| Number that rolls to a new value | NumberFlow, `@number-flow/react` | 6 KB | MIT, Jul 2026 | It changes many times a second. Just set the text |
| Icons | Lucide, `lucide-react` | 2 KB for five | ISC, Dec 2026 | The project has a set. Never mix two |

Turning rows into virtual ones breaks the browser's find-in-page and can confuse screen
readers. Use pages and a search first, unless people really scroll through all of it.

## Dragging and arranging

| Job | Pick | Size | License, last release | Choose something else when |
|---|---|---|---|---|
| Reorder a list or a board, with keyboard support | dnd kit, `@dnd-kit/react` | 38 KB | MIT, Dec 2026, still 0.x, so pin it | The project has `@dnd-kit/core` and `@dnd-kit/sortable` (14 KB). Keep them. No release since Dec 2024 |
| Drag between lists, trees, windows or files, any framework | Pragmatic drag and drop, `@atlaskit/pragmatic-drag-and-drop` | 7 KB | Apache-2.0, Dec 2026 | You can't build the keyboard way yourself. It gives the pieces, not the behavior |
| Resizable panes | `react-resizable-panels` | 57 KB in full | MIT, Jan 2027 | One fixed split is fine |
| Flow chart or node canvas | React Flow, `@xyflow/react` | 86 KB | MIT, Dec 2026 | It is a drawing nobody edits. Use SVG |

Every drag needs another way to do the same thing: move up and down buttons, or a menu.

## Text, media and maps

| Job | Pick | Size | License, last release | Choose something else when |
|---|---|---|---|---|
| Rich text editor | Tiptap, `@tiptap/react` | 131 KB with the starter kit | MIT core with paid extras, Dec 2026 | Bold and links are enough. Use a textarea with Markdown |
| Code editor | CodeMirror 6, `codemirror`, any framework | 124 KB with the basic setup | MIT, parts update often | You only show code. Use Shiki |
| Colored code blocks | Shiki, `shiki`, any framework | Zero if it runs at build time | MIT, Dec 2026 | People type the code |
| Show Markdown | `react-markdown` | 36 KB | MIT, Mar 2025, small and finished | You control the text. Convert it at build time |
| Carousel with loop or thumbnails | Embla, `embla-carousel-react` | 8 KB | MIT, Apr 2025, next version in testing | Scroll snap covers it, and it usually does |
| Interactive map | MapLibre GL, `maplibre-gl`, any framework | 258 KB | BSD-3-Clause, Dec 2026 | You show one address. Use a picture and a link. Map tiles come from a provider with its own terms |
| Audio waveform | wavesurfer.js, `wavesurfer.js`, any framework | 17 KB | BSD-3-Clause, Dec 2026 | `<audio controls>` is enough |
| Share image drawn from HTML and CSS | Satori, `satori`, or `@vercel/og` | Runs on the server | MPL-2.0, Dec 2026 | One picture for the whole site. Make it once |

## State and styling

| Job | Pick | Size | License, last release | Choose something else when |
|---|---|---|---|---|
| Data from a server, with loading and refresh | TanStack Query, `@tanstack/react-query` | 10 KB | MIT, Dec 2026 | The framework loads it on the server already |
| Filters and tabs that survive a reload | The address bar. `nuqs` adds types | 5 KB | MIT, Nov 2026 | The value is private. Don't put it in an address |
| Date arithmetic | `date-fns` | By function | MIT, May 2026 | Your browsers have `Temporal`, new in Safari 27.3 |
| Dark mode button in React | `next-themes` | 2 KB | MIT, Mar 2025, small and finished | You only follow the system setting. CSS does it |
| Variants of a component in Tailwind | `class-variance-authority` | Under 1 KB | Apache-2.0, 2024, small and finished | A component has one look |
| Let a later Tailwind class win | `tailwind-merge` | 9 KB | MIT, Dec 2026 | You control every class. Don't pass overrides |
| Turn class names on and off | `clsx` | Under 1 KB | MIT, 2024, small and finished | You use CSS modules with one class |
| State shared by distant parts | Zustand, `zustand` | Under 1 KB | MIT, Dec 2026 | Two neighbors share it. Move it to their parent |

## Vue and Svelte

| Job | Vue | Svelte |
|---|---|---|
| Unstyled parts | Reka UI, `reka-ui` (Dec 2026) | Bits UI, `bits-ui` (Dec 2026) |
| Toasts | `vue-sonner` (Dec 2026) | `svelte-sonner` (Nov 2026) |
| Long lists | `@tanstack/vue-virtual` | `@tanstack/svelte-virtual` |
| Forms | `vee-validate` (Jun 2025, next version in testing) | `sveltekit-superforms` (Oct 2026) |
| Icons | `@lucide/vue` | `@lucide/svelte` |

All are MIT, except Lucide (ISC). Rows above marked "any framework" work here too.

## Skip for new work

Leave these alone in a project that already uses them, unless something is broken.

| Package | Why |
|---|---|
| `vaul` (drawer) | The readme in its repository says it is unmaintained. Last release December 2024 |
| `@base-ui-components/react` | Renamed to `@base-ui/react` |
| `lucide-vue-next`, `lucide-svelte` | Renamed to `@lucide/vue` and `@lucide/svelte` |
| `@use-gesture/react` | No release since March 2024. Use the browser's pointer events or your animation library |
