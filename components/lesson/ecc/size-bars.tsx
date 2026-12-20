// Key sizes that give the same strength, from NIST SP 800-57 Part 1 Rev. 5, Table 2 (RSA k against elliptic-curve f).
import "./ecc.css"

const ROWS = [
  { strength: 112, rsa: 2048, ecc: "224 to 255", eccBits: 224 },
  { strength: 128, rsa: 3072, ecc: "256 to 383", eccBits: 256 },
  { strength: 192, rsa: 7680, ecc: "384 to 511", eccBits: 384 },
  { strength: 256, rsa: 15360, ecc: "512 or more", eccBits: 512 },
]

export function SizeBars() {
  return (
    <figure className="ec-size u-panel">
      <figcaption className="u-cap">Key size for the same strength. The bars are to scale: each row is the RSA key (top bar) and the smallest elliptic-curve key (bottom bar) that NIST rates as equal.</figcaption>
      {ROWS.map((r) => (
        <div key={r.strength} className="ec-size-row">
          <p className="ec-size-h"><b>{r.strength}-bit strength</b></p>
          <div className="ec-size-line"><i className="ec-size-bar" style={{ width: `${(r.rsa / 15360) * 50}%` }} /><span>RSA, {r.rsa} bits</span></div>
          <div className="ec-size-line"><i className="ec-size-bar is-ecc" style={{ width: `${(r.eccBits / 15360) * 50}%` }} /><span>Curve, {r.ecc} bits</span></div>
        </div>
      ))}
    </figure>
  )
}
