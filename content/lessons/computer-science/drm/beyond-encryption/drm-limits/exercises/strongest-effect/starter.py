# Given what each switched-on defence does against one threat, return the strongest effect, in the order "stops", "limits", "traces", "may trace", "none" ("none" for an empty list).
def strongest(cells):
    return cells[0] if cells else "none"  # not finished: which of the cells comes first in the order?
