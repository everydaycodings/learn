# How many times the suffix appears in the reply body (lines separated by line breaks), or 0 when it is not there.
def find_count(body, suffix):
    for line in body.split("\n"):
        if ":" not in line:
            continue  # an empty reply has one blank line
        s, count = parse_line(line)
        if s == suffix.upper():
            return count
    return 0
