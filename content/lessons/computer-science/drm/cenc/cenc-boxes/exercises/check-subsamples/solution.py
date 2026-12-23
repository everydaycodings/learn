# A sample is sample_size bytes. Return "ok" when its subsamples (clear + protected, each) add up to exactly that, otherwise
# "subsamples cover N bytes, sample is M bytes" with N the total of the subsamples and M the sample size.
def check_subsamples(sample_size, subsamples):
    total = sum(clear + prot for clear, prot in subsamples)
    return "ok" if total == sample_size else f"subsamples cover {total} bytes, sample is {sample_size} bytes"
