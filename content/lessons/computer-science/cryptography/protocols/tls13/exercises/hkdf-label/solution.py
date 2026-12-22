# Build the HkdfLabel: the wanted length in two bytes, then "tls13 " + label behind a length byte, then the context behind a length byte.
def hkdf_label(label, context, length):
    full = list(("tls13 " + label).encode())
    return [length >> 8, length & 255, len(full)] + full + [len(context)] + context
