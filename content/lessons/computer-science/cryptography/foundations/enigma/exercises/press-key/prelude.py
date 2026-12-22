# Given to you: the three rotors (I, II, III from left to right), reflector B, and the one-rotor passes from the first exercise.
# forward(c, wiring, offset) goes in through a rotor, backward(c, wiring, offset) comes back out through it.
ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
ROTORS = ["EKMFLGDQVZNTOWYHXUSPAIBRCJ", "AJDKSIRUXBLHWTMCQGZNPYFVOE", "BDFHJLCPRTXVZNYEIWGAKMUSQO"]
REFLECTOR = "YRUHQSLDPXNGOKMIEBFZCWVJAT"

def forward(c, wiring, offset):
    return (ALPHA.index(wiring[(c + offset) % 26]) - offset) % 26

def backward(c, wiring, offset):
    return (wiring.index(ALPHA[(c + offset) % 26]) - offset) % 26
