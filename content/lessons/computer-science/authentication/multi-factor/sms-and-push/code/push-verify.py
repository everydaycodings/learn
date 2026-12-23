# Push approval, and prompt bombing against it: prompts with and without number matching, a limit on prompts, expiry, single use and a report button.
# Time and random bytes are passed in, so every run prints the same lines. Standard library only.

TTL = 60  # seconds a prompt can be answered
GAP = 30  # the attacker logs in again every 30 seconds
ALICE_GUESS = 42  # the number alice makes up when she has to type one
BYTES = [37, 150, 88, 121, 9, 64, 173, 52, 110, 29, 143, 76]  # one fixed random byte per prompt


# @step pick
def pick_number(b):
    return 10 + b % 90 if b < 180 else None  # @note 256 is not a multiple of 90, so bytes from 180 up are thrown away. Every number from 10 to 99 then has the same chance.
# @end


# @step server
def send_prompt(login, now, byte, limit):
    if login["locked"]:
        return "locked", None  # @note After alice reports a prompt, the server stops sending and asks for a password reset.
    if limit > 0 and login["sent"] >= limit:
        return "limited", None  # @note The limit counts prompts since the last success. NIST SP 800-63B-4 says a verifier should have one.
    number = pick_number(byte)
    if number is None:
        return "need-another-byte", None
    login["sent"] += 1
    return "sent", {"number": number, "sent_at": now, "status": "pending"}


def respond(login, p, action, typed, now, matching):
    if p["status"] != "pending":
        return "used"  # @note One answer per prompt.
    if now - p["sent_at"] > TTL:
        p["status"] = "denied"
        return "expired"  # @note A prompt that sat for a minute is dead.
    if action == "report":
        p["status"] = "reported"
        login["locked"] = True
        return "reported"
    if action == "deny":
        p["status"] = "denied"
        return "denied"
    if matching and typed != p["number"]:
        p["status"] = "denied"
        return "wrong-number"  # @note Without the number on the login screen, a tap proves nothing.
    p["status"] = "approved"
    login["sent"] = 0
    return "approved"
# @end


# @step demo
def show(label, value):
    print(f"{label:<26} : {value}")


def bombing(matching, limit, tap_on, relay):
    login = {"sent": 0, "locked": False}
    refused = ""
    for n in range(1, len(BYTES) + 1):
        now = (n - 1) * GAP
        res, p = send_prompt(login, now, BYTES[n - 1], limit)
        if res != "sent":
            return f"blocked at prompt {n}, alice's phone stayed quiet"
        if n != tap_on:
            continue  # @note Alice ignores every prompt but one.
        typed = (p["number"] if relay else ALICE_GUESS) if matching else None  # @note With a relay page the real number is shown to alice, so she can type it.
        r = respond(login, p, "approve", typed, now + 5, matching)
        if r == "approved":
            return f"signed in at prompt {n} after {now} s"
        refused = f"; prompt {n} {r}: alice typed {typed}, the number was {p['number']}"
    return f"not signed in after {len(BYTES)} prompts{refused}"


show("no number matching", bombing(False, 0, 7, False))
show("number matching", bombing(True, 0, 7, False))
show("limit of 3 prompts", bombing(False, 3, 7, False))
show("limit of 8 prompts", bombing(False, 8, 7, False))
show("matching, fake page", bombing(True, 0, 7, True))

login = {"sent": 0, "locked": False}
p = send_prompt(login, 0, 37, 0)[1]
show("approve after 90 s", respond(login, p, "approve", p["number"], 90, True))
q = send_prompt(login, 100, 37, 0)[1]
show("approve on time", respond(login, q, "approve", q["number"], 110, True))
show("approve the same again", respond(login, q, "approve", q["number"], 111, True))
show("byte 200", send_prompt(login, 120, 200, 0)[0])
r = send_prompt(login, 130, 150, 0)[1]
show("alice reports it", respond(login, r, "report", None, 135, True))
show("next prompt", send_prompt(login, 160, 88, 0)[0])
# @end
