"use client"
// The figure for the level 2 scrolly: the running example, one stage at a time.
import type { ReactNode } from "react"
import { EXAMPLE, publicValue, sharedSecret } from "@/lib/dh"
import { Scrolly } from "../scrolly"
import { Num } from "./parts"
import "./dh.css"

const { p, g, a, b } = EXAMPLE
const A = publicValue(g, a, p), B = publicValue(g, b, p)
const S = sharedSecret(B, a, p)
const ORDER = ["setup", "secrets", "send", "combine", "same"]

function DhFigure({ show }: { show: string }) {
  const at = ORDER.indexOf(show)
  return (
    <figure className="scr-f" role="group" aria-label={`The exchange, stage ${at + 1} of ${ORDER.length}`}>
      <figcaption>Alice and Bob, with the running example</figcaption>
      <div className="dh-fig">
        <div className="dh-row"><span className="u-cap">Agreed in public</span><div className="dh-nums"><Num label="clock" value={p} /><Num label="base" value={g} /></div></div>
        {at >= 1 && (
          <div className="dh-cols">
            <div className="dh-row"><span className="u-cap">Alice keeps</span><Num label="secret a" value={a} tone="key" /></div>
            <div className="dh-row"><span className="u-cap">Bob keeps</span><Num label="secret b" value={b} tone="key" /></div>
          </div>
        )}
        {at >= 2 && (
          <div className="dh-cols">
            <div className="dh-row"><span className="u-cap">Alice sends</span><p className="dh-eq">{g}<sup>{a}</sup> mod {p} = <b>{A}</b></p></div>
            <div className="dh-row"><span className="u-cap">Bob sends</span><p className="dh-eq">{g}<sup>{b}</sup> mod {p} = <b>{B}</b></p></div>
          </div>
        )}
        {at >= 3 && (
          <div className="dh-cols">
            <div className="dh-row"><span className="u-cap">Alice computes</span><p className="dh-eq">{B}<sup>{a}</sup> mod {p} = <b>{sharedSecret(B, a, p)}</b></p></div>
            <div className="dh-row"><span className="u-cap">Bob computes</span><p className="dh-eq">{A}<sup>{b}</sup> mod {p} = <b>{sharedSecret(A, b, p)}</b></p></div>
          </div>
        )}
        {at >= 4 && <div className="dh-same"><Num label="shared secret" value={S} tone="key" hot /><span className="u-verdict">Both sides hold {S}. It was never sent.</span></div>}
        {at >= 2 && (
          <div className="dh-eve">
            <span className="u-cap">An eavesdropper has seen</span>
            <div className="dh-nums"><Num label="clock" value={p} /><Num label="base" value={g} /><Num label="Alice sent" value={A} /><Num label="Bob sent" value={B} /></div>
          </div>
        )}
      </div>
    </figure>
  )
}

export const DhScrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={DhFigure}>{children}</Scrolly>
