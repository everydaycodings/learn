# Is the code dead? A code expires at the second `expires`, not one second after.
def is_expired(now, expires):
    return now >= expires
