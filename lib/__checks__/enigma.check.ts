// Run: node lib/__checks__/enigma.check.ts
// Vectors: Wikipedia "Enigma rotor details" (https://en.wikipedia.org/wiki/Enigma_rotor_details) gives the five wirings, the notch letters,
// reflector B, AAAAA -> BDZGO (rotors I II III, rings AAA, start AAA), AAAAA -> EWTYX with rings BBB, and the double step ADU ADV AEW BFX BFY.
// The 30-letter output BDZGOWCXLTKSBTMCDLPBMUQOFXYHCX for thirty A's is printed at https://ciphermuseum.com/ciphers/enigma.html.
// The key-space numbers (60, 17,576, 150,738,274,937,250, 158,962,555,217,826,360,000) are in Wikipedia "Enigma machine"
// and on https://www.cryptomuseum.com/crypto/enigma/working.htm (plugboard count).
import assert from "node:assert/strict"
import { ALPHA, BASE, MESSAGE, NOTCH, PLUGGED, REFLECTOR_B, ROTORS, bits, cribFits, cribOffsets, encrypt, idx, keySpace, path, period, plugMap, plugboardCount, run, step, win, winText } from "../enigma.ts"

assert.equal(ROTORS.I, "EKMFLGDQVZNTOWYHXUSPAIBRCJ")
assert.equal(ROTORS.V, "VZBRGITYUPSDNHLXAWMJQOFECK")
assert.equal(REFLECTOR_B, "YRUHQSLDPXNGOKMIEBFZCWVJAT")
assert.deepEqual(Object.values(NOTCH), ["Q", "E", "V", "J", "Z"])
for (const w of [...Object.values(ROTORS), REFLECTOR_B]) assert.equal([...w].sort().join(""), ALPHA, "a wiring uses each letter once")

// --- published vectors ---------------------------------------------------------------------------------------
assert.equal(encrypt("AAAAA", BASE), "BDZGO")
assert.equal(encrypt("A".repeat(30), BASE), "BDZGOWCXLTKSBTMCDLPBMUQOFXYHCX")
assert.equal(encrypt("AAAAA", { ...BASE, rings: [1, 1, 1] }), "EWTYX")
// the double step
const seq = (start: string, n: number) => { let p = win(start); const o = [winText(p)]; for (let i = 0; i < n; i++) { p = step(p, BASE.order); o.push(winText(p)) } return o }
assert.deepEqual(seq("ADU", 4), ["ADU", "ADV", "AEW", "BFX", "BFY"])
assert.deepEqual(seq("AAU", 3), ["AAU", "AAV", "ABW", "ABX"])

// --- properties the lesson states ----------------------------------------------------------------------------
for (let i = 0; i < 26; i++) { assert.notEqual(idx(REFLECTOR_B[i]), i); assert.equal(idx(REFLECTOR_B[idx(REFLECTOR_B[i])]), i) }
// for every one of the 17,576 windows, with a plugboard: no letter becomes itself, and pressing the result goes back
const pl = { ...PLUGGED }
for (let a = 0; a < 26; a++) for (let b = 0; b < 26; b++) for (let c = 0; c < 26; c++) for (let k = 0; k < 26; k++) {
  const s = { ...pl, pos: [a, b, c] }
  const out = path(k, [a, b, c], s).at(-1)!.letter
  assert.notEqual(out, k)
  assert.equal(path(out, [a, b, c], s).at(-1)!.letter, k)
}
// a message goes back with the same settings, with and without plugs and with other rotors and rings
for (const s of [BASE, PLUGGED, { order: ["V", "IV", "II"], rings: [3, 9, 20], pos: [5, 1, 24], plugs: "AB CD EF GH" }]) {
  const text = "THEQUICKBROWNFOXJUMPSOVERTHELAZYDOG".repeat(30)
  assert.equal(encrypt(encrypt(text, s), s), text)
}
// the same letter pressed twice gives different lamps (a polyalphabetic cipher), and no letter lights for itself
assert.equal(encrypt(MESSAGE, BASE), "ILBDAAMTAZ")
assert.equal(encrypt(MESSAGE, PLUGGED), "FLBDMGAUMW")
assert.equal(encrypt("AAAAAAAAAAAAAAAAAAAAAAAAAA", BASE).includes("A"), false)
// a rotor with the notch of II: the middle rotor steps twice in a row
assert.equal(run("A".repeat(3), { ...BASE, pos: win("ADV") }).windows.map(winText).join(" "), "AEW BFX BFY")
// plugboard
assert.throws(() => plugMap("AB AC"))
assert.throws(() => plugMap("AA"))
assert.equal(plugMap("AM")[0], 12)

// --- counting ------------------------------------------------------------------------------------------------
const ks = keySpace()
assert.equal(ks.orders, 60n)
assert.equal(ks.positions, 17576n)
assert.equal(ks.plugs, 150738274937250n)
assert.equal(ks.total, 158962555217826360000n)
assert.equal(plugboardCount(0), 1n)
assert.equal(plugboardCount(1), 325n) // 26 choose 2
assert.equal(plugboardCount(13), 7905853580625n) // every letter plugged
assert.equal(bits(ks.total), 67.1)
assert.equal(bits(1n << 40n), 40)
assert.equal(period(), 16900) // 26 x 25 x 26: the double step skips 676 of the 17,576 windows

// --- cribs ---------------------------------------------------------------------------------------------------
assert.equal(cribFits("ABC", "BCD", 0), true)
assert.equal(cribFits("ABC", "ABC", 0), false)
assert.equal(cribFits("ABC", "C", 2), false)
assert.equal(cribFits("ABC", "AB", 2), false) // runs off the end
assert.equal(cribFits("ABC", "A", -1), false)
assert.deepEqual(cribOffsets("AB", "ABC"), [])
assert.deepEqual(cribOffsets("ABAB", "A"), [1, 3])
// the true position is never ruled out
const plain = "NOTHINGTOREPORTWETTERBERICHTFROMTHEFLEETTODAY"
const cipher = encrypt(plain, { ...PLUGGED, pos: win("QEV") })
assert.equal(cribOffsets(cipher, "WETTERBERICHT").includes(plain.indexOf("WETTERBERICHT")), true)
// why 26 x 25 x 26: the left rotor steps every 650 = 26 x 25 key presses, 26 times per period
{
  let p = [0, 0, 0], last = -1
  const gaps = new Set<number>()
  for (let i = 1; i <= 2 * 16900; i++) { const q = step(p, BASE.order); if (q[0] !== p[0]) { if (last >= 0) gaps.add(i - last); last = i } p = q }
  assert.deepEqual([...gaps], [650])
}
assert.equal(ks.positions * ks.orders, 1054560n)
assert.equal(2n ** 128n > 10n ** 38n && 2n ** 128n < 10n ** 39n, true) // a number with 39 digits
console.log("enigma check ok")
