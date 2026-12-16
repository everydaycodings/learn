import Link from "next/link"
import { VARIANTS } from "@/lib/variants"

// Review index: links the five home page variants. Replace with the chosen variant.
export default function Page() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-20">
      <h1 className="text-4xl font-semibold tracking-tight text-balance">Home page variants for learn.everydaycodings</h1>
      <p className="mt-4 max-w-prose text-muted-foreground">
        Same content, different worlds. Open each, try the search (⌘K or /), play with the demo, and pick the one that feels like yours.
      </p>
      <ol className="mt-12 divide-y border-y">
        {VARIANTS.map((v) => (
          <li key={v.n}>
            <Link href={`/v/${v.n}`} className="group flex items-baseline gap-6 py-6 focus-visible:outline-2 focus-visible:outline-offset-4">
              <span className="w-6 text-muted-foreground tabular-nums">{v.n}</span>
              <span>
                <span className="block text-xl font-medium group-hover:underline group-hover:underline-offset-4">{v.name}</span>
                <span className="mt-1 block text-muted-foreground">{v.thesis}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </main>
  )
}
