# True when the assertion names us: there is at least one audience restriction, and every restriction lists our entity ID.
def audience_ok(restrictions, ours):
    return len(restrictions) > 0 and all(ours in r for r in restrictions)
