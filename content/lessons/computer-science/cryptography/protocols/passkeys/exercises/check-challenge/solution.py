# Is this login's challenge good? It must be the one we issued, not used before, and not expired.
# issued and submitted are base64url text. expires and now are seconds on the server's clock. used says whether we have already accepted it.
def challenge_ok(issued, submitted, expires, now, used):
    return submitted == issued and not used and now < expires
