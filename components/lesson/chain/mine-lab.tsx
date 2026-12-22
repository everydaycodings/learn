"use client"
// Mining lab: block 2 of the running example. Pick the number of zero bits, try nonces by hand, or jump to the first nonce that works.
import { useId, useMemo, useState } from "react"
import { CHAIN, TXS, blockHash, expectedTries, firstNonces, merkleRoot, short, zeroBits } from "@/lib/chain"
import { ZeroHash } from "./blocks"
import "./chain.css"

const MAX = 12
const PREV = CHAIN.hashes[0]
const ROOT = merkleRoot(TXS[1])

export function MineLab() {
  const uid = useId()
  const [k, setK] = useState(8)
  const [nonce, setNonce] = useState(0)
  const first = useMemo(() => firstNonces(PREV, TXS[1], MAX), [])
  const hash = blockHash({ txs: TXS[1], prev: PREV, nonce })
  const bits = zeroBits(hash)
  const ok = bits >= k
  return (
    <section className="chain-lab u-panel" aria-label="Mine a block">
      <p className="u-cap">Block 2: “{TXS[1][0]}”. It points at {short(PREV)}… and its Merkle root is {short(ROOT)}….</p>
      <div className="chain-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-k`}>Zero bits needed: {k}</label>
          <input id={`${uid}-k`} className="u-range" type="range" min={0} max={MAX} value={k} onChange={(e) => setK(+e.target.value)} aria-valuetext={`${k} zero bits`} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-n`}>Nonce</label>
          <input id={`${uid}-n`} type="number" min={0} max={999999} inputMode="numeric" value={nonce} onChange={(e) => setNonce(Math.max(0, Math.min(999999, Math.floor(+e.target.value || 0))))} />
        </div>
      </div>
      <div className="chain-ctl">
        <button type="button" className="u-btn-quiet" onClick={() => setNonce(nonce + 1)}>Try the next nonce</button>
        <button type="button" className="u-btn" onClick={() => setNonce(first[k])}>Jump to the first nonce that works</button>
        <button type="button" className="u-btn-quiet" onClick={() => setNonce(0)}>Back to 0</button>
      </div>
      <p className="mono chain-hash">hash: <ZeroHash hash={hash} />{hash.slice(10, 22)}…</p>
      <p className="u-verdict" role="status">
        Nonce {nonce} gives a hash with {bits} leading zero bits. {ok ? `That is at least ${k}, so the block is valid at this difficulty.` : `That is fewer than ${k}, so the block is not valid yet.`}
      </p>
      <div className="chain-scroll">
        <table className="chain-tbl">
          <caption>This one block, mined at each difficulty. One block is one sample, so it can be far from the average.</caption>
          <thead><tr><th scope="col">Zero bits</th><th scope="col">Tries this block needed</th><th scope="col">Average tries, 2 to the power of the bits</th></tr></thead>
          <tbody>
            {first.map((n, kk) => (
              <tr key={kk} className={kk === k ? "is-now" : ""}>
                <th scope="row">{kk}{kk === k ? " (selected)" : ""}</th>
                <td className="num">{n + 1}</td>
                <td className="num">{expectedTries(kk)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
