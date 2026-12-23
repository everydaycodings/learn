# Impossible travel: two sign-ins `km` kilometres apart and `minutes` minutes apart. True when it is over 500 km and faster than 900 km/h.
def impossible(km, minutes):
    hours = max(minutes, 1) / 60
    return km > 500 and km / hours > 900
