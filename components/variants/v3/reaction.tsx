"use client"

import { useState } from "react"
import { PlusIcon, ArrowRightIcon } from "@phosphor-icons/react"
import { bits, hex, xorBytes } from "@/lib/cipher"

const Bits = ({ b, vs: r }: { b: number; vs?: number }) => (
  <span className="pt-bits pt-mono">
    {bits(b).split("").map((c, i) => {
      const flipped = r !== undefined && c !== bits(r)[i]
      return <i key={`${i}${c}`} data-flip={flipped ? "" : undefined}>{c}</i>
    })}
  </span>
)

/** Plaintext + Key combine into Ciphertext; every byte is XORed bit by bit. */
export function Reaction() {
  const [text, setText] = useState("hello, tile")
  const [key, setKey] = useState("key")
  const { plain, keyStream, cipher } = xorBytes(text, key)
  const back = new TextDecoder().decode(Uint8Array.from(cipher.map((c, i) => c ^ keyStream[i])))
  return (
    <div className="pt-react">
      <div className="pt-react-row">
        <label className="pt-rtile" style={{ "--h": 65 } as React.CSSProperties}>
          <span className="pt-sym">Pt</span>
          <span className="pt-rname">Plaintext</span>
          <input value={text} maxLength={12} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        </label>
        <PlusIcon weight="bold" className="pt-op" aria-label="combined with" role="img" />
        <label className="pt-rtile" style={{ "--h": 295 } as React.CSSProperties}>
          <span className="pt-sym">Ky</span>
          <span className="pt-rname">Key</span>
          <input value={key} maxLength={8} onChange={(e) => setKey(e.target.value)} spellCheck={false} />
        </label>
        <ArrowRightIcon weight="bold" className="pt-op" aria-label="gives" role="img" />
        <div className="pt-rtile" style={{ "--h": 150 } as React.CSSProperties} aria-live="polite">
          <span className="pt-sym">Ct</span>
          <span className="pt-rname">Ciphertext</span>
          <output className="pt-mono">{cipher.map(hex).join(" ") || "no bytes"}</output>
        </div>
      </div>
      <div className="pt-bytes" tabIndex={0} role="region" aria-label="Byte by byte view, scrolls sideways">
        {plain.length === 0 && <p>Type something in the Plaintext tile to start the reaction.</p>}
        {plain.map((p, i) => (
          <div className="pt-byte" key={i}>
            <b aria-hidden>{p > 32 && p < 127 ? String.fromCharCode(p) : "·"}</b>
            <span className="pt-mono pt-hex">{hex(p)}</span>
            <Bits b={p} />
            <span className="pt-xor pt-mono" aria-hidden>xor {hex(keyStream[i])}</span>
            <Bits b={keyStream[i]} />
            <span className="pt-eq" aria-hidden />
            <Bits b={cipher[i]} vs={p} />
            <span className="pt-mono pt-hex">{hex(cipher[i])}</span>
          </div>
        ))}
      </div>
      <p className="pt-react-note">
        Highlighted bits flipped because the key had a 1 there. Run the same key over the ciphertext and the tile gives back{" "}
        <q className="pt-mono">{back}</q>.
      </p>
    </div>
  )
}
