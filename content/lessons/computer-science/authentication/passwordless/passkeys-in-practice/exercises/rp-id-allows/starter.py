# May a page on this host use a passkey whose RP ID is rp_id? Yes when rp_id is the host itself or a parent domain of it, and rp_id is not a public suffix.
def rp_id_allows(rp_id, host):
    return host == rp_id or host.endswith(rp_id)  # not finished: does "notexample.com" belong to example.com? and what about rp_id "com"?
