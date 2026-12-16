import { Home } from "@/components/variants/v5/home"
import { onest } from "@/components/variants/v5/fonts"
import "@/components/variants/v5/cutaway.css"

export default function Page() {
  return (
    <div className={`${onest.variable} cw`}>
      <Home />
    </div>
  )
}
