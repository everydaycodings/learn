"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { TRIES, TTL, check, hashCode, issue, newAcct, unbiasedCode } from "@/lib/push"
import { Msg, Phone } from "./parts"
import "./pu.css"

const B1 = [255, 255, 255, 255, 42, 92, 145, 7]
const CODE = unbiasedCode(B1)!
const HASH = hashCode("alice", CODE)

function Send() {
  return (
    <div className="pu-fig">
      <p className="pu-lab">example.com sends a code</p>
      <ol className="pu-flow">
        <li className="is-hit"><b>1</b><span>Make six random digits from secure random bytes: <span className="pu-data num">{CODE}</span></span></li>
        <li><b>2</b><span>Keep a keyed hash, the expiry and the tries. Forget the code.</span></li>
        <li><b>3</b><span>Hand the digits and alice&apos;s number to an SMS provider.</span></li>
      </ol>
      <Phone title="Alice's phone, a few seconds later"><Msg now>example.com: your code is <b className="num">{CODE}</b>.</Msg></Phone>
    </div>
  )
}

function Store() {
  return (
    <div className="pu-fig">
      <p className="pu-lab">What the database holds for alice</p>
      <dl className="pu-rec">
        <dt>hash</dt><dd className="pu-text"><span className="pu-data">{HASH.slice(0, 16)}...</span> (the keyed hash of &quot;alice:{CODE}&quot;)</dd>
        <dt>expires</dt><dd className="num">{TTL} seconds after the send</dd>
        <dt>tries left</dt><dd className="num">{TRIES}</dd>
        <dt>used</dt><dd>no</dd>
        <dt>server key</dt><dd><span className="pu-key">kept apart, in a secret store</span></dd>
      </dl>
      <p className="pu-note">The six digits are not in the record. A stolen database would show only hashes, and the hash needs the server key to try codes.</p>
    </div>
  )
}

function Check() {
  const a = newAcct("alice")
  issue(a, 1000, B1)
  const rows: [string, string, number][] = [["", "an empty box", 1005], ["000000", "a wrong guess", 1010], [CODE, "the right code", 1020], [CODE, "the right code again", 1025]]
  const out = rows.map(([t, label, now]) => [label, check(a, t, now), a.rec!.triesLeft] as const)
  const late = newAcct("alice"); issue(late, 1000, B1)
  return (
    <div className="pu-fig">
      <p className="pu-lab">Checking what alice types</p>
      <ol className="pu-flow">
        {out.map(([label, res, left], i) => <li key={i} className={res === "accepted" ? "is-hit" : ""}><b>{i + 1}</b><span>{label}: <b>{res}</b>, tries left {left}</span></li>)}
        <li><b>5</b><span>The right code {TTL + 5} seconds after the send: <b>{check(late, CODE, 1000 + TTL + 5)}</b></span></li>
      </ol>
    </div>
  )
}

function Email() {
  return (
    <div className="pu-fig">
      <p className="pu-lab">The same shape, a different inbox</p>
      <div className="pu-two">
        <div className="pu-box"><h4>Email code</h4><p className="pu-note">Subject: your code is <span className="pu-data num">{CODE}</span>. Alice types it in.</p></div>
        <div className="pu-box"><h4>Magic link</h4><p className="pu-note">A link with one long random token in it. Opening it signs alice in. The token is hashed, expires and works once, like the code.</p></div>
      </div>
      <p className="pu-note">Whoever can read alice&apos;s inbox has the factor. An inbox is itself guarded by a password, often the very one an attacker already has.</p>
    </div>
  )
}

function Push() {
  return (
    <div className="pu-fig">
      <p className="pu-lab">Push approval, with number matching</p>
      <div className="pu-two">
        <div className="pu-box"><h4>The login screen</h4><p className="pu-note">example.com asks alice to approve. It shows a number:</p><span className="pu-big pu-data num">93</span><p className="pu-note">It also shows where the sign-in comes from.</p></div>
        <Phone title="Alice's phone"><Msg now><b>Approve sign-in to example.com?</b> Type the number you see on the screen.</Msg><Msg old>The phone has no Approve button without the number. Typing 93 approves. Any other number refuses.</Msg></Phone>
      </div>
    </div>
  )
}

function Relay() {
  return (
    <div className="pu-fig">
      <p className="pu-lab">Why a typed code or a tap can be passed along</p>
      <ol className="pu-flow">
        <li><b>1</b><span>Alice opens a fake page that looks like example.com and types her password.</span></li>
        <li><b>2</b><span>The fake page signs in to the real example.com with it, live.</span></li>
        <li><b>3</b><span>The real site sends the text, or the prompt with number <span className="pu-data num">93</span>. The fake page shows alice the same box, or the same number.</span></li>
        <li className="is-hit"><b>4</b><span>Alice types the code or the number. The fake page passes it on. The attacker is in.</span></li>
      </ol>
      <p className="pu-note">Nothing in a code or a number says which website alice was looking at. A passkey signs a message that includes the site&apos;s name, so a fake page gets nothing the real site accepts.</p>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "send") return <Send />
  if (show === "store") return <Store />
  if (show === "check") return <Check />
  if (show === "email") return <Email />
  if (show === "push") return <Push />
  return <Relay />
}

export function PushScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
