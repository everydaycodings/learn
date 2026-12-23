# Return true while the license is still running. The end day itself is the last day it plays.
def can_play(end_day, today):
    return today <= end_day
