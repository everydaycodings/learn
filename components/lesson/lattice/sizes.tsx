// ML-KEM sizes, straight from lib/lattice.ts (which the check compares with FIPS 203 Table 3 and with a real implementation).
import { HYBRID, ML_KEM } from "@/lib/lattice"
import "./lattice.css"

export function MlKemSizes() {
  return (
    <div className="lt-tablewrap">
      <table className="lt-sizes">
        <caption className="u-cap">Sizes in bytes, from FIPS 203. Category 1, 3 and 5 mean at least as hard to break as an AES-128, AES-192 and AES-256 key search.</caption>
        <thead>
          <tr><th scope="col">Set</th><th scope="col">Public key</th><th scope="col">Private key</th><th scope="col">Ciphertext</th><th scope="col">Shared secret</th><th scope="col">Category</th></tr>
        </thead>
        <tbody>
          {ML_KEM.map((p) => (
            <tr key={p.name}><th scope="row">{p.name}</th><td>{p.ek}</td><td>{p.dk}</td><td>{p.ct}</td><td>{p.secret}</td><td>{p.category}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="u-cap">Inside X25519MLKEM768 the client sends {HYBRID.client} bytes and the server answers with {HYBRID.server}.</p>
    </div>
  )
}
