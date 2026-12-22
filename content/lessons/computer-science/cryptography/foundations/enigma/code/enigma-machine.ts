// An Enigma I with rotors I, II, III (left to right), reflector B, ring settings AAA and a plugboard. Node built-ins only.
// Wirings and notches: Wikipedia, "Enigma rotor details". Check: thirty A's with start AAA give BDZGOWCXLTKSBTMCDLPBMUQOFXYHCX.
const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
const ROTORS = ["EKMFLGDQVZNTOWYHXUSPAIBRCJ", "AJDKSIRUXBLHWTMCQGZNPYFVOE", "BDFHJLCPRTXVZNYEIWGAKMUSQO"]
const NOTCH = [16, 4, 21] // Q, E, V: the window letter at which each rotor carries the next one along
const REFLECTOR = "YRUHQSLDPXNGOKMIEBFZCWVJAT"
const mod = (n: number) => ((n % 26) + 26) % 26

// @step rotor
function forward(c: number, wiring: string, offset: number): number {
  return mod(ALPHA.indexOf(wiring[mod(c + offset)]) - offset) // @note Shift the letter by the rotor's turn, read the wire, shift back. A turned rotor is a different substitution.
}

function backward(c: number, wiring: string, offset: number): number {
  return mod(wiring.indexOf(ALPHA[mod(c + offset)]) - offset) // @note On the way back the current runs through the same wires the other way: find which wire ends here.
}
// @end

// @step step
function step([left, mid, right]: number[]): number[] {
  const midOnNotch = mid === NOTCH[1]
  const rightOnNotch = right === NOTCH[2]
  return [
    midOnNotch ? mod(left + 1) : left, // @note The left rotor moves only when the middle one sits on its notch.
    midOnNotch || rightOnNotch ? mod(mid + 1) : mid, // @note The middle rotor moves when the right one is on its notch, and also when it is on its own notch: the double step.
    mod(right + 1), // @note The right rotor moves on every key press, like the last digit of an odometer.
  ]
}
// @end

// @step letter
function plugMap(plugs: string): number[] {
  const m = Array.from({ length: 26 }, (_, i) => i)
  for (const pair of plugs.split(" ").filter(Boolean)) {
    const a = ALPHA.indexOf(pair[0]), b = ALPHA.indexOf(pair[1])
    m[a] = b; m[b] = a // @note A cable swaps two letters in both directions.
  }
  return m
}

function press(c: number, pos: number[], plug: number[]): number {
  c = plug[c]
  for (const i of [2, 1, 0]) c = forward(c, ROTORS[i], pos[i]) // @note In through the right rotor first.
  c = ALPHA.indexOf(REFLECTOR[c]) // @note The reflector pairs the letters up, so a letter is sent back as its partner and never as itself.
  for (const i of [0, 1, 2]) c = backward(c, ROTORS[i], pos[i]) // @note Back out through the left rotor first.
  return plug[c]
}
// @end

// @step message
function encrypt(text: string, start: number[], plugs = ""): string {
  let pos = start, out = ""
  const plug = plugMap(plugs)
  for (const ch of text) {
    pos = step(pos) // @note The rotors move before the lamp lights, so the first letter is already at AAB, not AAA.
    out += ALPHA[press(ALPHA.indexOf(ch), pos, plug)]
  }
  return out
}
// @end

// @step crib
function cribOffsets(cipher: string, crib: string): number[] {
  const out: number[] = []
  for (let at = 0; at + crib.length <= cipher.length; at++) {
    if ([...crib].every((ch, i) => ch !== cipher[at + i])) out.push(at) // @note A letter never becomes itself, so any offset where the guess meets the same letter is impossible.
  }
  return out
}
// @end

const AAA = [0, 0, 0]
const PLUGS = "AM FI NV PS TU WZ"
console.log("AAAAA ->", encrypt("AAAAA", AAA))
console.log("A x 30 ->", encrypt("A".repeat(30), AAA))
console.log("HELLOWORLD ->", encrypt("HELLOWORLD", AAA))
console.log("HELLOWORLD with plugs", PLUGS, "->", encrypt("HELLOWORLD", AAA, PLUGS))
console.log("back again ->", encrypt(encrypt("HELLOWORLD", AAA, PLUGS), AAA, PLUGS))
const walk = [[...("ADU")].map((c) => ALPHA.indexOf(c))]
for (let i = 0; i < 4; i++) walk.push(step(walk[walk.length - 1]))
console.log("double step:", walk.map((p) => p.map((n) => ALPHA[n]).join("")).join(" "))
console.log("A x 26 contains an A:", encrypt("A".repeat(26), AAA).includes("A") ? "yes" : "no")
const plain = "NOTHINGTOREPORTWETTERBERICHTFROMTHEFLEETTODAY"
const cipher = encrypt(plain, [...("QEV")].map((c) => ALPHA.indexOf(c)), PLUGS)
const spots = cribOffsets(cipher, "WETTERBERICHT")
const real = plain.indexOf("WETTERBERICHT")
console.log(`crib WETTERBERICHT in ${cipher}: ${spots.length} of ${cipher.length - 12} offsets possible, true offset ${real} kept: ${spots.includes(real) ? "yes" : "no"}`)
