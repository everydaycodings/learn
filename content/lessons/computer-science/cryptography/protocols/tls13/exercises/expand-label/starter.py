# Expand-Label: HKDF-Expand with the HkdfLabel as info. Given to you: hkdf_label and hkdf_expand(prk, info, length).
def expand_label(secret, label, context, length):
    # not finished: which key and which info string go into hkdf_expand?
    return hkdf_expand(secret, [], length)
