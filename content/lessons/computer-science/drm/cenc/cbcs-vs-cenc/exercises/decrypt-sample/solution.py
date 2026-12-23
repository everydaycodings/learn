# Decrypt a whole cbcs sample. Each subsample is [clear, protected]: skip its clear bytes, then decrypt its protected bytes with decryptSubsample.
# The CBC chain starts again at the constant IV in every subsample.
def decrypt_sample(sample, subsamples, crypt, skip, iv):
    out, o = list(sample), 0
    for clear, prot in subsamples:
        o += clear
        out[o:o + prot] = decrypt_subsample(sample[o:o + prot], crypt, skip, iv)
        o += prot
    return out
