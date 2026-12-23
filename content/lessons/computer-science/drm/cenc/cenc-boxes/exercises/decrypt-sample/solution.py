# Given the keystream for one sample (as many bytes as it has protected bytes), decrypt it: XOR each protected byte with the next
# keystream byte, in order, across all the subsamples. Clear bytes stay as they are. With no subsamples listed, the whole sample is protected.
def decrypt_sample(sample, subsamples, keystream):
    out = list(sample)
    ranges = subsamples if subsamples else [[0, len(sample)]]
    pos = used = 0
    for clear, prot in ranges:
        pos += clear
        for _ in range(prot):
            out[pos] ^= keystream[used]
            pos += 1
            used += 1
    return out
