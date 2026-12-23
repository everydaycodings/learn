# Return each byte of data XORed with the byte of the stream at the same position. This is all counter mode does to the film once it has the stream.
def xor_stream(data, stream):
    return [b ^ stream[i] for i, b in enumerate(data)]
