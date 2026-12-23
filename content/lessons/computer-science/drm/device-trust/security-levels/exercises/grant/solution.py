# The server's decision after the signatures check out: refuse revoked or unknown values, else list the tracks.
def grant(model, dev_id, level, hdcp):
    if model in REVOKED_MODELS:
        return "refused: model revoked"
    if dev_id in REVOKED_DEVICES:
        return "refused: device revoked"
    if level not in ("1", "3"):
        return "refused: unknown level"
    if not 0 <= hdcp <= 3:
        return "refused: unknown HDCP value"
    tracks = ["sd"]
    if level == "1" and hdcp >= 1:
        tracks.append("hd")
    if level == "1" and hdcp >= 2:
        tracks.append("uhd")
    return f"ok: level=L{level} hdcp={HDCP_NAME[hdcp]} tracks={','.join(tracks)}"
