// Checks lib/keymgmt.ts. RFC 3394 section 4.1 key wrap vectors, node:crypto for AES-GCM and key wrap, then every claim the lesson makes
// about records, binding, rewrapping, retiring, nonce limits, exposure and the order of a rotation.
import assert from "node:assert/strict"
import { createCipheriv, createDecipheriv } from "node:crypto"
import {
  CUSTOMERS, DEK, GCM_LIMIT_LOG2, HEADER_LEN, KEK_V1, KEK_V2, MIN_RECORD, PHOTO, RING_V1, WRAPPED_LEN, addKey, aesKeyWrap, asText, canRetire, chooseKey, contextOf,
  dataAad, daysToLimit, demoStore, exposure, fromHex, fromText, ids, keyIdOf, labDo, labReport, labStart, log2Repeat, nonceFor, open, parseRecord, retire, rewrap, seal,
  setPrimary, toHex, unwrapKey, wrapAad, wrapKey, type Lab, type Op,
} from "../keymgmt.ts"

const B = (b: number[]) => Buffer.from(b)

// 1. RFC 3394 section 4.1: 128-bit KEK, 128 bits of key data. The platform agrees.
{
  const kek = fromHex("000102030405060708090a0b0c0d0e0f"), data = fromHex("00112233445566778899aabbccddeeff")
  assert.equal(toHex(aesKeyWrap(kek, data)), "1fa68b0a8112b447aef34bd8fb5a7b829d3e862371d2cfe5")
  const c = createCipheriv("id-aes128-wrap", B(kek), Buffer.from("a6a6a6a6a6a6a6a6", "hex"))
  assert.equal(Buffer.concat([c.update(B(data)), c.final()]).toString("hex"), "1fa68b0a8112b447aef34bd8fb5a7b829d3e862371d2cfe5")
}

// 2. The demo values are what the lesson says they are.
assert.equal(KEK_V1.length, 16)
assert.deepEqual(CUSTOMERS.map((c) => DEK[c].length), [16, 16, 16])
assert.equal(asText(nonceFor("wrap", 1)), "wrapnonce-01")
assert.equal(nonceFor("data", 3).length, 12)
assert.equal(WRAPPED_LEN, 44)
assert.equal(HEADER_LEN, 57)
assert.equal(MIN_RECORD, 73)

// 3. A record: the layout, the sizes, and the platform opens it.
const store = demoStore()
const ana = store.ana
assert.equal(ana.length, HEADER_LEN + PHOTO.ana.length + 16)
assert.equal(ana.length, 93)
assert.equal(ana[0], 1)
{
  const p = parseRecord(ana)!
  assert.equal(p.keyId, 1)
  assert.equal(p.wrapped.length, 44)
  assert.deepEqual(p.wrapped.slice(0, 12), nonceFor("wrap", 1))
  assert.deepEqual(p.dataNonce, nonceFor("data", 1))
  assert.equal(p.ct.length, PHOTO.ana.length)
  // node opens the data part with the data key and the context as associated data
  const d = createDecipheriv("aes-128-gcm", B(DEK.ana), B(p.dataNonce)); d.setAAD(B(dataAad(contextOf("ana")))); d.setAuthTag(B(p.tag))
  assert.equal(Buffer.concat([d.update(B(p.ct)), d.final()]).toString(), PHOTO.ana)
  // and the wrapped key with the main key, the key id and the context
  const w = createDecipheriv("aes-128-gcm", B(KEK_V1), B(p.wrapped.slice(0, 12))); w.setAAD(B(wrapAad(1, contextOf("ana")))); w.setAuthTag(B(p.wrapped.slice(28)))
  assert.deepEqual([...Buffer.concat([w.update(B(p.wrapped.slice(12, 28))), w.final()])], DEK.ana)
  assert.equal(parseRecord(ana.slice(0, 72)), null)
  assert.notEqual(parseRecord(ana.slice(0, 73)), null)
}
for (const c of CUSTOMERS) {
  const o = open(RING_V1, store[c], contextOf(c))
  assert.ok(o.ok && asText(o.plaintext) === PHOTO[c])
}
console.log("record sizes", CUSTOMERS.map((c) => store[c].length), "ana", toHex(ana))

// 4. Binding. A record moved to another customer's slot is refused with binding, and read without it.
{
  const moved = open(RING_V1, store.ana, contextOf("ben"))
  assert.deepEqual(moved, { ok: false, why: "the wrapped key was rejected" })
  const loose = Object.fromEntries(CUSTOMERS.map((c) => [c, seal(RING_V1, { dek: DEK[c], plaintext: fromText(PHOTO[c]), context: contextOf(c), wrapNonce: nonceFor("wrap", 1), dataNonce: nonceFor("data", 1) }, false)]))
  const o = open(RING_V1, loose.ana, contextOf("ben"), false)
  assert.ok(o.ok && asText(o.plaintext) === PHOTO.ana, "without binding, ben's slot shows ana's photo")
  // only the wrapped key swapped (ben's wrapped key and data nonce kept, ana's file): refused by the data tag even without binding on the wrap
  const mix = [...loose.ben.slice(0, HEADER_LEN), ...loose.ana.slice(HEADER_LEN)]
  assert.equal(open(RING_V1, mix, contextOf("ben"), false).ok, false)
  // editing the key id: the wrong key is chosen, the wrap fails
  const edited = [2, ...ana.slice(1)]
  assert.equal(open(addKey(RING_V1, 2, KEK_V2), edited, contextOf("ana")).ok, false)
  // when two versions hold the same bytes (an alias), only the binding notices the edit
  const alias = addKey(RING_V1, 2, KEK_V1)
  assert.equal(open(alias, [2, ...loose.ana.slice(1)], contextOf("ana"), false).ok, true, "without binding the edited id is accepted")
  assert.equal(open(alias, edited, contextOf("ana")).ok, false, "with binding it is refused")
  // an edited ciphertext byte, a wrong tag
  const flip = ana.slice(); flip[HEADER_LEN] ^= 1
  assert.deepEqual(open(RING_V1, flip, contextOf("ana")), { ok: false, why: "the file was rejected" })
  assert.deepEqual(open(RING_V1, ana, contextOf("ana")).ok, true)
}

// 5. Rotation: add v2, make it primary, rewrap, retire.
{
  let ring = addKey(RING_V1, 2, KEK_V2)
  assert.equal(ring.primary, 1, "adding does not change the primary")
  assert.equal(chooseKey(ring, "write"), 1)
  ring = setPrimary(ring, 2)
  assert.equal(chooseKey(ring, "write"), 2)
  assert.equal(chooseKey(ring, "read", 1), 1, "v1 still reads")
  assert.equal(chooseKey(ring, "read", 7), -1)
  assert.throws(() => setPrimary(ring, 9))
  assert.throws(() => addKey(ring, 2, KEK_V2))
  assert.ok(CUSTOMERS.every((c) => open(ring, store[c], contextOf(c)).ok), "old records still open")
  const used = CUSTOMERS.map((c) => keyIdOf(store[c]))
  assert.equal(canRetire(ring, 1, used), false)
  assert.equal(canRetire(ring, 2, used), false, "the primary never")
  assert.equal(canRetire(ring, 3, used), false, "not in the ring")
  assert.throws(() => retire(ring, 1, used), /3 records still use version 1/)
  const next: Record<string, number[]> = {}
  CUSTOMERS.forEach((c, i) => {
    const r = rewrap(ring, store[c], contextOf(c), nonceFor("wrap", 11 + i))
    assert.ok(Array.isArray(r))
    next[c] = r as number[]
    const a = parseRecord(store[c])!, b = parseRecord(r as number[])!
    assert.equal(b.keyId, 2)
    assert.deepEqual([b.dataNonce, b.ct, b.tag], [a.dataNonce, a.ct, a.tag], "the locked file is unchanged")
    assert.notDeepEqual(a.wrapped, b.wrapped)
    assert.equal((r as number[]).length, store[c].length)
  })
  const used2 = CUSTOMERS.map((c) => keyIdOf(next[c]))
  assert.ok(canRetire(ring, 1, used2))
  const only2 = retire(ring, 1, used2)
  assert.deepEqual(ids(only2), [2])
  assert.ok(CUSTOMERS.every((c) => open(only2, next[c], contextOf(c)).ok))
  assert.equal(open(only2, store.ana, contextOf("ana")).ok, false, "a record from a backup that still names v1 cannot be opened")
  assert.deepEqual(open(only2, store.ana, contextOf("ana")), { ok: false, why: "key version 1 is not in the ring" })
  // rewrapping with a ring that lacks the old version fails
  assert.ok("error" in (rewrap(only2, store.ana, contextOf("ana"), nonceFor("wrap", 20)) as object))
  // rewrapping does nothing for an attacker who kept a data key: it still opens the locked file
  const dekStolen = (open(ring, store.ana, contextOf("ana")) as { dek: number[] }).dek
  const p = parseRecord(next.ana)!
  assert.equal(asText((await import("../modes.ts")).gcmOpen(p.ct, p.tag, dekStolen, p.dataNonce, dataAad(contextOf("ana")))!), PHOTO.ana)
  // and an attacker with the old main key and an old copy still opens the old copy
  assert.ok(open(RING_V1, store.ana, contextOf("ana")).ok)
  // but the old main key does not open the rewrapped record
  assert.equal(open(RING_V1, next.ana, contextOf("ana")).ok, false)
  assert.deepEqual(open(RING_V1, next.ana, contextOf("ana")), { ok: false, why: "key version 2 is not in the ring" })
  // wrap/unwrap directly
  const w = wrapKey(KEK_V1, DEK.ana, nonceFor("wrap", 1), wrapAad(1, "x"))
  assert.deepEqual(unwrapKey(KEK_V1, w, wrapAad(1, "x")), DEK.ana)
  assert.equal(unwrapKey(KEK_V1, w, wrapAad(2, "x")), null)
  assert.equal(unwrapKey(KEK_V2, w, wrapAad(1, "x")), null)
  console.log("rewrapped ana", toHex(next.ana).slice(0, 40), "v1 record", toHex(ana).slice(0, 40))
}

// 6. Limits: 2^32, and what it means.
assert.equal(GCM_LIMIT_LOG2, 32)
assert.equal(2 ** 32, 4294967296)
assert.equal(log2Repeat(32), -33, "2^32 random 96-bit nonces: about 2^-33")
assert.equal(log2Repeat(48), -1, "2^48 random nonces: about one chance in two")
assert.equal(+daysToLimit(1000).toFixed(1), 49.7)
assert.equal(+daysToLimit(100).toFixed(0), 497)
// the estimate against exact arithmetic for n = 2^32
{
  const n = 2n ** 32n, space = 2n ** 96n
  const approx = Number((n * (n - 1n) / 2n * 10n ** 15n) / space) / 1e15
  assert.ok(Math.abs(Math.log2(approx) - -33) < 1e-4, String(Math.log2(approx)))
  assert.ok(approx < 2 ** -32, "below the 2^-32 bound")
}

// 7. What one stolen thing exposes.
{
  const n = (r: ReturnType<typeof exposure>) => r.filter((x) => x.readable).length
  assert.equal(n(exposure({ wrapped: true, mainOnDisk: false }, "disk")), 0, "files and wrapped keys stolen, main key in the safe")
  assert.equal(n(exposure({ wrapped: true, mainOnDisk: false }, "safe")), 0, "the main key alone")
  assert.equal(n(exposure({ wrapped: true, mainOnDisk: false }, "both")), 3)
  assert.equal(n(exposure({ wrapped: true, mainOnDisk: true }, "disk")), 3, "main key beside the files")
  assert.equal(n(exposure({ wrapped: true, mainOnDisk: true }, "safe")), 0)
  assert.equal(n(exposure({ wrapped: false, mainOnDisk: false }, "disk")), 3, "data keys stored plain")
  assert.equal(n(exposure({ wrapped: false, mainOnDisk: false }, "safe")), 0)
  assert.equal(exposure({ wrapped: true, mainOnDisk: true }, "disk")[0].text, PHOTO.ana)
}

// 8. The order of a rotation.
{
  const run = (ops: Op[]): Lab => ops.reduce(labDo, labStart())
  const bad = (l: Lab) => labReport(l).filter((r) => !r.opens)
  const safe = run(["addReaders", "addWriters", "primary", "upload", "rewrap", "retireReaders", "retireWriters"])
  assert.equal(bad(safe).length, 0)
  assert.deepEqual(labReport(safe).map((r) => r.keyId), [2, 2, 2, 2])
  assert.deepEqual(safe.log.at(-1), "Remove v1 from the writers")
  // primary before the readers know v2
  const early = run(["addWriters", "primary", "upload"])
  assert.deepEqual(bad(early).map((r) => [r.name, r.why]), [["file 4", "key version 2 is not in the ring"]])
  // primary before the writers have v2: nothing changes
  const noop = run(["primary"])
  assert.equal(noop.writers.primary, 1)
  // retire v1 from the readers before rewrapping
  const tooSoon = run(["addReaders", "addWriters", "primary", "retireReaders"])
  assert.equal(bad(tooSoon).length, 3)
  // retire from the writers, then rewrap: the writers cannot open the old records
  const lost = run(["addReaders", "addWriters", "primary", "retireWriters", "rewrap"])
  assert.match(lost.log.at(-1)!, /3 records could not be rewrapped/)
  // v1 removed while still primary: uploads fail
  assert.match(run(["retireWriters", "upload"]).log.at(-1)!, /no primary key/)
}
console.log("keymgmt checks ok")
