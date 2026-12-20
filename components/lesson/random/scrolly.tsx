"use client"
// The secure generator, step by step. `show` is one of events, pool, key, output, erase, reseed.
import { Scrolly } from "../scrolly"
import "./rnd.css"

const BOXES = [
  { id: "events", title: "Unpredictable events", note: "timing of interrupts, keystrokes and disk reads, and the CPU's own random instruction where it has one", key: false },
  { id: "pool", title: "Input pool", note: "everything is hashed into one running hash", key: false },
  { id: "key", title: "Generator key", note: "taken from the pool once it holds enough entropy", key: true },
  { id: "output", title: "Output bytes", note: "the key is stretched into a stream with ChaCha20", key: false },
  { id: "erase", title: "Replace the key", note: "part of the stream becomes the new key, the old key is wiped", key: true },
] as const
const HERE: Record<string, string[]> = {
  events: ["events"], pool: ["events", "pool"], key: ["pool", "key"], output: ["key", "output"], erase: ["output", "erase"], reseed: ["events", "pool", "key"],
}
const CAPTION: Record<string, string> = {
  events: "Step 1: collect events", pool: "Step 2: hash them into a pool", key: "Step 3: pool becomes a key", output: "Step 4: stretch the key", erase: "Step 5: replace the key", reseed: "Step 6: add fresh events and start again",
}

function PipeFigure({ show }: { show: string; cycle: boolean }) {
  const here = HERE[show] ?? []
  return (
    <figure className="scr-f" role="group" aria-label="How a secure generator works">
      <figcaption>{CAPTION[show] ?? "A secure generator"}</figcaption>
      <ol className="rnd-pipe">
        {BOXES.map((b, i) => (
          <li key={b.id} className={`${here.includes(b.id) ? "is-here" : ""} ${b.key ? "is-key" : ""}`} aria-current={here.includes(b.id) ? "step" : undefined}>
            <b>{i + 1}. {b.title}</b>
            <span>{b.note}</span>
          </li>
        ))}
      </ol>
    </figure>
  )
}

export const RandomScrolly = ({ children }: { children: React.ReactNode }) => <Scrolly Figure={PipeFigure}>{children}</Scrolly>
