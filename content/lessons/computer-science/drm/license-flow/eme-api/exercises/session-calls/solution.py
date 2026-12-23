# Run these calls in order on one new temporary session and return "ok" or "InvalidStateError" for each: generateRequest works once; update and remove need a request first; close needs one too but may be repeated; nothing works on a closed session except close.
def session_calls(calls):
    requested = False
    closed = False
    out = []
    for call in calls:
        if call == "close" and closed:
            out.append("ok")
        elif closed:
            out.append("InvalidStateError")
        elif call == "generateRequest":
            out.append("InvalidStateError" if requested else "ok")
            requested = True
        elif not requested:
            out.append("InvalidStateError")
        else:
            closed = closed or call == "close"
            out.append("ok")
    return out
