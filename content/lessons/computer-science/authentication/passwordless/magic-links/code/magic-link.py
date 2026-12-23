# Magic links: make a random token, keep only its hash, and confirm it once, in time, in the browser that asked. The standard library only.
# The "random" bytes of the demo are a counter that looks random, so every run prints the same text.
import hashlib
import hmac
import secrets

TTL = 600  # a link works for 10 minutes
MAX_ACTIVE = 3  # live links one account may hold
USERS = ["alice@example.com", "bob@example.com"]
GENERIC = "If that address has an account, we sent a link."


def pretend(n):
    return bytes((n * 53 + j * 29 + 11) % 256 for j in range(32))


# @step make
def make_token(raw):
    return raw.hex()  # @note 32 bytes from a secure random generator, written as 64 hex characters. That is 256 bits: nobody can guess it, so the token itself is the whole secret.


def hash_token(token):
    return hashlib.sha256(token.encode()).hexdigest()  # @note The table keeps only this fingerprint. A fast hash is right here: the token is random and 256 bits long, so there is nothing to guess and a slow hash would only cost time.
# @end

rows = []  # what the server keeps: user, hash, device, expires, used
mails = []


# @step request
def request_link(email, device, token, now):
    if email not in USERS:
        return GENERIC  # @note The same answer for an address with no account, so the form cannot be used to find out who has one. No mail is sent.
    live = [r for r in rows if r["user"] == email and not r["used"] and now < r["expires"]]
    if len(live) >= MAX_ACTIVE:
        rows.remove(live[0])  # @note A fourth link retires the oldest live one, so one account never holds many working links.
    rows.append({"user": email, "hash": hash_token(token), "device": device, "expires": now + TTL, "used": False})  # @note The device is the id from a cookie set in the browser that asked. The token itself is not stored, only its hash.
    mails.append(token)
    return GENERIC
# @end


def preview(token):
    return "confirm page"  # a GET shows a page with a button and changes nothing


# @step confirm
def confirm(token, device, now):
    h = hash_token(token)
    row = next((r for r in rows if hmac.compare_digest(r["hash"], h)), None)  # @note Hash what arrived and look for that hash. The compare does not stop at the first difference.
    if row is None:
        return "unknown"
    if row["used"]:
        return "already used"
    if now >= row["expires"]:
        return "expired"  # @note The link is dead from the very second its time is up.
    if not hmac.compare_digest(row["device"], device):
        return "wrong device"  # @note Another browser holds the link. It is refused and the link is not used up, so the real owner can still finish.
    row["used"] = True  # @note Single use. A real table does this as one UPDATE ... WHERE used = false, so two clicks at once cannot both win.
    return "signed in as " + row["user"]
# @end


def line(label, value):
    print(f"{label:<27}: {value}")


print("real token".ljust(27) + ": " + str(len(make_token(secrets.token_bytes(32)))) + " hex characters, 256 bits")
t1 = make_token(pretend(1))
line("token, first 16", t1[:16])
line("stored hash, first 16", hash_token(t1)[:16])
line("request, alice", request_link("alice@example.com", "d-4f2a", t1, 0))
line("request, nobody", request_link("nobody@example.com", "d-1", make_token(pretend(8)), 0))
line("mails sent", len(mails))
line("scanner GET", preview(t1) + ", link " + ("used" if rows[0]["used"] else "still unused"))
line("alice POST", confirm(t1, "d-4f2a", 30))
line("alice POST again", confirm(t1, "d-4f2a", 31))
rows.clear()
t2 = make_token(pretend(2))
request_link("alice@example.com", "d-4f2a", t2, 100)
line("other browser", confirm(t2, "d-9b11", 110))
line("right browser after", confirm(t2, "d-4f2a", 111))
rows.clear()
t3 = make_token(pretend(3))
request_link("alice@example.com", "d-4f2a", t3, 200)
line("ten minutes late", confirm(t3, "d-4f2a", 800))
line("never issued", confirm(make_token(pretend(9)), "d-4f2a", 5))
rows.clear()
tokens = [make_token(pretend(n)) for n in (4, 5, 6, 7)]
for i, t in enumerate(tokens):
    request_link("alice@example.com", "d-4f2a", t, i)
line("live after 4 requests", len(rows))
line("oldest of the four", confirm(tokens[0], "d-4f2a", 5))
