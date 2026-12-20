# How many times the service says this password appears: the number after your hash suffix, or 0.
# response is the text the range service sends back for the first 5 characters of your hash.
def breach_count(password, response):
    suffix = sha1_hex(password)[5:]
    for line in response.split("\n"):
        name, _, count = line.strip().partition(":")
        if name == suffix:
            return int(count)
    return 0
