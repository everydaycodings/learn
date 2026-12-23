# Which address is the person at? Believe the header only if the peer is one of our proxies, and read it from the right.
def client_ip(forwarded, peer, trusted):
    if peer not in trusted:
        return peer
    hops = [h.strip() for h in forwarded.split(",") if h.strip() != ""]
    return hops[0] if hops else peer  # not finished: which end of the list did our own proxy write?
