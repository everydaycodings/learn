# The flags byte of authenticator data. Bit 0 = user present, bit 2 = user verified, bit 3 = backup eligible, bit 4 = backed up.
# Return [present, verified, eligible, backed_up].
def read_flags(flags):
    return [False, False, False, False]  # replace this
