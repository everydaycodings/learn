# May we send another code? `sends` lists the times of earlier sends, oldest first.
# Answer "too-soon" if the last send was less than GAP seconds ago, "limit" if PER_HOUR sends happened in the last 3600 seconds, else "ok".
# Given to you: GAP and PER_HOUR.
def can_send(sends, now):
    if sends and now - sends[-1] < GAP:
        return "too-soon"
    if len([t for t in sends if now - t < 3600]) >= PER_HOUR:
        return "limit"
    return "ok"
