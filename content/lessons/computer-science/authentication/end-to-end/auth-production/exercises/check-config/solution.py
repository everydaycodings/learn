# Name every unsafe setting, in this order: secret, mode, url, origins. An empty list means the server may start.
def check_config(env):
    found = []
    if len(env["secret"]) < 32:
        found.append("secret")
    if env["nodeEnv"] != "production":
        found.append("mode")
    if not env["baseUrl"].startswith("https://"):
        found.append("url")
    if any("*" in o or not o.startswith("https://") for o in env["origins"]):
        found.append("origins")
    return found
