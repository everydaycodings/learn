def parse_record(record):
    if len(record) < 73:
        return None
    return [record[0], record[1:45], record[45:57], record[57:-16], record[-16:]]
