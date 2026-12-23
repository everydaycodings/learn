# A sample is sample_size bytes. Return "ok" when its subsamples (clear + protected, each) add up to exactly that, otherwise
# "subsamples cover N bytes, sample is M bytes" with N the total of the subsamples and M the sample size.
def check_subsamples(sample_size, subsamples):
    return "ok"  # not finished: add up the clear and protected sizes of every subsample, then compare with sample_size
