# Credential stuffing: list, in order, the addresses whose failed sign-ins hit at least `limit` different accounts.
def stuffing_ips(failures, limit):
    tries = {}
    for ip, account in failures:
        tries[ip] = tries.get(ip, 0) + 1  # not finished: count accounts, not tries
    return sorted(ip for ip, n in tries.items() if n >= limit)
