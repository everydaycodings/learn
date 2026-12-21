# The last bit of `value` must become `bit`. Do it by adding 1 (up is True) or subtracting 1 (up is False),
# but only when the last bit is wrong. A value may not leave 0..255: at 0 go up, at 255 go down.
def match_value(value, bit, up):
    return value  # replace value
