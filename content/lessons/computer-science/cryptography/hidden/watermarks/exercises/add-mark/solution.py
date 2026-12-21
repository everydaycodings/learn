# Add strength * pattern[i] to every grey value, and keep each result between 0 and 255.
def add_mark(pixels, pattern, strength):
    return [max(0, min(255, v + strength * pattern[i])) for i, v in enumerate(pixels)]
