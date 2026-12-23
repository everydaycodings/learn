# Read a WWW-Authenticate value into a list of [scheme, params] pairs, one for each challenge. Parameter names are lower case. split_list and unquote are given above.
def parse_challenges(header):
    out = []
    for piece in split_list(header):
        name, eq, value = piece.partition("=")
        name = name.strip()
        if eq and " " not in name:
            out[-1][1][name.lower()] = unquote(value.strip())
        else:
            scheme, _, first = piece.partition(" ")
            out.append([scheme, {}])
            if first:
                key, _, val = first.partition("=")
                out[-1][1][key.strip().lower()] = unquote(val.strip())
    return out
