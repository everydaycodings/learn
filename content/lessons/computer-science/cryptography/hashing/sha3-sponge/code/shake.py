# SHA-3 and SHAKE with Python's standard library (hashlib). Nothing to install.
import hashlib

# @step fixed
print("sha3-256 abc :", hashlib.sha3_256(b"abc").hexdigest())  # @note A fixed-size hash: always 32 bytes.
# @end

# @step xof
long = hashlib.shake_128(b"abc").hexdigest(32)  # @note SHAKE128 lets you ask for any length. Here 32 bytes.
short = hashlib.shake_128(b"abc").hexdigest(16)  # @note The same input, 16 bytes.
print("shake128 32  :", long)
print("shake128 16  :", short)
print("prefix       :", "yes" if long.startswith(short) else "no")  # @note The short output is the start of the long one. Ask for 16 and 32 bytes and the first 16 are identical, so never treat them as two separate keys.
# @end

# @step join
def tag(*parts, prefix):
    data = b"".join((bytes([len(p)]) if prefix else b"") + p for p in parts)  # @note With prefix: each part is stored with its length first, so the boundaries count.
    return hashlib.shake_128(data).hexdigest(16)


print("ab|c, a|bc joined  :", "same" if tag(b"ab", b"c", prefix=False) == tag(b"a", b"bc", prefix=False) else "different")  # @note Plain joining: ab+c and a+bc are the same bytes, so the same tag. An attacker can move the boundary.
print("with lengths       :", "same" if tag(b"ab", b"c", prefix=True) == tag(b"a", b"bc", prefix=True) else "different")  # @note With lengths the two inputs differ. SP 800-185 standardises this idea as TupleHash.
# @end
