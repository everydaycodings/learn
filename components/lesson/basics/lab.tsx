"use client"
// Break-it lab: three real mistakes where something was only encoded or hashed and treated as locked.
import { useId, useMemo, useState } from "react"
import { WarningCircle } from "@phosphor-icons/react"
import { JWT_SECRET, base64Decode, base64UrlEncode, basicHeader, crackPin, fromText, jwtPayload, jwtSign, jwtValid, pinHash, textOf } from "@/lib/basics"
import "./basics.css"

type Tab = "basic" | "pin" | "jwt"
const TABS: [Tab, string][] = [["basic", "A password in a header"], ["pin", "A hashed PIN"], ["jwt", "A token's payload"]]

export function BreakLab() {
  const [tab, setTab] = useState<Tab>("basic")
  return (
    <figure className="bsc-lab u-panel">
      <div className="bsc-tabs" role="group" aria-label="Which mistake">
        {TABS.map(([id, name]) => <button key={id} type="button" className="u-btn-quiet" aria-pressed={tab === id} onClick={() => setTab(id)}>{name}</button>)}
      </div>
      {tab === "basic" && <Basic />}
      {tab === "pin" && <Pin />}
      {tab === "jwt" && <Jwt />}
    </figure>
  )
}

function Basic() {
  const uid = useId()
  const [user, setUser] = useState("alice")
  const [pw, setPw] = useState("hunter2")
  const [shown, setShown] = useState(false)
  const header = basicHeader(user, pw)
  const back = shown ? base64Decode(header.slice(6)) : null
  return (
    <>
      <p className="u-why">A website asks for a username and password with HTTP Basic authentication. The browser sends them in a header. It looks scrambled. Type your own values.</p>
      <div className="bsc-in">
        <div className="u-field"><label htmlFor={`${uid}-u`}>User</label><input id={`${uid}-u`} value={user} maxLength={16} onChange={(e) => { setUser(e.target.value); setShown(false) }} autoComplete="off" spellCheck={false} /></div>
        <div className="u-field"><label htmlFor={`${uid}-p`}>Password</label><input id={`${uid}-p`} value={pw} maxLength={16} onChange={(e) => { setPw(e.target.value); setShown(false) }} autoComplete="off" spellCheck={false} /></div>
      </div>
      <p className="bsc-pre">Authorization: {header}</p>
      <div className="bsc-btns"><button type="button" className="u-btn" onClick={() => setShown(true)}>Read it as an eavesdropper, with no key</button></div>
      <p className="u-verdict" role="status">{back ? <>Recovered in one step: <span className="bsc-mono">{textOf(back)}</span>. The header was only encoded, not locked. Basic authentication is safe only inside an encrypted connection (HTTPS).</> : ""}</p>
    </>
  )
}

function Pin() {
  const uid = useId()
  const [pin, setPin] = useState("4821")
  const [found, setFound] = useState<ReturnType<typeof crackPin>>(null)
  const [ran, setRan] = useState(false)
  const valid = /^\d{4}$/.test(pin)
  const hash = valid ? pinHash(pin) : ""
  return (
    <>
      <p className="u-why">A site stores the SHA-256 hash of a 4-digit PIN, believing a hash cannot be undone. Choose a PIN. Someone steals the stored hash.</p>
      <div className="u-field bsc-in">
        <label htmlFor={`${uid}-p`}>PIN (four digits)</label>
        <input id={`${uid}-p`} value={pin} maxLength={4} inputMode="numeric" aria-invalid={!valid} aria-describedby={valid ? undefined : `${uid}-e`} onChange={(e) => { setPin(e.target.value); setRan(false); setFound(null) }} autoComplete="off" spellCheck={false} />
        {!valid && <p id={`${uid}-e`} className="u-err"><WarningCircle size={16} weight="fill" aria-hidden /> Enter exactly four digits.</p>}
      </div>
      <p className="bsc-pre">stored hash: {hash || "(enter a PIN)"}</p>
      <div className="bsc-btns"><button type="button" className="u-btn" disabled={!valid} onClick={() => { setFound(crackPin(hash)); setRan(true) }}>Hash all 10,000 possible PINs</button></div>
      <p className="u-verdict" role="status">{ran && found ? <>Found <span className="bsc-mono">{found.pin}</span> after {found.tries.toLocaleString("en-US")} guesses. The hash cannot be run backwards, but only 10,000 inputs exist, so trying them all is quick.</> : ""}</p>
    </>
  )
}

function Jwt() {
  const original = useMemo(() => jwtSign({ sub: "alice", role: "user" }), [])
  const [step, setStep] = useState(0)
  const forged = useMemo(() => {
    const [h, , s] = original.split(".")
    return `${h}.${base64UrlEncode(fromText(JSON.stringify({ sub: "alice", role: "admin" })))}.${s}`
  }, [original])
  const token = step === 2 ? forged : original
  const [h, p, s] = token.split(".")
  const payload = step >= 1 ? JSON.stringify(jwtPayload(original)) : ""
  return (
    <>
      <p className="u-why">A login returns a token, a JSON Web Token (JWT). Its three parts are separated by dots: a header, a payload and a signature. The payload carries who you are.</p>
      <p className="bsc-token bsc-mono"><span className="t-head">{h}</span>.<span className="t-body">{p}</span>.<span className="t-sig">{s}</span></p>
      <div className="bsc-btns">
        <button type="button" className="u-btn" onClick={() => setStep(1)}>Read the payload, with no key</button>
        <button type="button" className="u-btn-quiet" onClick={() => setStep(2)} disabled={step < 1}>Change role to admin, keep the old signature</button>
        <button type="button" className="u-link" onClick={() => setStep(0)}>Start over</button>
      </div>
      <p className="u-verdict" role="status">
        {step === 1 && <>The payload is readable by anyone: <span className="bsc-mono">{payload}</span>. It is only encoded.</>}
        {step === 2 && <>The server recomputes the signature with its secret and compares: {jwtValid(token, JWT_SECRET) ? "it matches." : "no match, so the token is rejected."} Signing stops changes, not reading. Anything private must stay out of the payload, or the token must be encrypted.</>}
      </p>
      <p className="u-cap">Demo secret used by the server: <span className="bsc-mono">{JWT_SECRET}</span>. Never share a real one.</p>
    </>
  )
}
