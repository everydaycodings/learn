# Codes by text message, done carefully: an unbiased six-digit code, only a keyed hash stored, expiry, tries, single use and resend limits.
# Time and random bytes are passed in, so every run prints the same lines. Standard library only.
import hashlib
import hmac

KEY = bytes.fromhex("9f2c61d0a47be83512c7e0f94a1d6b38e5027fc3b8a94d160e75c2a3f1b08d47")  # the server's secret, never sent to a phone
MOD = 1000000
TTL = 300  # seconds a code lives
TRIES = 3  # wrong answers allowed per code
GAP = 30  # seconds between two sends
PER_HOUR = 3  # sends allowed in any hour
LIMIT32 = (2**32 // MOD) * MOD  # 4294000000


# @step bias
def chances(values, code):
    return values // MOD + (1 if code < values % MOD else 0)  # @note How many of `values` equally likely inputs end on `code` after % 1000000.


def unbiased_code(data):
    for i in range(0, len(data) - 3, 4):
        v = int.from_bytes(bytes(data[i:i + 4]), "big")
        if v < LIMIT32:
            return str(v % MOD).zfill(6)  # @note Below the limit, every code has exactly the same number of inputs.
    return None  # @note Every block was thrown away. The caller must supply more random bytes.
# @end


# @step issue
def hash_code(user, code):
    return hmac.new(KEY, f"{user}:{code}".encode(), hashlib.sha256).hexdigest()  # @note Keyed, because a bare hash of six digits can be undone in a million tries.


def issue(a, now, data):
    if a["sends"] and now - a["sends"][-1] < GAP:  # @note Resend limits protect the user's phone and your SMS bill.
        return "too-soon", None
    if len([t for t in a["sends"] if now - t < 3600]) >= PER_HOUR:
        return "limit", None
    code = unbiased_code(data)
    if code is None:
        return "need-more-bytes", None
    a["sends"].append(now)
    a["rec"] = {"hash": hash_code(a["user"], code), "expires": now + TTL, "tries": TRIES, "used": False}  # @note Only the hash, the expiry and the counters are stored. The code itself goes to the SMS provider and is forgotten.
    return "sent", code
# @end


# @step check
def check(a, typed, now):
    r = a["rec"]
    if typed.strip() == "":
        return "empty"  # @note An empty answer is refused without spending a try.
    if r is None:
        return "no-code"
    if r["used"]:
        return "used"  # @note Single use: a code that worked once never works again.
    if now >= r["expires"]:
        return "expired"  # @note The code is dead at its expiry second, not one second later.
    if r["tries"] <= 0:
        return "too-many-tries"  # @note Checked before the comparison, so a locked code cannot confirm a guess.
    if hmac.compare_digest(hash_code(a["user"], typed.strip()), r["hash"]):
        r["used"] = True
        return "accepted"
    r["tries"] -= 1  # @note A wrong answer costs one try.
    return "wrong"
# @end


# @step demo
def show(label, value):
    print(f"{label:<24} : {value}")


def acct():
    return {"user": "alice", "sends": [], "rec": None}


FF = [255, 255, 255, 255]
B1 = FF + [42, 92, 145, 7]  # the first block is thrown away, the second makes the code
B2 = [17, 200, 3, 99]
B3 = [5, 5, 5, 5]

show("24-bit naive, code 000000", f"{chances(2**24, 0)} chances")
show("24-bit naive, code 999999", f"{chances(2**24, 999999)} chances")
show("32-bit naive, code 000000", f"{chances(2**32, 0)} chances")
show("32-bit naive, code 999999", f"{chances(2**32, 999999)} chances")
show("block ffffffff", unbiased_code(FF) or "none, ask for more bytes")
show("blocks ffffffff 2a5c9107", unbiased_code(B1))

a = acct()
res, first = issue(a, 1000, B1)
show("send at 1000", f"{res}, code {first}")
show("stored hash", a["rec"]["hash"][:16] + "...")
show("stored expiry and tries", f"{a['rec']['expires']} and {a['rec']['tries']}")
show("resend at 1010", issue(a, 1010, B2)[0])
res, second = issue(a, 1040, B2)
show("resend at 1040", f"{res}, code {second}")
res, third = issue(a, 1100, B3)
show("resend at 1100", f"{res}, code {third}")
show("resend at 1200", issue(a, 1200, B3)[0])
show("first code at 1110", check(a, first, 1110))  # @note Each send replaces the stored record, so earlier codes stop working.
show("empty answer", check(a, "  ", 1110))
show("tries left", str(a["rec"]["tries"]))
show("newest code", check(a, third, 1111))
show("same code again", check(a, third, 1112))

b = acct()
sent_b = issue(b, 2000, B2)[1]
show("three wrong answers", ", ".join(check(b, f"00000{n}", 2010) for n in (1, 2, 3)))
show("right code after them", check(b, sent_b, 2020))

c = acct()
sent_c = issue(c, 3000, B2)[1]
show("one second before expiry", check(c, sent_c, 3299))
d = acct()
issue(d, 3000, B2)
show("at the expiry second", check(d, sent_c, 3300))
# @end
