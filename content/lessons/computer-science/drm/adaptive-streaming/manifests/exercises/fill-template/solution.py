# Replace $RepresentationID$, $Number$ and $Time$ in a segment template. A name may appear more than once.
def fill_template(template, rep_id, number, time):
    return template.replace("$RepresentationID$", rep_id).replace("$Number$", str(number)).replace("$Time$", str(time))
