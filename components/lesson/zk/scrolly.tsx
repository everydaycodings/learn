"use client"
// The sticky figure of level 2. One state per step: the lock, the commitment, the challenge, the response, the check, a bluffer, the simulator.
import type { ReactNode } from "react"
import { C, TOY, X, cheaterSurvives, honestTranscripts, mod, powMod, publicKey, simulate, simulatedTranscripts, tripleKey, verify } from "@/lib/zk"
import { Scrolly } from "../scrolly"
import { POWERS, c, g, p, q, r, s, t, x, y } from "./data"
import "./zk.css"

const Y = publicKey(TOY, X)
const yc = Number(powMod(Y, C, TOY.p)) // 8^3 mod 23
const gs = Number(powMod(TOY.g, BigInt(s), TOY.p))
const T0 = simulate(TOY, Y, 3n, 9n) // a bluffer's commitment, made with no secret
const ALIVE = cheaterSurvives(TOY, Y, T0, 9n).map(Number)
const HONEST = honestTranscripts(TOY, X)
const FAKED = simulatedTranscripts(TOY, Y)
const SAME = new Set(HONEST.map(tripleKey)).size === new Set(FAKED.map(tripleKey)).size && HONEST.every((k) => new Set(FAKED.map(tripleKey)).has(tripleKey(k)))
const ALL_ACCEPTED = FAKED.every(([a, b, d]) => verify(TOY, Y, a, b, d).ok)

function Eq({ rows }: { rows: [string, ReactNode][] }) {
  return <div className="zk-eq">{rows.map(([l, v]) => <p key={l}><span className="zk-l">{l}</span><span>{v}</span></p>)}</div>
}

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "lock") {
    return (
      <div className="zk-eq-wrap">
        <Eq rows={[
          ["the clock", <>p = <b>{p}</b> hours. We use only {q} of its numbers: the powers of g = <b>{g}</b>.</>],
          ["secret", <><span className="zk-secret">x = {x}</span> stays with Pia</>],
          ["public", <>y = g<sup>x</sup> = <b>{y}</b>, published for everyone</>],
        ]} />
        <ul className="zk-ring" aria-label={`The ${q} powers of ${g} on a ${p}-hour clock`} style={{ marginTop: "0.9rem" }}>
          {POWERS.map((v, i) => <li key={i} className={i === x ? "is-on" : ""}><small>x = {i}</small><b>{v}</b></li>)}
        </ul>
      </div>
    )
  }
  if (show === "commit") {
    return <Eq rows={[
      ["one-time", <><span className="zk-secret">r = {r}</span> picked at random, kept by Pia</>],
      ["compute", <>t = g<sup>r</sup> = {g}<sup>{r}</sup> = <b>{t}</b></>],
      ["send", <>Pia sends <b>t = {t}</b>. Vic cannot get r back from it.</>],
    ]} />
  }
  if (show === "challenge") {
    return <Eq rows={[
      ["Vic has", <>y = {y} and t = {t}</>],
      ["he picks", <>a number <b>c = {c}</b> from 0 to {q - 1}, after t is fixed</>],
      ["why then", <>If Pia had seen c first, she could shape t to fit it. The next steps show how.</>],
    ]} />
  }
  if (show === "response") {
    const total = r + c * x
    return <Eq rows={[
      ["mix", <>r + c × x = {r} + {c} × {x} = {total}</>],
      ["on the clock", <>{total} on a clock with {q} hours is <b>{Number(mod(BigInt(total), TOY.q))}</b>, because {total} = {Math.floor(total / q)} × {q} + {total % q}</>],
      ["send", <>Pia sends <b>s = {s}</b></>],
    ]} />
  }
  if (show === "check") {
    return <Eq rows={[
      ["left side", <>g<sup>s</sup> = {g}<sup>{s}</sup> = <b>{gs}</b></>],
      ["right side", <>t × y<sup>c</sup> = {t} × {y}<sup>{c}</sup> = {t} × {yc} = {t * yc} = <b>{(t * yc) % p}</b> on the {p}-hour clock</>],
      ["verdict", <><b>{gs === (t * yc) % p ? "equal, so Vic accepts" : "different, so Vic refuses"}</b></>],
    ]} />
  }
  if (show === "cheat") {
    return (
      <div>
        <Eq rows={[
          ["the bluffer", <>has no x. She fixes <span className="mono">t = {Number(T0)}</span> and <span className="mono">s = 9</span> in advance, hoping for c = 3.</>],
          ["Vic's call", <>Each challenge below is checked against her fixed t and s.</>],
        ]} />
        <ul className="zk-ring" aria-label="Which challenges the bluffer survives" style={{ marginTop: "0.9rem" }}>
          {Array.from({ length: q }, (_, i) => (
            <li key={i} className={ALIVE.includes(i) ? "is-pass" : "is-fail"}><small>c = {i}</small><b>{ALIVE.includes(i) ? "passes" : "caught"}</b></li>
          ))}
        </ul>
        <p className="u-cap" role="status" style={{ marginTop: "0.6rem" }}>She survives {ALIVE.length} of {q} challenges. With a 256-bit challenge it is 1 in 2²⁵⁶.</p>
      </div>
    )
  }
  // simulate
  return (
    <div>
      <Eq rows={[
        ["real prover", <>{HONEST.length} possible transcripts (t, c, s): one for each choice of r and c</>],
        ["simulator", <>{FAKED.length} transcripts, made by choosing c and s first and computing t = g<sup>s</sup> / y<sup>c</sup>. No secret used.</>],
        ["compare", <><b>{SAME ? "The two lists are the same set" : "The two lists differ"}</b>, and every simulated one is accepted: {ALL_ACCEPTED ? "yes" : "no"}.</>],
      ]} />
      <div className="zk-scroll" style={{ marginTop: "0.9rem" }}>
        <table className="zk-tbl">
          <caption>Four transcripts of each, as (t, c, s)</caption>
          <thead><tr><th>real prover</th><th>simulator</th></tr></thead>
          <tbody>
            {[0, 1, 2, 3].map((i) => (
              <tr key={i}>
                <td className="mono">({String(HONEST[i + 11 * 2][0])}, {String(HONEST[i + 11 * 2][1])}, {String(HONEST[i + 11 * 2][2])})</td>
                <td className="mono">({String(FAKED[i + 11 * 2][0])}, {String(FAKED[i + 11 * 2][1])}, {String(FAKED[i + 11 * 2][2])})</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function ZkScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}

