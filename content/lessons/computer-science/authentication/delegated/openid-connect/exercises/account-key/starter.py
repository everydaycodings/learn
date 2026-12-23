# Return the key a relying party stores an account under: the issuer and the sub of the token, joined with a bar. Never the email.
def account_key(claims):
    return claims["sub"]  # not finished: a sub is only unique inside one issuer. What else must the key hold?
