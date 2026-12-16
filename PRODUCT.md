# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Curious members of the public and software developers who want to understand how technical things actually work (encryption, DRM, networking, systems, maths, science). Also the owner, who uses the site as a public learning notebook.

## Product Purpose
learn.everydaycodings.com teaches any subject through animation, diagrams and runnable-style code. Content is organised as subject → topic → subtopic → lesson. Success: a visitor finds a topic in seconds, gets the intuition from a demo, then goes as deep as they want.

## Positioning
Intuition first, then depth, then "build it yourself": every lesson moves from a plain intro, to an in-a-nutshell animated demo, to technical terms with animated diagrams, to implementation code explained line by line in several languages.

## Operating Context
- Lesson flow: introduction → nutshell demo → deep dive (terms, animated diagrams) → implement-it-yourself code with line-by-line explanation.
- Code languages: Python, JavaScript/TypeScript, Go, Rust, C, C++, Java.
- Search is central: a large search on the home page plus a ⌘K palette everywhere.
- Progress is remembered locally in the browser ("continue learning"); no accounts.
- Hierarchy can be previewed in place on the home page and opened as full pages.

## Capabilities and Constraints
- Content authored as MDX in the repo (pipeline not built yet).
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

## Accessibility & Inclusion
WCAG 2.1 AA contrast, full keyboard navigation, and prefers-reduced-motion respected everywhere (animations must have a static, fully informative state).
