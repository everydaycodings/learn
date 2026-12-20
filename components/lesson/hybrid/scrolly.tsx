"use client"
// The figure for the level 2 scrolly: sender on one side, receiver on the other, one stage at a time, with the running example.
import type { ReactNode } from "react"
import { ALICE_E, BOB, CHUNK_SIZE, FILE, HEADER_TEXT, TOY, chunksOf, counterNonce, decap, deriveKey, encap, openFile, sealFile, text, toHex } from "@/lib/hybrid"
import { Scrolly } from "../scrolly"
import { Num, Run } from "./bytes"
import "./hy.css"

const { enc, shared } = encap(BOB.pk, ALICE_E)
const bobShared = decap(enc, BOB.sk)!
const key = deriveKey(shared, enc, BOB.pk)
const pkg = sealFile(BOB.pk, ALICE_E, chunksOf(FILE))
const opened = openFile(BOB.sk, BOB.pk, pkg)
const ORDER = ["publish", "throwaway", "agree", "derive", "seal", "open"]

function HybridFigure({ show }: { show: string }) {
  const at = ORDER.indexOf(show)
  return (
    <figure className="scr-f" role="group" aria-label={`Sender and receiver, stage ${at + 1} of ${ORDER.length}`}>
      <figcaption>Alice (sender) and Bob (receiver), with the running example</figcaption>
      <div className="hy-fig">
        <div className="hy-card is-quiet">
          <h4>Agreed in public</h4>
          <div className="hy-nums"><Num label="clock" value={TOY.p} /><Num label="base" value={TOY.g} />{at >= 0 && <Num label="Bob's public number" value={BOB.pk} />}</div>
        </div>
        <div className="hy-cols">
          <div className="hy-card">
            <h4>Alice</h4>
            {at >= 1 && <div className="hy-nums"><Num label="throwaway" value={ALICE_E} tone="key" /><Num label="enc = 5^6 mod 23" value={enc} /></div>}
            {at >= 2 && <div className="hy-nums"><Num label={`${BOB.pk}^${ALICE_E} mod 23`} value={shared} tone="key" /></div>}
            {at >= 3 && <Run bytes={key} tone="key" label="Alice's key" max={8} />}
            {at >= 4 && <><span className="u-cap">Chunk 1 of {pkg.chunks.length}, nonce {toHex(counterNonce(0, false))}</span><Run bytes={pkg.chunks[0]} tone="lock" label="First locked chunk" max={10} /></>}
          </div>
          <div className="hy-card">
            <h4>Bob</h4>
            {at >= 0 && <div className="hy-nums"><Num label="private number" value={BOB.sk} tone="key" /></div>}
            {at >= 2 && <div className="hy-nums"><Num label={`${enc}^${BOB.sk} mod 23`} value={bobShared} tone="key" /></div>}
            {at >= 3 && <Run bytes={deriveKey(bobShared, enc, BOB.pk)} tone="key" label="Bob's key" max={8} />}
            {at >= 5 && <p className="hy-text">{opened.plain ? text(opened.plain.flat()) : ""}</p>}
          </div>
        </div>
        {at >= 1 && (
          <div className="hy-wire">
            <span className="u-cap">What crosses the wire{at >= 4 ? `: enc ${enc}, then ${pkg.chunks.length} locked chunks of at most ${CHUNK_SIZE} bytes, file name "${HEADER_TEXT}" as the header` : `: enc ${enc}`}</span>
          </div>
        )}
        {at >= 5 && <p className="u-verdict">Same key on both sides, so every chunk passes its check.</p>}
      </div>
    </figure>
  )
}

export const HybridScrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={HybridFigure}>{children}</Scrolly>
