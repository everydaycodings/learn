# May a page on this host use a passkey whose RP ID is rp_id? Yes when rp_id is the host itself or a parent domain of it, and rp_id is not a public suffix.
def rp_id_allows(rp_id, host):
    if not rp_id or rp_id in SUFFIXES:
        return False
    return host == rp_id or host.endswith("." + rp_id)
