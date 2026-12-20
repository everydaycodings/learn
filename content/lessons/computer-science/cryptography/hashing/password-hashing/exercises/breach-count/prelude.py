# Given to you: sha1_hex(text) returns the SHA-1 of the text as 40 capital letters and digits.
# The responses in the tests are made-up samples in the format of the Pwned Passwords range service: lines of SUFFIX:COUNT.
import hashlib

def sha1_hex(s):
    return hashlib.sha1(s.encode()).hexdigest().upper()
