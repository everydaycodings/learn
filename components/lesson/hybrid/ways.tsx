// Level 2: the two ways to get a fresh secret to the receiver, side by side.
import "./hy.css"

export function WaysFigure() {
  return (
    <div className="hy-cols l-wide">
      <section className="hy-card" aria-labelledby="hy-way-wrap">
        <h4 id="hy-way-wrap">Way 1: wrap a random key</h4>
        <p className="u-cap">Used by RSA-OAEP, PGP and S/MIME mail</p>
        <ol className="u-why">
          <li>Alice makes a random key.</li>
          <li>She locks that key with Bob&apos;s public key (RSA-OAEP). The result is the sealed key, 256 bytes for RSA-2048.</li>
          <li>She locks the file with the random key.</li>
          <li>Bob unlocks the sealed key with his private key, then the file with the key.</li>
        </ol>
      </section>
      <section className="hy-card" aria-labelledby="hy-way-dh">
        <h4 id="hy-way-dh">Way 2: a throwaway key pair</h4>
        <p className="u-cap">Used by HPKE, age, TLS Encrypted Client Hello</p>
        <ol className="u-why">
          <li>Alice makes a throwaway key pair, and runs Diffie–Hellman between her private key and Bob&apos;s public key.</li>
          <li>The result goes through a key derivation function, which gives the key. Her throwaway public key, <code>enc</code>, is the sealed key: 32 bytes for X25519.</li>
          <li>She locks the file with the key and throws her private key away.</li>
          <li>Bob runs Diffie–Hellman between his private key and <code>enc</code>, gets the same result and the same key.</li>
        </ol>
      </section>
    </div>
  )
}
