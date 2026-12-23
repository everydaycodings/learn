import hashlib

# The sample replies: made up for this lesson, except the hashes of the passwords. No network is used.
REPLIES = {
    "D8EEF": ["147C2AB7E84CAE79E55F640EBF03967CAEF:267", "14D78FED1F8A4DF7EF51ABBB23FBE05F71D:157", "6A1CF7FC98B6A3ACD88752500E445782DEE:101", "DAAFBF599660D547AAF18A1E63878F3F310:153", "FFED2FDCB289F5C47C23897FC4F3A2DAA88:305"],
    "ABF7A": ["197791584EB54F129780E14BF11DC8FA498:190", "217671F6659229FB758736BB5BBD5B1CBB9:353", "AD6438836DBE526AA231ABDE2D0EEF74D42:4200", "BC73F31CD3A6872C4E515E3C89182E17579:219", "F5D2A055E67779D759EB56610B5BE612E69:289"],
    "E7D32": ["062C6801B10BE28214812E8C6711D613C91:331", "206A4F29115ADAB6F9F26A934A9AD67DF85:267", "71C78C6F2795062AF5427EC61B2E0C53C75:310", "B5D5E17AE90FDC2D206259F87278A918251:249", "C262D183CCA230C4D2EA05F34D21923A792:133"],
}
LOCAL = ["password", "123456", "qwerty", "letmein", "iloveyou", "admin", "welcome"]
MIN_LEN, MAX_LEN = 15, 128

def service_up(prefix):
    return "\r\n".join(REPLIES.get(prefix, []))

def service_down(prefix):
    return None  # a timeout, a 503, a dropped connection

def sha1_hex(password):
    return hashlib.sha1(password.encode("utf-8")).hexdigest().upper()

def count_in(body, suffix):
    for line in body.splitlines():
        s, _, c = line.strip().partition(":")
        if s.upper() == suffix and c.isdigit():
            return int(c)
    return 0

def usable(body):
    return body is not None and any(len(l.split(":")[0].strip()) == 35 for l in body.splitlines())

# @step normalise
def local_keys(password):
    low = password.lower()  # @note Real code normalises to Unicode NFC first. The listing uses ASCII, so only the case is folded.
    stripped = low
    while stripped and not ("a" <= stripped[-1] <= "z"):
        stripped = stripped[:-1]  # @note Password123! meets "password": the digits and symbols at the end are dropped for this list only.
    return [low, stripped]
# @end

# @step local
def local_hit(password, context):
    for key in local_keys(password):
        if key and (key in LOCAL or key in context):
            return "local list: " + key
    return ""
# @end

# @step remote
def breach_count(password, fetch):
    h = sha1_hex(password)
    body = fetch(h[:5])
    if not usable(body):
        return None  # @note A timeout, an error, or a 200 with nothing in it is "unknown", never "not breached".
    return count_in(body, h[5:])
# @end

# @step decide
def decide(event, count, privileged=False):
    if count is None:
        if event == "login":
            return "sign in"
        return "refuse for now: check unavailable" if privileged else "accept, check again later"
    if count > 0:
        return "refuse: choose another" if event == "signup" else "sign in, then ask for a new password"
    return "accept" if event == "signup" else "sign in"

def screen(password, context, fetch, privileged=False):
    n = len(password)
    if n < MIN_LEN or n > MAX_LEN:
        return "refuse", "too short: %d of at least %d" % (n, MIN_LEN) if n < MIN_LEN else "too long: %d of at most %d" % (n, MAX_LEN)
    hit = local_hit(password, context)
    if hit:
        return "refuse", hit
    count = breach_count(password, fetch)
    why = "range check unavailable" if count is None else ("seen %d times in breaches" % count if count > 0 else "not in the reply")
    return decide("signup", count, privileged), why
# @end

CTX = ["alice", "example", "alice@example"]
def show(label, password, fetch, privileged=False):
    verdict, why = screen(password, CTX, fetch, privileged)
    print(f"  {label:<30}{verdict} ({why})")

print("sign-up, service up")
show("violet-teapot-marsh-47", "violet-teapot-marsh-47", service_up)
show("correct horse battery staple", "correct horse battery staple", service_up)
show("Password1234567", "Password1234567", service_up)
show("Alice20242024202", "Alice20242024202", service_up)
show("short", "short", service_up)
print("sign-up, service down")
show("violet-teapot-marsh-47", "violet-teapot-marsh-47", service_down)
show("same, admin account", "violet-teapot-marsh-47", service_down, True)
show("Password1234567", "Password1234567", service_down)
print("login, password checked again")
for label, count in [("sunshine1234567, seen", breach_count("sunshine1234567", service_up)), ("violet-teapot-marsh-47", breach_count("violet-teapot-marsh-47", service_up)), ("service down", None)]:
    print(f"  {label:<30}{decide('login', count)}")
print("empty 200 reply counted as: " + ("unknown" if breach_count("violet-teapot-marsh-47", lambda p: "") is None else "clean"))
print("bucket at 800,000,000 passwords: %.1f hashes share a 5-character prefix" % (800000000 / 16 ** 5))
