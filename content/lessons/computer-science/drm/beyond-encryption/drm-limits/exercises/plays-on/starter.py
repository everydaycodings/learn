# Say whether a purchase plays on `day`: before `shutdown` the server answers, after it only a license that has not reached its end day `end` (-1 means no end) still works.
def plays_on(day, shutdown, end):
    if day < shutdown:
        return True
    return False  # not finished: after the server closes, what decides it?
