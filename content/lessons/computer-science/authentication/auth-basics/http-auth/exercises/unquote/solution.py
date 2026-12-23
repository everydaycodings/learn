# Turn an auth-param value into its text: remove the surrounding quotes and the backslashes in front of escaped characters. A value without quotes is returned as it is.
def unquote(value):
    if len(value) < 2 or value[0] != '"' or value[-1] != '"':
        return value
    out = ""
    i = 1
    while i < len(value) - 1:
        if value[i] == "\\":
            i += 1
        out += value[i]
        i += 1
    return out
