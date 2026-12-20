---
name: learn.everydaycodings
description: Lessons that teach how things work by showing them, as quiet technical cutaway diagrams beside real code.
colors:
  ink-night: "#0e1217"
  night-panel: "#151a22"
  night-raised: "#1c222c"
  night-hairline: "#232a35"
  night-strong-line: "#364051"
  ink: "#e9edf3"
  slate: "#a3adbd"
  signal-blue: "#86abff"
  signal-blue-soft: "#1b2643"
  key-amber: "#f2b440"
  lock-red: "#ff7d71"
  paper: "#f6f5f2"
  paper-panel: "#ffffff"
  paper-raised: "#eeece7"
  paper-hairline: "#e4e1da"
  paper-strong-line: "#cdc8be"
  paper-ink: "#14181f"
  paper-slate: "#4a5363"
  paper-signal-blue: "#1d4fd8"
  paper-signal-blue-soft: "#e8eefc"
  paper-key-amber: "#d48806"
  paper-key-amber-ink: "#8a5300"
  paper-lock-red: "#c4342b"
typography:
  display:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "clamp(2.125rem, 5.4vw, 4.25rem)"
    fontWeight: 650
    lineHeight: 1.02
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 5vw, 3.75rem)"
    fontWeight: 650
    lineHeight: 1.03
    letterSpacing: "-0.035em"
  section:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "clamp(1.625rem, 3vw, 2.125rem)"
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "1.3125rem"
    fontWeight: 620
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.65
  body-wide:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.65
  explanation:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 550
    lineHeight: 1.4
  caption:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.4
  code:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.7
rounded:
  cell: "4px"
  inline: "5px"
  control: "8px"
  panel: "12px"
  card: "14px"
  art: "16px"
  pill: "999px"
spacing:
  gutter: "clamp(1.25rem, 4vw, 2.5rem)"
  wrap: "72rem"
  measure: "42rem"
  section: "clamp(3.5rem, 7vw, 5.5rem)"
components:
  button-primary:
    backgroundColor: "{colors.signal-blue}"
    textColor: "{colors.ink-night}"
    rounded: "{rounded.control}"
    height: "2.75rem"
    padding: "0 1.1rem"
  button-pill:
    backgroundColor: "transparent"
    textColor: "{colors.slate}"
    rounded: "{rounded.pill}"
    height: "2.25rem"
    padding: "0 0.75rem"
  search-field:
    backgroundColor: "{colors.night-panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    height: "3.5rem"
    padding: "0 0.75rem 0 1.1rem"
  panel:
    backgroundColor: "{colors.night-panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "1.25rem"
  subject-card:
    backgroundColor: "{colors.night-panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
  code-block:
    backgroundColor: "{colors.night-panel}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.panel}"
  stepper-play:
    backgroundColor: "{colors.signal-blue}"
    textColor: "{colors.ink-night}"
    rounded: "{rounded.pill}"
    size: "2.75rem"
  toc-pill:
    backgroundColor: "{colors.night-panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "2.75rem"
    padding: "0 1rem"
  lesson-button:
    backgroundColor: "{colors.signal-blue}"
    textColor: "{colors.ink-night}"
    typography: "{typography.explanation}"
    rounded: "{rounded.control}"
    height: "2.75rem"
    padding: "0.4rem 1rem"
  lesson-button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.explanation}"
    rounded: "{rounded.control}"
    height: "2.75rem"
    padding: "0.4rem 1rem"
  answer-choice:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.explanation}"
    rounded: "{rounded.control}"
    height: "2.75rem"
    padding: "0.5rem 1rem"
  lesson-field:
    backgroundColor: "{colors.ink-night}"
    textColor: "{colors.ink}"
    typography: "{typography.explanation}"
    rounded: "{rounded.control}"
    height: "2.75rem"
    padding: "0 0.85rem"
---

# Design System: learn.everydaycodings

## Overview

**Creative North Star: "Cutaway"**

A quiet technical-illustration world. The ground is an ink-blue night (paper in light mode), the type is one sans throughout, and the only loud things on any screen are the diagrams: 4×4 byte grids, wires and panels that move to show what the code does. The site proves it teaches by showing, so chrome stays out of the way. It uses hairline rules, 12px panels, and rows rather than cards wherever a list is a list. Subjects, topics and lessons are the exception: they share one card grid, because each has its own drawing.

Colour is meaning, not decoration. One signal blue carries data and action. Key amber and lock red belong to the diagrams and always mean "key" and "locked". Each subject has its own hue, and on subject and lesson pages that hue takes the signal-blue role, so a lesson reads in its subject's colour without adding a second accent.

Lessons are long reads with interactive figures. Prose sits in a centred 42rem column. Figures that need room break out to the full wrap. Code and diagrams are shown side by side, and each step of the code drives the same state-grid component the rest of the lesson uses. Dark is the default theme, and light mode has full parity.

**Key Characteristics:**
- Ink-blue night ground (#0e1217) with paper parity (#f6f5f2)
- One accent per page: signal blue, or the subject hue that replaces it
- Amber = key and red = locked, used inside diagrams only
- Onest for everything, JetBrains Mono only for bytes and code
- Hairline borders and 12px panels; rows for plain lists, one shared card grid for subjects, topics and lessons
- Motion explains a state change and never decorates; every loop has a finished static state under reduced motion

## Colors

A near-monochrome night palette with one blue voice. The two diagram colours keep their meaning on every page.

### Primary
- **Signal Blue** (dark #86abff / light #1d4fd8): data in diagrams, links, focus rings, the primary button, the play control, the active code line, the reading progress bar, and the bytes a step touched. Its soft tint (dark #1b2643 / light #e8eefc) fills hover states, selected options and focus halos.

### Secondary
- **Key Amber** (dark #f2b440 / light #d48806, text-on-paper #8a5300): the key and round keys only. It appears in key wires, key state grids and the key-schedule list in the deep-dive figure.

### Tertiary
- **Lock Red** (dark #ff7d71 / light #c4342b): locked data only. It marks ciphertext grids, encrypted bytes and the lock glyph in diagrams.

### Neutral
- **Ink Night** (#0e1217): the page ground in dark mode, and the ground under sticky mobile figure and control bars.
- **Night Panel** (#151a22): panels, code blocks, the search field, popovers and the TOC pill.
- **Night Raised** (#1c222c): muted fills.
- **Hairline** (#232a35): every divider and panel border.
- **Strong Line** (#364051): input strokes, diagram panel strokes, wires, the scrubber track and scrollbar thumbs.
- **Ink** (#e9edf3): body text.
- **Slate** (#a3adbd): secondary text, captions, labels, line numbers, and steps that are not active in the scrolly figure.
- **Paper set** (#f6f5f2 ground, #ffffff panel, #e4e1da hairline, #cdc8be strong line, #14181f ink, #4a5363 slate): the light-mode mirror of the roles above.

### Subject hues
Each subject has a light/dark pair (cryptography #1d4fd8/#86abff, DRM #7a3fd1/#c4a1ff, networking #0f766e/#5ad1bf, systems #b45309/#f5a35c, maths #be185d/#f38fbd, science #3f7d1a/#9fd67a). Inside a subject or lesson page, that hue *becomes* the signal blue. The lesson UI also derives a soft version of it (12% on the panel colour) and a hero wash (7% on the ground).

### Named Rules
**The Diagram Meaning Rule.** Blue means data, amber means key, red means locked. Amber and red appear only inside diagrams and the figures built from them, never in prose, callouts or chrome.

**The One Voice Rule.** A page has one accent: signal blue, or the subject hue that takes its place. Code syntax colours are the only other hues, and they stay inside code panes.

**The Code Palette Rule.** Syntax highlighting uses Shiki CSS variables (components/lesson/code-theme.css). The palette is blue keywords, teal strings, violet functions and slate comments. Every token meets 4.5:1 on its pane, and amber and red are never used for syntax.

## Typography

**Display Font:** Onest (with system-ui, sans-serif)
**Label/Mono Font:** JetBrains Mono (with ui-monospace, monospace)

**Character:** Onest is a single, slightly rounded grotesque used at every size. Headings are tightened with negative tracking and set at weight 650. Mono only ever means "this is a byte or a line of code".

### Hierarchy
- **Display** (650, clamp(2.125rem, 5.4vw, 4.25rem), 1.02): the home hero headline only, held to about 13ch.
- **Headline** (650, clamp(2.25rem, 5vw, 3.75rem), 1.03): subject and lesson hero titles.
- **Section** (650, clamp(1.625rem, 3vw, 2.125rem), 1.15): lesson h2s and home section heads (about 2rem there). In lessons each h2 opens with a hairline rule above it.
- **Title** (620, 1.3125rem, 1.25): lesson h3s. Card titles are 1.125rem at 650.
- **Body** (400, 1.0625rem, 1.65; 1.125rem at ≥1280px): lesson prose at a 42rem measure (about 70ch). The site default is 1rem/1.55. Ledes are 1.125–1.1875rem in slate.
- **Explanation** (400, 0.9375rem, 1.55): reasons, callouts, deeper notes, buttons, choices and fields in lessons.
- **Label** (550, 0.8125rem): input labels, figure captions, language tabs and secondary text. Labels are sentence case, never uppercase-tracked.
- **Caption** (400, 0.75rem): small captions inside figures, scrubber ticks, hex grids and the code meta row.
- **Code** (JetBrains Mono 400, 0.8125rem, 1.5rem lines): code panes, bytes in state grids (20px SVG units, tabular numbers) and inline code (0.875em on a 7% ink tint).

### Lesson type steps
`components/lesson/ui.css` is the single source of lesson sizes. Use the variable, never the number.

| Token | Value | Use |
| --- | --- | --- |
| `--t-xs` | 0.75rem | captions inside figures, ticks, code meta |
| `--t-sm` | 0.8125rem | labels, code, secondary text |
| `--t-md` | 0.9375rem | explanations, controls, callouts |
| `--t-lg` | 1.0625rem (1.125rem at ≥1280px) | prose, panel titles |
| `--t-xl` | 1.3125rem | h3 |
| `--t-2xl` | clamp(1.625rem, 3vw, 2.125rem) | h2, pull quotes, big numbers |

### Named Rules
**The Lesson Token Rule.** Lesson CSS has no raw `font-size` or `border-radius`: sizes come from `--t-*`, and corners from `--r-*` or `--radius`. SVG text in viewBox units is the one exception. (Inline code scales with its sentence at 0.875em, true circles use 50%, and 0 removes a corner.)

**The Mono Means Bytes Rule.** JetBrains Mono is used only for code, hex bytes, keyboard keys and filenames. Labels and numbers in prose stay in Onest with tabular numerals.

## Layout

- **Site grid:** a 72rem wrap with a fluid gutter (clamp(1.25rem, 4vw, 2.5rem)). Sections are separated by a hairline and clamp(3.5rem, 7vw, 5.5rem) of padding.
- **Heroes:** a two-column split at ≥1024px on the home page (text 1fr, diagram 1.05fr) and at ≥900px on subject and lesson pages (1.1fr / 1fr). The lesson hero holds the title, lede and meta (minutes and languages) on the left and the Nutshell demo on the right.
- **Lesson body:** one full-width column. Every direct child of the prose is centred at the 42rem measure. Elements wrapped in `.l-wide` drop the measure and use the full wrap, which is how the Scrolly figure, the Stepper and the full code listing break out. Prose rhythm is 1.1em between blocks, h2 at 3.5em above, and h3 at 2.4em above.
- **Wide screens (≥1200px):** lessons are wider than the rest of the site, with clear space on both sides (owner decision, 2026-12-19: 72rem was too narrow, edge to edge too wide). The header, hero, body and footer share an 84rem cap, the contents list becomes a permanent 14rem sidebar, and text and figures share the rest. The cap in the "wide screens" block of `lesson.css` is the one knob. The column, pill and measure rules around this one describe narrower screens.
- **On this page:** a sticky (top 0.75rem) collapsed pill, aligned to the prose column. It names the current section. When opened, its list floats over the content (up to 22rem wide, max height min(70dvh, 32rem)) and gives a reading time for each main section. It fades out while the Stepper fills more than half the viewport and comes back after.
- **Scrolly:** at ≥1024px the prose (at the measure) sits beside a sticky figure panel (top 6rem). Below that width, the figure sticks to the top of the viewport (3.5rem) on a ground-coloured strip, and the steps scroll under it.
- **Stepper:** at ≥64rem, code on the left and the diagram on the right (1.6fr / minmax(17rem, 1fr)), both sticky at 1.5rem. Below that, the diagram comes first, then a code pane capped at 15rem, and the controls dock to the bottom of the viewport with safe-area padding.
- **Card grid:** subject, topic and subtopic pages use the same grid (auto-fill, 19rem minimum, 1rem gap).
- **Breakpoints in use:** 420px, 640px, 768px (48rem), 900px, 1024px (64rem), 1280px.
- **Print:** the progress bar, TOC and "Mark complete" are hidden, prose runs full width, and deeper notes print open.

## Elevation & Depth

The system is flat, with one raised layer. Panels sit on the ground with a hairline border. Only elements that float above the page, or are the main interactive target, carry the raised shadow: the search field and its results, the hero diagram panel, the TOC pill and its list, glossary popovers, the desktop Scrolly figure, and hovered subject cards.

### Shadow Vocabulary
- **Raised** (dark: `0 1px 2px rgb(0 0 0 / 0.4), 0 12px 28px -14px rgb(0 0 0 / 0.7)`; light: `0 1px 2px rgb(20 24 31 / 0.06), 0 8px 24px -12px rgb(20 24 31 / 0.18)`): the only shadow.
- **Focus halo** (`0 0 0 3–4px` signal-blue-soft): added under a focused field.

### Named Rules
**The One Shadow Rule.** There is one soft, diffuse shadow and nothing else. There are no hard offsets, no coloured glows and no stacked elevations.

## Shapes

Corners are gently rounded and consistent: 12px for panels, code blocks, callouts and quizzes; 14px for subject cards; 16px for the subject hero art frame; 8px for inputs, buttons, answer choices and option rows; 5px for kbd and language chips; and 4px for small cells, marks and inline code in lessons. Round icon controls and the TOC pill are full pills (999px). In lessons these are `--radius` (12px), `--r-sm` (8px), `--r-xs` (4px) and `--r-full` (999px), all set with the type steps and covered by the Lesson Token Rule. Borders are always 1px hairlines; the only 2px strokes are the active-tab underline and the active-code-line bar. State-grid cells are small square tiles (44 units, 6-unit gaps) with a 1px tinted stroke, which thickens to 1.5px when the cell is hot.

## Components

### Buttons
- **Primary:** signal blue fill, ground-coloured text, 8–10px radius, 2.75rem tall, weight 600. Hover raises brightness by 1.08 and keeps the same colours.
- **Pill icon button (header):** 2.25rem tall, hairline border, slate text. On hover the border strengthens, the text turns ink and the background becomes the panel colour.
- **Lesson buttons:** one primary (blue fill, weight 600) and one quiet (strong-line border, weight 500), both 2.75rem tall at 8px radius. The quiet button fills blue-soft with a blue border on hover and when pressed. A text button in blue handles minor actions such as "Show me".
- **Round controls (stepper, pause):** 2.75rem circles with a strong-line border. On hover they get a blue-soft fill and a blue border. Play is filled blue. Disabled lesson controls fade to 0.45.

### Inputs / Fields
- **Search:** a 3.5rem field on the panel colour with a strong-line stroke and the raised shadow. On focus the stroke turns blue and a 4px blue-soft halo appears.
- **Lesson fields:** a slate label above a 2.75rem input on the ground colour, 8px radius; bytes are set in mono. Focus is a 2px blue outline. An invalid field gets an ink border and an ink message with an icon, never red.

### Navigation
- **Header:** the wordmark on the left (650, with a slate suffix), and on the right Search ⌘K and a theme toggle as pill buttons. A hairline sits below.
- **On this page:** a collapsed sticky pill that reads "On this page", then a hairline divider, then the current section in slate. The chevron rotates when the pill opens. List entries sit on a left hairline, and the current entry is marked by a subject-colour bar and text. Choosing an entry closes the list.
- **Lesson footer:** a quiet "Mark complete" button (pressed state: blue-soft fill, blue border), references as underlined blue links with slate notes, and previous/next panels (12px radius, hairline border; on hover the border takes the subject colour).

### Subject, topic and lesson cards
One card everywhere: a drawing on the soft subject tint, then title, summary, details and a count. Hover tints the border with the subject colour and adds the raised shadow. On a subtopic page each lesson has its own drawing (`components/subjects/lesson-motifs.tsx`, a 280×150 picture built from the shared motif classes); a lesson without one falls back to its subtopic's, topic's or subject's. Written lessons show their reading time, and unwritten ones say "Coming soon".

### Learning path
Below its subtopic cards, a topic page lists every lesson in reading order: subtopics are numbered parts with a one-line reason for coming here (`blurb` in `lib/catalog.ts`), and lessons are hairline rows counted through the topic. Completed lessons get a tick. The catalog order is the reading order: the lesson footer's previous and next links follow it across subtopics, and each lesson says which number it is. Put a new lesson after everything it relies on.

### Lesson building blocks
`components/lesson/ui.css` also holds the shared patterns. Use them before writing new CSS.

| Class | What it is |
| --- | --- |
| `u-panel` | the one panel: quiz, prediction, lab, figure |
| `u-btn`, `u-btn-quiet`, `u-link`, `u-icon` | primary, quiet, text and round icon buttons |
| `u-choice` | an answer option; right is blue, wrong is neutral ink with a line through |
| `u-field`, `u-err`, `u-toggle` | labelled input, its error message, checkbox with a name |
| `u-stats` | a row of big numbers, the first in blue |
| `u-range` | the one slider: stepper scrubber and lab controls |
| `u-verdict` | the sentence a lab concludes with |
| `u-cap`, `u-why` | small caption, and explanation text |

### Level
A native disclosure that holds one 10 to 15 minute part of a lesson: a numbered circle, the title (h2), a one-line promise and the minutes. The first is open, the rest are closed, none is locked, and any link into a closed level opens it. It ends in a "You can stop here" panel with what the reader now knows, "Finish this level" and "Continue to …". Never put overflow, transform or contain on it: sticky figures sit inside.

### Primer
A two-minute explainer of one basic (bits and bytes, hex, XOR) in a closed disclosure, with one small figure the reader can operate. A primer may rely only on the ones listed before it in `components/lesson/primers/ids.ts`.

### Exercise
The reader writes one small function and runs it in the page, in TypeScript/JavaScript or Python. Code sits on the left and results on the right from 1200px, stacked below that. Each failed test shows what came back, what was expected and, for a known mistake, why. Hints come one at a time; the solution is always available. Code runs in a worker that is stopped after 3 seconds. Python (Pyodide, from a CDN) downloads on the first Python run only, in its own worker, `public/exercise-python.js`, because the bundler cannot emit the module worker it needs.

### Explain it back, recap and review
- **Explain it back:** a text area, then a model answer and a checklist beside it. Nothing is stored, sent or graded.
- **Recap:** one page, with a button that prints only the recap.
- **Review:** finishing a level schedules its questions for 1, 3 and 7 days later (`lib/review.ts`). The home page mentions them only when some are due.

### Reading progress bar
A 3px bar in the subject colour, stuck to the top of the page and scaled by a scroll-driven animation. It is hidden where `animation-timeline` is unsupported.

### State Grid (signature)
A single 4×4 AES-state SVG component, used wherever a lesson draws a 16-byte block (Nutshell, the AES Scrolly, predictions, Steppers). Bytes are laid out column-major like FIPS-197. Each grid has a tone: data (blue), key (amber) or lock (red). Cells are filled with a 9% tint of the tone and stroked with a 38% tint. Hot cells (the bytes a step touched) step up to a 30% fill and a full-tone 1.5px stroke. Changed cells flash once (0.9s), and ShiftRows cells slide from their old positions (0.7s, ease-out-expo). A 2px blue outline can follow one byte ("our byte") from figure to figure. Under reduced motion, nothing animates.

### Stepper (signature)
The core of "Implement it yourself", where code and animation move together. `step-player` is generic; each subject supplies its own steps, figures and inputs:
- **Inputs:** live values with a working default (AES: the plaintext and key from FIPS-197, with a reset link).
- **Code:** the CodeBlock on the left. The lines for the current step are highlighted with a blue tint and a 2px inset bar.
- **Diagram:** on the right, either before → after, or before ⊕ round key = after. The before grid is at 0.6 opacity, and the touched bytes are hot.
- **Explanation:** a step title (1.0625rem, 650) and its explanation below the diagram.
- **Controls:** prev / play / next, a step count, a speed toggle (0.5×/1×/2×) and a scrubber with round ticks. Arrow keys also step, with a hint shown on desktop.
- **Language sync:** each language has its own line map, so changing language keeps the same step highlighted.

### CodeBlock
- **Container:** a hairline panel at 12px radius.
- **Tab bar:** language tabs (Python, C, Rust, Go, TypeScript) with an animated 2px blue underline on the selected tab. The choice applies to every code block and is remembered across lessons in localStorage under `learn:lang`.
- **Actions:** Copy and Download on the right of the tab bar. They collapse to icon buttons below 48rem, and Copy shows done/fail states.
- **Meta row (0.75rem, slate):** the filename, a verified label in blue when `npm test` has run the listing (each lesson says what was checked, such as "Checked against FIPS-197"), and a playground link for Go and for Rust without extra crates.
- **Code pane:** line numbers at 0.85 opacity and a scroll cap of 32rem (in the Stepper, 30rem on desktop and 15rem on small screens).
- **Per-line explanations:** a 5px blue dot marks each line that has one. Clicking the line, or pressing Enter or Space, unfolds the explanation directly under it, inside the code pane. It is never a popup, drawer or panel below the code, so the reader does not scroll away to read it. Escape or a second click closes it, and a hint under the pane says how it works.

### Figures
- **Hero demo:** every lesson has one beside its title, registered as `Hero`. It shows the lesson's main idea running, with a pause control, and has a finished static layout for reduced motion. When that layout differs from the loop, put both in the page and let a CSS motion query choose, so nothing jumps when scripts load (see the penguin hero).
- **Nutshell (AES hero):** a three-column panel (plaintext, the state after each round, key) with a 10-segment round bar. It loops through ten rounds until the grid turns into red ciphertext. Under reduced motion it shows the finished state.
- **Penguin (block modes hero):** one image as plaintext, under ECB and under CTR, encrypted in the browser. It loops through the three; under reduced motion all three sit side by side.
- **Avalanche:** a canvas experiment on a panel. The reader flips one plaintext bit, and the count of changed ciphertext bits appears as a large blue numeral.
- **Scrolly:** the deep-dive steps. Each step swaps the sticky figure and fades in over 0.4s. Steps that are not active are shown in slate. The frame is generic; each subject supplies the figure. On desktop the figure column is 20–26rem and the prose takes the rest, so diagram text stays readable.
- **Chaining diagram (block modes):** boxes and wires in the diagram colours: blue data, amber keys and anything made from them, red ciphertext.

### Predict, then reveal
A question panel that asks the reader to commit before they see the answer. A wrong guess gets a hint and "Try again", and "Show me" gives the answer at any time. The answer comes with its reason and, where useful, the working. Inside a Scrolly, the figure is covered until the question is answered ("Make your guess, then the diagram appears here."); this applies only while the question belongs to the step being read. Below 1024px the figure also unpins while the question is on screen, so it cannot cover it. Choices can be buttons or a custom picker, such as clicking a grid cell.

### Break-it lab
The last part of a lesson, "Try to break it", is a panel where the reader damages the thing they just built and sees the measured result. AES removes steps and rounds and counts the bits that change. Block modes flips one ciphertext bit in each mode. Controls sit on top, then big numbers, a byte or bit grid, and one sentence that explains the result.

### Deeper
Optional maths or history in a native disclosure: a hairline box with a small chevron, closed by default. The title is usually the question it answers. The main text must make sense without opening it.

### Pull quote
One large line (620, section size) between two hairlines, for the sentence worth remembering. At most two per lesson.

### Callouts
A quiet panel tinted with 7% of the subject colour, with a hairline border and a 12px radius. It holds a 22px duotone icon, a title (650) and explanation-size text. Note icons use the subject colour. Pitfall and security icons use ink. There is no side stripe.

### Self-check quiz
A panel with a fieldset of radio rows and a primary "Check answer" button. Once solved or shown, the right answer gets the blue-soft fill; a question with hints never marks it after a wrong pick. A wrong pick gets a neutral ink tint and a line-through, never red, and the reader can try again. The explanation follows once the answer is right.

### Glossary term
Terms are inline, underlined with a dotted subject-colour line. Clicking, tapping or pressing Enter opens a popover on the panel colour (12px radius, raised shadow) with a title and definition.

### Authoring architecture
- **Generic parts** live in `components/lesson/`: step-player, scrolly, predict, code-block, state-grid, check, callout, deeper, term, toc and pull-quote. They know nothing about a subject.
- **Lesson format parts**, also generic: level, primer, exercise, explain-back and recap. Nothing in `components/lesson/` outside a subject folder may import from a subject folder or from `lib/<subject>.ts`.
- **Primers** live in `content/primers/<id>.mdx`. A basic that a second subject could need goes there, not in a lesson.
- **Subject parts** live in their own folder, `components/lesson/aes/` and `components/lesson/modes/`: the hero, the Scrolly figure, the Stepper wrapper, the lab and any CSS only they need.
- **Lessons** live in `content/lessons/<subject>/<topic>/<subtopic>/<slug>/`: `lesson.mdx` (prose and figures), `meta.ts` (languages, code sets, levels with their review questions, exercises, glossary, references; `import type` only, because a check loads it), `code/<set>.<ext>` for each language, and `exercises/<name>/`. `npm test` writes `code/<set>.verified.json`.
- **Code markers:** `@step <name>` … `@end` marks a region and a trailing `@note <text>` explains a line. `lib/lesson-code.ts` removes them, records the line maps and highlights with Shiki at build time.

### Writing rules
- **Spell out every acronym at first use**, in the text or the hero caption: "ECB (electronic codebook)". If a title uses initials, its summary gives the full names.
- **Compute every number.** Values shown come from `lib/*.ts` (`lib/aes.ts`, `lib/modes.ts`), and figures call those functions directly. A number typed into prose must be copied from their output, never from memory.
- **Use the same running example** through the hero, figures, code and lab, so the reader can match the bytes.
- **Keep the order:** four levels, 10 to 15 minutes each: the idea, how it works, build it, use it and break it. Then What's next, outside the levels. Titles can change with the subject ("Try it" when there is no code). Sections inside a level are h3. The block modes lesson still uses the older flat order.
- **Start from zero.** The reader knows variables, loops and functions. No term, symbol, hex value or acronym appears before it is explained; basics get one sentence and a Primer.
- **Open with whatever fits the idea:** an everyday analogy, a tiny real example or a problem. If it is an analogy, say where it stops being true.
- **Make each level an end.** Anything a reader must not miss, such as a safety warning, belongs in the level where they could stop.
- **Explain the mistake, not just the answer.** Every Check has a reason per wrong option and hints. Every exercise lists its likely wrong outputs.

### How to add a lesson
1. Add the lesson to `lib/catalog.ts` if it is not there: slug, title, summary, minutes, date, languages.
2. Put the real computation in `lib/<subject>.ts`, with a check in `lib/__checks__/` against published test values. `npm test` runs every `*.check.ts` there.
3. Create the content folder with `lesson.mdx`, `meta.ts` and `code/<set>.*`. Use the same `@step` names in every language. A subject without code leaves `langs` and `code` empty.
   For each exercise add `exercises/<name>/` with `starter` and `solution` in `.ts` and `.py`, an optional `prelude`, and `tests.json` (`ExerciseSpec` in `lib/lesson-types.ts`).
4. Add each code set and its expected output to `SETS` in `lib/__checks__/listings.check.ts`. Its `LESSONS` path covers only `cryptography`, so widen it for a lesson elsewhere. Name a set to run only that one: `node lib/__checks__/listings.check.ts aes`.
5. Build the hero, figure, stepper and lab in `components/lesson/<subject>/`, using the generic parts and the shared classes.
6. Register the lesson in `lib/lessons.ts` (`dir`, `meta`, `Hero`, `load`). Until then its card says "Coming soon".
7. Draw its card in `components/subjects/lesson-motifs.tsx` and add it to `LESSON_ART` under the lesson's slug.
8. Run `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`. CI (`.github/workflows/ci.yml`) runs all four on every push and pull request, and there a missing language tool fails the tests instead of being skipped.

## Do's and Don'ts

### Do:
- **Do** keep blue = data, amber = key, red = locked in every diagram, and draw AES state with the shared State Grid component.
- **Do** centre lesson prose at the 42rem measure, and break figures out with `.l-wide` only when they need the width.
- **Do** give every looping or animated figure a finished static state under `prefers-reduced-motion`.
- **Do** let the subject hue replace signal blue on subject and lesson pages instead of adding a second accent.
- **Do** use the single raised shadow only for floating or primary interactive surfaces.
- **Do** keep the "On this page" control collapsed by default and out of the way of the Stepper.
- **Do** take every lesson size and corner from the tokens in `components/lesson/ui.css`, and use its shared classes first.
- **Do** unfold a code explanation under the line it explains.
- **Do** spell out every acronym at first use, and compute every number shown.
- **Do** keep code colours in the Shiki CSS variables, each at 4.5:1 or better on its pane.

### Don't:
- **Don't** use amber or red outside diagrams. That includes callouts, quiz feedback, links, chrome and syntax colours.
- **Don't** add a SaaS hero (gradient, stat strip, feature-card grid) or metaphor costumes (maps, tables, notebooks).
- **Don't** add side-stripe callouts, hard offset shadows, coloured glows, or uppercase tracked kickers above headings.
- **Don't** set labels or prose numbers in mono. Mono is for bytes and code only.
- **Don't** lock a level, count streaks or scold a reader for a missed review.
- **Don't** wrap a list in cards when hairline rows will do. Cards are for subjects, topics and lessons, each with its own drawing.
