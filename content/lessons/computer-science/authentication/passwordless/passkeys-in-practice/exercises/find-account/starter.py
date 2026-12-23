# A sign-in answer names a credential id and a user handle. Return the name of the account they point to, or "" when they do not agree.
# accounts looks like {"alice": {"handle": "aa", "creds": ["01", "02"]}, "bob": {"handle": "bb", "creds": ["03"]}}
def find_account(accounts, cred_id, handle):
    for name, acc in accounts.items():
        if cred_id in acc["creds"]:
            return name  # not finished: the user handle in the answer must also belong to this account
    return ""
