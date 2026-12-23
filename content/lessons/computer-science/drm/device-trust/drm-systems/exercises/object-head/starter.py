# Return the first 10 bytes of the PlayReady Object that holds a header text, as hex. All numbers are little-endian (lowest byte first): the total length of the object in 4 bytes,
# the record count 1 in 2 bytes, the record type 1 in 2 bytes, and the length of the header text in bytes in 2 bytes. The text is stored in UTF-16: 2 bytes for each letter.
def object_head(xml):
    le = lambda n, size: n.to_bytes(size, "little").hex()
    text = len(xml)  # not finished: how many bytes is the text once it is stored in UTF-16?
    return le(10 + text, 4) + le(1, 2) + le(1, 2) + le(text, 2)  # the 10 head bytes are part of the length
