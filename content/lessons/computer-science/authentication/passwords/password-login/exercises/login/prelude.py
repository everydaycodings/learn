# Given to you: slow_hash(password, salt, iterations) is a stand-in for PBKDF2 that is cheap enough to run here.
# CURRENT is today's cost (20 rounds here; 600,000 in real life) and DUMMY is a record nobody can match.
import hashlib

CURRENT = 20

def slow_hash(password, salt, iterations):
    h = salt + password
    for _ in range(iterations):
        h = hashlib.sha256(h.encode()).hexdigest()
    return h

DUMMY = "$toy$i=20$00$" + slow_hash("nobody types this", "00", 20)
