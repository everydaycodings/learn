# Rotating an API key without downtime, and answering a leak: two keys at once, a grace period, a scanner for committed keys, revoke first. Standard library only.
# Time is a number of seconds passed in, so the output is the same on every run. The helpers are the ones from the first listing.
import hashlib
import hmac
import zlib

HEX = set("0123456789abcdef")


def crc_hex(text):
    return f"{zlib.crc32(text.encode()):08x}"


def make_key(env, n):
    id_hex = bytes((n * 53 + j * 29 + 3 * 17 + 11) % 256 for j in range(4)).hex()
    sec_hex = bytes((n * 53 + j * 29 + 7 * 17 + 11) % 256 for j in range(20)).hex()
    body = f"exa_{env}_{id_hex}_{sec_hex}"
    return f"{body}_{crc_hex(body)}"


def parse_key(key):
    parts = key.split("_")
    if (len(parts) == 5 and parts[0] == "exa" and parts[1] in ("live", "test") and [len(p) for p in parts[2:]] == [8, 40, 8]
            and set("".join(parts[2:])) <= HEX and crc_hex(key[:key.rindex("_")]) == parts[4]):
        return parts[2], parts[3]
    return None


def hash_secret(secret):
    return hashlib.sha256(secret.encode()).hexdigest()


class Store:
    def __init__(self):
        self.rows = {}

    def issue(self, key, label):
        i, secret = parse_key(key)
        self.rows[i] = {"label": label, "hash": hash_secret(secret), "until": None, "revoked": False, "last_used": None}

    def verify(self, key, now):
        p = parse_key(key)
        if p is None:
            return "refused: malformed"
        row = self.rows.get(p[0])
        if row is None:
            return "refused: unknown"
        if not hmac.compare_digest(row["hash"], hash_secret(p[1])):
            return "refused: wrong"
        if row["revoked"]:
            return "refused: revoked"
        if row["until"] is not None and now >= row["until"]:
            return "refused: expired"
        row["last_used"] = now
        return "ok"

    # @step grace
    def retire_at(self, key, t):
        self.rows[parse_key(key)[0]]["until"] = t  # @note Give the old key an end time instead of killing it. Programs still holding it keep working until then.
    # @end

    # @step revoke
    def revoke(self, key):
        self.rows[parse_key(key)[0]]["revoked"] = True  # @note Revoking is one flag on one row, and it takes effect on the next request. This is why the server keeps a row for every key.
    # @end


# @step scan
def scan(text):
    found = []
    for line_no, line in enumerate(text.split("\n"), 1):
        for i in range(len(line) - 66):
            if line.startswith("exa_", i):  # @note The prefix is what makes a scan cheap and precise: only text starting with exa_ is a candidate.
                cand = line[i:i + 67]
                verdict = "checksum fits" if parse_key(cand) else "checksum fails, skipped"  # @note A candidate whose checksum fails is a typo or a made-up example. Skipping it keeps alerts rare, so people act on them.
                found.append((line_no, cand[:21] + "...", verdict))
    return found
# @end


s = Store()
# @step issue
old = make_key("live", 1)
s.issue(old, "billing-report")  # @note The old key is already in use by Alice's script.
new = make_key("live", 3)
s.issue(new, "billing-report")  # @note Make the second key while the first still works. Two keys, one program: that is the whole trick.
# @end
print("t=0    old key in use           :", s.verify(old, 0))
print("t=100  old, new one issued      :", s.verify(old, 100))
print("t=150  new key                  :", s.verify(new, 150))
s.retire_at(old, 200)
print("t=199  old key, grace period    :", s.verify(old, 199))
print("t=200  old key, grace is over   :", s.verify(old, 200))
print("t=250  new key                  :", s.verify(new, 250))

file = f'API_URL = "https://api.example.com"\nAPI_KEY = "{new}"\nTYPO_KEY = "{new[:-1]}{"1" if new[-1] == "0" else "0"}"\n# built from commit 9fceb02d0ae598e95dc970b74767f19372d61af8\n'
print("leak: scanner on the committed file")
for line_no, shown, verdict in scan(file):
    print(f"  line {line_no}: {shown} {verdict}")
s.revoke(new)
print("t=300  revoked first            :", s.verify(new, 300))
print("last use of the leaked key      : t=" + str(s.rows[parse_key(new)[0]]["last_used"]) + " (check it against your own traffic)")
replacement = make_key("live", 4)
s.issue(replacement, "billing-report")
print("t=310  replacement key          :", s.verify(replacement, 310))
print("t=310  leaked key still in git  :", s.verify(new, 310))
