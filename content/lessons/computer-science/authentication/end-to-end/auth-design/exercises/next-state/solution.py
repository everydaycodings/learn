# Say which state an account ends in after an event, or "refused". States: unverified, active, locked, deleted.
def next_state(state, event):
    if event == "verify_email":
        return "active" if state == "unverified" else "refused"
    if event == "lock":
        return "locked" if state == "active" else "refused"
    if event == "unlock":
        return "active" if state == "locked" else "refused"
    if event == "delete_account":
        return "refused" if state == "deleted" else "deleted"
    same = ["change_password", "reset_password", "change_email", "add_factor", "remove_factor", "link_provider", "unlink_provider"]
    return state if event in same and state == "active" else "refused"
