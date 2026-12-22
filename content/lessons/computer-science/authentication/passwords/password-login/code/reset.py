# Password reset: a random single-use token, stored only as a hash, with a short life, and the same reply whether or not the email exists.
# Standard library only. The token is 32 random bytes, so a fast hash is enough to store it: there is nothing to guess offline.
import hashlib
import secrets

TTL = 900  # @note Fifteen minutes, our choice. OWASP says "an appropriate period" and gives no number.
SAME_REPLY = "if that address has an account, we sent a link"

def sha256_hex(text):
    return hashlib.sha256(text.encode()).hexdigest()

users = {"alice@example.com": {"password": "old-record", "sessions": {"s1"}}}  # @note The sign-in lesson's record, and one open session.
resets = {}  # token hash -> {email, expires, used}
outbox = []

# @step request
def request_reset(email, now):
    if email in users:
        token = secrets.token_hex(32)  # @note 32 bytes from the operating system's secure random source: 256 bits, impossible to guess.
        resets[sha256_hex(token)] = {"email": email, "expires": now + TTL, "used": False}  # @note The database keeps only the hash. A leaked table gives nobody a working link.
        outbox.append((email, token))  # @note The token leaves the server once, inside the email. In production this goes to a queue, so an unknown address takes the same time.
    return SAME_REPLY  # @note The same words for a real and an invented address.
# @end

# @step redeem
def redeem_reset(token, new_password, now):
    key = sha256_hex(token)  # @note Look the token up by its hash. The lookup key is a hash, so how long it takes teaches an attacker nothing.
    r = resets.get(key)
    if r is None: return "wrong token"  # @note An unknown token and a guessed one look the same.
    if r["used"]: return "used"  # @note One use. A second try with the same link fails.
    if now > r["expires"]: return "expired"
    if len(new_password) < 15: return "too short, token kept"  # @note The usual sign-up rules apply. A refusal does not spend the token.
    r["used"] = True
    users[r["email"]]["password"] = "new-record"  # @note The new password is hashed as at sign-up. Here it is a stand-in.
    cleared = len(users[r["email"]]["sessions"])
    users[r["email"]]["sessions"].clear()  # @note Anyone who was signed in, including a thief, is signed out.
    return f"ok, sessions cleared: {cleared}"
# @end

print("request alice@example.com:", request_reset("alice@example.com", 0))
print("request nobody@example.com:", request_reset("nobody@example.com", 0))
token = outbox[0][1]
print("emails sent:", len(outbox))
print(f"token: {len(token)} hex characters, database stores a hash: {len(next(iter(resets)))} hex characters, equal: {token in resets}")
print("wrong token:", redeem_reset("0" * 64, "violet-teapot-marsh-47", 60))
print("weak new password:", redeem_reset(token, "short", 120))
print("good password after 5 minutes:", redeem_reset(token, "violet-teapot-marsh-47", 300))
print("the same link again:", redeem_reset(token, "violet-teapot-marsh-47", 301))
request_reset("alice@example.com", 1000)
print("a new link after 16 minutes:", redeem_reset(outbox[1][1], "violet-teapot-marsh-47", 1000 + 960))
