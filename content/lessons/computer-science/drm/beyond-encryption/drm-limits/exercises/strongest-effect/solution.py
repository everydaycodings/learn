# Given what each switched-on defence does against one threat, return the strongest effect, in the order "stops", "limits", "traces", "may trace", "none" ("none" for an empty list).
def strongest(cells):
    for e in ["stops", "limits", "traces", "may trace", "none"]:
        if e in cells:
            return e
    return "none"
