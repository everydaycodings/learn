# Decrypt the protected bytes of ONE subsample with the cbcs pattern. Only the runs from encryptedRuns are encrypted; the rest, including a partial block
# at the end, is returned as it is. The CBC chain starts at iv and runs on through all the encrypted blocks of the subsample, as if they stood side by side.
def decrypt_subsample(data, crypt, skip, iv):
    runs = encrypted_runs(len(data), crypt, skip)
    joined = [x for a, b in runs for x in data[a:b]]
    plain = cbc_decrypt(joined, iv)
    out, used = list(data), 0
    for a, b in runs:
        for i in range(a, b):
            out[i] = plain[used]
            used += 1
    return out
