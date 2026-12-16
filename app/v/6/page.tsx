import type { Metadata } from "next"
import { SearchCommand } from "@/components/search-command"
import { VariantSwitcher } from "@/components/variant-switcher"
import { onest } from "@/components/variants/v6/fonts"
import { CutawayFigure } from "@/components/variants/v6/figure"
import { LatestLessons, SubjectIndex } from "@/components/variants/v6/sections"
import { Header, HeroSearch, Resume } from "@/components/variants/v6/top"
import "@/components/variants/v6/v6.css"

export const metadata: Metadata = { title: "learn.everydaycodings: see how technology really works" }

export default function Page() {
  return (
    <div className={`v6 ${onest.variable}`}>
      <Header />
      <main>
        <section className="v6-hero" aria-labelledby="v6-title">
          <div className="v6-wrap">
            <div>
              <h1 id="v6-title">Take the lid off how things really work.</h1>
              <p className="v6-lede">
                Short, animated lessons on encryption, streaming, networks and the maths underneath. Each one starts with the
                intuition and ends with code you can write yourself.
              </p>
              <HeroSearch />
              <Resume />
            </div>
            <CutawayFigure />
          </div>
        </section>
        <SubjectIndex />
        <LatestLessons />
      </main>
      <footer className="v6-foot">
        <div className="v6-wrap">
          <span>learn.everydaycodings</span>
          <span>Sample content: these subjects and lessons are placeholders.</span>
        </div>
      </footer>
      <SearchCommand />
      <VariantSwitcher current={6} />
    </div>
  )
}
