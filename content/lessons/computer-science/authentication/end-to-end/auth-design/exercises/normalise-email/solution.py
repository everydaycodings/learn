# Make the key for the unique email column: compatibility-normalise, trim, lower-case. Keep "+tag" as it is.
import unicodedata


def normalise_email(email):
    return unicodedata.normalize("NFKC", email).strip().lower()
