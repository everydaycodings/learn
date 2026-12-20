# k times the point p, using about two additions per bit of k. add(p, q) is given; None is infinity.
def multiply(k, p):
    result = None
    for bit in bin(k)[2:]:
        result = add(result, result)
        if bit == "1":
            result = add(result, p)
    return result
