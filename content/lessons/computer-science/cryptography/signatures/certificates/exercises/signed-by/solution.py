# Was `cert` issued by `issuer`? Given: tbs(cert) is the certificate's text, and verify_signature(key, text, R, s) checks a signature.
# A certificate is a dict with subject, issuer, key, R and s (the signature is the pair R and s).
def signed_by(cert, issuer):
    return cert["issuer"] == issuer["subject"] and verify_signature(issuer["key"], tbs(cert), cert["R"], cert["s"])
