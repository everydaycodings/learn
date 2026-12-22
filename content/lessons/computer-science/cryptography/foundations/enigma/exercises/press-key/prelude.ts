// Given to you: the three rotors (I, II, III from left to right), reflector B, and the one-rotor passes from the first exercise.
// forward(c, wiring, offset) goes in through a rotor, backward(c, wiring, offset) comes back out through it.
const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
const ROTORS = ["EKMFLGDQVZNTOWYHXUSPAIBRCJ", "AJDKSIRUXBLHWTMCQGZNPYFVOE", "BDFHJLCPRTXVZNYEIWGAKMUSQO"]
const REFLECTOR = "YRUHQSLDPXNGOKMIEBFZCWVJAT"
const forward = (c: number, wiring: string, offset: number) => (ALPHA.indexOf(wiring[(c + offset) % 26]) - offset + 26) % 26
const backward = (c: number, wiring: string, offset: number) => (wiring.indexOf(ALPHA[(c + offset) % 26]) - offset + 26) % 26
