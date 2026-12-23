# Make the key for the unique email column: compatibility-normalise, trim, lower-case. Keep "+tag" as it is.
import unicodedata


def normalise_email(email):
    return email.lower()  # not finished: what else can make two spellings of one mailbox differ? (spaces, full-width letters)
