# The pattern byte of a version 1 tenc box holds two numbers: crypt_byte_block in the high 4 bits, skip_byte_block in the low 4 bits.
# Return them as [crypt, skip].
def read_pattern(byte):
    return [0, 0]  # not finished: which part of the byte is the high 4 bits, and which the low 4?
