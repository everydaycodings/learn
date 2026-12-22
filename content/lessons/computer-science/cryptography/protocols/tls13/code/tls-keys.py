# TLS 1.3 key schedule, recomputed from the published trace in RFC 8448 section 3 ("Simple 1-RTT Handshake").
# Needs the `cryptography` package. Run with: python3 tls-keys.py
import hashlib
import hmac
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey, X25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

# @step inputs
CLIENT_PRIVATE = bytes.fromhex("49af42ba7f7994852d713ef2784bcbcaa7911de26adc5642cb634540e7ea5005")  # @note The client's X25519 private key from the RFC. A test value: never use it for anything real.
SERVER_PUBLIC = bytes.fromhex("c9828876112095fe66762bdbf7c672e156d6cc253b833df1dd69b1b04e751f0f")  # @note The server's key share, read from its ServerHello.
CLIENT_HELLO = bytes.fromhex("010000c00303cb34ecb1e78163ba1c38c6dacb196a6dffa21a8d9912ec18a2ef6283024dece7000006130113031302010000910000000b0009000006736572766572ff01000100000a00140012001d0017001800190100010101020103010400230000003300260024001d002099381de560e4bd43d23d8e435a7dbafeb3c06e51c13cae4d5413691e529aaf2c002b0003020304000d0020001e040305030603020308040805080604010501060102010402050206020202002d00020101001c00024001")  # @note The whole ClientHello message, 196 bytes, with its type and length at the front.
SERVER_HELLO = bytes.fromhex("020000560303a6af06a4121860dc5e6e60249cd34c95930c8ac5cb1434dac155772ed3e2692800130100002e00330024001d0020c9828876112095fe66762bdbf7c672e156d6cc253b833df1dd69b1b04e751f0f002b00020304")  # @note The whole ServerHello, 90 bytes.
HASH_TO_CERT_VERIFY = bytes.fromhex("edb7725fa7a3473b031ec8ef65a2485493900138a2b91291407d7951a06110ed")  # @note SHA-256 of ClientHello through CertificateVerify. The server's Finished is a MAC over it.
HASH_TO_SERVER_FINISHED = bytes.fromhex("9608102a0f1ccc6db6250b7b7e417b1a000eaada3daae4777a7686c9ff83df13")  # @note SHA-256 of ClientHello through the server's Finished, as printed in the RFC. The application keys come from it.
RECORD = bytes.fromhex("1703030043a23f7054b62c94d0affafe8228ba55cbefacea42f914aa66bcab3f2b9819a8a5b46b395bd54a9a20441e2b62974e1f5a6292a2977014bd1e3deae63aeebb21694915e4")  # @note The first locked record the client sends after the handshake: 72 bytes.
# @end

# @step helpers
def hmac256(key, msg):
    return hmac.new(key, msg, hashlib.sha256).digest()

def expand_label(secret, label, context, length):
    full = b"tls13 " + label.encode()
    info = bytes([length >> 8, length & 255, len(full)]) + full + bytes([len(context)]) + context  # @note The HkdfLabel: the wanted length in two bytes, the label with "tls13 " in front, then the context, each with its own length byte.
    return hmac256(secret, info + b"\x01")[:length]  # @note HKDF-Expand for 32 bytes or fewer is a single HMAC over info plus the counter byte 1. Enough for everything here.

def derive_secret(secret, label, transcript_hash):
    return expand_label(secret, label, transcript_hash, 32)  # @note Derive-Secret is Expand-Label with the transcript hash as the context.
# @end

# @step shared
shared = X25519PrivateKey.from_private_bytes(CLIENT_PRIVATE).exchange(X25519PublicKey.from_public_bytes(SERVER_PUBLIC))
print("shared:", shared.hex())  # @note The same 32 bytes the server gets from its private key and the client's key share.
# @end

# @step handshake
EMPTY = hashlib.sha256(b"").digest()
early = hmac256(bytes(32), bytes(32))  # @note Extract with no pre-shared key: HMAC(salt = 32 zero bytes, input = 32 zero bytes).
handshake = hmac256(derive_secret(early, "derived", EMPTY), shared)  # @note The shared secret enters here, as the Extract input. The salt is the previous secret, passed through "derived".
print("handshake secret:", handshake.hex())
hellos = hashlib.sha256(CLIENT_HELLO + SERVER_HELLO).digest()
s_hs = derive_secret(handshake, "s hs traffic", hellos)  # @note The label says which secret, and the hash of both hellos ties it to this conversation.
print("s hs traffic:", s_hs.hex())
# @end

# @step traffic
s_key = expand_label(s_hs, "key", b"", 16)  # @note An AES-128 key: 16 bytes.
s_iv = expand_label(s_hs, "iv", b"", 12)  # @note The static part of the nonce: 12 bytes.
print("s hs key:", s_key.hex())
print("s hs iv:", s_iv.hex())
# @end

# @step finished
finished_key = expand_label(s_hs, "finished", b"", 32)  # @note A separate key, so the Finished MAC never uses the traffic key itself.
verify_data = hmac256(finished_key, HASH_TO_CERT_VERIFY)  # @note The server proves it knows the handshake secret and saw the same conversation.
print("server finished:", verify_data.hex())
# @end

# @step application
main = hmac256(derive_secret(handshake, "derived", EMPTY), bytes(32))  # @note The second Extract has nothing new to add, so its input is 32 zero bytes.
print("main secret:", main.hex())
c_ap = derive_secret(main, "c ap traffic", HASH_TO_SERVER_FINISHED)
c_key = expand_label(c_ap, "key", b"", 16)
c_iv = expand_label(c_ap, "iv", b"", 12)
print("c ap traffic:", c_ap.hex())
print("c ap key:", c_key.hex())
print("c ap iv:", c_iv.hex())
# @end

# @step record
def open_record(key, iv, seq, record):
    nonce = bytes(a ^ b for a, b in zip(iv, bytes(4) + seq.to_bytes(8, "big")))  # @note The record number, as 8 bytes padded on the left to 12, XORed into the IV.
    try:
        inner = AESGCM(key).decrypt(nonce, record[5:], record[:5])  # @note The 5-byte header is authenticated but not encrypted. One flipped bit anywhere fails the tag.
    except InvalidTag:
        return None
    inner = inner.rstrip(b"\x00")  # @note Padding is zeros, and the content type is the last byte that is not zero.
    return inner[-1], inner[:-1]

kind, content = open_record(c_key, c_iv, 0, RECORD)
print(f"record 0: type {kind}, content {content.hex()}")
tampered = bytearray(RECORD)
tampered[20] ^= 1
print("one bit flipped:", "rejected" if open_record(c_key, c_iv, 0, bytes(tampered)) is None else "accepted")
print("sequence 1:", "rejected" if open_record(c_key, c_iv, 1, RECORD) is None else "accepted")
# @end
