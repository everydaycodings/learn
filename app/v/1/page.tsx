import type { Metadata } from "next"
import { NotebookHome } from "@/components/variants/v1/home"
import { nbMono, nbSans } from "@/components/variants/v1/fonts"

export const metadata: Metadata = { title: "learn.everydaycodings: lab notebook" }

export default function Page() {
  return (
    <div className={`${nbSans.variable} ${nbMono.variable}`}>
      <NotebookHome />
    </div>
  )
}
