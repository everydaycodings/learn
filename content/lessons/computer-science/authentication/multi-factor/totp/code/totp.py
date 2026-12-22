# One-time codes the way RFC 4226 and RFC 6238 describe them, with alice's secret. Standard library only.
import hashlib
import hmac
import struct

ALICE = "HKOF44NQJWBPNQPHUCNV2PZENCWOAE2X"  # the secret shown to alice as text, base32
NOW = 1700000000  # a moment in unix seconds: 20 seconds into step 56666666


# @step base32
def base32_decode(text):
    alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
    clean = text.upper().replace(" ", "").replace("-", "").rstrip("=")
    bits = "".join(format(alphabet.index(c), "05b") for c in clean)  # @note Each letter is five bits: its place in the alphabet.
    return bytes(int(bits[i:i + 8], 2) for i in range(0, len(bits) - 7, 8))  # @note Cut into groups of 8 bits. Spare bits at the end are padding and are dropped.
# @end


# @step hotp
def hotp(key, counter, digits=6):
    msg = struct.pack(">Q", counter)  # @note The counter as 8 bytes, biggest byte first (big-endian).
    digest = hmac.new(key, msg, hashlib.sha1).digest()  # @note HMAC-SHA-1: 20 bytes that only someone with the key can make.
    offset = digest[19] & 0x0F  # @note The last 4 bits of the last byte pick where to read.
    number = struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF  # @note Four bytes from there, with the top bit cleared.
    return str(number % 10 ** digits).zfill(digits)  # @note Keep the last digits and pad with zeros, so 026920 stays six characters.
# @end


# @step totp
def time_step(unix, period=30):
    return unix // period  # @note TOTP is HOTP whose counter is the number of whole 30-second steps since 1970.


def totp(key, unix, digits=6):
    return hotp(key, time_step(unix), digits)
# @end


# @step verify
def verify(key, code, now, last_step, window=1):
    here = time_step(now)
    replay = None
    for step in range(here - window, here + window + 1):  # @note Look one step back and one forward, for clocks that disagree a little.
        if not hmac.compare_digest(hotp(key, step), code):  # @note A comparison that takes the same time wherever the texts differ.
            continue
        if step > last_step:
            return "accepted", step
        replay = step  # @note The code is right but its step was already used, or is older than one that was. Refuse it.
    return ("replay", replay) if replay is not None else ("wrong", None)
# @end


# @step demo
def uri(secret, issuer, account):
    return f"otpauth://totp/{issuer}:{account}?secret={secret}&issuer={issuer}&algorithm=SHA1&digits=6&period=30"  # @note What the QR code carries. The app reads the secret from it.

rfc = b"12345678901234567890"
def show(label, value):
    print(f"{label:<22} : {value}")

show("rfc4226 counter 0", hotp(rfc, 0))
show("rfc4226 counter 9", hotp(rfc, 9))
show("rfc6238 t=59, 8 digits", totp(rfc, 59, 8))
key = base32_decode(ALICE)
show("alice secret", ALICE)
show("alice uri", uri(ALICE, "example.com", "alice@example.com"))
show("alice step", time_step(NOW))
show("alice code", totp(key, NOW))
last = -1
for label, code, at in [
    ("submit code", totp(key, NOW), NOW),
    ("submit it again", totp(key, NOW), NOW),
    ("step before (slow)", totp(key, NOW - 30), NOW),
    ("next code, 30 s later", totp(key, NOW + 30), NOW + 30),
    ("code from 120 s ago", totp(key, NOW - 90), NOW + 30),
]:
    result, step = verify(key, code, at, last)
    if result == "accepted":
        last = step  # @note Only an accepted code moves lastStep forward.
    show(label, result if step is None else f"{result} step {step}")
# @end
