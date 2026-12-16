"use client"

import * as React from "react"
import { GridFourIcon, MagnifyingGlassIcon } from "@phosphor-icons/react"
import { SearchCommand, openSearch } from "@/components/search-command"
import { VariantSwitcher } from "@/components/variant-switcher"
import { useContinueLearning } from "@/hooks/use-continue-learning"
import { latestLessons } from "@/lib/catalog"
import { SubjectBrowser } from "./browser"
import { Demo } from "./demo"
import { LessonRow } from "./go-link"
import { KnowledgeMap } from "./map"
import { Search } from "./search"
import "./notebook.css"

export function NotebookHome() {
  const [grid, setGrid] = React.useState(true)
  const recent = useContinueLearning()

  return (
    <div className="nb" data-grid={grid ? "on" : "off"}>
      <SearchCommand />
      <div className="nb-sheet">
        <header className="nb-head">
          <p className="nb-name">learn.everydaycodings</p>
          <div className="nb-tools">
            <button type="button" className="nb-btn" onClick={() => openSearch()}>
              <MagnifyingGlassIcon aria-hidden /> Search
            </button>
            <button type="button" className="nb-btn" aria-pressed={grid} onClick={() => setGrid((g) => !g)}>
              <GridFourIcon aria-hidden /> Construction grid
            </button>
          </div>
        </header>
        <main>
          <div className="nb-hero">
            <h1>Learn how things really work.</h1>
            <p className="nb-lede">
              A public notebook of animations, diagrams and code. Every lesson goes from a plain intro, to a small demo, to
              building it yourself.
            </p>
            <Search />
          </div>

          {recent.length > 0 && (
            <section aria-labelledby="nb-cont-h" className="nb-sec">
              <h2 id="nb-cont-h">Pick up where you left off</h2>
              <div className="nb-lessons">
                {recent.map((e) => <LessonRow key={e.id} e={e} />)}
              </div>
            </section>
          )}

          <Demo />
          <SubjectBrowser />
          <KnowledgeMap />

          <section aria-labelledby="nb-new-h" className="nb-sec">
            <h2 id="nb-new-h">Latest lessons</h2>
            <div className="nb-lessons">
              {latestLessons.slice(0, 6).map((e) => <LessonRow key={e.id} e={e} />)}
            </div>
          </section>
        </main>
        <footer className="nb-foot">
          <p>learn.everydaycodings. Progress stays in this browser; there are no accounts.</p>
          <p>Sample content: the subjects and lessons shown here are placeholders.</p>
        </footer>
      </div>
      <VariantSwitcher current={1} />
    </div>
  )
}
