# Pull the token out of an Authorization header, or return "" when there is none. The scheme name is not case sensitive.
import re

def bearer_token(header):
    m = re.fullmatch(r"Bearer +([A-Za-z0-9\-._~+/]+=*)", header, re.IGNORECASE)
    return m.group(1) if m else ""
