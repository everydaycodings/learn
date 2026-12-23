# API keys: make a key with a prefix and a checksum, read it back, keep only a hash of its secret, and check it. Standard library only.
# The "random" bytes of the demo are a counter that looks random, so every run prints the same text.
import hashlib
import hmac
import secrets
import zlib


# @step make
def make_key(env, id_bytes, secret_bytes):
    body = f"exa_{env}_{id_bytes.hex()}_{secret_bytes.hex()}"  # @note Service name, environment, a public id (4 bytes) and the secret (20 bytes, 160 bits), all joined by underscores. Bytes are written as hex.
    return f"{body}_{zlib.crc32(body.encode()):08x}"  # @note The checksum is a CRC-32 of everything before it, written as 8 hex characters. It catches typos. It is not secret and not a defence.
# @end


def pretend(n):
    return (bytes((n * 53 + j * 29 + 3 * 17 + 11) % 256 for j in range(4)),
            bytes((n * 53 + j * 29 + 7 * 17 + 11) % 256 for j in range(20)))


# @step parse
HEX = set("0123456789abcdef")


def parse_key(key):
    parts = key.split("_")
    if key == "":
        return None, "empty"  # @note An empty key is its own answer, so the log says what really happened.
    shaped = (len(parts) == 5 and parts[0] == "exa" and parts[1] in ("live", "test")
              and [len(p) for p in parts[2:]] == [8, 40, 8] and set("".join(parts[2:])) <= HEX)
    if not shaped:
        return None, "shape"  # @note Anything that is not exactly this shape is refused before any database is asked: wrong length, capital letters, other characters.
    body = key[:key.rindex("_")]
    if f"{zlib.crc32(body.encode()):08x}" != parts[4]:
        return None, "checksum"  # @note A typo or a cut-off paste fails here, with no database work.
    return {"env": parts[1], "id": parts[2], "secret": parts[3]}, "ok"
# @end


# @step store
def hash_secret(secret):
    return hashlib.sha256(secret.encode()).hexdigest()  # @note A plain fast hash is right here. The secret is 160 random bits, so there is nothing to guess; a slow hash would only slow every request.


class Store:
    def __init__(self):
        self.rows = {}
        self.lookups = 0

    def issue(self, label, env, id_bytes, secret_bytes, scopes):
        key = make_key(env, id_bytes, secret_bytes)
        p, _ = parse_key(key)
        self.rows[p["id"]] = {"label": label, "env": env, "hash": hash_secret(p["secret"]),
                              "scopes": scopes, "revoked": False}  # @note The row holds the id, a hash of the secret and the rules. The secret itself is never written down.
        return key  # @note The only time the full key exists on the server. The caller shows it once.
# @end

    # @step verify
    def verify(self, key, need):
        p, why = parse_key(key)
        if p is None:
            return "refused: " + why
        self.lookups += 1
        row = self.rows.get(p["id"])  # @note The id is public, so looking it up by id is fine. The secret part never goes into a query.
        if row is None:
            return "refused: unknown"
        if not hmac.compare_digest(row["hash"], hash_secret(p["secret"])):  # @note Compare hashes in constant time. A match on the id alone proves nothing.
            return "refused: wrong"
        if row["revoked"]:
            return "refused: revoked"  # @note Checked after the secret, so a guesser never learns which ids are revoked.
        if need not in row["scopes"]:
            return "refused: scope"  # @note Least privilege: this key may read invoices, nothing else.
        return "ok (" + row["label"] + ")"
    # @end


real = make_key("live", secrets.token_bytes(4), secrets.token_bytes(20))
print("real key from the secure generator:", len(real), "characters, shape", parse_key(real)[1])
print('crc32 of "123456789"              :', f"{zlib.crc32(b'123456789'):08x}")

s = Store()
idb, secb = pretend(1)
key = s.issue("billing-report", "live", idb, secb, ["invoices:read"])
p, _ = parse_key(key)
print("key, shown once                   :", key)
print("parts                             : env", p["env"] + ", id", p["id"] + ", secret", p["secret"][:8] + "...")
row = s.rows[p["id"]]
print("stored row                        : id", p["id"] + ", hash", row["hash"][:16] + "..., scopes", ",".join(row["scopes"]))
print("secret anywhere in the store      :", "yes" if p["secret"] in str(s.rows) else "no")
print("good key                          :", s.verify(key, "invoices:read"))
print("good key, wants invoices:write    :", s.verify(key, "invoices:write"))
print("empty key                         :", s.verify("", "invoices:read"))
typo = key[:-1] + ("1" if key[-1] == "0" else "0")
print("one character changed             :", s.verify(typo, "invoices:read"))
other_id, other_sec = pretend(2)
print("unknown id                        :", s.verify(make_key("live", other_id, other_sec), "invoices:read"))
print("right id, wrong secret            :", s.verify(make_key("live", idb, other_sec), "invoices:read"))
body = f"exa_live_{p['id']}_{row['hash'][:40]}"
print("the stored hash used as the key   :", s.verify(f"{body}_{zlib.crc32(body.encode()):08x}", "invoices:read"))
row["revoked"] = True
print("after revoking                    :", s.verify(key, "invoices:read"))
print("database lookups                  :", s.lookups, "of 8 requests")
