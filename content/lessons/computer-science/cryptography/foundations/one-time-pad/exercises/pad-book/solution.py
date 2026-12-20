# pad: the whole book. used: how many bytes from the front are spent. n: bytes wanted.
# Return {"key": ..., "used": ...} with the new count, or None if the book does not have n bytes left.
def take_pad(pad, used, n):
    if used + n > len(pad):
        return None
    return {"key": pad[used:used + n], "used": used + n}
