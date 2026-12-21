// A small, complete double ratchet (Signal specification) with X25519, HKDF-SHA256, HMAC-SHA256 and AES-128-GCM, on fixed test keys.
// For learning. Real products use libsignal. The listing ends by attacking its own receiver and printing what was refused.
import { createCipheriv, createDecipheriv, createHash, createHmac, createPrivateKey, createPublicKey, diffieHellman, hkdfSync } from "node:crypto"

const hmac = (key: Buffer, data: Buffer) => createHmac("sha256", key).update(data).digest()
const cat = (...p: Buffer[]) => Buffer.concat(p)
const be32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b }
const MAX_SKIP = 10 // most keys one message may make us skip
const MAX_STORED = 20 // most skipped keys kept in all: the oldest goes first
const AD0 = Buffer.from("alice+bob ratchet v1") // stands for the identity keys X3DH puts in the associated data

// @step kdf
const hkdf = (secret: Buffer, salt: Buffer, info: string, n: number) => Buffer.from(hkdfSync("sha256", secret, salt, info, n))
const kdfCk = (ck: Buffer) => ({ mk: hmac(ck, Buffer.from([1])), next: hmac(ck, Buffer.from([2])) }) // @note One HMAC with the constant 1 gives the message key, one with 2 gives the next chain key. The chain key then forgets the old one.
function kdfRk(rk: Buffer, dhOut: Buffer) {
  const o = hkdf(dhOut, rk, "ratchet root v1", 64) // @note The root key is the salt and the Diffie-Hellman output is the secret. The first 32 bytes are the new root key, the last 32 the new chain key.
  return { rk: o.subarray(0, 32), ck: o.subarray(32) }
}
// @end

// @step lock
function lockKeys(mk: Buffer) { const o = hkdf(mk, Buffer.alloc(32), "ratchet message v1", 28); return { key: o.subarray(0, 16), nonce: o.subarray(16) } } // @note A message key is used once, so a key and a nonce made from it are used once too.
function seal(mk: Buffer, pt: Buffer, ad: Buffer) {
  const { key, nonce } = lockKeys(mk)
  const c = createCipheriv("aes-128-gcm", key, nonce); c.setAAD(ad)
  return cat(c.update(pt), c.final(), c.getAuthTag())
}
function open(mk: Buffer, blob: Buffer, ad: Buffer): Buffer | null {
  if (blob.length < 16) return null
  const { key, nonce } = lockKeys(mk)
  try {
    const d = createDecipheriv("aes-128-gcm", key, nonce); d.setAAD(ad); d.setAuthTag(blob.subarray(-16))
    return cat(d.update(blob.subarray(0, -16)), d.final())
  } catch { return null }
}
// @end

// @step keys
const PKCS8 = Buffer.from("302e020100300506032b656e04220420", "hex")
const SPKI = Buffer.from("302a300506032b656e032100", "hex")
const publicOf = (priv: Buffer) => Buffer.from(createPublicKey(createPrivateKey({ key: cat(PKCS8, priv), format: "der", type: "pkcs8" })).export({ format: "der", type: "spki" }).subarray(-32))
function dh(priv: Buffer, pub: Buffer): Buffer | null {
  let out: Buffer
  try { out = diffieHellman({ privateKey: createPrivateKey({ key: cat(PKCS8, priv), format: "der", type: "pkcs8" }), publicKey: createPublicKey({ key: cat(SPKI, pub), format: "der", type: "spki" }) }) } catch { return null }
  return out.every((x) => x === 0) ? null : out // @note A low-order public key gives an all-zero secret that anyone can predict. Refuse it, as RFC 7748 section 6.1 says.
}
const sha = (s: string) => createHash("sha256").update(s).digest()
const privOf = (who: string, i: number) => sha(`ratchet test ${who} key ${i}`) // @note Fixed test keys, so every run and every language prints the same bytes. Real code draws fresh private keys from the system's random source.
// @end

// @step state
type Skipped = { pub: string; n: number; mk: Buffer }
type State = { dhs: { priv: Buffer; pub: Buffer }; dhr: Buffer | null; rk: Buffer; cks: Buffer | null; ckr: Buffer | null; ns: number; nr: number; pn: number; skipped: Skipped[]; fresh: Buffer[] }
type Msg = { pub: Buffer; pn: number; n: number; ct: Buffer }
const header = (m: { pub: Buffer; pn: number; n: number }) => cat(m.pub, be32(m.pn), be32(m.n)) // @note The header is public: the sender's current ratchet key, how long the previous chain was, and this message's number.
const copy = (s: State): State => ({ ...s, skipped: [...s.skipped], fresh: [...s.fresh] })
const nextKey = (s: State) => { const priv = s.fresh.shift()!; return { priv, pub: publicOf(priv) } }

function initAlice(sk: Buffer, bobPub: Buffer, fresh: Buffer[]): State {
  const s: State = { dhs: { priv: Buffer.alloc(0), pub: Buffer.alloc(0) }, dhr: bobPub, rk: sk, cks: null, ckr: null, ns: 0, nr: 0, pn: 0, skipped: [], fresh: [...fresh] }
  s.dhs = nextKey(s)
  const o = kdfRk(sk, dh(s.dhs.priv, bobPub)!)
  s.rk = o.rk; s.cks = o.ck // @note Alice already knows Bob's first public key, so she can make a sending chain before he has said anything.
  return s
}
const initBob = (sk: Buffer, priv: Buffer, fresh: Buffer[]): State => ({ dhs: { priv, pub: publicOf(priv) }, dhr: null, rk: sk, cks: null, ckr: null, ns: 0, nr: 0, pn: 0, skipped: [], fresh: [...fresh] })
const fingerprint = (s: State) => createHash("sha256").update(cat(s.dhs.priv, s.dhr ?? Buffer.alloc(0), s.rk, s.cks ?? Buffer.alloc(0), s.ckr ?? Buffer.alloc(0), be32(s.ns), be32(s.nr), be32(s.pn), ...s.skipped.map((k) => cat(Buffer.from(k.pub), be32(k.n), k.mk)))).digest("hex")
// @end

// @step send
function encrypt(s: State, pt: Buffer): { state: State; msg: Msg } {
  if (!s.cks) throw new Error("no sending chain yet")
  const t = copy(s)
  const { mk, next } = kdfCk(s.cks)
  const h = { pub: s.dhs.pub, pn: s.pn, n: s.ns }
  t.cks = next; t.ns++ // @note The old chain key is overwritten here, and mk is not stored anywhere: after this line the key for this message exists only in this function.
  return { state: t, msg: { ...h, ct: seal(mk, pt, cat(AD0, header(h))) } } // @note The header goes in as associated data: it is not hidden, but changing it breaks the check.
}
// @end

// @step skip
function skipTo(t: State, until: number): string | null {
  if (!t.ckr) return null
  if (t.nr + MAX_SKIP < until) return "too many skipped messages" // @note The header says how far to skip, and anyone can write a header. Without this limit one forged message could make us compute billions of keys.
  while (t.nr < until) {
    const { mk, next } = kdfCk(t.ckr)
    t.skipped.push({ pub: t.dhr!.toString("hex"), n: t.nr, mk }) // @note A skipped key is kept so the late message can still open. Each one is a key that has not been deleted yet, so it weakens forward secrecy until it is used or dropped.
    if (t.skipped.length > MAX_STORED) t.skipped.shift()
    t.ckr = next; t.nr++
  }
  return null
}
// @end

// @step ratchet
function dhRatchet(t: State, pub: Buffer): string | null {
  t.pn = t.ns; t.ns = 0; t.nr = 0; t.dhr = pub
  const d1 = dh(t.dhs.priv, pub)
  if (!d1) return "the Diffie-Hellman result is all zeros"
  const a = kdfRk(t.rk, d1)
  t.rk = a.rk; t.ckr = a.ck // @note First the receiving chain, from our old private key and their new public key.
  t.dhs = nextKey(t) // @note Then a brand new key pair of our own. This is what mixes in a secret the thief of an old state never saw.
  const d2 = dh(t.dhs.priv, pub)
  if (!d2) return "the Diffie-Hellman result is all zeros"
  const b = kdfRk(t.rk, d2)
  t.rk = b.rk; t.cks = b.ck
  return null
}
// @end

// @step receive
function decrypt(s: State, m: Msg): { state: State; plain: Buffer | null; error: string | null } {
  const t = copy(s) // @note Work on a copy. The real state is replaced only at the very end, and only if the message authenticates.
  const refuse = (error: string) => ({ state: s, plain: null, error })
  const ad = cat(AD0, header(m))
  const at = t.skipped.findIndex((k) => k.pub === m.pub.toString("hex") && k.n === m.n)
  if (at >= 0) {
    const plain = open(t.skipped[at].mk, m.ct, ad)
    if (!plain) return refuse("the check failed")
    t.skipped.splice(at, 1) // @note A stored key is used once and then deleted.
    return { state: t, plain, error: null }
  }
  if (!t.dhr || !m.pub.equals(t.dhr)) {
    const e = skipTo(t, m.pn) ?? dhRatchet(t, m.pub)
    if (e) return refuse(e)
  }
  if (m.n < t.nr) return refuse("this message number was already used") // @note A replay lands here: its key was used and deleted.
  const e = skipTo(t, m.n)
  if (e) return refuse(e)
  const { mk, next } = kdfCk(t.ckr!)
  t.ckr = next; t.nr++
  const plain = open(mk, m.ct, ad)
  if (!plain) return refuse("the check failed") // @note A forged message ends here and the caller still holds the old state, untouched.
  return { state: t, plain, error: null }
}
// @end

// @step demo
const SK = sha("ratchet test shared secret") // stands for the secret X3DH or PQXDH agreed
const alice0 = initAlice(SK, publicOf(privOf("bob", 0)), [1, 2, 3, 4].map((i) => privOf("alice", i)))
const bob0 = initBob(SK, privOf("bob", 0), [1, 2, 3, 4].map((i) => privOf("bob", i)))
let alice = alice0, bob = bob0
const first: Msg[] = []
const chat: [string, string][] = [["A", "hi bob"], ["A", "lunch at noon?"], ["B", "yes, noon works"], ["B", "see you at the cafe"], ["A", "on my way"], ["A", "running 5 minutes late"], ["B", "no problem"], ["A", "arrived"]]
chat.forEach(([from, text], i) => {
  const sender = from === "A" ? alice : bob
  const sent = encrypt(sender, Buffer.from(text))
  const got = decrypt(from === "A" ? bob : alice, sent.msg)
  if (from === "A") { alice = sent.state; bob = got.state } else { bob = sent.state; alice = got.state }
  first.push(sent.msg)
  console.log(`${i + 1} ${from === "A" ? "alice -> bob" : "bob -> alice"}  pub ${sent.msg.pub.toString("hex").slice(0, 8)} pn ${sent.msg.pn} n ${sent.msg.n}  ct ${sent.msg.ct.toString("hex").slice(0, 8)}  opened: ${got.plain!.toString()}`)
})

// Alice sends four more. Number 4 arrives first, number 2 never arrives.
const later: Msg[] = []
for (const w of ["one", "two", "three", "four"]) { const r = encrypt(alice, Buffer.from(w)); alice = r.state; later.push(r.msg) }
const line = (name: string, r: { plain: Buffer | null; error: string | null; state: State }) => console.log(`${name.padEnd(26)}: ${r.plain ? `opened ${r.plain.toString()}` : `refused (${r.error})`}, stored keys ${r.state.skipped.length}`)
for (const i of [3, 0, 2]) { const r = decrypt(bob, later[i]); bob = r.state; line(`delivered ${["one", "two", "three", "four"][i]}`, r) }

const kept = fingerprint(bob)
const fifth = encrypt(alice, Buffer.from("five")).msg
const attacks: [string, Msg][] = [
  ["replay of three", later[2]],
  ["replay of message 1", first[0]],
  ["forged message", { ...fifth, ct: Buffer.concat([Buffer.from([fifth.ct[0] ^ 1]), fifth.ct.subarray(1)]) }],
  ["changed number in header", { ...fifth, n: fifth.n + 1 }],
  ["n = 1000000", { ...fifth, n: 1000000 }],
  ["all-zero public key", { ...fifth, pub: Buffer.alloc(32), pn: 0 }],
]
for (const [name, m] of attacks) { const r = decrypt(bob, m); console.log(`${name.padEnd(26)}: ${r.plain ? "ACCEPTED" : `refused (${r.error})`}, state unchanged: ${fingerprint(r.state) === kept ? "yes" : "NO"}`) }
line("genuine five", (() => { const r = decrypt(bob, fifth); bob = r.state; return r })())
// @end
