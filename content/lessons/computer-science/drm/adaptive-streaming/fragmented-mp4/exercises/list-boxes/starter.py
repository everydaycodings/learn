# Return "type size" for each box in the file, from the start. If a header cannot be right, add "stopped" and quit.
# box_size and fourcc are given above.
def list_boxes(data):
    out = []
    pos = 0
    while pos < len(data):
        size = box_size(data, pos, len(data))
        # not finished: what do you do when size is -1? And otherwise, what do you add to out, and how far do you move?
        break
    return out
