# Return the index of the first candidate configuration that the key system can satisfy, or -1. A candidate needs a supported initDataType (if it lists any), at least one capability in total, and a supported content type in each non-empty capability list.
def pick_config(configs):
    return -1  # not finished: test each candidate in order, and return the first index that passes all the rules
