# Name every unsafe setting, in this order: secret, mode, url, origins. An empty list means the server may start.
def check_config(env):
    found = []
    if len(env["secret"]) < 32:
        found.append("secret")
    if env["nodeEnv"] != "production":
        found.append("mode")
    if not env["baseUrl"].startswith("https://"):
        found.append("url")
    # not finished: a trusted origin must be an exact https address, so what makes one unsafe?
    return found
