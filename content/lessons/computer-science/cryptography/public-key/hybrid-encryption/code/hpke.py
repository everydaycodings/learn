# HPKE base mode (RFC 9180) built by hand from X25519, HMAC-SHA-256 and AES-128-GCM: DHKEM(X25519, HKDF-SHA256), HKDF-SHA256, AES-128-GCM.
# First it reproduces the RFC's appendix A.1.1 test vector, then it locks a fresh file for a fresh recipient and tries seven attacks.
import hashlib
import hmac
import os
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey, X25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

KEM_SUITE = b"KEM" + (0x0020).to_bytes(2, "big")  # DHKEM(X25519, HKDF-SHA256)
SUITE = b"HPKE" + (0x0020).to_bytes(2, "big") + (1).to_bytes(2, "big") + (1).to_bytes(2, "big")  # KEM, KDF (HKDF-SHA256), AEAD (AES-128-GCM)

# @step kdf
def extract(salt, ikm):
    return hmac.new(salt or bytes(32), ikm, hashlib.sha256).digest()  # @note HKDF-Extract. An empty salt means 32 zero bytes.

def expand(prk, info, n):
    return hmac.new(prk, info + b"\x01", hashlib.sha256).digest()[:n]  # @note HKDF-Expand for one block. Every length used here is 32 bytes or less, so one block is enough.

def labeled_extract(suite, salt, label, ikm):
    return extract(salt, b"HPKE-v1" + suite + label + ikm)  # @note The name, version and suite go in front, so a key made for one purpose can never be mistaken for another.

def labeled_expand(suite, prk, label, info, n):
    return expand(prk, n.to_bytes(2, "big") + b"HPKE-v1" + suite + label + info, n)
# @end

# @step kem
def public_of(sk):
    return X25519PrivateKey.from_private_bytes(sk).public_key().public_bytes_raw()

def dh(sk, pk):
    return X25519PrivateKey.from_private_bytes(sk).exchange(X25519PublicKey.from_public_bytes(pk))  # @note The library raises an error when the result is all zeros, as RFC 9180 section 7.1.4 demands.

def encap(sk_e, pk_r):
    enc = public_of(sk_e)  # @note enc is the throwaway public key. It travels with the message.
    eae_prk = labeled_extract(KEM_SUITE, b"", b"eae_prk", dh(sk_e, pk_r))
    return enc, labeled_expand(KEM_SUITE, eae_prk, b"shared_secret", enc + pk_r, 32)  # @note The context is enc followed by the recipient's public key: both public keys are in the key.

def decap(enc, sk_r):
    eae_prk = labeled_extract(KEM_SUITE, b"", b"eae_prk", dh(sk_r, enc))
    return labeled_expand(KEM_SUITE, eae_prk, b"shared_secret", enc + public_of(sk_r), 32)
# @end

# @step schedule
def key_schedule(shared_secret, info):
    psk_id_hash = labeled_extract(SUITE, b"", b"psk_id_hash", b"")  # @note Base mode has no pre-shared key, so this hashes the empty string.
    info_hash = labeled_extract(SUITE, b"", b"info_hash", info)  # @note info is whatever the application wants bound to the key, such as a protocol name.
    context = b"\x00" + psk_id_hash + info_hash  # @note The first byte is the mode: 0 is base mode.
    secret = labeled_extract(SUITE, shared_secret, b"secret", b"")
    return labeled_expand(SUITE, secret, b"key", context, 16), labeled_expand(SUITE, secret, b"base_nonce", context, 12)
# @end

# @step aead
def nonce_for(base_nonce, seq):
    return bytes(a ^ b for a, b in zip(base_nonce, seq.to_bytes(12, "big")))  # @note The base nonce XOR the message counter. Safe only because the key is new for every setup.

def seal(key, base_nonce, seq, aad, pt):
    return AESGCM(key).encrypt(nonce_for(base_nonce, seq), pt, aad)

def open_(key, base_nonce, seq, aad, ct):
    return AESGCM(key).decrypt(nonce_for(base_nonce, seq), ct, aad)
# @end

# @step vector
SK_E = bytes.fromhex("52c4a758a802cd8b936eceea314432798d5baf2d7e9235dc084ab1b9cfa2f736")
SK_R = bytes.fromhex("4612c550263fc8ad58375df3f557aac531d26850903e55a9f23f21d8534e8ac8")
INFO = bytes.fromhex("4f6465206f6e2061204772656369616e2055726e")
PT = bytes.fromhex("4265617574792069732074727574682c20747275746820626561757479")
enc, shared = encap(SK_E, public_of(SK_R))
print("rfc 9180 A.1.1 enc            :", "ok" if enc.hex() == "37fda3567bdbd628e88668c3c8d7e97d1d1253b6d4ea6d44c150f741f1bf4431" else "FAILED")
print("rfc 9180 A.1.1 shared secret  :", "ok" if shared.hex() == "fe0e18c9f024ce43799ae393c7e8fe8fce9d218875e8227b0187c04e7d2ea1fc" else "FAILED")
key, base_nonce = key_schedule(shared, INFO)
print("rfc 9180 A.1.1 key and nonce  :", "ok" if key.hex() + base_nonce.hex() == "4531685d41d65f03dc48f6b8302c05b056d890e5accaaf011cff4b7d" else "FAILED")
cts = ["f938558b5d72f1a23810b4be2ab4f84331acc02fc97babc53a52ae8218a355a96d8770ac83d07bea87e13c512a", "af2d7e9ac9ae7e270f46ba1f975be53c09f8d875bdc8535458c2494e8a6eab251c03d0c22a56b8ca42c2063b84"]
print("rfc 9180 A.1.1 ciphertexts    :", "ok" if all(seal(key, base_nonce, i, b"Count-%d" % i, PT).hex() == c for i, c in enumerate(cts)) else "FAILED")
print("rfc 9180 A.1.1 recipient side :", "ok" if decap(enc, SK_R) == shared else "FAILED")
# @end

# @step roundtrip
HEADER = b"keats.txt"
FILE = b"Beauty is truth, truth beauty"
APP = b"hpke lesson v1"  # @note The info string: it says which application this key is for.

def lock(pk_r, info, chunks):
    enc, shared = encap(os.urandom(32), pk_r)  # @note A fresh throwaway key for every file. Reuse it and the next two files share a key and a nonce.
    key, base_nonce = key_schedule(shared, info)
    return enc, [seal(key, base_nonce, i, HEADER + bytes([i == len(chunks) - 1]), c) for i, c in enumerate(chunks)]  # @note The associated data carries the last-chunk mark, so a cut-off file fails.

def unlock(sk_r, info, enc, cts):
    if not cts:  # @note No chunks at all is a cut-off file too. Without this line it would open as an empty file.
        return None
    try:
        key, base_nonce = key_schedule(decap(enc, sk_r), info)
        out = [open_(key, base_nonce, i, HEADER + bytes([i == len(cts) - 1]), c) for i, c in enumerate(cts)]  # @note The counter is the chunk position: dropping or swapping a chunk breaks the nonce.
    except (InvalidTag, ValueError):
        return None  # @note One bad chunk and nothing is handed back.
    return b"".join(out)

sk_bob = os.urandom(32)
pk_bob = public_of(sk_bob)
chunks = [FILE[i:i + 10] for i in range(0, len(FILE), 10)]
enc, cts = lock(pk_bob, APP, chunks)
print("round trip, 3 chunks          :", unlock(sk_bob, APP, enc, cts).decode())
# @end

# @step attacks
def verdict(r):
    return "rejected" if r is None else "accepted"

changed = [bytes([cts[0][0] ^ 1]) + cts[0][1:]] + cts[1:]
print("changed ciphertext            :", verdict(unlock(sk_bob, APP, enc, changed)))
print("wrong info                    :", verdict(unlock(sk_bob, b"another app", enc, cts)))  # @note The same key pair and enc, but a different info string gives a different key.
print("wrong recipient               :", verdict(unlock(os.urandom(32), APP, enc, cts)))
print("last chunk dropped            :", verdict(unlock(sk_bob, APP, enc, cts[:2])))
print("all chunks dropped            :", verdict(unlock(sk_bob, APP, enc, [])))
print("chunks reordered              :", verdict(unlock(sk_bob, APP, enc, [cts[1], cts[0], cts[2]])))
print("all-zero enc                  :", verdict(unlock(sk_bob, APP, bytes(32), cts)))  # @note A hostile enc of 32 zero bytes makes the Diffie-Hellman result all zeros. RFC 9180 says to abort, and the library does.
# @end
