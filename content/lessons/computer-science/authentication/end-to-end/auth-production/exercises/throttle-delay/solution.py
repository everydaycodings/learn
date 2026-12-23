# Seconds to make a caller wait after this many wrong sign-ins in a row: none for the first four, then 1, 2, 4 and so on, at most 900.
def delay(failures):
    if failures < 5:
        return 0
    return min(900, 2 ** (failures - 5))
