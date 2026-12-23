# Given to you: parts("https://blog.example.com:8443") is ["https", "blog.example.com", ":8443"] (the port is "" when there is none).
# registrable("blog.example.com") is "example.com": the one name that can be registered, found with a small list of public suffixes.
import re

SUFFIXES = ["com", "org", "net", "example", "co.uk", "github.io"]

def parts(origin):
    m = re.fullmatch(r"(https?)://([a-z0-9.-]+)(:\d+)?", origin)
    return [m.group(1), m.group(2), m.group(3) or ""]

def registrable(host):
    labels = host.split(".")
    n = 1
    for s in SUFFIXES:
        if host == s or host.endswith("." + s):
            n = max(n, len(s.split(".")))
    return ".".join(labels[max(0, len(labels) - n - 1):])
