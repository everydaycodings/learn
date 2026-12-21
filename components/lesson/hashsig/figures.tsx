// The running example for the level 2 scroll and the level 3 stepper. Everything comes from lib/hashsig.ts.
import { MESSAGE, bitString, toHex, H, short } from "@/lib/hashsig"
import { BITS_OF_MESSAGE, KEY, SIG } from "./data"
import { Columns } from "./columns"
import "./hashsig.css"

export type Kind = "secrets" | "public" | "sign" | "verify" | "leak"
const bits = BITS_OF_MESSAGE

export function HsView({ kind }: { kind: Kind }) {
  if (kind === "secrets")
    return (
      <div className="hs-view">
        <Columns cells={KEY.sk} kind="secret" label="The secrets: two for each of 8 bit positions" />
        <p className="u-cap">16 secrets, each the hash of the seed and its place. Only the first 4 hex digits of each are shown.</p>
      </div>
    )
  if (kind === "public")
    return (
      <div className="hs-view">
        <Columns cells={KEY.pk} kind="public" label="The public hashes, one for each secret" />
        <p className="u-cap">Bit 0, for a 0: secret {short(KEY.sk[0][0])}… hashes to {short(KEY.pk[0][0])}…. The public key is these 16 hashes.</p>
      </div>
    )
  if (kind === "sign")
    return (
      <div className="hs-view">
        <p className="hs-line">{MESSAGE} has the digest <b className="mono">{bitString(bits)}</b></p>
        <Columns cells={KEY.sk} kind="secret" bits={bits} state={(i, b) => (bits[i] === b ? "sent" : "kept")} label="One secret sent for each bit, the other kept" />
        <p className="u-cap">The signature is the 8 secrets marked sent: 8 × 32 = 256 bytes.</p>
      </div>
    )
  if (kind === "verify")
    return (
      <div className="hs-view">
        <Columns cells={KEY.pk} kind="public" bits={bits} marks={bits.map((b, i) => toHex(H(SIG[i])) === toHex(KEY.pk[i][b]))} label="Each sent secret is hashed and compared with the public hash for its bit" />
        <p className="u-cap">Bit 0 is a {bits[0]}: the verifier hashes the sent secret, gets {short(H(SIG[0]))}…, and finds it in the public key.</p>
      </div>
    )
  return null
}
