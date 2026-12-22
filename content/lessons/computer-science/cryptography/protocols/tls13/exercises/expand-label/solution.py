# Expand-Label: HKDF-Expand with the HkdfLabel as info. Given to you: hkdf_label and hkdf_expand(prk, info, length).
def expand_label(secret, label, context, length):
    return hkdf_expand(secret, hkdf_label(label, context, length), length)
