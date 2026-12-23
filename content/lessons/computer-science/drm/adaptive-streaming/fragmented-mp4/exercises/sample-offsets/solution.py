# Return where each sample starts in the file: the first at moof_start + data_offset, each next right after the one before.
def sample_offsets(moof_start, data_offset, sizes):
    starts = []
    pos = moof_start + data_offset
    for size in sizes:
        starts.append(pos)
        pos += size
    return starts
