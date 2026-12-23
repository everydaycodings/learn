# The stored counter and the one just received: "keeps none" (both 0), "advanced" (received is higher) or "went back" (anything else).
def counter_signal(stored, got):
    if stored == 0 and got == 0:
        return "keeps none"
    return "advanced" if got > stored else "went back"
