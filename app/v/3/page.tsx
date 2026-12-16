import { Home } from "@/components/variants/v3/home"
import { bricolage, martian } from "@/components/variants/v3/fonts"
import "@/components/variants/v3/v3.css"

export const metadata = { title: "learn.everydaycodings: periodic table of concepts" }

export default function Page() {
  return (
    <div className={`pt ${bricolage.variable} ${martian.variable}`}>
      <Home />
    </div>
  )
}
