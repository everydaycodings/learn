# A token is "random.tag". Accept a request only when the cookie and the submitted field are the same text AND the tag is the one the server computed.
def signed_check(cookie, submitted, expected_tag):
    if cookie == "" or not same_text(cookie, submitted):
        return False
    return True  # not finished: the tag is the part after the dot
