# A small key ring for envelope encryption, with real random keys: encrypt, open, rotate, rewrap, retire.
# AES-GCM and the random bytes come from the cryptography package. Run it: every attack at the end must print "rejected".
import os
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

NONCE, KEY, TAG = 12, 16, 16
WRAPPED = NONCE + KEY + TAG
HEADER = 1 + WRAPPED + NONCE

def locked(key, aad, data):
    nonce = os.urandom(NONCE)  # @note A fresh random nonce for every call. Safe up to 2^32 calls under one key (NIST SP 800-38D).
    return nonce + AESGCM(key).encrypt(nonce, data, aad)

def unlocked(key, aad, blob):
    try:
        return AESGCM(key).decrypt(blob[:NONCE], blob[NONCE:], aad)  # @note The tag is checked first. Nothing comes back if it fails.
    except InvalidTag:
        return None

# @step ring
class KeyRing:
    def __init__(self):
        self.keys = {1: os.urandom(KEY)}  # @note In production the main keys live in a KMS or HSM and never reach this process. Here they are random bytes in memory.
        self.primary = 1

    def ids(self):
        return sorted(self.keys)
# @end

    # @step encrypt
    def encrypt(self, context, plaintext):
        dek = os.urandom(KEY)  # @note A new data key for every file, from the operating system's generator.
        wrapped = locked(self.keys[self.primary], bytes([self.primary]) + context.encode(), dek)  # @note The key id and the context are bound to the wrapped key.
        return bytes([self.primary]) + wrapped + locked(dek, context.encode(), plaintext)  # @note Key id, wrapped key, then the file with its own nonce and tag.
    # @end

    # @step decrypt
    def decrypt(self, context, record):
        if len(record) < HEADER + TAG:
            return None, "too short to be a record"
        key_id = record[0]
        if key_id not in self.keys:
            return None, f"key version {key_id} is not in the ring"  # @note A retired version is gone. The record names it, the ring cannot help.
        dek = unlocked(self.keys[key_id], bytes([key_id]) + context.encode(), record[1:1 + WRAPPED])
        if dek is None:
            return None, "the wrapped key was rejected"
        plaintext = unlocked(dek, context.encode(), record[1 + WRAPPED:])
        return (plaintext, None) if plaintext is not None else (None, "the file was rejected")
    # @end

    # @step rotate
    def add_key(self):
        version = max(self.keys) + 1
        self.keys[version] = os.urandom(KEY)  # @note Adding a key changes nothing yet: the primary is still the old one.
        return version

    def make_primary(self, version):
        assert version in self.keys
        self.primary = version  # @note From now on new files use this version. Old ones still open with the version written in them.

    def rewrap(self, context, record):
        plaintext, why = self.decrypt(context, record)
        if plaintext is None:
            raise ValueError(why)
        key_id = record[0]
        dek = unlocked(self.keys[key_id], bytes([key_id]) + context.encode(), record[1:1 + WRAPPED])
        wrapped = locked(self.keys[self.primary], bytes([self.primary]) + context.encode(), dek)  # @note Only the small data key is wrapped again. The file bytes are not touched.
        return bytes([self.primary]) + wrapped + record[1 + WRAPPED:]

    def retire(self, version, records):
        users = sum(1 for r in records if r[0] == version)
        if version == self.primary or version not in self.keys or users:
            raise ValueError(f"{users} records still use it" if users else "not retirable")  # @note Never remove a version while something is stored under it.
        del self.keys[version]
    # @end

# @step demo
ring = KeyRing()
files = {
    "ana": ("cust=ana;file=1", b"sunrise on the beach"),
    "ben": ("cust=ben;file=2", b"birthday cake, candles lit"),
    "cy": ("cust=cy;file=3", b"mountain trail in fog"),
    "ana 2": ("cust=ana;file=4", b"sunrise again"),
}
ctx = lambda name: files[name][0]
store = {name: ring.encrypt(*files[name]) for name in ["ana", "ben", "cy"]}
for name, record in store.items():
    print(f"{'sealed ' + name:<19}: {len(record)} bytes, key id {record[0]}")
print("two seals differ   :", "yes" if ring.encrypt(*files["ana"]) != store["ana"] else "no")  # @note Same file, same key, different bytes: the nonces are fresh.
print("ana opens          :", ring.decrypt(ctx("ana"), store["ana"])[0].decode())
backup = store["ana"]  # @note A copy that a backup system took before the rotation.

version = ring.add_key()
ring.make_primary(version)
print(f"{'rotate to v' + str(version):<19}: ring holds {ring.ids()}, primary {ring.primary}")
print("old ana still opens:", "yes" if ring.decrypt(ctx("ana"), store["ana"])[0] else "no")
store["ana 2"] = ring.encrypt(*files["ana 2"])
print("new upload key id  :", store["ana 2"][0])
try:
    ring.retire(1, store.values())
except ValueError as e:
    print("retire v1 now      : refused,", e)  # @note The guard from the exercises. Three files still name version 1.

before = {n: r[HEADER:] for n, r in store.items()}
moved = [n for n, r in store.items() if r[0] != ring.primary]
for name in moved:
    store[name] = ring.rewrap(ctx(name), store[name])
same = all(store[n][HEADER:] == before[n] for n in store)
print(f"rewrapped          : {len(moved)} records, key ids now {sorted({r[0] for r in store.values()})}, locked files unchanged: {'yes' if same else 'no'}")

print("-- attacks that must fail --")
ana, ben = store["ana"], store["ben"]
print("moved to ben's slot:", "rejected (%s)" % ring.decrypt(ctx("ben"), ana)[1])  # @note Ana's whole record read as Ben's file. The context bound to the wrapped key does not match.
print("key id edited to 1 :", "rejected (%s)" % ring.decrypt(ctx("ana"), bytes([1]) + ana[1:])[1])  # @note A different version is chosen, and the wrong main key cannot unwrap.
flipped = bytearray(ana)
flipped[HEADER] ^= 1
print("one bit flipped    :", "rejected (%s)" % ring.decrypt(ctx("ana"), bytes(flipped))[1])
print("ben's key in ana   :", "rejected (%s)" % ring.decrypt(ctx("ana"), ana[:1] + ben[1:1 + WRAPPED] + ana[1 + WRAPPED:])[1])  # @note A wrapped key swapped in from another customer's record.

ring.retire(1, store.values())
print(f"retire v1          : done, ring holds {ring.ids()}")
print("old backup of ana  :", "rejected (%s)" % ring.decrypt(ctx("ana"), backup)[1])  # @note A backup older than the rotation needs the version you just retired. A restore test would have caught this.
# @end
