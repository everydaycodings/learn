# Caesar and Vigenere on capital letters. For learning only: both are easy to break.

# @step shift
def shift_letter(ch, k):
    n = ord(ch) - 65  # @note A is 0, B is 1, and Z is 25.
    return chr(65 + (n + k) % 26)  # @note Add the shift, wrap round after Z with % 26, and turn the number back into a letter.
# @end

# @step cipher
def vigenere(text, key, decrypt=False):
    out, used = "", 0
    for ch in text:
        if "A" <= ch <= "Z":
            k = ord(key[used % len(key)]) - 65  # @note The key letter for this message letter. A means 0, so key A changes nothing.
            out += shift_letter(ch, -k if decrypt else k)  # @note Unlocking is locking with the opposite shift.
            used += 1  # @note The key moves on only when a letter was locked, so spaces do not use up key letters.
        else:
            out += ch
    return out
# @end

# @step demo
message, key = "MEET ME AT NOON", "RIVER"
locked = vigenere(message, key)
print("message   :", message)
print("key       :", key)
print("locked    :", locked)
print("unlocked  :", vigenere(locked, key, True))
print("caesar 3  :", vigenere(message, "D"))  # @note A key of one letter is a Caesar cipher. D is 3.
print("shift 3   :", "".join(shift_letter(c, 3) if c != " " else c for c in message))
# @end
