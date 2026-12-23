# Return the tracks a device gets as text such as "sd,hd": sd for all, hd for L1 with HDCP 1.4 or newer, uhd for L1 with HDCP 2.2 or newer.
def tracks_for(level, hdcp):
    tracks = ["sd"]
    if level == "L1" and hdcp >= 1:
        tracks.append("hd")
    if level == "L1" and hdcp >= 2:
        tracks.append("uhd")
    return ",".join(tracks)
