# A row says {used, expires, device}. Answer "ok", or the first reason to refuse, in this order: "used", "expired" (dead from the second expires), "device" (the browser does not match).
def confirm(row, device, now):
    return "ok"  # not finished: refuse a used link, then an expired one, then another browser
