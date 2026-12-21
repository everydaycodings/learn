# Lesson kit: everything needed to write a lesson, in one file

Read this instead of `DESIGN.md` and the whole AES lesson. It holds their lesson rules, every generic part's props, the file formats and the page skeleton. Open another file only when this one does not answer a question, and then only the part you need (`grep -n`, `sed -n a,bp`). Never read `lib/__checks__/listings.check.ts` or any other large file whole.

Paths: lessons live in `content/lessons/<subject>/<topic>/<subtopic>/<slug>/`, subject parts in `components/lesson/<folder>/`, numbers in `lib/<lib>.ts`.

## Files of one lesson

```
lib/<lib>.ts                      every number the lesson shows comes from here
lib/__checks__/<lib>.check.ts     checks lib against published vectors (RFC, NIST), says where each is from
components/lesson/<folder>/       hero.tsx, scrolly.tsx, stepper.tsx, labs, data.ts, <prefix>.css
<content dir>/meta.ts             levels, review questions, glossary, references
<content dir>/lesson.mdx          prose and figures, level by level
<content dir>/code/<set>.{py,c,rs,go,ts}   listings; npm test writes <set>.verified.json
<content dir>/exercises/<name>/   starter.{ts,py} solution.{ts,py} [prelude.{ts,py}] tests.json
```

Registration: `lib/catalog.ts` (slug, title, summary, minutes, date, languages), `lib/lessons.ts` (`dir`, `meta`, `Hero`, `load`), card drawing in `components/subjects/lesson-motifs.tsx` under `LESSON_ART`, and listing sets in `lib/__checks__/listings.check.ts`.

## meta.ts

`import type` only (a Node check loads it). Types from `lib/lesson-types.ts`:

```ts
import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"
const langs: LangId[] = ["python", "c", "rust", "go", "ts"]     // [] when the subject has no code
const glossary: Record<string, GlossaryEntry> = { xor: { term: "XOR", definition: "..." } }
const levels: LevelMeta[] = [{
  id: "idea",            // then "how", "build", "expert"
  title: "The idea",
  promise: "one line: what the reader can do afterwards",
  minutes: 12,           // 10 to 15
  learned: ["shown at the stopping point", "..."],
  review: [{ id: "q1", question: "...", options: ["a", "b", "c"], answer: 1, why: "..." }],  // 3 or 4, test understanding
}]
const references: Reference[] = [{ title: "RFC 1234", href: "https://...", note: "optional" }]  // 3 to 5 primary sources you opened
export const meta: LessonMeta = { langs, code: ["<set>", "<set2>"], exercises: ["first", "second"], levels, glossary, references }
```

## Exercises

One folder per exercise, in the order of `meta.exercises`. 4 to 7, adding up to the whole thing; the first takes about one line. Starter and solution open with the same one-line comment saying what the function does. The starter is the solution with the hard part missing and a `# not finished: <question>` hint. `prelude` holds code the reader is given (a table, a helper).

`tests.json` (`ExerciseSpec`). Tests travel as JSON, shared by both languages: no BigInt, numbers below 2^53 (in TS keep intermediate products below 2^53 too, or use strings).

```json
{
  "title": "xtime: multiply a byte by 2",
  "entry": { "ts": "xtime", "python": "xtime" },
  "hints": ["small", "bigger", "nearly the answer, in both languages"],
  "tests": [{ "name": "FIPS-197 example: 0x57 times 2 is 0xae", "args": [87], "expected": 174 }],
  "mistakes": [{ "test": 0, "output": 92, "why": "what the reader did wrong and where to look" }]
}
```

Every `mistakes[].output` comes from running the broken code.

## Listings

Each set exists in all five languages with the same `@step` names, prints the same output, and that output is the `expect` of its entry:

```
# @step sub-bytes
def sub_bytes(state):
    return [SBOX[b] for b in state]  # @note Explanation shown under this line when clicked.
# @end
```

Registration in `listings.check.ts` (find the lines with `grep -n`, add with a small Edit):

```ts
// in ALL_SETS
{ dir: "hashing/merkle-trees", set: "merkle", expect: ["exact stdout, \n-joined"] },
// in RUST_DEPS, only when the Rust listing needs crates; pin with =
merkle: 'sha2 = "=0.10.8"\nhex = "=0.4.3"',
```

Run one set: `node lib/__checks__/listings.check.ts <set>`. Go uses the standard library only (no go.mod); C links `-lcrypto` (OpenSSL 3.0); Python may use `cryptography` 43.0.3 only; Node 24 built-ins.

## Generic parts (components/lesson/)

| Import | Props | Use |
| --- | --- | --- |
| `Level` from `level` | `id` | wraps one level; title, promise, minutes come from meta |
| `Primer` from `primer` | `id`: bits-and-bytes, hex, xor, rotate, modulo | two-minute closed explainer of a basic |
| `Term` from `term` | `id` (glossary key), children | dotted term with popover |
| `Check` from `check` | `question`, `options[]`, `answer` (index), `whys` (reason per option, null for the right one), `hints[]`, children = explanation shown once right | self-check quiz |
| `Predict` from `predict` | `answer` (value), `hint`, `why`, `reveal?`, and either `choices: {value,label,mono?}[]` or `pick: ({guess,revealed,answer}) => ReactNode`; children = the question | commit to a guess, then reveal |
| `Deeper` from `deeper` | `title` (the question it answers) | optional maths or history; main text must stand without it |
| `Callout` from `callout` | `kind`: note, pitfall, security; `title` | quiet tinted panel |
| `PullQuote` from `pull-quote` | children | the line worth remembering; at most two per lesson |
| `CodeBlock` from `code-block` | `listings={props.code.<set>}`, `checkedLabel` (always pass it: what was really checked), `activeRegion?` | tabbed listing |
| `Exercise` from `exercise` | `data={props.exercises["<name>"]}`, children = one-sentence task | runnable exercise |
| `ExplainBack` from `explain-back` | `prompt`, `points[]` (checklist), children = model answer | end of levels 1 and 2 |
| `Recap` from `recap` | `title`, children (h4 groups of bullets) | end of level 4, printable |
| `Scrolly`, `ScrollyStep` from `scrolly` | `Scrolly`: `Figure: ComponentType<{show, cycle}>`; `ScrollyStep`: `show` | sticky figure that changes per step |
| `StepPlayer` from `step-player` | `label`, `listings`, `steps: PlayerStep[]`, `checkedLabel`, `ticks?`, `header?` | code and diagram moving together |
| `StateGrid` from `state-grid` | `bytes`, `label`, `tone`: data, key, lock; `highlight?`, `ring?`, … | only for a 16-byte block drawn as 4×4 |

`PlayerStep = { title, region (an @step name), figure, text, extra? }`. Also `useCycle(n, ms, on)` from `scrolly` for looping heroes.

### Subject wrappers (the pattern every lesson uses)

```tsx
// components/lesson/<folder>/scrolly.tsx
"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import "./<prefix>.css"
function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "first") return <First />
  return <Second />
}
export function XyzScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }

// components/lesson/<folder>/stepper.tsx
"use client"
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
export function XyzStepper({ listings }: { listings: CodeListing[] }) {
  const [input, setInput] = useState(DEFAULT)          // live input with a working default and a reset
  const steps: PlayerStep[] = useMemo(() => [
    { title: "Hash one file", region: "leaf", figure: <Fig v={...} />, text: <p>…computed values…</p> },
  ], [input])
  return <StepPlayer label="…" listings={listings} steps={steps} checkedLabel="Checked against RFC …" header={<input … />} />
}
```

The hero is exported under the name `lib/lessons.ts` already uses, loops the main idea with a pause control, and has a finished static layout under reduced motion (if it differs, render both and let a CSS motion query choose). Give every icon in a hero an explicit width and height.

## lesson.mdx skeleton

```mdx
import { XyzScrolly } from "@/components/lesson/<folder>/scrolly"
import { ScrollyStep } from "@/components/lesson/scrolly"
import { Level } from "@/components/lesson/level"
… one import per part used …

<Level id="idea">

### A short h3 that opens with an analogy, tiny real example or problem

Prose. <Term id="xor">XOR</Term> …

<Primer id="xor" />

<SignatureFigure />

<Check question="…" options={["…", "…"]} answer={1} whys={["…", null]} hints={["…"]}>
Why the answer is right.
</Check>

<ExplainBack prompt="…" points={["…", "…"]}>
Model answer.
</ExplainBack>

</Level>

<Level id="how">
### … then <XyzScrolly><ScrollyStep show="first"> prose, <Predict …>, <Deeper …> </ScrollyStep> … </XyzScrolly>
Checks, ExplainBack.
</Level>

<Level id="build">
### Step by step
<Exercise data={props.exercises["first"]}>One-sentence task.</Exercise>
### See it run
<div className="l-wide">
  <XyzStepper listings={props.code.xyz} />
</div>
### The full listing
<div className="l-wide">
  <CodeBlock listings={props.code.xyz} checkedLabel="Checked against RFC …" />
</div>
<Callout kind="pitfall" title="Where first implementations go wrong">…</Callout>
Check. <Callout kind="security" …> when a safety warning applies.
</Level>

<Level id="expert">
### Use it in real code (the real library), a break-it lab, a second CodeBlock if needed
### Interview questions
<Deeper title="…question…">answer</Deeper>   ← 6 to 8 of these
<Recap title="X on one page">#### group, bullets</Recap>
</Level>

## What's next

One paragraph naming and linking the next lesson in the catalog order, then one small challenge.
```

Level contents, required:

| Level | The reader can then | Must contain |
| --- | --- | --- |
| idea | explain it simply | the opening, primers, one hands-on figure, `ExplainBack` |
| how | follow every step | a scroll or step figure, predictions, real terms, `Deeper` for optional maths |
| build | write it from scratch | exercises in order, then the stepper and full listing, pitfalls, any safety warning |
| expert | use it at work, answer interviews | the real library or practice, a break-it lab, 6 to 8 interview questions in `Deeper`, `Recap` |

MDX traps: no Markdown tables (use an HTML `<table>` with your prefixed class); backticks inside JSX attributes show literally (use `<code>`); write `&apos;` inside JSX strings in .tsx; long unbroken numbers spill on a phone ("a number with 39 digits, about 3.4 × 10³⁸").

## Styling

CSS is global: start every class with your prefix. Take sizes and corners from the tokens in `components/lesson/ui.css`, never raw font-size or border-radius. Shared classes first:

| Class | What it is |
| --- | --- |
| `u-panel` | the one panel: quiz, prediction, lab, figure |
| `u-btn`, `u-btn-quiet`, `u-link`, `u-icon` | primary, quiet, text and round icon buttons |
| `u-choice` | an answer option |
| `u-field`, `u-err`, `u-toggle` | labelled input, its error, checkbox with a name |
| `u-stats` | a row of big numbers, the first in blue |
| `u-range` | the one slider |
| `u-verdict` | the sentence a lab concludes with |
| `u-cap`, `u-why` | small caption, explanation text |
| `mono`, `num` | bytes and code; numbers in prose and tables (never mono for labels) |
| `l-wide` | wrapper that lets a figure break out of the 42rem measure |

Colour: blue = data, amber = key or secret, red = locked data, and only inside diagrams (never in callouts, feedback, links or text). Never rely on colour alone. Never call a figure "dark" or "pale": themes swap.

Figures: every animation has a finished static state under reduced motion. Every control works by keyboard, has a label and is at least 44px. Interactive figures announce results in text. No random or time at render, and round SVG coordinates (hydration). Grids need `minmax(0, 1fr)` or `min-width: 0` so nothing spills out of its panel.

## Writing rules

- The reader knows variables, loops and functions, nothing else. No term, symbol, acronym or hex value before it is explained; spell out every acronym at first use. Level 1 has no unexplained maths. Explain powers such as 2²⁵⁶ in words the first time.
- Compute every number: values in prose, tests, notes and review questions are copied from running code, and figures call `lib/<lib>.ts` directly.
- One running example, the same values in the hero, figures, exercises, listing and lab.
- If it opens with an analogy, say where the analogy stops being true.
- Each level is an end: anything a reader must not miss, such as a safety warning, sits in the level where they could stop.
- Explain the mistake: every Check has a reason per wrong option and hints; every exercise lists its likely wrong outputs.
- Plain, warm, exact. Short sentences, no hype, no em dashes, no "it's not X, it's Y" slogans.
- Earlier lessons may be linked, with a one-sentence recap so the page stands alone.
