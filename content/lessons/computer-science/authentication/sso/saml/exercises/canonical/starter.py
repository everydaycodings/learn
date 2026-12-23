# The text a signature covers: line start and every line indented further, minus the Signature line, with the start line's indent removed from each.
def canonical(lines, start):
    base = len(lines[start]) - len(lines[start].lstrip(" "))
    out = []
    for j in range(start, len(lines)):
        indent = len(lines[j]) - len(lines[j].lstrip(" "))
        if j > start and indent <= base:
            break
        out.append(lines[j][base:])  # not finished: the Signature line must not be signed
    return "\n".join(out)
