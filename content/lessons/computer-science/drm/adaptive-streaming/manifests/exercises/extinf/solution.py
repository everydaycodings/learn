# Return the length in seconds of one segment, from a line such as #EXTINF:6.000,
def extinf_seconds(line):
    return float(line[8:].split(",")[0])
