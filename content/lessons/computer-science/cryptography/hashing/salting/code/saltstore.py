# Storing a password with a random salt, a pepper and PBKDF2. Standard library only.
# PBKDF2 (RFC 8018) is the one password hash all five languages have built in. Prefer Argon2id where you can: see the next lesson.
import hashlib
import hmac
import os

ITERATIONS = 600_000  # @note OWASP's current figure for PBKDF2-HMAC-SHA256. Each guess an attacker makes costs this many hash calls.
PEPPER = b"demo-pepper-from-a-secrets-manager"  # @note A secret shared by every record, kept OUT of the database. In production it comes from a vault or an HSM.

# @step store
def store(password: str, pepper: bytes) -> str:
    salt = os.urandom(16)  # @note A fresh 16-byte random salt for every password, every time the password changes.
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, ITERATIONS, 32)  # @note The slow, salted part. The salt is an input of the function itself, so no careless joining.
    tag = hmac.new(pepper, dk, "sha256").hexdigest()  # @note The pepper: one more step with a key the database does not hold. Without it a stolen table cannot even be checked.
    return f"$pbkdf2-sha256$i={ITERATIONS}${salt.hex()}${tag}"  # @note A record in the style of the PHC string format: the algorithm, its cost, the salt, the result.
# @end

# @step verify
def verify(record: str, password: str, pepper: bytes) -> bool:
    _, algo, params, salt_hex, want = record.split("$")  # @note Everything needed except the pepper is in the record itself.
    iterations = int(params.removeprefix("i="))  # @note Read the cost from the record, so you can raise it for new users without breaking old ones.
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), iterations, 32)
    got = hmac.new(pepper, dk, "sha256").hexdigest()
    return algo == "pbkdf2-sha256" and hmac.compare_digest(got, want)  # @note Compare in constant time.
# @end

# @step migrate
def wrap_legacy(old_hash_hex: str, pepper: bytes) -> str:
    return store(old_hash_hex, pepper).replace("$", "$wrapped-", 1)  # @note The database only ever held sha256(password). Treat that old hash as the password and store it properly. No user has to log in. The name wrapped- marks it, so the normal verify refuses it.

def verify_legacy(record: str, password: str, pepper: bytes) -> bool:
    if not record.startswith("$wrapped-"):  # @note Only accept a wrapped record here. Without the mark, a thief could type a stolen old hash as the password and get in.
        return False
    record = record.replace("$wrapped-", "$", 1)
    return verify(record, hashlib.sha256(password.encode()).hexdigest(), pepper)  # @note At login, compute the old hash first, then check the wrapper.
# @end

a = store("hunter2", PEPPER)
b = store("hunter2", PEPPER)
print("record format:", "$".join(a.split("$")[:3]) + "$<salt>$<hash>")
print("salt bytes in the record:", len(bytes.fromhex(a.split("$")[3])))
print("same password, two records equal:", a == b)
print("verify right password:", verify(a, "hunter2", PEPPER))
print("verify wrong password:", verify(a, "hunter3", PEPPER))
print("verify with the wrong pepper:", verify(a, "hunter2", b"another-pepper"))
old = hashlib.sha256(b"hunter2").hexdigest()
wrapped = wrap_legacy(old, PEPPER)
print("migrated old hash verifies:", verify_legacy(wrapped, "hunter2", PEPPER))
print("migrated, wrong password:", verify_legacy(wrapped, "hunter3", PEPPER))
print("stolen old hash typed as the password:", verify(wrapped, old, PEPPER))
