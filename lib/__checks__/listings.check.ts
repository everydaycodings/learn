// Compiles and runs every lesson listing in every language, checks its output, and records the result.
// Run: node lib/__checks__/listings.check.ts   (writes <set>.verified.json next to each set)
// A tool that is not installed is skipped locally (the old flag is kept); with CI=true it is a failure.
import { execFile, execFileSync } from "node:child_process"
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { promisify } from "node:util"
import { DEMO, cbc, ctr, ecb, toHex } from "../modes.ts"

const run = promisify(execFile)
const CI = process.env.CI === "true"
const LESSONS = "content/lessons/computer-science/cryptography/symmetric"

const text = Array.from(Buffer.from(DEMO.text))
const modesOut = [`ecb ${toHex(ecb(text, DEMO.key))}`, `cbc ${toHex(cbc(text, DEMO.key, DEMO.iv))}`, `ctr ${toHex(ctr(text, DEMO.key, DEMO.nonce))}`]

// dir, set, strings the output must contain
const SETS: { dir: string; set: string; expect: string[] }[] = [
  { dir: "aes-rounds", set: "aes", expect: ["69c4e0d86a7b0430d8cdb78070b4c55a"] },
  { dir: "aes-rounds", set: "gcm", expect: ["decrypted: transfer $100 to alice", "tampered : authentication failed"] },
  { dir: "block-modes", set: "modes", expect: modesOut },
  { dir: "block-modes", set: "safe", expect: ["opened: PAY 100 TO ALICE\ntampered: rejected\ntampered: rejected"] },
]
const RUST_DEPS: Record<string, string> = { aes: "", gcm: 'aes-gcm = "=0.10.3"', modes: 'aes = "=0.8.4"', safe: 'aes-gcm = "=0.10.3"' }

const LANGS = {
  python: { ext: "py", tool: ["python3", "--version"], cmds: (f: string) => [["python3", f]] },
  c: { ext: "c", tool: ["gcc", "--version"], cmds: (f: string) => [["gcc", "-Wall", "-Werror", "-o", "prog", f, "-lcrypto"], ["./prog"]] },
  rust: { ext: "rs", tool: ["rustc", "--version"], cmds: () => [] as string[][] },
  go: { ext: "go", tool: ["go", "version"], cmds: (f: string) => [["go", "run", f]] },
  ts: { ext: "ts", tool: ["node", "--version"], cmds: (f: string) => [["node", f]] },
} as const
type Lang = keyof typeof LANGS

const has = ([cmd, ...args]: readonly string[]) => {
  try { execFileSync(cmd, args, { stdio: "ignore" }); return true } catch { return false }
}

/** Marker rules: every @step has an @end, no nesting, and the step names match across languages. */
function stepNames(file: string): string[] {
  const names: string[] = []
  let open = false
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const step = line.match(/^\s*(?:#|\/\/)\s*@step\s+(\S+)\s*$/)
    if (step) {
      if (open) throw new Error(`${file}: @step ${step[1]} inside an open step`)
      open = true; names.push(step[1])
    } else if (/^\s*(?:#|\/\/)\s*@end\s*$/.test(line)) {
      if (!open) throw new Error(`${file}: @end without @step`)
      open = false
    }
  }
  if (open) throw new Error(`${file}: @step ${names.at(-1)} has no @end`)
  return names
}

async function runOne(code: string, set: string, lang: Lang, expect: string[]): Promise<string> {
  const { ext, cmds } = LANGS[lang]
  const file = `${set}.${ext}`
  const dir = mkdtempSync(path.join(tmpdir(), `listing-${set}-${lang}-`))
  const exec = async (cwd: string, [cmd, ...args]: string[]) =>
    (await run(cmd, args, { cwd, encoding: "utf8", timeout: 600_000, env: { ...process.env, GOFLAGS: "-mod=mod" } })).stdout
  try {
    copyFileSync(path.join(code, file), path.join(dir, file))
    let out = ""
    if (lang === "rust" && RUST_DEPS[set]) {
      // Rust with crates: a cargo project per set, reused between runs so builds are cached.
      const proj = path.join(tmpdir(), "learn-listings-rs", set)
      mkdirSync(path.join(proj, "src"), { recursive: true })
      writeFileSync(path.join(proj, "Cargo.toml"), `[package]\nname = "${set}rs"\nversion = "0.1.0"\nedition = "2021"\n\n[dependencies]\n${RUST_DEPS[set]}\n`)
      copyFileSync(path.join(dir, file), path.join(proj, "src/main.rs"))
      out = await exec(proj, ["cargo", "run", "-q"])
    } else if (lang === "rust") {
      await exec(dir, ["rustc", "-o", "prog", file])
      out = await exec(dir, ["./prog"])
    } else {
      for (const c of cmds(file)) out = await exec(dir, c)
    }
    const missing = expect.filter((s) => !out.includes(s))
    return missing.length ? `missing output: ${missing[0].slice(0, 60)}` : ""
  } catch (e) {
    return String((e as { stderr?: string }).stderr || e).slice(0, 600)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// 1. marker checks (always, all languages)
let failed = false
const fail = (msg: string) => { console.log(`FAIL  ${msg}`); failed = true }
for (const { dir, set } of SETS) {
  const code = path.join(LESSONS, dir, "code")
  try {
    const names = (Object.keys(LANGS) as Lang[]).map((l) => stepNames(path.join(code, `${set}.${LANGS[l].ext}`)).sort().join(","))
    if (new Set(names).size !== 1) fail(`${set}: @step names differ between languages: ${names.join(" | ")}`)
  } catch (e) { fail(String(e)) }
}

// 2. run every language of every set, at most 4 at once
const available = Object.fromEntries((Object.keys(LANGS) as Lang[]).map((l) => [l, has(LANGS[l].tool)])) as Record<Lang, boolean>
const jobs = SETS.flatMap((s) => (Object.keys(LANGS) as Lang[]).map((lang) => ({ ...s, lang })))
const outcome = new Map<string, "ok" | "fail" | "skip">()
let next = 0
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < jobs.length) {
    const { dir, set, lang, expect } = jobs[next++]
    const label = `${set} ${lang}`
    if (!available[lang]) {
      if (CI) fail(`${label} (${LANGS[lang].tool[0]} not installed)`)
      else console.log(`skip  ${label} (${LANGS[lang].tool[0]} not installed)`)
      outcome.set(label, CI ? "fail" : "skip")
      continue
    }
    const err = await runOne(path.join(LESSONS, dir, "code"), set, lang, expect)
    if (err) fail(`${label}\n${err}`)
    else console.log(`ok    ${label}`)
    outcome.set(label, err ? "fail" : "ok")
  }
}))

// 3. record the flags, keeping the old value for skipped listings. CI never rewrites files.
if (!CI) {
  for (const { dir, set } of SETS) {
    const file = path.join(LESSONS, dir, "code", `${set}.verified.json`)
    let old: Record<string, boolean> = {}
    try { old = JSON.parse(readFileSync(file, "utf8")) } catch {}
    const flags = Object.fromEntries((Object.keys(LANGS) as Lang[]).map((l) => {
      const o = outcome.get(`${set} ${l}`)
      return [l, o === "skip" ? (old[l] ?? false) : o === "ok"]
    }))
    writeFileSync(file, JSON.stringify(flags) + "\n")
  }
}
process.exit(failed ? 1 : 0)
