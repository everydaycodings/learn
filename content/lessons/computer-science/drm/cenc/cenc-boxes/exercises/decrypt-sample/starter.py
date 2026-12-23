# Given the keystream for one sample (as many bytes as it has protected bytes), decrypt it: XOR each protected byte with the next
# keystream byte, in order, across all the subsamples. Clear bytes stay as they are. With no subsamples listed, the whole sample is protected.
def decrypt_sample(sample, subsamples, keystream):
    out = list(sample)
    # not finished: walk the subsamples, skip each clear part, and XOR the protected part with the keystream, continuing where you stopped
    return out
