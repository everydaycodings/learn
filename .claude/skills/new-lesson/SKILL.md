---
name: new-lesson
description: Write a complete lesson for this site, from topic to passing checks, or convert an old lesson to levels. Use when asked to add, write, upgrade or convert a lesson on any subject.
---

# Write a lesson

Read `KIT.md` beside this file and `PRODUCT.md` first. The kit condenses the lesson parts of `DESIGN.md` and the AES model lesson (`content/lessons/computer-science/cryptography/symmetric/aes-rounds/`): open those only for a question the kit leaves open, and then only the part you need. Every file read stays in context and is paid for again on each later step.

## 1. Decide before writing

Write these down in a few lines and work from them:

- **The one sentence** a reader should be able to say to a friend afterwards.
- **What they need first.** The reader knows variables, loops and functions, nothing else. For each basic: an existing primer in `content/primers/`, a new primer if another subject could use it, or one sentence in the text.
- **The running example.** One small set of real values used in every figure, exercise and listing.
- **How it opens:** analogy, tiny real example, or a problem.
- **The signature interaction:** what the reader can move, and what they see change.
- **The exercises:** 4 to 7 small functions that add up to the whole thing. The first takes about one line. With no code in the subject, use predictions and a playground instead, and leave `langs`, `code` and `exercises` empty.

Ask the user only if the topic itself is ambiguous.

## 2. Build in this order

1. `lib/<subject>.ts` and its check against published values. Every number in the lesson comes from here.
2. Code listings and exercises. Produce each listed mistake by running the broken code, never by guessing its output.
3. Figures and labs, from the generic parts where they fit.
4. `meta.ts`: for each level its promise, minutes, what was learned, and 3 or 4 review questions that test understanding.
5. `lesson.mdx`, level by level.
6. Registration: catalog, `lib/lessons.ts`, card drawing, `SETS` in `listings.check.ts`.

## 3. Levels

| Level | The reader can then | Must contain |
| --- | --- | --- |
| The idea | explain it simply | the opening, primers, one hands-on figure, `ExplainBack` |
| How it works | follow every step | a scroll or step figure, predictions, real terms, `Deeper` for the optional maths |
| Build it | write it from scratch | exercises in order, then the stepper and full listing, common pitfalls, any safety warning |
| Use it and break it | use it at work, answer interviews | the real library or practice, a break-it lab, 6 to 8 interview questions in `Deeper`, `Recap` |

## 4. Check it

- `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.
- In a browser at desktop and phone width, in both themes and with reduced motion: every figure, one exercise solved and one failed in each language, contents links into closed levels.
- Read level 1 as the reader would. Stop at the first word, symbol or number that has not been explained, and fix it.
- Verify facts against the references, and say in your report which claims you could not confirm.
