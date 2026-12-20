# A number as 8 bytes, most significant first.
def be64(n):
    return list(n.to_bytes(8, "big"))
