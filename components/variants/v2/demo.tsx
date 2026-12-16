"use client"

import { useEffect, useState } from "react"
import { ArrowClockwiseIcon } from "@phosphor-icons/react"
import { hex, xorBytes } from "@/lib/cipher"
import { useReducedMotion } from "./transit-map"

const STOPS = ["Plaintext", "XOR key", "Ciphertext"] as const

export function MessageInTransit() {
  const [text, setText] = useState("meet at noon")
  const [key, setKey] = useState("key")
  const [run, setRun] = useState(0)
  const [prog, setProg] = useState({ sig: "", stage: 0 })
  const reduced = useReducedMotion()
  const sig = `${text}|${key}|${run}`
  const stage = reduced ? 2 : prog.sig === sig ? prog.stage : 0
  const { plain, keyStream, cipher } = xorBytes(text, key)

  useEffect(() => {
    if (reduced) return
    const a = setTimeout(() => setProg({ sig, stage: 1 }), 900)
    const b = setTimeout(() => setProg({ sig, stage: 2 }), 2400)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [sig, reduced])

  const cols = [plain, keyStream, cipher]
  const cargo = stage === 0 ? text || "…" : stage === 1 ? `⊕ ${key || "\\0"}` : cipher.slice(0, 5).map(hex).join(" ") + (cipher.length > 5 ? " …" : "")
  const field = "h-11 w-full rounded-md border border-(--rule) bg-(--panel) px-3 text-base text-(--ink) placeholder:text-(--mute) focus-visible:outline-2"

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-12">
      <div className="space-y-4">
        <p className="max-w-[44ch] text-(--mute)">
          Type a message and put it on the train. At the key stop, each byte is XORed with the key, and what arrives is unreadable until the same key is applied again.
        </p>
        <label className="block text-sm font-semibold">
          Message
          <input value={text} maxLength={14} onChange={(e) => setText(e.target.value)} className={`${field} mt-1.5`} spellCheck={false} />
        </label>
        <label className="block text-sm font-semibold">
          Key
          <input value={key} maxLength={6} onChange={(e) => setKey(e.target.value)} className={`${field} mt-1.5 mono`} spellCheck={false} />
        </label>
        <button
          type="button"
          onClick={() => setRun((r) => r + 1)}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-(--ink) px-4 text-sm font-semibold text-(--g) hover:opacity-90"
        >
          <ArrowClockwiseIcon weight="bold" aria-hidden /> Send again
        </button>
      </div>

      <div>
        <div className="relative mx-4 mb-3 mt-2 h-14" aria-hidden="true">
          <div className="absolute inset-x-[16.67%] top-1/2 h-3 -translate-y-1/2 rounded-full bg-(--l1)" />
          {[0, 50, 100].map((p, i) => (
            <span key={p} className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3.5px] border-(--ink) bg-white" style={{ left: `${16.67 + p * 0.6667}%`, outline: stage === i ? "3px solid var(--l1)" : "none", outlineOffset: 2 }} />
          ))}
          <div className="train absolute top-1/2 z-10 -translate-x-1/2 -translate-y-[calc(50%+22px)] whitespace-nowrap rounded-md border-2 border-(--ink) bg-white px-2 py-0.5 text-xs font-bold text-[#13161b] mono" style={{ left: `${16.67 + stage * 33.33}%` }}>
            {cargo}
          </div>
        </div>
        <p className="sr-only" aria-live="polite">{`The message is at ${STOPS[stage]}.`}</p>
        <div className="grid grid-cols-3 gap-3">
          {STOPS.map((name, i) => (
            <div key={name} className={`rounded-md border border-(--rule) p-3 ${stage === i ? "flash bg-(--panel)" : ""}`}>
              <h3 className="text-sm font-bold">{name}</h3>
              <ul className="mt-2 flex flex-wrap gap-1.5 mono text-sm" aria-label={`${name} bytes in hex`}>
                {cols[i].map((b, k) => (
                  <li key={k} className="rounded bg-(--g) px-1.5 py-0.5 ring-1 ring-(--rule)">
                    {hex(b)}
                  </li>
                ))}
              </ul>
              {i === 0 && <p className="mt-2 text-xs text-(--mute)">{plain.length} bytes in UTF-8</p>}
              {i === 1 && <p className="mt-2 text-xs text-(--mute)">key repeated to fit</p>}
              {i === 2 && <p className="mt-2 text-xs text-(--mute)">plain ⊕ key, byte by byte</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
