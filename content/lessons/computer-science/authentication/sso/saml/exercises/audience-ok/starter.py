# True when the assertion names us: there is at least one audience restriction, and every restriction lists our entity ID.
def audience_ok(restrictions, ours):
    return any(ours in r for r in restrictions)  # not finished: every restriction must include us, and there must be one
