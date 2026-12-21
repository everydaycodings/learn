"use client"
// Level 2: the scroll figure (one long key, the chain, why it only goes forward, the toy Diffie-Hellman ratchet, the root chain, healing),
// and the table of chains in the running chat. Toy numbers come first, then the real HMAC and HKDF values.
import { TOY, chainAt, kdfCk, SK, toHex, toyDhStep, toyPublic, toyStep } from "@/lib/ratchet"
import { Scrolly } from "../scrolly"
import { Num, Run, Verdict } from "./bytes"
import { NAME, getChat, thiefReads } from "./data"
import { Tiles } from "./tiles"
import "./rt.css"
import type { ReactNode } from "react"

const ORDER = ["one-key", "chain-toy", "chain-real", "forward", "dh-toy", "root", "heal"]
const short = (b: number[]) => toHex(b).slice(0, 8)

function ToyChain() {
  const rows: { n: number; ck: number; mk: number; next: number }[] = []
  let ck = 5
  for (let n = 0; n < 5; n++) { const s = toyStep(ck); rows.push({ n, ck, mk: s.mk, next: s.next }); ck = s.next }
  return (
    <>
      <table className="rt-table">
        <caption className="sr-only">A toy chain of small numbers</caption>
        <thead><tr><th scope="col">Message</th><th scope="col">Chain key</th><th scope="col">Message key</th><th scope="col">Next chain key</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.n}><td>{r.n}</td><td>{r.ck}</td><td>{r.mk}</td><td>{r.next}</td></tr>)}</tbody>
      </table>
      <p className="u-cap">Toy rule: message key = (c × c + 7) mod 101 and next chain key = (c × c × c + 3) mod 101, for chain key c. A few tries undo it. The real rule is HMAC-SHA-256, which nobody can undo.</p>
    </>
  )
}

function RealChain() {
  const rows = [0, 1, 2, 3].map((n) => { const c = chainAt(SK, n); const s = kdfCk(c.ck); return { n, ck: c.ck, mk: s.mk, next: s.next } })
  return (
    <>
      <div className="rt-scroll">
        <table className="rt-table">
          <caption className="sr-only">The first four steps of the real chain, first 4 bytes of each 32-byte value</caption>
          <thead><tr><th scope="col">Message</th><th scope="col">Chain key</th><th scope="col">Message key</th><th scope="col">Next chain key</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.n}><td>{r.n}</td><td><code>{short(r.ck)}</code></td><td><code>{short(r.mk)}</code></td><td><code>{short(r.next)}</code></td></tr>)}</tbody>
        </table>
      </div>
      <p className="u-cap">The message key is HMAC(chain key, 0x01) and the next chain key is HMAC(chain key, 0x02). Each value is 32 bytes; the first 4 are shown.</p>
    </>
  )
}

function Forward() {
  const held = 3
  const stolen = chainAt(SK, held).ck
  const rows = [0, 1, 2, 3, 4, 5].map((n) => ({ n, key: n >= held ? kdfCk(chainAt(stolen, n - held).ck).mk : null }))
  return (
    <>
      <div className="rt-nums"><Num label="the thief holds the chain key for message" value={held} tone="key" /></div>
      <table className="rt-table">
        <caption className="sr-only">Which message keys the thief can make from the stolen chain key</caption>
        <thead><tr><th scope="col">Message</th><th scope="col">Message key (first 4 bytes)</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.n}><td>{r.n}</td><td>{r.key ? <code>{short(r.key)}</code> : "cannot be made: it would mean running HMAC backwards"}</td></tr>)}</tbody>
      </table>
    </>
  )
}

const T = { ...TOY }
function DhToy() {
  const a = toyDhStep(SK, toyPublic(T.b0), T.a1)
  const b = toyDhStep(SK, toyPublic(T.a1), T.b0)
  return (
    <>
      <div className="rt-nums"><Num label="Bob's public number" value={toyPublic(T.b0)} /><Num label="Alice's secret" value={T.a1} tone="key" /><Num label="Alice's public number" value={a.pub} /><Num label="Bob's secret" value={T.b0} tone="key" /></div>
      <p className="rt-line"><b>Alice: 19^6 mod 23</b><span>{a.shared}</span></p>
      <p className="rt-line"><b>Bob: 8^15 mod 23</b><span>{b.shared}</span></p>
      <p className="rt-line"><b>New root key</b><Run bytes={a.rk} tone="key" label="New root key" max={4} /></p>
      <p className="rt-line"><b>New chain key</b><Run bytes={a.ck} tone="key" label="New chain key" max={4} /></p>
      <Verdict ok={toHex(a.rk) === toHex(b.rk)}>Both sides get the same root key and chain key. The clock numbers are small; the HKDF step that follows is the real one.</Verdict>
    </>
  )
}

function steps() {
  let rk = SK, prevPub = toyPublic(T.b0)
  return [["Alice", T.a1], ["Bob", T.b1], ["Alice", T.a2]].map(([who, secret], i) => {
    const r = toyDhStep(rk, prevPub, secret as number)
    const out = { i: i + 1, who: who as string, secret: secret as number, pub: r.pub, shared: r.shared, rk: r.rk, ck: r.ck, prev: prevPub }
    rk = r.rk; prevPub = r.pub
    return out
  })
}

function Root() {
  const rows = steps()
  return (
    <>
      <div className="rt-scroll">
        <table className="rt-table">
          <caption className="sr-only">Three Diffie-Hellman ratchet steps with toy numbers</caption>
          <thead><tr><th scope="col">Step</th><th scope="col">New secret made by</th><th scope="col">Shared number</th><th scope="col">Root key</th><th scope="col">Chain key for the messages that follow</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.i}><td>{r.i}</td><td>{r.who}: secret {r.secret}, public {r.pub}</td><td>{r.prev}^{r.secret} mod 23 = {r.shared}</td><td><code>{short(r.rk)}</code></td><td><code>{short(r.ck)}</code></td></tr>)}</tbody>
        </table>
      </div>
      <p className="u-cap">Each root key is made from the one before it and the new shared number. The root keys form a chain of their own: the root chain.</p>
    </>
  )
}

function Heal() {
  const rows = steps()
  const known = new Set<number>([T.a1])
  const can = rows.slice(1).map((r) => ({ ...r, ok: known.has(r.secret) || known.has(rows[r.i - 2].secret) }))
  return (
    <>
      <div className="rt-nums"><Num label="the thief copied Alice after step 1 and holds" value={`secret ${T.a1} and root key ${short(rows[0].rk)}`} tone="key" /></div>
      <ul className="rt-chainrow" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {can.map((r) => (
          <li key={r.i} className="rt-card" style={{ flex: "1 1 12rem" }}>
            <h4>Step {r.i}: {r.who} makes secret {r.secret}</h4>
            <p className="u-cap">To make this step&apos;s shared number the thief needs one of two secrets: the new one ({r.secret}) or the one from the step before ({rows[r.i - 2].secret}). {r.ok ? `It holds ${rows[r.i - 2].secret}, so it computes ${r.secret === rows[r.i - 2].secret ? "" : `${rows[r.i - 1].pub}^${rows[r.i - 2].secret} mod 23 = ${r.shared}`} as well.` : `It holds neither, so it cannot make the shared number ${r.shared}.`}</p>
            <Verdict ok={!r.ok}>{r.ok ? "The thief follows this step." : "The thief is locked out from here."}</Verdict>
          </li>
        ))}
      </ul>
    </>
  )
}

function OneKey() {
  const tr = getChat()
  return (
    <>
      <p className="u-cap">One long-term key, and a thief who copied it at message 2:</p>
      <Tiles turns={tr.turns} readings={thiefReads(2, "A", "none")} t={2} label="One long key: the thief reads every message" />
    </>
  )
}

const FIG: Record<string, () => ReactNode> = { "one-key": OneKey, "chain-toy": ToyChain, "chain-real": RealChain, forward: Forward, "dh-toy": DhToy, root: Root, heal: Heal }
const TITLE: Record<string, string> = { "one-key": "One key for everything", "chain-toy": "A chain, with small numbers", "chain-real": "The same chain with HMAC", forward: "A chain only goes forward", "dh-toy": "A Diffie-Hellman step, with a clock of 23", root: "The root chain", heal: "Why a thief is locked out" }

function RatchetFigure({ show }: { show: string }) {
  const at = ORDER.indexOf(show)
  const Body = FIG[show] ?? OneKey
  return (
    <figure className="scr-f" role="group" aria-label={`${TITLE[show]}, stage ${at + 1} of ${ORDER.length}`}>
      <figcaption>{TITLE[show]}</figcaption>
      <div className="rt-fig"><Body /></div>
    </figure>
  )
}

export const RatchetScrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={RatchetFigure}>{children}</Scrolly>

/** The chains of the running chat: who made each, its public key, and which messages travelled on it. */
export function ChainsTable() {
  const tr = getChat()
  const chains: { id: number; from: "A" | "B"; pub: number[]; pn: number; msgs: number[] }[] = []
  for (const x of tr.turns) {
    const last = chains[chains.length - 1]
    if (last && last.id === x.chain) last.msgs.push(x.i)
    else chains.push({ id: x.chain, from: x.from, pub: x.msg.header.pub, pn: x.msg.header.pn, msgs: [x.i] })
  }
  return (
    <div className="rt-scroll">
      <table className="rt-table">
        <caption className="sr-only">The chains of the running chat</caption>
        <thead><tr><th scope="col">Chain</th><th scope="col">Sender</th><th scope="col">Ratchet public key (first 4 bytes)</th><th scope="col">PN in the header</th><th scope="col">Messages</th></tr></thead>
        <tbody>{chains.map((c) => <tr key={c.id}><td>{c.id}</td><td>{NAME[c.from]}</td><td><code>{short(c.pub)}</code></td><td>{c.pn}</td><td>{c.msgs.map((m) => `#${m}`).join(", ")}</td></tr>)}</tbody>
      </table>
    </div>
  )
}
