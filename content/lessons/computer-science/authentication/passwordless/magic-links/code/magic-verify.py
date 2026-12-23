# Email codes and the rest of the checks: a six-digit code with a tries limit, a keyed hash, a send limit and a safe "next" address. The standard library only.
# The "random" bytes of the demo are fixed, so every run prints the same text.
import hashlib
import hmac
import secrets

TTL = 600  # a code works for 10 minutes
TRIES = 5  # wrong guesses before the code is locked
SEND_LIMIT = 3  # mails per address in one window
SEND_WINDOW = 3600
SERVER_KEY = b"magic-demo-key"  # lives in server config, never in the table
ALICE = "alice@example.com"


# @step code
def make_code(four_bytes):
    return str(int.from_bytes(four_bytes, "big") % 10**6).zfill(6)  # @note Four random bytes make a number up to about 4.3 billion. Taking it modulo a million leaves a code of six digits. The leftover bias is under 0.0003 percent.


def mac_code(user, code):
    return hmac.new(SERVER_KEY, f"{user}|{code}".encode(), hashlib.sha256).hexdigest()  # @note A keyed hash (HMAC). A plain hash of a six-digit code would be cracked in under a second from a stolen table. This one needs a key that is not in the table.
# @end

row = {}


def issue(user, four_bytes, now):
    code = make_code(four_bytes)
    row.update(user=user, mac=mac_code(user, code), expires=now + TTL, tries=0, used=False)
    return code


# @step check
def check(user, guess, now):
    if row.get("user") != user:
        return "unknown"
    if row["used"]:
        return "already used"
    if now >= row["expires"]:
        return "expired"
    if row["tries"] >= TRIES:
        return "locked"  # @note After five wrong guesses even the right code is refused. Only a new code, with a new count, starts over.
    if hmac.compare_digest(row["mac"], mac_code(user, guess)):
        row["used"] = True  # @note Single use, as with a link.
        return "signed in as " + user
    row["tries"] += 1  # @note Every wrong guess is counted before the answer is given.
    return "wrong, locked" if row["tries"] >= TRIES else f"wrong, {TRIES - row['tries']} left"
# @end

sent = []


# @step limits
def allow_send(now):
    global sent
    sent = [t for t in sent if now - t < SEND_WINDOW]  # @note Only sends from the last hour count.
    if len(sent) >= SEND_LIMIT:
        return False
    sent.append(now)
    return True


def safe_next(nxt):
    if not isinstance(nxt, str) or not 0 < len(nxt) <= 200:
        return "/"
    if nxt[0] != "/" or nxt[1:2] in ("/", "\\"):
        return "/"  # @note Only a path on this site: one slash, then not a second slash or a backslash. Browsers read //evil.example and /\evil.example as another site.
    if any(ord(c) < 0x20 or ord(c) == 0x7F for c in nxt):
        return "/"  # @note Browsers delete tabs and line breaks inside an address, so /(tab)/evil.example becomes //evil.example. Control characters are refused.
    return nxt
# @end


def line(label, value):
    print(f"{label:<27}: {value}")


line("real code", f"{len(make_code(secrets.token_bytes(4)))} digits, 1000000 possible")
code = issue(ALICE, bytes([0x1A, 0x2B, 0x3C, 0x4D]), 0)
line("code", code)
line("stored (hmac, first 16)", row["mac"][:16])
for g in ["000000", "000001", "000002", "000003", "000004"]:
    line("guess " + g, check(ALICE, g, 10))
line("right code, now", check(ALICE, code, 11))
line("chance in 5 tries", f"{TRIES} in {10**6}")
issue(ALICE, bytes([0x1A, 0x2B, 0x3C, 0x4D]), 20)
line("new code, right", check(ALICE, code, 21))
line("same code again", check(ALICE, code, 22))
issue(ALICE, bytes([0x1A, 0x2B, 0x3C, 0x4D]), 30)
line("code, 10 minutes late", check(ALICE, code, 630))
line("sends at 0, 10, 20, 30", ", ".join("sent" if allow_send(t) else "refused" for t in (0, 10, 20, 30)))
line("send again at 3601", "sent" if allow_send(3601) else "refused")
for label, n in [("a path", "/settings"), ("a path with a query", "/a?b=1"), ("another site", "https://evil.example/"), ("two slashes", "//evil.example"), ("slash then backslash", "/\\evil.example"), ("slash, tab, slash", "/\t/evil.example"), ("a line break inside", "/ok\r\nSet-Cookie: x=1"), ("empty", "")]:
    line("next, " + label, safe_next(n))
plain = hashlib.sha256(f"{ALICE}|{code}".encode()).hexdigest()
n = next(i for i in range(10**6) if hashlib.sha256(f"{ALICE}|{i:06d}".encode()).hexdigest() == plain) + 1
line("stolen table, plain hash", f"code {n - 1:06d} found after {n} guesses")
keyed = sum(1 for i in range(10**6) if hashlib.sha256(f"{ALICE}|{i:06d}".encode()).hexdigest() == row["mac"])
line("stolen table, keyed hash", f"{keyed} matches in 1000000 guesses, no key")
