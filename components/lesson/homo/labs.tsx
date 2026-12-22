"use client"
// The hands-on figures: add two locked numbers, the same trick on textbook RSA, noise from adding, a noise budget, and tampering.
import { useId, useState } from "react"
import { BUDGET, KEY, LWE_LIMIT, R_A, R_B, RSA, addC, budgetRun, decrypt, encrypt, lweAddRun, rsaDec, rsaEnc, type BudgetOp } from "@/lib/homo"
import { Chip, Row } from "./parts"
import "./homo.css"

const N = Number(KEY.n)

function NumberField({ id, label, value, max, min = 0, onChange }: { id: string; label: string; value: number; max: number; min?: number; onChange: (v: number) => void }) {
  return (
    <div className="u-field">
      <label htmlFor={id}>{label}: <span className="num">{value}</span></label>
      <input id={id} className="u-range" type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  )
}

/** Level 1: pick two numbers, watch the server add them locked. */
export function AddLab() {
  const uid = useId()
  const [a, setA] = useState(12)
  const [b, setB] = useState(9)
  const ca = encrypt(KEY, BigInt(a), R_A), cb = encrypt(KEY, BigInt(b), R_B)
  const cs = addC(KEY, ca, cb)
  const sum = Number(decrypt(KEY, cs))
  const wrapped = a + b >= N
  return (
    <section className="homo-lab u-panel" aria-labelledby={`${uid}-h`}>
      <h4 className="homo-title" id={`${uid}-h`}>Add two numbers the server cannot read</h4>
      <div className="homo-ctl">
        <NumberField id={`${uid}-a`} label="First number" value={a} max={N - 1} onChange={setA} />
        <NumberField id={`${uid}-b`} label="Second number" value={b} max={N - 1} onChange={setB} />
        <button type="button" className="u-btn-quiet" onClick={() => { setA(12); setB(9) }}>Reset to 12 and 9</button>
      </div>
      <ol className="homo-flow">
        <Row title="Owner has"><Chip kind="open">{a}</Chip><Chip kind="open">{b}</Chip></Row>
        <Row title="Server sees"><Chip kind="locked">{String(ca)}</Chip><Chip kind="locked">{String(cb)}</Chip></Row>
        <Row title="Server returns"><span className="homo-op num">{String(ca)} × {String(cb)} mod {String(KEY.n2)} =</span><Chip kind="locked">{String(cs)}</Chip></Row>
        <Row title="Owner opens"><Chip kind="open">{sum}</Chip></Row>
      </ol>
      <p className="u-verdict" role="status">
        {wrapped
          ? `${a} + ${b} = ${a + b}, but this key only holds numbers below ${N}, so the count starts again from 0 at ${N}: the owner reads ${sum}.`
          : `The server saw ${String(ca)} and ${String(cb)} and returned ${String(cs)}. The owner opens it and reads ${sum}, which is ${a} + ${b}.`}
      </p>
    </section>
  )
}

/** Level 2: textbook RSA multiplies, which is why it can be changed in transit. */
export function RsaLab() {
  const uid = useId()
  const [a, setA] = useState(3)
  const [b, setB] = useState(4)
  const [f, setF] = useState(2)
  const n = Number(RSA.n)
  const ea = rsaEnc(RSA, BigInt(a)), eb = rsaEnc(RSA, BigInt(b)), ef = rsaEnc(RSA, BigInt(f))
  const prod = (ea * eb) % RSA.n
  const sent = ea
  const changed = (sent * ef) % RSA.n
  return (
    <section className="homo-lab u-panel" aria-labelledby={`${uid}-h`}>
      <h4 className="homo-title" id={`${uid}-h`}>Textbook RSA multiplies, and anyone can use that</h4>
      <div className="homo-ctl">
        <NumberField id={`${uid}-a`} label="Number sent" value={a} max={n - 1} onChange={setA} />
        <NumberField id={`${uid}-b`} label="A second number" value={b} max={n - 1} onChange={setB} />
        <NumberField id={`${uid}-f`} label="Tamperer multiplies by" value={f} max={n - 1} onChange={setF} />
      </div>
      <ol className="homo-flow">
        <Row title="Locked"><Chip kind="locked" label={`of ${a}`}>{String(ea)}</Chip><Chip kind="locked" label={`of ${b}`}>{String(eb)}</Chip></Row>
        <Row title="Multiplied"><span className="homo-op num">{String(ea)} × {String(eb)} mod {n} =</span><Chip kind="locked">{String(prod)}</Chip><span className="homo-op">opens to</span><Chip kind="open">{String(rsaDec(RSA, prod))}</Chip></Row>
        <Row title="Tampered"><span className="homo-op num">{String(sent)} × {String(ef)} mod {n} =</span><Chip kind="locked">{String(changed)}</Chip><span className="homo-op">opens to</span><Chip kind="open" label={`not ${a}`}>{String(rsaDec(RSA, changed))}</Chip></Row>
      </ol>
      <p className="u-verdict" role="status">
        The locked {a} was {String(sent)}. Someone who never learns {a} multiplies it by the locked {f} ({String(ef)}), and the owner now opens {String(rsaDec(RSA, changed))}, which is {a} × {f} mod {n}. Nothing warns the owner.
      </p>
    </section>
  )
}

const RUN = lweAddRun(200)
const W = 560, H = 220, PAD = 36

/** Level 2: really add toy encrypted bits and watch the left-over noise grow until decryption fails. */
export function NoiseLab() {
  const uid = useId()
  const [k, setK] = useState(30)
  const x = (i: number) => Math.round(PAD + (i / 199) * (W - PAD - 8))
  const y = (v: number) => Math.round(H / 2 - (v / 2200) * (H / 2 - 12))
  const pts = (from: number, to: number) => RUN.noise.slice(from, to).map((v, i) => `${x(from + i)},${y(v)}`).join(" ")
  const first = RUN.firstWrong!
  const now = RUN.noise[k - 1]
  const ok = k < first
  return (
    <section className="homo-lab u-panel" aria-labelledby={`${uid}-h`}>
      <h4 className="homo-title" id={`${uid}-h`}>Noise grows every time you add</h4>
      <div className="homo-ctl">
        <NumberField id={`${uid}-k`} label="Ciphertexts added together" value={k} min={1} max={200} onChange={setK} />
      </div>
      <svg className="homo-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Noise after each of 200 additions. The limit is plus or minus ${LWE_LIMIT}. The sum first opens wrongly at addition ${first}.`}>
        <line className="homo-grid" x1={PAD} x2={W - 8} y1={y(0)} y2={y(0)} />
        <line className="homo-limit" x1={PAD} x2={W - 8} y1={y(LWE_LIMIT)} y2={y(LWE_LIMIT)} />
        <line className="homo-limit" x1={PAD} x2={W - 8} y1={y(-LWE_LIMIT)} y2={y(-LWE_LIMIT)} />
        <text x={PAD + 4} y={y(LWE_LIMIT) - 5}>limit +{LWE_LIMIT}</text>
        <text x={PAD + 4} y={y(-LWE_LIMIT) + 14}>limit −{LWE_LIMIT}</text>
        <text x={PAD - 6} y={y(0) + 4} textAnchor="end">0</text>
        <text x={W - 8} y={H - 2} textAnchor="end">number of ciphertexts added: 1 to 200</text>
        <polyline className="homo-line" points={pts(0, k)} />
        <circle className="homo-dot" cx={x(k - 1)} cy={y(now)} r={5} />
      </svg>
      <p className="u-verdict" role="status">
        {ok
          ? `With ${k} added, the noise is ${now}. The limit is ${LWE_LIMIT}, so the sum still opens correctly.`
          : `With ${k} added, the noise is ${now}, past the limit of ${LWE_LIMIT}. The sum no longer opens reliably. In this run the first wrong answer came at ${first} additions.`}
      </p>
    </section>
  )
}

/** Level 3: a budget of noise, spent by adding and multiplying, topped up by bootstrapping. Illustrative numbers. */
export function BudgetLab() {
  const uid = useId()
  const [ops, setOps] = useState<BudgetOp[]>([])
  const { bits, failedAt } = budgetRun(ops)
  const now = bits[bits.length - 1]
  const label = (o: BudgetOp) => (o === "add" ? "add" : o === "mul" ? "multiply" : "bootstrap")
  const add = (o: BudgetOp) => setOps((l) => (l.length < 24 ? [...l, o] : l))
  const dead = failedAt !== null
  return (
    <section className="homo-lab u-panel" aria-labelledby={`${uid}-h`}>
      <h4 className="homo-title" id={`${uid}-h`}>A noise budget</h4>
      <p className="u-cap">Illustrative numbers, not a real parameter set: fresh noise takes {BUDGET.fresh} bits, an addition costs {BUDGET.perAdd}, a multiplication costs {BUDGET.perMul}, and the ciphertext fails above {BUDGET.limit}. Bootstrapping resets it to {BUDGET.afterBootstrap}.</p>
      <div className="homo-ctl">
        <button type="button" className="u-btn-quiet" onClick={() => add("add")}>Add</button>
        <button type="button" className="u-btn-quiet" onClick={() => add("mul")}>Multiply</button>
        <button type="button" className="u-btn-quiet" onClick={() => add("boot")}>Bootstrap</button>
        <button type="button" className="u-btn-quiet" onClick={() => setOps([])}>Start again</button>
      </div>
      <div className="homo-bar" role="img" aria-label={`${Math.min(now, BUDGET.limit)} of ${BUDGET.limit} bits of noise used`}>
        <span className={now > BUDGET.limit ? "is-over" : ""} style={{ width: `${Math.min(100, (now / BUDGET.limit) * 100).toFixed(1)}%` }} />
      </div>
      <ol className="homo-hist" aria-label="Operations so far">
        <li>fresh: {BUDGET.fresh}</li>
        {ops.map((o, i) => <li key={i} className={failedAt === i + 1 ? "is-fail" : ""}>{label(o)}: {bits[i + 1]}</li>)}
      </ol>
      <p className="u-verdict" role="status">
        {dead
          ? `Operation ${failedAt} (${label(ops[failedAt - 1])}) pushed the noise to ${bits[failedAt]} bits, over the limit of ${BUDGET.limit}. From here the ciphertext opens to nonsense.`
          : `Noise is ${now} bits of ${BUDGET.limit}. About ${Math.floor((BUDGET.limit - now) / BUDGET.perMul)} more multiplications fit before a bootstrap.`}
      </p>
    </section>
  )
}

/** Level 4: a homomorphic ciphertext has no integrity. Change the answer in transit, with and without a tag. */
export function TamperLab() {
  const uid = useId()
  const [add, setAdd] = useState(5)
  const [tag, setTag] = useState(false)
  const [who, setWho] = useState<"network" | "server">("network")
  const honest = addC(KEY, encrypt(KEY, 12n, R_A), encrypt(KEY, 9n, R_B))
  const changed = addC(KEY, honest, encrypt(KEY, BigInt(add), 2n))
  const read = Number(decrypt(KEY, changed))
  const refused = tag && who === "network"
  let msg: string
  if (refused) msg = `Refused. The tag was made over the server's answer, and the changed ciphertext no longer matches it. The owner never opens it.`
  else if (tag) msg = `Accepted: 21 + ${add} = ${read}. A tag only proves the server sent this ciphertext. This one came from the server, so the tag is correct for it, and the wrong sum goes through.`
  else msg = `Accepted: the owner opens ${read}, not 21. Nothing in the ciphertext said it was changed.`
  return (
    <section className="homo-lab u-panel" aria-labelledby={`${uid}-h`}>
      <h4 className="homo-title" id={`${uid}-h`}>Change the answer without the key</h4>
      <div className="homo-ctl">
        <NumberField id={`${uid}-n`} label="Number slipped in" value={add} min={1} max={14} onChange={setAdd} />
        <label className="u-toggle"><input type="checkbox" checked={tag} onChange={(e) => setTag(e.target.checked)} /> The owner checks a tag (a MAC) before opening</label>
      </div>
      <fieldset className="homo-who">
        <legend>Who changes it</legend>
        <label className="u-toggle"><input type="radio" name={`${uid}-w`} checked={who === "network"} onChange={() => setWho("network")} /> Someone between server and owner</label>
        <label className="u-toggle"><input type="radio" name={`${uid}-w`} checked={who === "server"} onChange={() => setWho("server")} /> The server itself</label>
      </fieldset>
      <ol className="homo-flow">
        <Row title="Server computes"><Chip kind="locked">{String(honest)}</Chip><span className="homo-op">opens to 21</span></Row>
        <Row title="Owner receives"><Chip kind="locked">{String(changed)}</Chip>{tag && <span className="homo-op">{refused ? "tag does not match" : "tag matches"}</span>}</Row>
        <Row title="Owner opens" off={refused}><Chip kind="open">{refused ? "refused" : String(read)}</Chip></Row>
      </ol>
      <p className="u-verdict" role="status">{msg}</p>
    </section>
  )
}
