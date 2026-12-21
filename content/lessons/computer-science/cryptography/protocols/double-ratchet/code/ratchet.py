# The symmetric-key ratchet from scratch: a chain key, and one HMAC-SHA-256 for each thing it makes.
# One HMAC with the constant 1 gives a message key, one with the constant 2 gives the next chain key (Signal Double Ratchet, section 5.2).
import hashlib
import hmac as _hmac

# @step hmac
def hmac(key, data):
    return _hmac.new(key, data, hashlib.sha256).digest()  # @note HMAC-SHA-256 from the library. The next line checks it on a published test case.

print("rfc 4231 case 2 :", "ok" if hmac(b"Jefe", b"what do ya want for nothing?").hex() == "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843" else "WRONG")
# @end

# @step chain
def step(ck):
    return hmac(ck, b"\x01"), hmac(ck, b"\x02")  # @note Two different constants give two unrelated-looking outputs from one chain key. With the same constant for both, the message key would also be the next chain key.

def keys_from(ck, count):
    out = []
    for _ in range(count):
        mk, nxt = step(ck)
        out.append((mk, ck))
        ck = nxt  # @note The old chain key is dropped as soon as the next one exists. That is the whole of forward secrecy for the chain.
    return out
# @end

# @step thief
start = hashlib.sha256(b"ratchet test shared secret").digest()  # stands for the secret the two phones agreed
real = keys_from(start, 13)
print("chain key 0     :", start.hex())
for n in range(3):
    print(f"message key {n}   :", real[n][0].hex())
stolen = real[3][1]  # @note The thief copies the chain key as it stands after three messages.
print("chain key 3     :", stolen.hex())
theirs = keys_from(stolen, 10)  # @note From the stolen chain key the thief can run the same steps forward.
later = all(k[0] == real[3 + i][0] for i, k in enumerate(theirs))
earlier = any(k[0] == r[0] for k in theirs for r in real[:3])
print("thief, keys 3 to 12 equal the real ones :", "yes" if later else "no")
print("thief, any of them equals key 0, 1 or 2 :", "yes" if earlier else "no")  # @note Going back would mean running HMAC backwards, which nobody knows how to do.
# @end
