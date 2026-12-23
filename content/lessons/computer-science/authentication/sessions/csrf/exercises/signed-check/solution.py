# A token is "random.tag". Accept a request only when the cookie and the submitted field are the same text AND the tag is the one the server computed.
def signed_check(cookie, submitted, expected_tag):
    if cookie == "" or not same_text(cookie, submitted):
        return False
    pieces = submitted.split(".")
    return len(pieces) == 2 and same_text(pieces[1], expected_tag)
