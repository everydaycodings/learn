"use client"
// The figure of the level-2 walk. `show` is hello, hybrid, cert, finished, records or schedule. Every value is a run of lib/tls13.ts on the RFC 8448 trace.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { bitDiff } from "@/lib/kdf"
import { CERTIFICATE, CERTIFICATE_VERIFY, CLIENT_HELLO, CLIENT_PUB, ENCRYPTED_EXTENSIONS, SERVER_HELLO, SERVER_PUB, certVerifyContent, finishedVerify, recordNonce, sha256 } from "@/lib/tls13"
import { R, hex, short } from "./data"
import { ScheduleTable } from "./schedule-table"
import "./tls.css"

const TITLES: Record<string, string> = {
  hello: "1. The two hellos and their key shares",
  hybrid: "2. A key share that also resists quantum computers",
  cert: "3. The certificate and the proof of the private key",
  finished: "4. Finished: both sides check the whole conversation",
  records: "5. Locked records and their nonces",
  schedule: "6. From one shared secret to every key",
}

function Row({ k, v, note }: { k: string; v: ReactNode; note?: string }) {
  return (
    <div className="tls-kv">
      <dt>{k}</dt>
      <dd className="mono">{v}</dd>
      {note && <dd className="tls-note">{note}</dd>}
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }): ReactNode {
  const hashCert = sha256([...CLIENT_HELLO, ...SERVER_HELLO, ...ENCRYPTED_EXTENSIONS, ...CERTIFICATE])
  const content = certVerifyContent(hashCert)
  const flipped = R.hashToCV.map((b, i) => (i === 0 ? b ^ 1 : b))
  const good = finishedVerify(R.schedule.get("s hs"), R.hashToCV)
  const bad = finishedVerify(R.schedule.get("s hs"), flipped)
  const iv = R.cApKeys.iv
  return (
    <figure className="scr-f tls-scr" role="group" aria-label={TITLES[show]}>
      <figcaption>{TITLES[show]}</figcaption>
      {show === "hello" && (
        <dl className="tls-dl">
          <Row k="Browser sends (key share, 32 bytes)" v={hex(CLIENT_PUB)} />
          <Row k="Server sends (key share, 32 bytes)" v={hex(SERVER_PUB)} />
          <Row k="Both compute (shared secret)" v={hex(R.shared)} note="Each side combines its own private number with the other side's public one. The result is the same on both sides and was never sent." />
        </dl>
      )}
      {show === "hybrid" && (
        <table className="tls-table">
          <caption className="u-cap">Sizes in bytes, from RFC 10024 sections 4.1 to 4.3</caption>
          <thead><tr><th scope="col"></th><th scope="col">X25519 alone</th><th scope="col">X25519MLKEM768</th></tr></thead>
          <tbody>
            <tr><th scope="row">Browser&apos;s key share</th><td className="num">32</td><td className="num">1216 (1184 + 32)</td></tr>
            <tr><th scope="row">Server&apos;s key share</th><td className="num">32</td><td className="num">1120 (1088 + 32)</td></tr>
            <tr><th scope="row">Shared secret</th><td className="num">32</td><td className="num">64 (32 + 32)</td></tr>
          </tbody>
        </table>
      )}
      {show === "cert" && (
        <dl className="tls-dl">
          <Row k="1. Padding: 64 spaces" v={hex(content.slice(0, 64)).slice(0, 24) + "…"} note="Byte 0x20 repeated 64 times." />
          <Row k="2. Context string, 33 bytes" v={String.fromCharCode(...content.slice(64, 97))} />
          <Row k="3. One zero byte" v={hex(content.slice(97, 98))} />
          <Row k="4. Hash of everything so far" v={short(hashCert, 12)} note="SHA-256 of ClientHello, ServerHello, EncryptedExtensions and Certificate." />
          <Row k="The server signs all of it" v={`${content.length} bytes in all`} note={`The trace uses RSA with PSS padding (code 0x0804). The signature is ${CERTIFICATE_VERIFY.length - 8} bytes.`} />
        </dl>
      )}
      {show === "finished" && (
        <dl className="tls-dl">
          <Row k="Hash of the conversation so far" v={short(R.hashToCV, 12)} />
          <Row k="Server's Finished (HMAC)" v={short(good, 12)} />
          <Row k="Same, if one bit of the hash differed" v={short(bad, 12)} note={`The two values differ in ${bitDiff(good, bad)} of 256 bits.`} />
        </dl>
      )}
      {show === "records" && (
        <>
          <p className="tls-note">The client&apos;s application IV is <code className="mono">{hex(iv)}</code>. The nonce is that IV with the record number XORed into its last 8 bytes.</p>
          <table className="tls-table">
            <caption className="u-cap">Nonce of record number 0, 1, 2 and 255</caption>
            <thead><tr><th scope="col">Record</th><th scope="col">Nonce (12 bytes)</th></tr></thead>
            <tbody>
              {[0, 1, 2, 255].map((n) => <tr key={n}><th scope="row" className="num">{n}</th><td className="mono">{hex(recordNonce(iv, n))}</td></tr>)}
            </tbody>
          </table>
        </>
      )}
      {show === "schedule" && <ScheduleTable />}
    </figure>
  )
}

export function TlsScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}
