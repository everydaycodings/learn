# Credential stuffing: list, in order, the addresses whose failed sign-ins hit at least `limit` different accounts.
def stuffing_ips(failures, limit):
    accounts = {}
    for ip, account in failures:
        accounts.setdefault(ip, set()).add(account)
    return sorted(ip for ip, a in accounts.items() if len(a) >= limit)
