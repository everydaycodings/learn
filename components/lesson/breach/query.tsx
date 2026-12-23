"use client"
// Level 1 signature figure: type a password and see its hash cut in two, the 5 characters that leave, and the crowd that comes back.
import { useId, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { countIn, rowsToBody, sampleRows, sha1Hex, splitHash, PREFIX_LEN } from "@/lib/breach"
import { HashSplit, Reply } from "./parts"
import "./bp.css"

const START = "password"
const PICKS = ["password", "correct horse battery staple", "violet-teapot-marsh-47"]

export function QueryFigure() {
  const uid = useId()
  const [pw, setPw] = useState(START)
  const hash = sha1Hex(pw)
  const { prefix, suffix } = splitHash(hash)
  const rows = sampleRows(prefix)
  const count = countIn(rowsToBody(rows), suffix)
  return (
    <section className="u-panel bp-stack" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Type a password and see what is sent to the breach service and what comes back</p>
      <div className="bp-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-pw`}>A new password</label>
          <input id={`${uid}-pw`} type="text" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" spellCheck={false} aria-describedby={`${uid}-v`} />
        </div>
        <button type="button" className="u-btn-quiet" onClick={() => setPw(START)}><ArrowCounterClockwise size={16} aria-hidden /> Reset</button>
      </div>
      <div className="bp-picks" role="group" aria-label="Try one of these">
        {PICKS.map((p) => <button key={p} type="button" className="u-btn-quiet" aria-pressed={pw === p} onClick={() => setPw(p)}>{p}</button>)}
      </div>
      <div className="bp-cols2">
        <div className="bp-col">
          <h4>1. On your machine</h4>
          <p className="bp-line"><span>password</span><span className="mono bp-secret">{pw === "" ? "(empty)" : pw}</span></p>
          <HashSplit hash={hash} />
        </div>
        <div className="bp-col">
          <h4>2. What leaves it</h4>
          <p className="bp-req mono">GET /range/{prefix}</p>
          <p className="u-cap">An ordinary web request (a GET) for that address. Only {PREFIX_LEN} characters of the hash go in it. The password and the other {40 - PREFIX_LEN} characters stay here.</p>
        </div>
        <div className="bp-col bp-wide">
          <h4>3. What comes back</h4>
          <Reply rows={rows} mine={count > 0 ? suffix : undefined} label={`The ${rows.length} rows the service returns for ${prefix}`} />
          <p className="u-cap">A sample bucket of {rows.length} rows with invented counts. A real one holds hundreds.</p>
        </div>
      </div>
      <p className="u-verdict" id={`${uid}-v`} role="status">
        {count > 0
          ? `Found: your suffix is in the reply, ${count.toLocaleString("en-US")} times in this sample. The site refuses this password.`
          : `Not found: none of the ${rows.length} rows matches your suffix. In the sample service this password is not known.`}
      </p>
    </section>
  )
}
