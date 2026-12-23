# May we send another code? `sends` lists the times of earlier sends, oldest first.
# Answer "too-soon" if the last send was less than GAP seconds ago, "limit" if PER_HOUR sends happened in the last 3600 seconds, else "ok".
# Given to you: GAP and PER_HOUR.
def can_send(sends, now):
    return "ok"  # not finished: look at the last send, then count the sends of the last hour
