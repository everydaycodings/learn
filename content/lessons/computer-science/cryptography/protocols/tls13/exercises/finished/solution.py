# The verify_data of a Finished message: HMAC, keyed with a finished key made from the traffic secret, over the transcript hash. Given to you: hmac_sha256 and expand_label.
def finished_verify(traffic_secret, transcript_hash):
    finished_key = expand_label(traffic_secret, "finished", [], 32)
    return hmac_sha256(finished_key, transcript_hash)
