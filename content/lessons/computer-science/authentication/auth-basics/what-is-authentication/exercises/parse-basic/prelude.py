# Given to you: b64decode(text) turns base64 text into the text it holds, or returns None when it is not valid base64.
import base64

def b64decode(text):
    try:
        return base64.b64decode(text, validate=True).decode()
    except ValueError:
        return None
