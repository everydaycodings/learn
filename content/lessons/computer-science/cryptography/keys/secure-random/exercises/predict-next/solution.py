# You saw the toy generator give `last`. Return the next `count` numbers it will give: [next, then the one after, ...].
def predict_next(last, count):
    out = []
    x = last
    for _ in range(count):
        x = (21 * x + 7) % 100
        out.append(x)
    return out
