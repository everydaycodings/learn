# A chain starts at a PIN, then repeats: hash the PIN, reduce the hash to a new PIN.
# It holds length PINs in all. Return the last one. sha256, utf8, to_hex and reduce_pin are given.
def chain_end(start, length):
    pin = start
    for col in range(length - 1):
        pin = reduce_pin(to_hex(sha256(utf8(pin))), col)
    return pin
