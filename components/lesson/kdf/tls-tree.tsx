// TLS 1.3's key schedule (RFC 9846 section 7.1) as three stages. Each stage is one HKDF-Extract that adds a new secret, and each secret then gives several keys through its own label.
import { Fragment } from "react"
import "./kd.css"

type Stage = { name: string; into: string; out: [string, string][] }
const STAGES: Stage[] = [
  { name: "Early Secret", into: "Extract with salt: zeros, and input: the pre-shared key (zeros when there is none)", out: [["binder_key", "ext binder / res binder"], ["client_early_traffic_secret", "c e traffic"], ["early_exporter_secret", "e exp master"]] },
  { name: "Handshake Secret", into: "Extract with salt: the Early Secret's \"derived\" value, and input: the shared secret from the key exchange", out: [["client_handshake_traffic_secret", "c hs traffic"], ["server_handshake_traffic_secret", "s hs traffic"]] },
  { name: "Main Secret", into: "Extract with salt: the Handshake Secret's \"derived\" value, and input: zeros", out: [["client_application_traffic_secret_0", "c ap traffic"], ["server_application_traffic_secret_0", "s ap traffic"], ["exporter_secret", "exp master"], ["resumption_secret", "res master"]] },
]

export function TlsTree() {
  return (
    <figure className="kd-tls-fig" aria-label="The TLS 1.3 key schedule as three stages">
      <ol className="kd-tls">
        {STAGES.map((s, i) => (
          <Fragment key={s.name}>
            {i > 0 && <li className="kd-gap" aria-hidden><span className="kd-link">&quot;derived&quot;</span></li>}
          <li>
            <h3>{s.name}</h3>
            <p>{s.into}.</p>
            <ul aria-label={`Secrets made from the ${s.name}`}>
              {s.out.map(([n, label]) => (
                <li key={n}><code>{n}</code> <span className="u-cap">label</span> <span className="kd-tag">{label}</span></li>
              ))}
            </ul>
          </li>
          </Fragment>
        ))}
      </ol>
      <figcaption className="u-cap">Amber panels hold secrets. A tag is the label given to Derive-Secret, which is HKDF-Expand-Label over a hash of the handshake so far. Between stages, Derive-Secret with the label &quot;derived&quot; makes the salt for the next Extract.</figcaption>
    </figure>
  )
}
