# A fresh key for one file: HKDF over the main key, with the file's random salt, the label "file key v1" and 32 bytes out.
# Given to you: hkdf(secret, salt, info, length) and utf8(text).
def file_key(main_key, file_salt):
    return hkdf(main_key, file_salt, utf8("file key v1"), 32)
