# Given to you: parse_line(line) returns [suffix in upper case, count as a number] for one "SUFFIX:count" line.
def parse_line(line):
    suffix, count = line.strip().split(":")
    return [suffix.upper(), int(count)]
