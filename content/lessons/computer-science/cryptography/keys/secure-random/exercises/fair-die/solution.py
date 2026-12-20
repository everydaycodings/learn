# Turn random bytes into one fair die roll, 1 to 6, using rejection. Return None if no byte is usable.
def fair_die(bytes_):
    for b in bytes_:
        if b < 252:
            return b % 6 + 1
    return None
