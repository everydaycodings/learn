# Return the target if it is a path on this site or starts with a trusted origin; otherwise return "/".
def safe_redirect(target, allowed):
    if target.startswith("/"):
        return "/" if target.startswith("//") or target.startswith("/\\") else target
    return target if any(target == o or any(target.startswith(o + c) for c in "/?#") for o in allowed) else "/"
