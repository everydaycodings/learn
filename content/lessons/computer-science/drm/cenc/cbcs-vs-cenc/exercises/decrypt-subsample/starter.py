# Decrypt the protected bytes of ONE subsample with the cbcs pattern. Only the runs from encryptedRuns are encrypted; the rest, including a partial block
# at the end, is returned as it is. The CBC chain starts at iv and runs on through all the encrypted blocks of the subsample, as if they stood side by side.
def decrypt_subsample(data, crypt, skip, iv):
    runs = encrypted_runs(len(data), crypt, skip)
    out = list(data)
    # not finished: gather the encrypted runs, decrypt them as one chain with cbc_decrypt, and put the plain bytes back in the same places
    return out
