import re


# Hide the values of password, token and code in a log line such as "POST /reset?token=abc&x=1".
def redact_line(line):
    return re.sub(r"\b(password|token|code)=[^&\s]+", r"\1=[redacted]", line)
