# A salted hash, a record that carries its salt, and the attack a salt stops. Standard library only.
# SHA-256 stands in for "a hash" so every step stays visible. It is NOT a password hash: see saltstore.
import hashlib
import hmac
import os

USERS = [  # four invented users; the salts are fixed so every run prints the same lines
    ("alice", "hunter2", "5b1e0c7a9d3f42e8a6c1b07d94e2f358"),
    ("bob", "hunter2", "c04a7e19b2d85f63e1a9047bd3c6285f"),
    ("carol", "2580", "7d93f1a5c80e264b9a1d5e7f30c2b846"),
    ("dave", "dragon", "e8216bd0a47c93f5128e6a0db95c7f31"),
]

# @step hash
def salted_hash(salt: bytes, password: str) -> str:
    return hashlib.sha256(salt + password.encode()).hexdigest()  # @note The salt goes in front, then the password. An empty salt gives the plain, unsalted hash.

def new_salt() -> bytes:
    return os.urandom(16)  # @note A real site draws 16 fresh random bytes for every user. The demo users above use fixed salts so the output repeats.
# @end

# @step record
def make_record(salt: bytes, password: str) -> str:
    return f"$s256${salt.hex()}${salted_hash(salt, password)}"  # @note The salt is stored right beside the hash. It is not a secret.
# @end

# @step verify
def verify(record: str, password: str) -> bool:
    _, tag, salt_hex, want = record.split("$")  # @note The record starts with $, so the first piece is empty. Then come the name, the salt and the hash.
    got = salted_hash(bytes.fromhex(salt_hex), password)  # @note Use the salt from the record, never a global one.
    return tag == "s256" and hmac.compare_digest(got, want)  # @note compare_digest takes the same time wherever the strings differ.
# @end

records = {name: make_record(bytes.fromhex(salt), pw) for name, pw, salt in USERS}
print("alice", records["alice"])
print("bob  ", records["bob"])
plain = [salted_hash(b"", pw) for _, pw, _ in USERS]  # what a table would hold with no salt at all
print("unsalted: alice and bob have equal hashes:", plain[0] == plain[1])
print("salted: alice and bob have equal hashes:", records["alice"].split("$")[3] == records["bob"].split("$")[3])
print("verify alice hunter2:", verify(records["alice"], "hunter2"))
print("verify alice hunter3:", verify(records["alice"], "hunter3"))

# @step attack
DICTIONARY = ["123456", "password", "qwerty", "letmein", "dragon", "monkey", "sunshine", "iloveyou", "admin", "welcome", "football", "shadow",
              "master", "login", "princess", "abc123", "hunter2", "trustno1", "superman", "batman", "michael", "freedom", "whatever", "starwars"]
guesses = DICTIONARY + [f"{n:04d}" for n in range(10000)]  # @note 24 common passwords, then every four-digit PIN: 10024 guesses.

table = {salted_hash(b"", g): g for g in guesses}  # @note Done once, before any theft: every guess hashed, kept as hash -> password.
print(f"unsalted: table of {len(guesses)} hashes cracks", sum(h in table for h in plain), "of 4")  # @note One lookup per stolen hash. No hashing at all.
print("salted: same table cracks", sum(r.split("$")[3] in table for r in records.values()), "of 4")  # @note A salted hash is in nobody's table.

hashes = cracked = 0
for name, pw, salt in USERS:  # @note The attacker must start over for each user, because each has a different salt.
    want = records[name].split("$")[3]
    for g in guesses:
        hashes += 1
        if salted_hash(bytes.fromhex(salt), g) == want:
            cracked += 1  # @note We keep going after a hit so the count is a full pass over the guess list, the worst case.
print(f"salted: one table per user, {hashes} hashes in all, cracks {cracked} of 4")
# @end
