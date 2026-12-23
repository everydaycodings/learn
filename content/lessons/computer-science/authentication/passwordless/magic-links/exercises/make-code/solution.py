# Turn four random bytes into a six-digit code: read them as one number (first byte most significant), keep it modulo 1,000,000, and pad with zeros to six digits.
def make_code(b):
    n = b[0] * 16777216 + b[1] * 65536 + b[2] * 256 + b[3]
    return str(n % 1000000).zfill(6)
