# Which address is the person at? Believe the header only if the peer is one of our proxies, and read it from the right.
def client_ip(forwarded, peer, trusted):
    if peer not in trusted:
        return peer
    hops = [h.strip() for h in forwarded.split(",") if h.strip() != ""]
    for hop in reversed(hops):
        if hop not in trusted:
            return hop
    return peer
