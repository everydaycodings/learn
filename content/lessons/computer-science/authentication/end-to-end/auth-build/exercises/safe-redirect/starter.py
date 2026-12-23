# Return the target if it is a path on this site or starts with a trusted origin; otherwise return "/".
def safe_redirect(target, allowed):
    if target.startswith("/"):
        return target  # not finished: is every string that starts with a slash a path on this site?
    return target if any(target == o or any(target.startswith(o + c) for c in "/?#") for o in allowed) else "/"
