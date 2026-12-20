// The starting state of the running example (RFC 8439 section 2.4.2), drawn once in level 2 with its parts named.
import { RFC, setup } from "@/lib/chacha"
import { CcGrid, START_TONES } from "./grid"

export function StartState() {
  const start = setup(RFC.key, 1, RFC.encNonce)
  return (
    <figure className="cc-fig u-panel">
      <CcGrid words={start} tones={START_TONES} label="The starting state, row by row" />
      <p className="u-cap">Row 0 (plain): four fixed constants. Rows 1 and 2 (amber): the 32-byte key. Row 3 (blue): the counter, which is 1, then the three words of the nonce. The standard&apos;s encryption example, RFC 8439 section 2.4.2.</p>
    </figure>
  )
}
