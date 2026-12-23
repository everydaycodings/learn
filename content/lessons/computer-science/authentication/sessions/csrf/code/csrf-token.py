# Per-session CSRF tokens: a stored token checked in constant time, and a signed double-submit token bound to the session with HMAC-SHA-256.
# Python standard library only. The key and the counter are demo values: a real key is 32 random bytes kept out of the code.
import hashlib, hmac, re, secrets

KEY = b"example.com csrf demo key, not a secret"
ALICE = "2a35404b56616c77828d98a3aeb9c4cf"
BOB = "4f5a65707b86919ca7b2bdc8d3dee9f4"

def demo_token(n):  # a counter that looks random, so that every run prints the same text
    return "".join("%02x" % ((n * 53 + j * 7 + 3) % 256) for j in range(16))

def same(a, b):
    return hmac.compare_digest(a.encode(), b.encode())

tokens, counter = {}, 0

# @step issue
def issue(sid):
    global counter
    if sid not in tokens:
        counter += 1
        tokens[sid] = demo_token(counter)  # @note A real server uses secrets.token_hex(16): 16 random bytes, 128 bits. One token per session, so every form and script on the page can use it.
    return tokens[sid]
# @end

# @step check
def check(sid, submitted):
    want = tokens.get(sid)
    if want is None:
        return "refused (no token for this session)"
    if not submitted:
        return "refused (token missing)"  # @note Missing and empty are refused before comparing. Two empty strings are equal, and that must never count as a pass.
    if same(want, submitted):  # @note Constant time: the comparison does not stop at the first wrong character, so the response time says nothing about how much of a guess was right.
        return "accepted"
    return "refused (wrong token)"
# @end

def field(s):
    return "%d:%s" % (len(s), s)

# @step sign
def tag_of(sid, rand):
    return hmac.new(KEY, (field(sid) + field(rand)).encode(), hashlib.sha256).hexdigest()  # @note HMAC-SHA-256 over the session id and the random value. Each field has its length in front, so moving a character from one to the other changes the bytes.

def sign_token(sid, rand):
    return rand + "." + tag_of(sid, rand)  # @note The token is the random value, a dot and the tag. It goes in a cookie and in the form, and nothing is stored on the server.
# @end

# @step verify-signed
def check_signed(sid, cookie, submitted):
    if not sid:
        return "refused (no session)"
    if not cookie or not submitted:
        return "refused (token missing)"
    if not same(cookie, submitted):
        return "refused (cookie and field differ)"  # @note The cookie and the field must agree, as in the plain double-submit. This alone is not enough.
    m = re.fullmatch(r"([0-9a-f]{32})\.([0-9a-f]{64})", submitted)
    if not m:
        return "refused (malformed token)"
    if not same(tag_of(sid, m.group(1)), m.group(2)):  # @note The server computes the tag for this session itself. A planted value, or a token made for another session, has no tag that fits.
        return "refused (tag does not fit this session)"
    return "accepted"
# @end

def check_naive(cookie, submitted):
    ok = bool(cookie) and same(cookie, submitted or "")
    return "accepted (the cookie and the field agree, so anyone who can set a cookie passes)" if ok else "refused"

alice = issue(ALICE)
print("issue alice           :", alice)
print("issue alice again     :", "same token" if issue(ALICE) == alice else "different token")
print("issue bob             :", issue(BOB))
print("real generator        :", len(secrets.token_hex(16)), "hex characters")
print("right token           :", check(ALICE, alice))
print("no token              :", check(ALICE, None))
print("empty string          :", check(ALICE, ""))
print("wrong token           :", check(ALICE, demo_token(9)))
print("bob's token           :", check(ALICE, tokens[BOB]))
print("one character changed :", check(ALICE, "g" + alice[1:]))
print("no session            :", check("f" * 32, alice))
signed = sign_token(ALICE, demo_token(7))
print("signed token          :", signed)
print("signed, right         :", check_signed(ALICE, signed, signed))
print("signed, bob's session :", check_signed(BOB, signed, signed))
print("signed, planted cookie:", check_signed(ALICE, "planted", "planted"))
print("signed, field changed :", check_signed(ALICE, signed, signed[:-1] + "0"))
print("signed, nothing sent  :", check_signed(ALICE, signed, ""))
print("naive, planted cookie :", check_naive("planted", "planted"))
