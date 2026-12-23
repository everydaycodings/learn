# Return the wanted tracks the device may have: the "hd" track only for level "L1".
def allowed_keys(level, wanted):
    return [t for t in wanted if t != "hd" or level == "L1"]
