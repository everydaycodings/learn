// Given to you: the three rotors (I, II, III from left to right), reflector B, and the two functions you wrote: stepRotors(pos) moves the rotors, pressKey(c, pos) lights a lamp.
const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
const ROTORS = ["EKMFLGDQVZNTOWYHXUSPAIBRCJ", "AJDKSIRUXBLHWTMCQGZNPYFVOE", "BDFHJLCPRTXVZNYEIWGAKMUSQO"]
const REFLECTOR = "YRUHQSLDPXNGOKMIEBFZCWVJAT"
const NOTCH = [16, 4, 21]
const forward = (c: number, wiring: string, offset: number) => (ALPHA.indexOf(wiring[(c + offset) % 26]) - offset + 26) % 26
const backward = (c: number, wiring: string, offset: number) => (wiring.indexOf(ALPHA[(c + offset) % 26]) - offset + 26) % 26
function stepRotors(pos: number[]): number[] {
  const [left, mid, right] = pos
  const midOnNotch = mid === NOTCH[1]
  const rightOnNotch = right === NOTCH[2]
  return [midOnNotch ? (left + 1) % 26 : left, midOnNotch || rightOnNotch ? (mid + 1) % 26 : mid, (right + 1) % 26]
}
function pressKey(c: number, pos: number[]): number {
  for (const i of [2, 1, 0]) c = forward(c, ROTORS[i], pos[i])
  c = ALPHA.indexOf(REFLECTOR[c])
  for (const i of [0, 1, 2]) c = backward(c, ROTORS[i], pos[i])
  return c
}
