# Split a reply line "SUFFIX:count" into [suffix in upper case, count as a number]. A line may end in a line break character.
def parse_line(line):
    suffix, count = line.strip().split(":")
    return [suffix.upper(), int(count)]
