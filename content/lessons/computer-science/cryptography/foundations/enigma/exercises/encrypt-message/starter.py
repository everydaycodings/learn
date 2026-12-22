# Return the lamps that light as the letters of text (capitals only) are typed, with the rotors starting at the window positions start.
# step_rotors and press_key are given above.
def encrypt_message(text, start):
    pos = start
    out = ""
    for ch in text:
        out += ALPHA[press_key(ALPHA.index(ch), pos)]  # not finished: when do the rotors move?
    return out
