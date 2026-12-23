# Given to you: guid_swap, from the first exercise.
def guid_swap(kid):
    b = [kid[i:i + 2] for i in range(0, 32, 2)]
    return "".join(b[3::-1] + b[5:3:-1] + b[7:5:-1] + b[8:])
