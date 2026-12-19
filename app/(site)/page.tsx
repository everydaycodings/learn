import { CutawayFigure } from "@/components/home/cutaway-figure"
import { HeroSearch, Resume, ReviewDue } from "@/components/home/hero"
import { allReviewQuestions } from "@/components/review/questions"
import { LatestLessons, SubjectGrid } from "@/components/home/sections"

export default function HomePage() {
  return (
    <>
      <section className="s-hero" aria-labelledby="home-title">
        <div className="s-wrap">
          <div>
            <h1 id="home-title">Take the lid off how things really work.</h1>
            <p className="s-lede">
              Short, animated lessons on encryption, streaming, networks and the maths underneath. Each one starts with the
              intuition and ends with code you can write yourself.
            </p>
            <HeroSearch />
            <Resume />
            <ReviewDue known={allReviewQuestions().map((q) => q.id)} />
          </div>
          <CutawayFigure />
        </div>
      </section>
      <SubjectGrid />
      <LatestLessons />
    </>
  )
}
