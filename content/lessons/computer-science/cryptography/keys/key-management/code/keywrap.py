# Envelope encryption around AES-GCM: a stored record, a key ring, rewrapping and the retire check.
# The library supplies AES-GCM. Everything around it is written here.
# Every key and nonce below is a DEMO value written as readable text. A real key is random bytes.
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.exceptions import InvalidTag

NONCE, KEY, TAG = 12, 16, 16
WRAPPED = NONCE + KEY + TAG  # 44 bytes: nonce, locked data key, tag
HEADER = 1 + WRAPPED + NONCE  # 57 bytes before the locked file

# @step aead
def seal(key, nonce, aad, data):
    return AESGCM(key).encrypt(nonce, data, aad)  # @note The library returns the locked bytes with the 16-byte tag on the end.

def unseal(key, nonce, aad, locked):
    try:
        return AESGCM(key).decrypt(nonce, locked, aad)
    except InvalidTag:
        return None  # @note A wrong key, nonce or associated data, or one changed byte, all end here. Nothing is returned.
# @end

# @step wrap
def wrap_aad(key_id, context):
    return bytes([key_id]) + context.encode()  # @note The key version and the context are bound to the wrapped key.

def data_aad(context):
    return context.encode()  # @note The file is bound to its context only. The version is left out, because rewrapping changes it and must not touch the file.

def wrap_key(kek, key_id, context, dek, nonce):
    return nonce + seal(kek, nonce, wrap_aad(key_id, context), dek)  # @note The nonce is stored in front: 12 + 16 + 16 = 44 bytes.

def unwrap_key(kek, key_id, context, wrapped):
    return unseal(kek, wrapped[:NONCE], wrap_aad(key_id, context), wrapped[NONCE:])
# @end

# @step ring
# A ring is {"primary": version, "keys": {version: main key}}.
def choose_key(ring, use, key_id=0):
    if use == "write":
        return ring["primary"] if ring["primary"] in ring["keys"] else -1  # @note New work always goes to the primary. A version that was only added is not the primary.
    return key_id if key_id in ring["keys"] else -1  # @note Old records go to the version written inside them.

def can_retire(ring, key_id, used):
    return key_id in ring["keys"] and key_id != ring["primary"] and key_id not in used  # @note Three reasons to say no: not held, still primary, or a record still names it.
# @end

# @step record
def seal_record(ring, dek, plaintext, context, wrap_nonce, data_nonce):
    key_id = choose_key(ring, "write")
    wrapped = wrap_key(ring["keys"][key_id], key_id, context, dek, wrap_nonce)
    return bytes([key_id]) + wrapped + data_nonce + seal(dek, data_nonce, data_aad(context), plaintext)  # @note Stored as key id, wrapped key, file nonce, locked file with its tag.

def parse_record(rec):
    if len(rec) < HEADER + TAG:
        return None
    return rec[0], rec[1:1 + WRAPPED], rec[1 + WRAPPED:HEADER], rec[HEADER:]  # @note Key id, wrapped key, file nonce, and the locked file with its tag.

def open_record(ring, rec, context):
    parsed = parse_record(rec)
    if parsed is None:
        return None, "too short to be a record"
    key_id, wrapped, data_nonce, locked = parsed
    if choose_key(ring, "read", key_id) < 0:
        return None, f"key version {key_id} is not in the ring"
    dek = unwrap_key(ring["keys"][key_id], key_id, context, wrapped)
    if dek is None:
        return None, "the wrapped key was rejected"
    plaintext = unseal(dek, data_nonce, data_aad(context), locked)
    return (plaintext, None) if plaintext is not None else (None, "the file was rejected")
# @end

# @step rewrap
def rewrap(ring, rec, context, wrap_nonce):
    plaintext, _ = open_record(ring, rec, context)  # @note Opening first proves the record is genuine and the context is right.
    if plaintext is None:
        return None
    key_id, wrapped, data_nonce, locked = parse_record(rec)
    dek = unwrap_key(ring["keys"][key_id], key_id, context, wrapped)
    new_id = choose_key(ring, "write")
    new_wrapped = wrap_key(ring["keys"][new_id], new_id, context, dek, wrap_nonce)  # @note Only the small wrapped key is made again, under the primary and with a new nonce.
    return bytes([new_id]) + new_wrapped + data_nonce + locked  # @note The locked file is copied untouched: no file is read or rewritten.
# @end

# @step demo
KEK_V1, KEK_V2 = b"kek-v1-demo-only", b"kek-v2-demo-only"  # @note DEMO ONLY. Readable text so you can see them. Real keys are random.
DEK = {"ana": b"dek-ana-demo-001", "ben": b"dek-ben-demo-002", "cy": b"dek-cy-demo-0003"}
PHOTO = {"ana": b"sunrise on the beach", "ben": b"birthday cake, candles lit", "cy": b"mountain trail in fog"}
CONTEXT = {"ana": "cust=ana;file=1", "ben": "cust=ben;file=2", "cy": "cust=cy;file=3"}

def nonce(kind, n):
    return f"{kind}nonce-{n:02d}".encode()  # @note DEMO nonces, so every language prints the same bytes. Real nonces are random.

v1 = {"primary": 1, "keys": {1: KEK_V1}}
both = {"primary": 2, "keys": {1: KEK_V1, 2: KEK_V2}}
records = {c: seal_record(v1, DEK[c], PHOTO[c], CONTEXT[c], nonce("wrap", i + 1), nonce("data", i + 1)) for i, c in enumerate(DEK)}

ana = records["ana"]
print("ana record       :", ana.hex())
print("ana opens        :", open_record(v1, ana, CONTEXT["ana"])[0].decode())
print("in ben's slot    : rejected (%s)" % open_record(v1, ana, CONTEXT["ben"])[1])  # @note The same bytes, read as Ben's file. The context is bound to the wrapped key, so it is refused.
ana2 = rewrap(both, ana, CONTEXT["ana"], nonce("wrap", 11))
print("ana rewrapped    :", ana2.hex())
print("locked file same :", "yes" if ana2[HEADER:] == ana[HEADER:] else "no")
print("v1 key on it     : rejected (%s)" % open_record(v1, ana2, CONTEXT["ana"])[1])  # @note The old main key alone cannot open a record that now names version 2.
used = [r[0] for r in (ana2, records["ben"], records["cy"])]
print("retire v1 now    : %s, %d records still use it" % ("yes" if can_retire(both, 1, used) else "no", used.count(1)))  # @note Two records still name version 1.
used = [r[0] for r in (ana2, rewrap(both, records["ben"], CONTEXT["ben"], nonce("wrap", 12)), rewrap(both, records["cy"], CONTEXT["cy"], nonce("wrap", 13)))]
print("retire v1 later  :", "yes, no record names it" if can_retire(both, 1, used) else "no")
# @end
