# Check a chain the way a browser does. chain[0] is the leaf, then the intermediates the server sent. store holds the roots you trust.
# Return "ok", or the first problem: "name", "dates", "signature", "ca" or "trust".
# Given: valid_on, host_matches, signed_by and may_issue from the earlier exercises.
def check_chain(chain, host, today, store):
    return "ok"
