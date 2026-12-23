# Return the full address of ref, a link found inside the playlist at base. Handle complete links, links from the root (/x) and relative links with ./ and ../.
def resolve_url(base, ref):
    if "://" in ref:
        return ref
    root = base.index("/", base.index("://") + 3)
    folder = base[root:base.rindex("/") + 1]
    out = []
    for part in (ref if ref.startswith("/") else folder + ref).split("/"):
        if part == "..":
            if len(out) > 1:
                out.pop()
        elif part != ".":
            out.append(part)
    return base[:root] + "/".join(out)
