# Challenge-response login with HMAC-SHA-256: alice proves she knows a secret without sending it, and a copy of her answer is refused.
import hashlib
import hmac

SITE = "example.com"
SECRET = b"lantern-5e7b"  # shared by alice and the server; in real life it comes from a secrets store

# @step respond
def respond(secret, user, nonce):
    text = f"{SITE}|{user}|{nonce}".encode()  # @note The answer covers the site, the user and the nonce, so it cannot be reused for another site, user or login.
    return hmac.new(secret, text, hashlib.sha256).hexdigest()  # @note A keyed fingerprint of that text. Only someone with the secret can make it, and the secret itself is never sent.
# @end

issued = ["n-7f3a9c", "n-2d81e4"]  # nonces the server handed out
used = []

# @step verify
def verify(user, nonce, response):
    if nonce not in issued:
        return "unknown challenge"  # @note A nonce the server never issued: nothing to check against.
    if nonce in used:
        return "already used"  # @note Each challenge works once. A copied answer arrives with a nonce that is already spent.
    used.append(nonce)  # @note Spend it before comparing, so a wrong answer also uses up the challenge.
    expected = respond(SECRET, user, nonce)  # @note The server makes the answer itself from the secret it holds.
    if not hmac.compare_digest(expected.encode(), response.encode()):  # @note A comparison that takes the same time wherever the two differ, so timing leaks nothing.
        return "bad response"
    return "accepted"
# @end

# @step demo
print("challenge text     :", f"{SITE}|alice|n-7f3a9c")
answer = respond(SECRET, "alice", "n-7f3a9c")
print("response           :", answer)
print("first login        :", verify("alice", "n-7f3a9c", answer))
print("same answer again  :", verify("alice", "n-7f3a9c", answer))  # @note An attacker who copied the answer from the network gets refused.
print("answer 1 on nonce 2:", verify("alice", "n-2d81e4", answer))  # @note The answer fits only the nonce it was made for.
print("never issued       :", verify("alice", "n-c05b17", respond(SECRET, "alice", "n-c05b17")))
# @end
