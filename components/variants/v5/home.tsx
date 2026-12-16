"use client"

import { SearchCommand } from "@/components/search-command"
import { VariantSwitcher } from "@/components/variant-switcher"
import { useContinueLearning } from "@/hooks/use-continue-learning"
import { latestLessons } from "@/lib/catalog"
import { Atlas } from "./atlas"
import { Explainer } from "./explainer"
import { GoLink } from "./go-link"
import { Search } from "./search"

function Resume() {
  const recent = useContinueLearning()
  if (!recent.length) return null
  return (
    <nav className="cw-resume cw-plate" aria-label="Continue learning">
      <b>Pick up where you left off</b>
      <ul>{recent.map((e) => <li key={e.id}><GoLink entry={e}>{e.title}</GoLink></li>)}</ul>
    </nav>
  )
}

export function Home() {
  return (
    <>
      <SearchCommand />
      <header className="cw-wrap cw-head">
        <span className="cw-brand">learn.everydaycodings</span>
        <span className="cw-muted">Animated lessons on how technology really works.</span>
      </header>
      <main>
        <section className="cw-wrap cw-top" aria-labelledby="top-h">
          <h1 id="top-h">Take the lid off how things really work.</h1>
          <Search />
          <Resume />
        </section>

        <section className="cw-wrap" aria-labelledby="ex-h">
          <h2 id="ex-h" className="cw-sec-h" style={{ fontSize: "clamp(1.6rem,3.2vw,2.4rem)", fontWeight: 650 }}>Follow one message from plaintext to screen</h2>
          <p className="cw-lede">Scroll. Your own words get locked, licensed and played, so you can see the idea before you read a word about it.</p>
          <Explainer />
        </section>

        <section className="cw-sec" aria-labelledby="map-h">
          <div className="cw-wrap">
            <h2 id="map-h">Every subject, taken apart</h2>
            <p className="cw-lede">Each block is a subject, the parts are its topics, and the numbered callouts are lessons. Pick one to open it.</p>
            <Atlas />
          </div>
        </section>

        <section className="cw-sec" aria-labelledby="new-h">
          <div className="cw-wrap">
            <h2 id="new-h">Latest lessons</h2>
            <ol className="cw-latest">
              {latestLessons.slice(0, 6).map((e) => (
                <li key={e.id}>
                  <GoLink entry={e}>
                    <span className="num cw-muted" style={{ fontSize: "0.85rem" }}>{e.lesson!.added}</span>
                    <span className="ti">{e.title}</span>
                    <span className="meta">{e.path.join(" / ")}</span>
                    <span className="r"><span className="num">{e.lesson!.minutes} min</span><br />{e.lesson!.langs.join(", ")}</span>
                  </GoLink>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>
      <footer className="cw-wrap cw-foot">
        <p>Sample content: lessons here are placeholders while the real ones are written.</p>
      </footer>
      <VariantSwitcher current={5} />
    </>
  )
}
