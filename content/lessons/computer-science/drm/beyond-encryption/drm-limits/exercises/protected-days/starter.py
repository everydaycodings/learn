# Count the days of a title's sales window (release day to release + window) that passed before the first public break on day `broken`.
def protected_days(release, broken, window):
    return broken - release  # not finished: what if the break comes after the window, or before the release?
