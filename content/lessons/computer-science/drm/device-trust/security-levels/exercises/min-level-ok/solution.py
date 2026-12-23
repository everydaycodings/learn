# A PlayReady client binds a license only if its security level is at least the license's MinimumSecurityLevel.
def min_level_ok(client_level, minimum):
    return client_level >= minimum
