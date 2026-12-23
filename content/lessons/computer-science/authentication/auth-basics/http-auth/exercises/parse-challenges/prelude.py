# Given to you: split_list(header) cuts a header at the commas that are outside quotes and trims each piece. unquote(value) removes quotes and escapes.
def split_list(header):
    out, cur, in_q, i = [], "", False, 0
    while i < len(header):
        c = header[i]
        if in_q:
            cur += c
            if c == "\\" and i + 1 < len(header):
                i += 1
                cur += header[i]
            elif c == '"':
                in_q = False
        elif c == '"':
            in_q, cur = True, cur + c
        elif c == ",":
            out.append(cur)
            cur = ""
        else:
            cur += c
        i += 1
    out.append(cur)
    return [p.strip() for p in out if p.strip()]

def unquote(value):
    if len(value) < 2 or value[0] != '"' or value[-1] != '"':
        return value
    out, i = "", 1
    while i < len(value) - 1:
        if value[i] == "\\":
            i += 1
        out += value[i]
        i += 1
    return out
