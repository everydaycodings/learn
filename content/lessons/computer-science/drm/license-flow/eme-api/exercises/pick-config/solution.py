# Return the index of the first candidate configuration that the key system can satisfy, or -1. A candidate needs a supported initDataType (if it lists any), at least one capability in total, and a supported content type in each non-empty capability list.
def pick_config(configs):
    for i, c in enumerate(configs):
        init = c.get("initDataTypes", [])
        audio = c.get("audioCapabilities", [])
        video = c.get("videoCapabilities", [])
        if init and not any(t in INIT_TYPES for t in init):
            continue
        if not audio and not video:
            continue
        if audio and not any(a["contentType"] in CONTENT_TYPES for a in audio):
            continue
        if video and not any(v["contentType"] in CONTENT_TYPES for v in video):
            continue
        return i
    return -1
