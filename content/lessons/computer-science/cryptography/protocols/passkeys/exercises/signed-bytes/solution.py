# The bytes the device signs: the authenticator data, then the SHA-256 hash of the client data JSON.
# Given to you: sha256(bytes) and utf8(text), which turns text into a list of bytes.
def signed_bytes(auth_data, client_data_json):
    return auth_data + sha256(utf8(client_data_json))
