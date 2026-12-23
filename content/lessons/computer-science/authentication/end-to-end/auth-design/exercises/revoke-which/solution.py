# List the session ids to end. change_password, change_email, remove_factor: all but the current one. reset_password, lock, delete_account: all. Anything else: none.
def revoke_which(event, ids, current):
    if event in ["reset_password", "lock", "delete_account"]:
        return ids
    if event in ["change_password", "change_email", "remove_factor"]:
        return [i for i in ids if i != current]
    return []
