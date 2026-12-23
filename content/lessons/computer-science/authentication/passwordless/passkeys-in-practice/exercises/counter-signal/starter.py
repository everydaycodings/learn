# The stored counter and the one just received: "keeps none" (both 0), "advanced" (received is higher) or "went back" (anything else).
def counter_signal(stored, got):
    return "advanced" if got > stored else "went back"  # not finished: what do many synced passkeys send every time?
