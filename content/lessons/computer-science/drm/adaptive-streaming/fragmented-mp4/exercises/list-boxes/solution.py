# Return "type size" for each box in the file, from the start. If a header cannot be right, add "stopped" and quit.
def list_boxes(data):
    out = []
    pos = 0
    while pos < len(data):
        size = box_size(data, pos, len(data))
        if size < 0:
            out.append("stopped")
            break
        out.append(fourcc(data, pos + 4) + " " + str(size))
        pos += size
    return out
