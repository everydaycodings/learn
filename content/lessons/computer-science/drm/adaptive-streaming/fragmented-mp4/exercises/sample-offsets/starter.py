# Return where each sample starts in the file: the first at moof_start + data_offset, each next right after the one before.
def sample_offsets(moof_start, data_offset, sizes):
    starts = []
    pos = 0  # not finished: where does the first sample start?
    for size in sizes:
        starts.append(pos)
        # not finished: where does the next one start?
    return starts
