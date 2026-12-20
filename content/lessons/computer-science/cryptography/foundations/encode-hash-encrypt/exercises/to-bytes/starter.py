# Turn plain ASCII text into a list of byte values: "A" becomes [65].
# In Python ord(c) is the code of character c.
def to_bytes(text):
    return [c for c in text]  # replace c with its code
