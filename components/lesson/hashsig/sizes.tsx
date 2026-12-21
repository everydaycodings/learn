// SLH-DSA parameter sets and familiar signatures, straight from lib/hashsig.ts (checked against FIPS 205 Table 2).
import { CLASSIC, SLH_SETS } from "@/lib/hashsig"
import "./hashsig.css"

export function SlhSizes() {
  return (
    <div className="hs-tablewrap">
      <table className="hs-table">
        <caption className="u-cap">Sizes in bytes, from FIPS 205 Table 2. Each set exists in a SHA-2 and a SHAKE version with the same sizes. Category 1, 3 and 5 mean at least as hard to break as an AES-128, AES-192 and AES-256 key search. d is the number of layers of trees. Letter s is small signatures, f is fast signing.</caption>
        <thead>
          <tr><th scope="col">Set</th><th scope="col">Public key</th><th scope="col">Signature</th><th scope="col">Category</th><th scope="col">Layers d</th></tr>
        </thead>
        <tbody>
          {SLH_SETS.map((p) => (
            <tr key={p.name}><th scope="row">{p.name}</th><td>{p.pk}</td><td>{p.sig.toLocaleString("en-US")}</td><td>{p.category}</td><td>{p.d}</td></tr>
          ))}
          {CLASSIC.map((c) => (
            <tr key={c.name}><th scope="row">{c.name} (for comparison)</th><td>{c.pk}</td><td>{c.sig}</td><td>not post-quantum</td><td>none</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
