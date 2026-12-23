# Return the day as 4 bytes in hex (8 characters), most significant byte first: this is how the license stores its last day.
def policy_bytes(day):
    return str(day)  # not finished: write day in hex and pad it on the left with zeros to 8 characters
