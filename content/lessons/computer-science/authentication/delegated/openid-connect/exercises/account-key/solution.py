# Return the key a relying party stores an account under: the issuer and the sub of the token, joined with a bar. Never the email.
def account_key(claims):
    return claims["iss"] + "|" + claims["sub"]
