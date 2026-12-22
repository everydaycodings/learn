"use client"
// The key-schedule listing on the generic step player: code on the left, the real values of the RFC 8448 trace on the right.
import { useId, useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { CLIENT_HELLO, CLIENT_PRIV, SERVER_HELLO, SERVER_PUB, fromHex, hkdfLabel, openRecord, RFC8448 } from "@/lib/tls13"
import { StepPlayer, type PlayerStep } from "../step-player"
import { R, hex, short, spaced } from "./data"
import { ScheduleTable } from "./schedule-table"
import "./tls.css"

const RECORD = fromHex(RFC8448.clientAppRecord)

function Pair({ k, v }: { k: string; v: string }) {
  return <div className="tls-kv"><dt>{k}</dt><dd className="mono">{v}</dd></div>
}

function stepsFor(flip: number): PlayerStep[] {
  const { key, iv } = R.cApKeys
  const tampered = RECORD.map((b, i) => (i === flip ? b ^ 1 : b))
  const kind = (r: ReturnType<typeof openRecord>) => (r ? `opened, type ${r.type}, ${r.content.length} bytes` : "rejected")
  return [
    { title: "Seven inputs, all from the RFC", region: "inputs", figure: (
      <dl className="tls-dl">
        <Pair k="client private key" v={short(CLIENT_PRIV, 12)} />
        <Pair k="server key share" v={short(SERVER_PUB, 12)} />
        <Pair k="ClientHello" v={`${CLIENT_HELLO.length} bytes`} />
        <Pair k="ServerHello" v={`${SERVER_HELLO.length} bytes`} />
        <Pair k="hash through CertificateVerify" v={short(R.hashToCV, 12)} />
        <Pair k="hash through server Finished" v={short(R.hashThrough, 12)} />
        <Pair k="record" v={`${RECORD.length} bytes`} />
      </dl>
    ), text: <p>Nothing here is secret: it is a published test. The two hashes could be computed from the messages, but the full certificate would make the listing long, so they are given.</p> },
    { title: "Expand-Label builds an info string", region: "helpers", figure: (
      <>
        <p className="tls-note">For the label &quot;key&quot; with no context and a length of 16, the info string is:</p>
        <p className="mono tls-code">{spaced(hkdfLabel("key", [], 16))}</p>
        <p className="tls-note">00 10 is the length 16. 09 says the next 9 bytes are the label. Those are the letters of &quot;tls13 key&quot;. The final 00 says the context is empty.</p>
      </>
    ), text: <p>The same three small functions build every key. Expand-Label wraps the label into an info string and runs one HMAC. Derive-Secret is Expand-Label with a hash of the conversation as the context.</p> },
    { title: "The shared secret", region: "shared", figure: <dl className="tls-dl"><Pair k="shared" v={hex(R.shared)} /></dl>, text: <p>The client&apos;s private number and the server&apos;s key share give 32 bytes. The server gets the same ones from its private number and the client&apos;s share.</p> },
    { title: "Handshake secret and server handshake traffic secret", region: "handshake", figure: <ScheduleTable only={["early", "derived1", "handshake", "c hs", "s hs"]} />, text: <p>Three calls: Extract on zeros makes the Early Secret, Derive-Secret turns it into a salt, and a second Extract mixes in the shared secret. Hashing both hellos ties the traffic secrets to this exact conversation.</p> },
    { title: "A key and an IV from a secret", region: "traffic", figure: <dl className="tls-dl"><Pair k="server handshake key" v={hex(R.sHsKeys.key)} /><Pair k="server handshake IV" v={hex(R.sHsKeys.iv)} /></dl>, text: <p>One secret gives two things: the 16-byte AES key and the 12-byte IV. The labels &quot;key&quot; and &quot;iv&quot; keep them apart.</p> },
    { title: "Finished", region: "finished", figure: <dl className="tls-dl"><Pair k="server verify_data" v={hex(R.serverFinished)} /></dl>, text: <p>An HMAC, with a key made for this one job, over the hash of everything up to CertificateVerify. The client computes the same value and compares.</p> },
    { title: "Main secret and application keys", region: "application", figure: (
      <>
        <ScheduleTable only={["derived2", "main", "c ap"]} />
        <dl className="tls-dl"><Pair k="client application key" v={hex(R.cApKeys.key)} /><Pair k="client application IV" v={hex(R.cApKeys.iv)} /></dl>
      </>
    ), text: <p>The second Extract has no new secret to add, so it takes zeros. The application secrets use the hash through the server&apos;s Finished, so these keys depend on the whole handshake.</p> },
    { title: "Open a record, then break it", region: "record", figure: (
      <dl className="tls-dl">
        <Pair k="nonce of record 0" v={hex(iv)} />
        <Pair k="record as sent" v={kind(openRecord(key, iv, 0, RECORD))} />
        <Pair k={`byte ${flip} changed by one bit`} v={kind(openRecord(key, iv, 0, tampered))} />
        <Pair k="delivered again as record 1" v={kind(openRecord(key, iv, 1, RECORD))} />
      </dl>
    ), text: <p>The first record opens to the 50 bytes 00 to 31 (hex). The changed copy fails, whichever byte you pick, because the header is part of what the tag covers. Choose a byte with the slider above.</p> },
  ]
}

export function TlsStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [flip, setFlip] = useState(20)
  const steps = useMemo(() => stepsFor(flip), [flip])
  const header = (
    <div className="u-field">
      <label htmlFor={`${uid}-f`}>Byte to change in the record (0 to {RECORD.length - 1}): {flip}</label>
      <input id={`${uid}-f`} className="u-range" type="range" min={0} max={RECORD.length - 1} value={flip} onChange={(e) => setFlip(+e.target.value)} />
    </div>
  )
  return <StepPlayer label="Recompute the keys of RFC 8448, step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: output checked against the values printed in RFC 8448" />
}
