# Count the equally likely inputs 0 to values - 1 that end on `code` after taking % mod.
def chances(values, mod, code):
    return values // mod + (1 if code < values % mod else 0)
