"use client"
// Level 2: where the key sits, why one break reaches everyone, and the sales window.
import { Scrolly } from "../scrolly"
import { Window } from "./delay"
import type { ReactNode } from "react"
import "./drmlimit.css"

const CHAIN: [string, string, boolean][] = [
  ["Server", "holds the key and the rules", false],
  ["License", "the key, locked for one device", false],
  ["CDM on Alice's device", "unlocks it and decrypts", true],
  ["Cable and screen", "the picture, no longer encrypted", true],
  ["Alice's eyes and ears", "light and sound", true],
]

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "chain") return (
    <div className="u-panel">
      <ol className="dl-chain">
        {CHAIN.map(([t, d, here]) => <li key={t} className={here ? "dl-here" : ""}><b>{t}</b>{d}<span className="u-cap">{here ? "The viewer controls this" : "The service controls this"}</span></li>)}
      </ol>
      <p className="u-cap">The last three boxes are on Alice&apos;s side. Whatever protects the key there protects it against its own owner.</p>
    </div>
  )
  if (show === "once") return (
    <div className="u-panel">
      <ol className="dl-chain">
        <li><b>One device broken</b>Its CDM gives up the content key once.</li>
        <li><b>Every viewer of that title</b>The key is the same for everyone. One copy of the film is clear for all of them.</li>
        <li className="dl-here"><b>What the service can do</b>Stop giving that device new licenses, and ask for better hardware next time.</li>
      </ol>
      <p className="u-cap">The service sells one key per title and quality, not one per viewer, so a leak does not stay with the device that leaked it.</p>
    </div>
  )
  return (
    <div className="u-panel">
      <Window broken={20} />
      <p className="u-cap">If a title is broken on day 20, DRM covered 20 of its 90 best-selling days. If it is broken on day 200, it covered all 90. That is what &quot;delay&quot; means here.</p>
    </div>
  )
}

export function DrmlimitScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
