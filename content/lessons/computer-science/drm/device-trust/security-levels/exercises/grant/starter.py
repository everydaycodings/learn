# The server's decision after the signatures check out: refuse revoked or unknown values, else list the tracks.
def grant(model, dev_id, level, hdcp):
    return "refused: model revoked"  # not finished: all four refusals, then the tracks
