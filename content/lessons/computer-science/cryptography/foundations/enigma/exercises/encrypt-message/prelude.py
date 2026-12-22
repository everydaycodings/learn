# Given to you: the three rotors (I, II, III from left to right), reflector B, and the two functions you wrote: step_rotors(pos) moves the rotors, press_key(c, pos) lights a lamp.
ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
ROTORS = ["EKMFLGDQVZNTOWYHXUSPAIBRCJ", "AJDKSIRUXBLHWTMCQGZNPYFVOE", "BDFHJLCPRTXVZNYEIWGAKMUSQO"]
REFLECTOR = "YRUHQSLDPXNGOKMIEBFZCWVJAT"
NOTCH = [16, 4, 21]

def forward(c, wiring, offset):
    return (ALPHA.index(wiring[(c + offset) % 26]) - offset) % 26

def backward(c, wiring, offset):
    return (wiring.index(ALPHA[(c + offset) % 26]) - offset) % 26

def step_rotors(pos):
    left, mid, right = pos
    mid_on_notch = mid == NOTCH[1]
    right_on_notch = right == NOTCH[2]
    return [(left + 1) % 26 if mid_on_notch else left, (mid + 1) % 26 if mid_on_notch or right_on_notch else mid, (right + 1) % 26]

def press_key(c, pos):
    for i in (2, 1, 0):
        c = forward(c, ROTORS[i], pos[i])
    c = ALPHA.index(REFLECTOR[c])
    for i in (0, 1, 2):
        c = backward(c, ROTORS[i], pos[i])
    return c
