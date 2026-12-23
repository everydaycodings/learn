# Read a WWW-Authenticate value into a list of [scheme, params] pairs, one for each challenge. Parameter names are lower case. split_list and unquote are given above.
def parse_challenges(header):
    out = []
    for piece in split_list(header):
        pass  # not finished: is this piece "name=value" for the last challenge, or does it start a new challenge with a scheme word?
    return out
