# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
The reader every lesson is written for is a beginner coder: they know variables, loops and functions, and nothing about the subject or about bits, bytes and hex. Lessons also have to reward working developers and curious members of the public, and the owner uses the site as a public learning notebook.

## Product Purpose
learn.everydaycodings.com teaches any subject through animation, diagrams and runnable-style code. Content is organised as subject → topic → subtopic → lesson. Success: a visitor finds a topic in seconds, gets the intuition from a demo, then goes as deep as they want.

## Positioning
From zero to expert on one page, without being overwhelmed: each lesson is a ladder of levels of 10 to 15 minutes, and every level ends at a place where the reader can stop with something real learned. After a lesson they can explain it, build it, use it at work and answer interview questions about it.

## Operating Context
- Lesson flow: the idea → how it works → build it → use it and break it. Later levels start collapsed and are never locked. Older lessons may still be one open page.
- Exercises run in the page, in TypeScript/JavaScript and Python. Other languages are for reading.
- Questions come back 1, 3 and 7 days after a level is finished.
- Code languages: Python, JavaScript/TypeScript, Go, Rust, C, C++, Java.
- Search is central: a large search on the home page plus a ⌘K palette everywhere.
- Progress is remembered locally in the browser ("continue learning"); no accounts.
- Hierarchy can be previewed in place on the home page and opened as full pages.

## Capabilities and Constraints
- Content authored as MDX in the repo. Claude writes whole lessons with the `new-lesson` skill, so `npm test` has to catch mistakes.
- Animations are code (CSS/SVG/canvas). AI video (Higgsfield) is costly: used rarely, not on the home page.
- Deployment undecided: Vercel or a self-hosted VPS. Avoid platform-only APIs.
- English only.
- Subjects have no fixed boundaries; the catalog must scale to arbitrary subjects.

## Brand Commitments
- Name/domain: learn.everydaycodings.com.
- Theme: dark by default, light available via toggle (owner decision, 2026-12-16).
- Voice: a curious friend who is precise. Warm, plain, exact; no hype.
- Must not feel like: corporate SaaS, hacker cliché (black + neon), a wall of text, or childish.
- Admired references: Bartosz Ciechanowski, Josh Comeau, Brilliant, Stripe/Vercel docs.

## Evidence on Hand
No real lessons yet. Home page variants use labelled sample content; no testimonials, stats or learner counts may be invented.

## Product Principles
1. Show before telling: a moving demo beats a paragraph.
2. Depth is optional, never hidden: every surface offers a way further down.
3. Findability over browsing: search must reach any lesson fast.
4. Developer-honest: real terms, real code, no dumbing down at the deep end.
5. Nothing before it is explained: no term, symbol or acronym appears ahead of its meaning.
6. A wrong answer teaches: say what that particular mistake was, then offer a hint.

## Accessibility & Inclusion
WCAG 2.1 AA contrast, full keyboard navigation, and prefers-reduced-motion respected everywhere (animations must have a static, fully informative state).
