# Hybrid encryption with a toy capsule: Alice locks a file for Bob, who has published one public number.
# The capsule uses the clock of 23 (as in the Diffie-Hellman lesson). The key derivation (HKDF-SHA-256) and the lock (AES-128-GCM) are real.
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

P, G = 23, 5
LABEL = b"toy-hybrid v1"
HEADER = b"keats.txt"
BOB_SK, BOB_PK = 15, 19  # Bob keeps 15 and publishes 5^15 mod 23 = 19
FILE = b"Beauty is truth, truth beauty"

# @step capsule
def encap(pk_r, e):
    return pow(G, e, P), pow(pk_r, e, P)  # @note Alice's throwaway number e gives the public enc (5^e) and, with Bob's public number, the shared number. Both come from one e.

def decap(enc, sk):
    if not 2 <= enc <= P - 2:  # @note Refuse 0, 1 and 22 (and anything off the clock): they force the shared number to one of two values.
        return None
    return pow(enc, sk, P)  # @note Bob raises enc to his private number and gets Alice's number without ever seeing e.
# @end

# @step derive
def derive_key(shared, enc, pk_r):
    info = LABEL + bytes([enc, pk_r])  # @note The label says what the key is for. enc and Bob's public number tie the key to this capsule and this recipient.
    return HKDF(algorithm=hashes.SHA256(), length=16, salt=None, info=info).derive(bytes([shared]))  # @note 16 bytes for AES-128. Never use the shared number itself as a key.
# @end

# @step nonce
def counter_nonce(index, last):
    return bytes(7) + index.to_bytes(4, "big") + bytes([1 if last else 0])  # @note Seven zero bytes, the chunk number, then 1 for the last chunk. A counter is safe here only because the key is new for every package.
# @end

# @step seal
def seal_file(pk_r, e, chunks):
    enc, shared = encap(pk_r, e)
    key = derive_key(shared, enc, pk_r)
    sealed = [AESGCM(key).encrypt(counter_nonce(i, i == len(chunks) - 1), c, HEADER) for i, c in enumerate(chunks)]  # @note The file name is the associated data: checked, not hidden. The last chunk is sealed as the last.
    return enc, sealed, key
# @end

# @step open
def open_file(sk, pk, enc, sealed):
    shared = decap(enc, sk)
    if shared is None or not sealed:  # @note No chunks at all is a cut-off file too. Without this line it would open as an empty file.
        return None
    key = derive_key(shared, enc, pk)
    out = []
    try:
        for i, blob in enumerate(sealed):
            out.append(AESGCM(key).decrypt(counter_nonce(i, i == len(sealed) - 1), blob, HEADER))  # @note Bob treats the chunk he received last as the last one, so a cut-off file fails here.
    except InvalidTag:
        return None  # @note One bad chunk and nothing is handed back.
    return b"".join(out)  # @note Plaintext is released only after every chunk has been checked.
# @end

chunks = [FILE[i:i + 10] for i in range(0, len(FILE), 10)]
enc, sealed, key = seal_file(BOB_PK, 6, chunks)
print(f"enc={enc} alice={encap(BOB_PK, 6)[1]} bob={decap(enc, BOB_SK)}")
print("key", key.hex())
for i, c in enumerate(sealed):
    print(f"chunk {i + 1}", c.hex())

# @step attacks
print("opened:", open_file(BOB_SK, BOB_PK, enc, sealed).decode())
edited = [bytes([sealed[0][0] ^ 1]) + sealed[0][1:]] + sealed[1:]
print("edited chunk:", "rejected" if open_file(BOB_SK, BOB_PK, enc, edited) is None else "accepted")  # @note One flipped bit in chunk 1.
print("last chunk dropped:", "rejected" if open_file(BOB_SK, BOB_PK, enc, sealed[:2]) is None else "accepted")  # @note Chunks 1 and 2 are untouched, but chunk 2 was not sealed as the last, so its check fails.
print("all chunks dropped:", "rejected" if open_file(BOB_SK, BOB_PK, enc, []) is None else "accepted")
print("chunks swapped:", "rejected" if open_file(BOB_SK, BOB_PK, enc, [sealed[1], sealed[0], sealed[2]]) is None else "accepted")  # @note The chunk number is in every nonce, so order matters.
print("enc 31 (not 8):", "refused" if open_file(BOB_SK, BOB_PK, 31, sealed) is None else "accepted")  # @note 31 is 8 on the clock, but it is not a value Bob accepts.
print("wrong recipient:", "rejected" if open_file(7, pow(G, 7, P), enc, sealed) is None else "accepted")  # @note Carol (private 7, public 17) cannot open a package made for Bob.
# @end
