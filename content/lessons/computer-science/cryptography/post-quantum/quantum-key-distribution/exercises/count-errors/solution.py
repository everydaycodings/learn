# Count the positions where Alice's kept bits and Bob's kept bits differ.
def count_errors(alice, bob):
    errors = 0
    for i in range(len(alice)):
        if alice[i] != bob[i]:
            errors += 1
    return errors
