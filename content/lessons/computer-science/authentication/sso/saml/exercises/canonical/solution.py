# The text a signature covers: line start and every line indented further, minus the Signature line, with the start line's indent removed from each.
def canonical(lines, start):
    base = len(lines[start]) - len(lines[start].lstrip(" "))
    out = []
    for j in range(start, len(lines)):
        indent = len(lines[j]) - len(lines[j].lstrip(" "))
        if j > start and indent <= base:
            break
        if j > start and lines[j].lstrip(" ").startswith("Signature "):
            continue
        out.append(lines[j][base:])
    return "\n".join(out)
