# Check a chain the way a browser does. chain[0] is the leaf, then the intermediates the server sent. store holds the roots you trust.
# Return "ok", or the first problem: "name", "dates", "signature", "ca" or "trust".
# Given: valid_on, host_matches, signed_by and may_issue from the earlier exercises.
def check_chain(chain, host, today, store):
    if not any(host_matches(n, host) for n in chain[0]["names"]):
        return "name"
    anchors = [r for r in store if r["subject"] == chain[-1]["issuer"]]
    path = chain + anchors[:1]
    for i, c in enumerate(path):
        if not valid_on(c["from"], c["to"], today):
            return "dates"
        if i + 1 == len(path):
            break
        up = path[i + 1]
        if not signed_by(c, up):
            return "signature"
        if not may_issue(up["ca"], up["pathLen"], i):
            return "ca"
    return "ok" if anchors else "trust"
