# A toy license decision service: check a signed entitlement token, look up the rental, count streams, and print the policy
# a license would carry. Wrapping the key for the device is the DRM vendor's job and is not here. A toy of our own.
import hashlib
import hmac

SECRET = b"lighthouse-demo-secret"  # shared by the service's backend and its license server
KEY_SD = "7c745cac571cf7d74128e25c83c9a84e"  # Lighthouse, audio and standard definition
KEY_HD = "5b1d8e47a0c3f6928d4e1b7a6c0f3592"  # Lighthouse, high definition
KEY_HARBOUR = "c3a1f07e92b64d58a0e7314b9d26c8f5"  # another film
FILM = {KEY_SD: "lighthouse", KEY_HD: "lighthouse", KEY_HARBOUR: "harbour"}
TRACK = {KEY_SD: "audio+sd", KEY_HD: "hd", KEY_HARBOUR: "audio+sd"}
LEVEL = {  # L1: keys and decoding in hardware. L3: software only.
    "alice-phone": "L1", "alice-tv": "L1", "alice-tablet": "L1", "alice-laptop": "L3", "alice-pc": "L3", "bob-tv": "L1",
    "dan-tablet": "L1", "carol-phone": "L1", "erin-phone": "L1", "mallory-pc": "L3",
}
T0 = 1798000000  # 23 December 2026, 04:26:40 UTC
START_WINDOW = 30 * 86400  # 30 days to press play
PLAY_WINDOW = 48 * 3600  # 48 hours once started
LICENSE_TTL = 6 * 3600  # a streaming license lasts at most 6 hours, then the player renews
STREAM_LIMIT = 4
SESSION_TIMEOUT = 120  # seconds without a heartbeat before a stream stops counting


# @step token
def mac(payload):
    return hmac.new(SECRET, payload.encode(), hashlib.sha256).hexdigest()  # @note HMAC-SHA-256 over the text of the claims. Only the backend and the license server know the secret.


def mint(user, kid, device, exp, jti):
    p = "|".join([user, kid, device, str(exp), jti])  # @note The claims: who, which film (by its key ID), which device, when it stops, and a unique token ID.
    return p + "." + mac(p)


def verify(token, now):
    dot = token.rfind(".")
    f = token[:dot].split("|")
    if dot < 0 or len(f) != 5 or not (f[3].isascii() and f[3].isdigit()):
        return None, "bad token"
    if not hmac.compare_digest(mac(token[:dot]).encode(), token[dot + 1:].encode()):  # @note Constant-time comparison: it takes the same time wherever the first difference is.
        return None, "bad signature"
    if now >= int(f[3]):  # @note The token is valid for the seconds before exp. At exp it is already over.
        return None, "token expired"
    return f, ""
# @end


rentals = {  # user|film -> [rented at, first play]
    "alice|lighthouse": [T0 - 2 * 86400, None],
    "carol|lighthouse": [T0 - START_WINDOW, None],
    "erin|lighthouse": [T0 - START_WINDOW + 1, None],
    "dan|lighthouse": [T0 - 10 * 86400, None],
}
sessions = {}  # user|device -> last heartbeat
revoked = set()  # token IDs of users who logged out


# @step rental
def rental_open(r, now):
    if r[1] is None:
        return now < r[0] + START_WINDOW  # @note Not started yet: 30 days from renting. At the 30-day second it is over.
    return now < r[1] + PLAY_WINDOW  # @note Started: 48 hours from the first play. The clock does not stop when the film is paused.
# @end


# @step streams
def streams_in_use(user, device, now):
    return sum(1 for k, last in sessions.items() if k.startswith(user + "|") and k != user + "|" + device and now - last < SESSION_TIMEOUT)  # @note Only streams with a recent heartbeat count, and the asking device never counts against itself, so a renewal is not a new stream.
# @end


# @step decide
def decide(token, device, wanted, now, offline=False):
    f, why = verify(token, now)
    if f is None:
        return "refused: " + why
    user, kid, _, _, jti = f
    if jti in revoked:
        return "refused: token revoked"  # @note A blacklist of logged-out token IDs. Short expiry does most of the work; this covers the minutes left.
    if f[2] != device:
        return "refused: token is for another device"  # @note The token names a device, so a stolen token does not work on another one.
    film = FILM.get(kid)
    if film is None or not wanted or any(FILM.get(k) != film for k in wanted):
        return "refused: token is for another film"
    level = LEVEL.get(device)
    if level is None:
        return "refused: unknown device"
    r = rentals.get(user + "|" + film)
    if r is None:
        return "refused: not entitled"  # @note Entitlement comes from the service's own records, not from the token alone.
    if not rental_open(r, now):
        return "refused: rental window over"
    if not offline and streams_in_use(user, device, now) >= STREAM_LIMIT:
        return "refused: too many streams"
    keys = [k for k in wanted if k != KEY_HD or level == "L1"]  # @note High definition only for hardware-backed devices. A software device still gets the other key.
    # @end
    # @step policy
    left = (now if r[1] is None else r[1]) + PLAY_WINDOW - now  # @note Seconds of rental left. If the film has not started, a streaming license starts the 48 hours now.
    if offline and r[1] is None:
        license_s = r[0] + START_WINDOW - now  # @note A download must outlast the trip, a stream renews every few hours. The last license is cut to the seconds left.
    else:
        license_s = left if offline else min(LICENSE_TTL, left)
    playback = PLAY_WINDOW if offline and r[1] is None else license_s  # @note An offline license that has not started gives the player 48 hours from its first play, counted on the device.
    if not offline:
        sessions[user + "|" + device] = now  # @note Only a successful streaming request records a stream and starts the rental clock.
        if r[1] is None:
            r[1] = now
    return "ok: license=%d playback=%d persistent=%s keys=%s" % (license_s, playback, "yes" if offline else "no", ",".join(TRACK[k] for k in keys))
# @end


def show(label, text):
    print(label.ljust(36) + ": " + text)


BOTH = [KEY_SD, KEY_HD]


def ask(label, token, device, now, wanted=BOTH, offline=False):
    show(label, decide(token, device, wanted, now, offline))


def t(user, device, now, jti, kid=KEY_SD):
    return mint(user, kid, device, now + 300, jti)


show("hmac test (RFC 4231 case 2)", hmac.new(b"Jefe", b"what do ya want for nothing?", hashlib.sha256).hexdigest())
ask("alice, phone, first play", t("alice", "alice-phone", T0, "a1"), "alice-phone", T0)
ask("alice, laptop (software only)", t("alice", "alice-laptop", T0 + 10, "a2"), "alice-laptop", T0 + 10)
ask("alice, tv", t("alice", "alice-tv", T0 + 20, "a3"), "alice-tv", T0 + 20)
ask("alice, tablet", t("alice", "alice-tablet", T0 + 30, "a4"), "alice-tablet", T0 + 30)
ask("alice, pc: the fifth stream", t("alice", "alice-pc", T0 + 40, "a5"), "alice-pc", T0 + 40)
ask("fifth stream, phone 119 s old", t("alice", "alice-pc", T0 + 119, "a6"), "alice-pc", T0 + 119)
ask("fifth stream, phone 120 s old", t("alice", "alice-pc", T0 + 120, "a7"), "alice-pc", T0 + 120)
ask("alice, laptop renews", t("alice", "alice-laptop", T0 + 125, "a8"), "alice-laptop", T0 + 125)
ask("alice, tv, offline copy", t("alice", "alice-tv", T0 + 130, "a9"), "alice-tv", T0 + 130, BOTH, True)
ask("dan, tablet, offline, not started", t("dan", "dan-tablet", T0, "d1"), "dan-tablet", T0, BOTH, True)
ask("carol, rented exactly 30 days ago", t("carol", "carol-phone", T0, "c1"), "carol-phone", T0)
ask("erin, rented 30 days less 1 s", t("erin", "erin-phone", T0, "e1"), "erin-phone", T0)
ask("tablet, token ends next second", mint("alice", KEY_SD, "alice-tablet", T0 + 400, "a10"), "alice-tablet", T0 + 399)
ask("tablet, token ends this second", mint("alice", KEY_SD, "alice-tablet", T0 + 400, "a11"), "alice-tablet", T0 + 400)
ask("token for Harbour, Lighthouse keys", t("alice", "alice-phone", T0 + 410, "a12", KEY_HARBOUR), "alice-phone", T0 + 410)
good = t("alice", "alice-phone", T0 + 420, "a13")
ask("token edited to say mallory", good.replace("alice|", "mallory|", 1), "alice-phone", T0 + 420)
ask("alice's phone token on her pc", good, "alice-pc", T0 + 420)
out1 = t("alice", "alice-phone", T0 + 430, "x9")
ask("phone, before logging out", out1, "alice-phone", T0 + 430)
revoked.add("x9")  # alice logs out
ask("same token, after logging out", out1, "alice-phone", T0 + 431)
ask("signed token, user has no rental", t("mallory", "mallory-pc", T0 + 440, "m1"), "mallory-pc", T0 + 440)
ask("signed token, unknown device", t("alice", "alice-fridge", T0 + 450, "a14"), "alice-fridge", T0 + 450)
ask("phone, 1 s before the 48 h mark", t("alice", "alice-phone", T0 + PLAY_WINDOW - 1, "a15"), "alice-phone", T0 + PLAY_WINDOW - 1)
ask("phone, at the 48 h mark", t("alice", "alice-phone", T0 + PLAY_WINDOW, "a16"), "alice-phone", T0 + PLAY_WINDOW)
