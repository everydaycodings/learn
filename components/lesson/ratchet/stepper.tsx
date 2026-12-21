"use client"
// The doubleratchet listing on the generic step player: pick a message of the running chat, and each part of the code
// lights up next to the real values it made for that message.
import { useId, useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { AD0, MAX_SKIP, decrypt, dh, encrypt, fingerprint, fromText, kdfCk, lockKeys, text, toHex, type Message, type State } from "@/lib/ratchet"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Num, Run } from "./bytes"
import { NAME, getChat } from "./data"
import "./rt.css"

const clamp = (n: number) => Math.min(8, Math.max(1, Math.round(n) || 1))
const WORDS = ["one", "two", "three", "four"]

/** The listing's own scenario, run on the library: four more messages from Alice, three delivered, then six attacks. */
function attackTable() {
  const tr = getChat()
  let alice: State = tr.snaps[8].A, bob: State = tr.snaps[8].B
  const later: Message[] = []
  for (const w of WORDS) { const r = encrypt(alice, fromText(w)); alice = r.state; later.push(r.msg) }
  const delivered = [3, 0, 2].map((i) => { const r = decrypt(bob, later[i]); bob = r.state; return `${WORDS[i]}: opened, ${bob.skipped.length} stored` })
  const fifth = encrypt(alice, fromText("five")).msg
  const flip = (m: Message): Message => ({ ...m, ct: m.ct.map((x, i) => (i === 0 ? x ^ 1 : x)) })
  const kept = fingerprint(bob)
  const tries: [string, Message][] = [
    ["replay of three", later[2]], ["replay of message 1", tr.turns[0].msg], ["forged message", flip(fifth)],
    ["changed number in header", { ...fifth, header: { ...fifth.header, n: fifth.header.n + 1 } }],
    ["n = 1000000", { ...fifth, header: { ...fifth.header, n: 1_000_000 } }],
    ["all-zero public key", { ...fifth, header: { ...fifth.header, pub: new Array(32).fill(0), pn: 0 } }],
  ]
  return { delivered, rows: tries.map(([name, m]) => { const r = decrypt(bob, m); return { name, refused: r.error, same: fingerprint(r.state) === kept } }) }
}

export function RatchetStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [i, setI] = useState(1)
  const tr = getChat()
  const table = useMemo(() => attackTable(), [])
  const steps: PlayerStep[] = useMemo(() => {
    const turn = tr.turns[i - 1]
    const from = turn.from, to = from === "A" ? "B" : "A"
    const S = tr.snaps[i - 1][from], R = tr.snaps[i - 1][to], R2 = tr.snaps[i][to]
    const h = turn.msg.header
    const ck = S.cks!
    const c = kdfCk(ck)
    const lock = lockKeys(turn.mk)
    const d = dh(S.dhs.priv, S.dhr!)!
    const newChain = !R.dhr || toHex(R.dhr) !== toHex(h.pub)
    const wrap = (n: React.ReactNode) => <div className="rt-fig">{n}</div>
    const forged = decrypt(R, { ...turn.msg, ct: turn.msg.ct.map((x, k) => (k === 0 ? x ^ 1 : x)) })
    const opened = decrypt(R, turn.msg)
    const who = `${NAME[from]} sends message ${i} to ${NAME[to]}`
    return [
      { title: "kdf: one chain key makes two things", region: "kdf",
        figure: wrap(<><p className="u-cap">{who}</p><p className="rt-line"><b>chain key</b><Run bytes={ck} tone="key" label="Chain key" max={6} /></p><p className="rt-line"><b>message key (0x01)</b><Run bytes={c.mk} tone="key" label="Message key" max={6} /></p><p className="rt-line"><b>next chain key (0x02)</b><Run bytes={c.next} tone="key" label="Next chain key" max={6} /></p></>),
        text: <p>HMAC-SHA-256 with the chain key as the key, once with the byte 1 and once with the byte 2. The first 6 of 32 bytes are shown. The message key is checked to equal the one the chat used: {toHex(c.mk) === toHex(turn.mk) ? "it does" : "it does not"}.</p> },
      { title: "lock: one message key, one lock", region: "lock",
        figure: wrap(<><p className="rt-line"><b>AES key (16 bytes)</b><Run bytes={lock.key} tone="key" label="AES key" /></p><p className="rt-line"><b>nonce (12 bytes)</b><Run bytes={lock.nonce} tone="data" label="Nonce" /></p><p className="rt-line"><b>message</b><span className="rt-text">&quot;{turn.text}&quot;</span></p><p className="rt-line"><b>locked, with 16-byte tag</b><Run bytes={turn.msg.ct} tone="lock" label="Locked message" max={12} /></p></>),
        text: <p>HKDF turns the message key into an AES-128 key and a nonce. The message key is used once, so the nonce never repeats under its key. The locked message is {turn.msg.ct.length} bytes: {turn.text.length} for the text and 16 for the tag.</p> },
      { title: "keys: X25519 and the zero check", region: "keys",
        figure: wrap(<><p className="rt-line"><b>{NAME[from]}&apos;s ratchet public key</b><Run bytes={S.dhs.pub} tone="data" label="Ratchet public key" max={8} /></p><p className="rt-line"><b>X25519 result that started this chain</b><Run bytes={d} tone="key" label="Diffie-Hellman result" max={8} /></p></>),
        text: <p>The public key travels in the header. The private key never leaves the phone. The shown secret is what {NAME[from]} computes from the private key and {NAME[to]}&apos;s latest public key; it feeds KDF_RK when a chain starts. A result of all zeros is refused.</p> },
      { title: "state: what one phone holds", region: "state",
        figure: wrap(<div className="rt-scroll"><table className="rt-table"><caption className="sr-only">{NAME[from]}&apos;s state before the message</caption><tbody>
          <tr><th scope="row">root key</th><td><code>{toHex(S.rk).slice(0, 8)}</code></td></tr>
          <tr><th scope="row">sending chain key</th><td><code>{S.cks ? toHex(S.cks).slice(0, 8) : "none"}</code></td></tr>
          <tr><th scope="row">receiving chain key</th><td><code>{S.ckr ? toHex(S.ckr).slice(0, 8) : "none"}</code></td></tr>
          <tr><th scope="row">Ns, Nr, PN</th><td>{S.ns}, {S.nr}, {S.pn}</td></tr>
          <tr><th scope="row">stored keys</th><td>{S.skipped.length}</td></tr></tbody></table></div>),
        text: <p>This is {NAME[from]}&apos;s whole secret state just before message {i}, first 4 bytes of each key. A thief who copies it holds exactly this.</p> },
      { title: "send: advance the chain, add the header", region: "send",
        figure: wrap(<><div className="rt-nums"><Num label="header: ratchet key" value={toHex(h.pub).slice(0, 8)} /><Num label="PN" value={h.pn} /><Num label="N" value={h.n} /></div><p className="rt-line"><b>associated data</b><span className="rt-text">&quot;{text(AD0)}&quot; + the 40-byte header</span></p></>),
        text: <p>The header says which chain the message belongs to (the public key), how long the sender&apos;s previous chain was (PN) and the message&apos;s place in this chain (N, counting from 0). It is public, and it is covered by the check, so changing it makes the message fail.</p> },
      { title: "skip: late messages and a limit", region: "skip",
        figure: wrap(<><div className="rt-nums"><Num label="N in the header" value={h.n} /><Num label={`${NAME[to]}'s Nr (next expected)`} value={R.nr} /><Num label="keys to skip" value={Math.max(0, h.n - R.nr)} tone="key" /><Num label="limit" value={MAX_SKIP} tone="faint" /></div></>),
        text: <p>{NAME[to]} expects number {R.nr}, and this message says {h.n}. {h.n === R.nr ? "Nothing is skipped here. If some message arrived late, the keys in between would be stored." : `The keys in between would be stored.`} A jump of more than {MAX_SKIP} is refused, because anyone can write a big number into a header.</p> },
      { title: "ratchet: a new public key means a new chain", region: "ratchet",
        figure: wrap(<><p className="rt-line"><b>new chain for {NAME[to]}?</b><span>{newChain ? "yes, a new ratchet public key" : "no, same ratchet public key as before"}</span></p><p className="rt-line"><b>root key before</b><Run bytes={R.rk} tone="key" label="Root key before" max={6} /></p><p className="rt-line"><b>root key after</b><Run bytes={R2.rk} tone="key" label="Root key after" max={6} /></p></>),
        text: <p>{newChain ? `${NAME[to]} runs two Diffie-Hellman steps: one with the old private key and the new public key (the receiving chain), then one with a new private key of their own (the sending chain). The root key changes twice.` : "The public key is the one already seen, so the root key stays as it is and only the receiving chain moves on."}</p> },
      { title: "receive: change the state only if it checks out", region: "receive",
        figure: wrap(<><p className="rt-line"><b>opened</b><span className="rt-text">{opened.plain ? `"${text(opened.plain)}"` : opened.error}</span></p><p className="rt-line"><b>state before</b><span className="rt-text">{fingerprint(R)}</span></p><p className="rt-line"><b>state after</b><span className="rt-text">{fingerprint(opened.state)}</span></p><p className="rt-line"><b>same message, one bit flipped</b><span>{forged.plain ? "opened" : `refused (${forged.error})`}; state {fingerprint(forged.state) === fingerprint(R) ? "unchanged" : "CHANGED"}</span></p></>),
        text: <p>The receiver works on a copy and keeps it only when the tag passes. The fingerprints are the first 4 bytes of a hash of the whole state. A forged message leaves {NAME[to]}&apos;s state exactly as it was.</p> },
      { title: "demo: six attacks on the receiver", region: "demo",
        figure: wrap(<><p className="u-cap">After the chat, Alice sends four more. Delivered in order four, one, three: {table.delivered.join("; ")}.</p><div className="rt-scroll"><table className="rt-table"><caption className="sr-only">What the receiver did with each attack</caption><thead><tr><th scope="col">Attack</th><th scope="col">Result</th><th scope="col">State unchanged</th></tr></thead><tbody>{table.rows.map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.refused ?? "ACCEPTED"}</td><td>{r.same ? "yes" : "NO"}</td></tr>)}</tbody></table></div></>),
        text: <p>Every attack is refused and every refusal leaves the state untouched. The listing prints these same lines, in every language.</p> },
    ]
  }, [i, tr, table])
  const header = (
    <div className="u-field">
      <label htmlFor={`${uid}-i`}>Message of the chat to follow (1 to 8)</label>
      <input id={`${uid}-i`} type="number" min={1} max={8} value={i} onChange={(e) => setI(clamp(+e.target.value))} />
    </div>
  )
  return <StepPlayer label="Run the double ratchet step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here in five languages: eight messages open, then six attacks are refused with the state unchanged" />
}
