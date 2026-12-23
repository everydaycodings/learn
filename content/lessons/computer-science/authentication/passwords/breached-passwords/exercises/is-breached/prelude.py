# Given to you: find_count(body, suffix) returns how many times the upper-case suffix is in the reply, or 0.
def find_count(body, suffix):
    for line in body.split("\n"):
        s, count = line.strip().split(":")
        if s.upper() == suffix:
            return int(count)
    return 0
