# Return [version, flags] from the 4 bytes that follow the header of a full box: one byte of version, three of flags.
def version_and_flags(data):
    return [data[0], 0]  # not finished: the flags are the other three bytes, biggest digit first
