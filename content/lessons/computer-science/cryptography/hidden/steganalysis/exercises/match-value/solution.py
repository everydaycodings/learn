# The last bit of `value` must become `bit`. Do it by adding 1 (up is True) or subtracting 1 (up is False),
# but only when the last bit is wrong. A value may not leave 0..255: at 0 go up, at 255 go down.
def match_value(value, bit, up):
    if value & 1 == bit:
        return value
    if value == 0:
        return 1
    if value == 255:
        return 254
    return value + 1 if up else value - 1
