# The verify_data of a Finished message: HMAC, keyed with a finished key made from the traffic secret, over the transcript hash. Given to you: hmac_sha256 and expand_label.
def finished_verify(traffic_secret, transcript_hash):
    # not finished: which key signs the hash?
    return hmac_sha256(traffic_secret, transcript_hash)
