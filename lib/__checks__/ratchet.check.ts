// Checks lib/ratchet.ts: X25519 against RFC 7748 (sections 5.2 and 6.1) and node:crypto, the chain against node:crypto's HMAC,
// the double ratchet end to end, the thief's reading against the rule used in the exercise, and each defence the lesson claims.
import assert from "node:assert/strict"
import { createHmac, createPrivateKey, createPublicKey, diffieHellman, hkdfSync } from "node:crypto"
import {
  AD0, CHAT_SENDERS, CHAT_TEXTS, MAX_SKIP, SK, chat, chainAt, decrypt, dh, encrypt, exposedRule, fingerprint, fromHex, fromText,
  kdfCk, kdfRk, privOf, publicKey, steal, text, toHex, toyDhStep, toyStep, x25519, INFO_RK, type Message, type State,
} from "../ratchet.ts"

// --- X25519: RFC 7748 section 5.2 vectors 1 and 2, section 6.1 -------------------------------------------------
const h = fromHex
assert.equal(toHex(x25519(h("a546e36bf0527c9d3b16154b82465edd62144c0ac1fc5a18506a2244ba449ac4"), h("e6db6867583030db3594c1a424b15f7c726624ec26b3353b10a903a6d0ab1c4c"))), "c3da55379de9c6908e94ea4df28d084f32eccf03491c71f754b4075577a28552", "rfc 7748 5.2 vector 1")
assert.equal(toHex(x25519(h("4b66e9d4d1b4673c5ad22691957d6af5c11b6421e0ea01d42ca4169e7918ba0d"), h("e5210f12786811d3f4b7959d0538ae2c31dbe7106fc03c3efc4cd549c715a493"))), "95cbde9476e8907d7aade45cb4b873f88b595a68799fa152e6f8f7647aac7957", "rfc 7748 5.2 vector 2")
const a = h("77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a"), b = h("5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb")
assert.equal(toHex(publicKey(a)), "8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a")
assert.equal(toHex(publicKey(b)), "de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f")
assert.equal(toHex(dh(a, publicKey(b))!), "4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742", "rfc 7748 6.1 shared secret")
// the platform agrees on our test keys, and the all-zero result is refused
const PKCS8 = Buffer.from("302e020100300506032b656e04220420", "hex"), SPKI = Buffer.from("302a300506032b656e032100", "hex")
for (let i = 0; i < 4; i++) {
  const x = privOf("alice", i + 1), y = privOf("bob", i)
  const node = diffieHellman({ privateKey: createPrivateKey({ key: Buffer.concat([PKCS8, Buffer.from(x)]), format: "der", type: "pkcs8" }), publicKey: createPublicKey({ key: Buffer.concat([SPKI, Buffer.from(publicKey(y))]), format: "der", type: "spki" }) })
  assert.equal(toHex(dh(x, publicKey(y))!), node.toString("hex"), "node agrees")
}
assert.equal(dh(privOf("alice", 1), new Array(32).fill(0)), null, "low-order public key gives all zeros")

// --- the key functions against node:crypto -------------------------------------------------------------------
const ck = SK
assert.equal(toHex(kdfCk(ck).mk), createHmac("sha256", Buffer.from(ck)).update(Buffer.from([1])).digest("hex"), "message key = HMAC(ck, 0x01)")
assert.equal(toHex(kdfCk(ck).next), createHmac("sha256", Buffer.from(ck)).update(Buffer.from([2])).digest("hex"), "next chain key = HMAC(ck, 0x02)")
assert.notEqual(toHex(kdfCk(ck).mk), toHex(kdfCk(ck).next))
const dhOut = dh(privOf("alice", 1), publicKey(privOf("bob", 0)))!
const want = Buffer.from(hkdfSync("sha256", Buffer.from(dhOut), Buffer.from(SK), Buffer.from(INFO_RK), 64))
assert.equal(toHex([...kdfRk(SK, dhOut).rk, ...kdfRk(SK, dhOut).ck]), want.toString("hex"), "KDF_RK = HKDF(salt = root key, input = dh output)")
assert.equal(toHex(chainAt(ck, 3).ck), toHex(kdfCk(kdfCk(kdfCk(ck).next).next).next))
assert.equal(toHex(chainAt(ck, 2).mk), toHex(kdfCk(kdfCk(ck).next).next && kdfCk(kdfCk(kdfCk(ck).next).next).mk))

// --- the chat opens, and every key is used once ------------------------------------------------------------------
const tr = chat()
assert.equal(tr.turns.map((t) => t.chain).join(""), "11223345")
assert.equal(new Set(tr.turns.map((t) => toHex(t.mk))).size, 8, "eight different message keys")
assert.equal(tr.turns.map((t) => `${t.msg.header.pn}.${t.msg.header.n}`).join(" "), "0.0 0.1 0.0 0.1 2.0 2.1 2.0 2.0", "header counters")
assert.deepEqual(tr.turns.map((t) => t.text), CHAT_TEXTS)

// --- the thief: three modes, and the rule against the simulation, on the chat and on many other chats ---------------------
const opened = (rs: { opened: boolean }[]) => rs.map((r) => (r.opened ? 1 : 0)).join("")
for (let t = 0; t <= 8; t++) {
  assert.equal(opened(steal(tr, t, "A", "none")), "11111111", "one long key opens everything")
  assert.equal(opened(steal(tr, t, "A", "symmetric")), "0".repeat(t) + "1".repeat(8 - t), "chains alone: the past is closed, the future is open")
  for (const who of ["A", "B"] as const) {
    const got = steal(tr, t, who, "double").filter((r) => r.opened).map((r) => r.i)
    assert.deepEqual(got, exposedRule(CHAT_SENDERS, t, who), `double ratchet, ${who} after ${t}`)
    assert.ok(got.every((i) => i > t), "nothing before the theft opens")
  }
}
assert.deepEqual(steal(tr, 2, "A", "double").filter((r) => r.opened).map((r) => r.i), [3, 4], "Alice robbed after 2: Bob's reply is exposed, her next message is not")
assert.equal(steal(tr, 4, "A", "double")[0].text, null)
let seed = 7
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
for (let k = 0; k < 6; k++) {
  const n = 5 + Math.floor(rnd() * 5)
  const senders = "A" + Array.from({ length: n - 1 }, () => (rnd() < 0.5 ? "A" : "B")).join("")
  const t2 = chat(senders)
  for (let t = 0; t <= n; t++) for (const who of ["A", "B"] as const)
    assert.deepEqual(steal(t2, t, who, "double").filter((r) => r.opened).map((r) => r.i), exposedRule(senders, t, who), `${senders} ${who} ${t}`)
}

// --- the receiver: out of order, a limit, nothing changes before the tag passes ----------------------------------------------
const mk4 = chat("AAAA")
const A0 = mk4.snaps[0].A, B0 = mk4.snaps[0].B
const sends = (n: number) => { let s: State = A0; const out: Message[] = []; for (let i = 0; i < n; i++) { const r = encrypt(s, fromText(`m${i}`)); s = r.state; out.push(r.msg) } return out }
const m = sends(5)
let bob = B0
for (const i of [2, 0, 1, 4]) { const r = decrypt(bob, m[i]); assert.equal(text(r.plain!), `m${i}`); bob = r.state }
assert.equal(bob.skipped.length, 1, "message 3 was never delivered: its key is still stored")
assert.equal(decrypt(bob, m[3]).plain && text(decrypt(bob, m[3]).plain!), "m3", "the late message still opens")
assert.equal(decrypt(bob, m[2]).error, "this message number was already used", "replay refused")
const flip = (msg: Message): Message => ({ ...msg, ct: msg.ct.map((x, i) => (i === 0 ? x ^ 1 : x)) })
const before = fingerprint(bob)
const bad = decrypt(bob, flip(m[4]))
assert.ok(bad.plain === null && fingerprint(bad.state) === before, "a forged message leaves the state intact")
const huge: Message = { header: { ...m[0].header, n: 1_000_000 }, ct: m[0].ct }
const hr = decrypt(B0, huge)
assert.ok(hr.error?.startsWith("too many skipped") && hr.work === 0 && fingerprint(hr.state) === fingerprint(B0), "a huge N is refused at once")
assert.equal(decrypt(B0, { header: { ...m[0].header, n: MAX_SKIP + 1 }, ct: m[0].ct }).error?.slice(0, 8), "too many")
const nolimit = decrypt(B0, huge, AD0, { maxSkip: Infinity })
assert.ok(nolimit.error?.startsWith("would need") && nolimit.work === 1_000_000)
// the broken receivers of the break-it lab
const forged: Message = { header: { ...m[0].header, n: 0 }, ct: m[0].ct.map((x) => x ^ 1) }
const early = decrypt(B0, forged, AD0, { commitEarly: true })
assert.equal(early.plain, null)
assert.equal(decrypt(early.state, m[0]).plain, null, "state moved on a forged message: the real message 0 is now refused")
assert.equal(text(decrypt(decrypt(B0, forged).state, m[0]).plain!), "m0", "with the commit after the check, the real message still opens")
// the zero public key in a header: refused, state intact
const zeroPub: Message = { header: { pub: new Array(32).fill(0), pn: 0, n: 0 }, ct: m[0].ct }
const z = decrypt(B0, zeroPub)
assert.ok(z.error === "the Diffie-Hellman result is all zeros" && fingerprint(z.state) === fingerprint(B0))
// a replay from an old chain after the ratchet moved on
const aliceLater = tr.snaps[8].A
assert.equal(decrypt(aliceLater, tr.turns[2].msg).plain, null, "message 3 again, on a state that has moved on")
// two states, same wire: a header is public, so changing it breaks the check
const swappedHeader: Message = { header: { ...m[1].header, n: 0 }, ct: m[1].ct }
assert.equal(decrypt(B0, swappedHeader).plain, null, "the header is associated data: a changed N fails")
// eight message keys on the chain give the chain the listing prints
assert.equal(toHex(tr.turns[0].mk).length, 64)
// the toy pictures: both sides of the clock of 23 agree, and the toy chain gives the numbers shown in the lesson
const ta = toyDhStep(SK, 19, 6), tb = toyDhStep(SK, 8, 15)
assert.deepEqual([ta.pub, ta.shared, tb.pub, tb.shared], [8, 2, 19, 2])
assert.equal(toHex(ta.rk), toHex(tb.rk))
assert.equal(toHex(ta.ck), toHex(tb.ck))
assert.deepEqual(toyStep(5), { mk: 32, next: 27 })
console.log("ratchet ok")
