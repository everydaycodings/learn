# List the session ids to end. change_password, change_email, remove_factor: all but the current one. reset_password, lock, delete_account: all. Anything else: none.
def revoke_which(event, ids, current):
    if event in ["reset_password", "lock", "delete_account"]:
        return ids
    return []  # not finished: three events keep the current session and end the rest
