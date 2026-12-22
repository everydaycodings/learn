# An Enigma I with rotors I, II, III (left to right), reflector B, ring settings AAA and a plugboard. Standard library only.
# Wirings and notches: Wikipedia, "Enigma rotor details". Check: thirty A's with start AAA give BDZGOWCXLTKSBTMCDLPBMUQOFXYHCX.
ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
ROTORS = ["EKMFLGDQVZNTOWYHXUSPAIBRCJ", "AJDKSIRUXBLHWTMCQGZNPYFVOE", "BDFHJLCPRTXVZNYEIWGAKMUSQO"]
NOTCH = [16, 4, 21]  # Q, E, V: the window letter at which each rotor carries the next one along
REFLECTOR = "YRUHQSLDPXNGOKMIEBFZCWVJAT"

# @step rotor
def forward(c, wiring, offset):
    return (ALPHA.index(wiring[(c + offset) % 26]) - offset) % 26  # @note Shift the letter by the rotor's turn, read the wire, shift back. A turned rotor is a different substitution.

def backward(c, wiring, offset):
    return (wiring.index(ALPHA[(c + offset) % 26]) - offset) % 26  # @note On the way back the current runs through the same wires the other way: find which wire ends here.
# @end

# @step step
def step(pos):
    left, mid, right = pos
    mid_on_notch = mid == NOTCH[1]
    right_on_notch = right == NOTCH[2]
    return [
        (left + 1) % 26 if mid_on_notch else left,  # @note The left rotor moves only when the middle one sits on its notch.
        (mid + 1) % 26 if mid_on_notch or right_on_notch else mid,  # @note The middle rotor moves when the right one is on its notch, and also when it is on its own notch: the double step.
        (right + 1) % 26,  # @note The right rotor moves on every key press, like the last digit of an odometer.
    ]
# @end

# @step letter
def plug_map(plugs):
    m = list(range(26))
    for pair in plugs.split():
        a, b = ALPHA.index(pair[0]), ALPHA.index(pair[1])
        m[a], m[b] = b, a  # @note A cable swaps two letters in both directions.
    return m

def press(c, pos, plug):
    c = plug[c]
    for i in (2, 1, 0):
        c = forward(c, ROTORS[i], pos[i])  # @note In through the right rotor first.
    c = ALPHA.index(REFLECTOR[c])  # @note The reflector pairs the letters up, so a letter is sent back as its partner and never as itself.
    for i in (0, 1, 2):
        c = backward(c, ROTORS[i], pos[i])  # @note Back out through the left rotor first.
    return plug[c]
# @end

# @step message
def encrypt(text, start, plugs=""):
    pos, plug, out = start, plug_map(plugs), ""
    for ch in text:
        pos = step(pos)  # @note The rotors move before the lamp lights, so the first letter is already at AAB, not AAA.
        out += ALPHA[press(ALPHA.index(ch), pos, plug)]
    return out
# @end

# @step crib
def crib_offsets(cipher, crib):
    return [at for at in range(len(cipher) - len(crib) + 1)
            if all(crib[i] != cipher[at + i] for i in range(len(crib)))]  # @note A letter never becomes itself, so any offset where the guess meets the same letter is impossible.
# @end

AAA = [0, 0, 0]
PLUGS = "AM FI NV PS TU WZ"
print("AAAAA ->", encrypt("AAAAA", AAA))
print("A x 30 ->", encrypt("A" * 30, AAA))
print("HELLOWORLD ->", encrypt("HELLOWORLD", AAA))
print("HELLOWORLD with plugs", PLUGS, "->", encrypt("HELLOWORLD", AAA, PLUGS))
print("back again ->", encrypt(encrypt("HELLOWORLD", AAA, PLUGS), AAA, PLUGS))
walk = [[ALPHA.index(c) for c in "ADU"]]
for _ in range(4):
    walk.append(step(walk[-1]))
print("double step:", " ".join("".join(ALPHA[n] for n in p) for p in walk))
print("A x 26 contains an A:", "yes" if "A" in encrypt("A" * 26, AAA) else "no")
plain = "NOTHINGTOREPORTWETTERBERICHTFROMTHEFLEETTODAY"
cipher = encrypt(plain, [ALPHA.index(c) for c in "QEV"], PLUGS)
spots = crib_offsets(cipher, "WETTERBERICHT")
print(f"crib WETTERBERICHT in {cipher}: {len(spots)} of {len(cipher) - 12} offsets possible, true offset {plain.index('WETTERBERICHT')} kept: {'yes' if plain.index('WETTERBERICHT') in spots else 'no'}")
