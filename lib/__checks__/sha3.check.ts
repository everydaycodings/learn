// Checks lib/sha3.ts against NIST example values, Node's own SHA-3 and SHAKE, and the claims the lesson makes about each step.
// Run: node lib/__checks__/sha3.check.ts
import { createHash } from "node:crypto"
import { FAMILY, RC, RHO, STEPS, bitDiff, fromText, isAffine, isRotationSymmetric, keccak256, keccakF, laneHex, pad, popcount, theta, sha3_224, sha3_256, sha3_384, sha3_512, shake128, shake256, spread, toHex, toyHash, toyStir, toyState, toyTrace, zeroState } from "../sha3.ts"

let failed = false
const eq = (name: string, got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) { console.log(`FAIL  ${name}\n  got  ${JSON.stringify(got)}\n  want ${JSON.stringify(want)}`); failed = true }
}
const node = (alg: string, b: number[], len?: number) => createHash(alg, len === undefined ? undefined : { outputLength: len }).update(Buffer.from(b)).digest("hex")

// NIST "SHA3-256" example for the three-byte message abc (csrc.nist.gov, Example Values), and the empty message
eq("sha3-256 abc", toHex(sha3_256(fromText("abc"))), "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532")
eq("sha3-256 empty", toHex(sha3_256([])), "a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a")
eq("sha3-224 abc", toHex(sha3_224(fromText("abc"))), "e642824c3f8cf24ad09234ee7d3c766fc9a3a5168d0c94ad73b46fdf")
eq("sha3-384 abc", toHex(sha3_384(fromText("abc"))), "ec01498288516fc926459f58e2c6ad8df9b473cb0fc08c2596da7cf0e49be4b298d88cea927ac7f539f1edf228376d25")
eq("sha3-512 abc", toHex(sha3_512(fromText("abc"))).slice(0, 32), "b751850b1a57168a5693cd924b6b096e")
// Keccak team's published Keccak-256 of the empty string, the value Ethereum uses
eq("keccak-256 empty", toHex(keccak256([])), "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470")
// Node's own implementation, every length across several rate blocks
for (let n = 0; n <= 300; n++) {
  const m = Array.from({ length: n }, (_, i) => (i * 11 + n) & 255)
  eq(`sha3-256 len ${n}`, toHex(sha3_256(m)), node("sha3-256", m))
  if (n % 17 === 0) {
    eq(`sha3-224 len ${n}`, toHex(sha3_224(m)), node("sha3-224", m)); eq(`sha3-384 len ${n}`, toHex(sha3_384(m)), node("sha3-384", m)); eq(`sha3-512 len ${n}`, toHex(sha3_512(m)), node("sha3-512", m))
    eq(`shake128 len ${n}`, toHex(shake128(m, 40)), node("shake128", m, 40)); eq(`shake256 len ${n}`, toHex(shake256(m, 200)), node("shake256", m, 200))
  }
}
// SHAKE: a long output spans more than one squeeze, and a short one is the start of a long one
eq("shake128 3 squeezes", toHex(shake128(fromText("abc"), 400)), node("shake128", fromText("abc"), 400))
eq("shake prefix", toHex(shake128(fromText("abc"), 16)), toHex(shake128(fromText("abc"), 32)).slice(0, 32))
// FIPS 202 algorithm 2 and 5: the first and last constants, and the offsets of the lanes the standard lists
eq("RC", [RC[0], RC[1], RC[2], RC[23]].map((c) => c.toString(16)), ["1", "8082", "800000000000808a", "8000000080008008"])
eq("RHO", [RHO[0], RHO[1], RHO[2], RHO[3], RHO[4], RHO[5]], [0, 1, 62, 28, 27, 36])
// padding: suffix and the last bit share a byte when one byte is left (0x86), and are apart otherwise
const p1 = pad(new Array(135).fill(0x41), 136, 0x06), p2 = pad(new Array(100).fill(0x41), 136, 0x06), p3 = pad(new Array(135).fill(0x41), 136, 0x1f), p4 = pad(new Array(136).fill(0x41), 136, 0x06)
eq("pad 135", [p1.length, p1[135]], [136, 0x86]); eq("pad 100", [p2.length, p2[100], p2[135]], [136, 0x06, 0x80]); eq("pad shake 135", p3[135], 0x9f); eq("pad full block adds a block", [p4.length, p4[136], p4[271]], [272, 0x06, 0x80])
// same input, different domain byte, different digest
eq("keccak vs sha3 abc", [toHex(keccak256(fromText("abc"))), toHex(sha3_256(fromText("abc")))], ["4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45", "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532"])
// table: FIPS 202 table 3 sizes and table 4 strengths
eq("family", FAMILY.map((f) => [f.name, f.rate, f.capacity]), [["SHA3-224", 1152, 448], ["SHA3-256", 1088, 512], ["SHA3-384", 832, 768], ["SHA3-512", 576, 1024], ["SHAKE128", 1344, 256], ["SHAKE256", 1088, 512]])
eq("strengths", FAMILY.map((f) => [f.collision, f.preimage]), [[112, 224], [128, 256], [192, 384], [256, 512], [128, 128], [256, 256]])
// ---- the claims about each step -------------------------------------------------------------------------------------
eq("f(0) is not 0 with iota", laneHex(keccakF(zeroState())[0]), "f1258f7940e1dde7")
eq("f(0) is 0 without iota", keccakF(zeroState(), ["iota"]).every((l) => l === 0n), true)
eq("only chi is nonlinear", STEPS.map((s) => isAffine([s])), [false, false, false, true, false]) // leaving out step s: affine only when s is chi
eq("full is not affine", isAffine([]), false)
eq("rotation symmetric without iota", [isRotationSymmetric(["iota"]), isRotationSymmetric([])], [true, false])
const full = spread([]), noTheta = spread(["theta"])
console.log("spread full", full.slice(0, 6).join(" "), "...", full[23], "| no theta", noTheta.slice(0, 6).join(" "), "...", noTheta[23])
for (const s of STEPS) { const sp = spread([s]); console.log(`spread without ${s}:`, sp.slice(0, 4).join(" "), "...", sp[23], "first round above 750:", sp.findIndex((v) => v > 750) + 1) }
eq("full spread near 800", Math.abs(full[23] - 800) < 40, true)
// theta turns one flipped bit into 11: itself, five in the column on one side and five on the other
{ const z = zeroState(), o = zeroState(); o[7] = 1n << 5n; eq("theta one bit -> 11", theta(o).reduce((n, l, i) => n + popcount(l ^ theta(z)[i]), 0), 11) }
// ---- the tiny sponge -------------------------------------------------------------------------------------------------
eq("toy stir is a permutation", new Set(Array.from({ length: 65536 }, (_, s) => toyStir(s))).size, 65536)
eq("toy deterministic", toHex(toyHash(fromText("abc"))), toHex(toyHash(fromText("abc"))))
const t = toyTrace(fromText("abc")); eq("toy trace ends with 3 bytes", t.at(-1)!.out.length, 3)
console.log("toy abc", toHex(toyHash(fromText("abc"))), "abd", toHex(toyHash(fromText("abd"))))
if (failed) { console.log("sha3 check FAILED"); process.exit(1) }
console.log("sha3 check ok")
void bitDiff; void toyState
