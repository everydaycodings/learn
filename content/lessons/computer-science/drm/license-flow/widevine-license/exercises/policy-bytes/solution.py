# Return the day as 4 bytes in hex (8 characters), most significant byte first: this is how the license stores its last day.
def policy_bytes(day):
    return format(day, "08x")
