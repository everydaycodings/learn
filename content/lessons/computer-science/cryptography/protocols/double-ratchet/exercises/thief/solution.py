# Which messages can a thief read?
# A chat is a string of senders, such as "AABBAABA". Messages 1 and 2 are Alice's, 3 and 4 Bob's, and so on. A run of one sender is one chain.
# The thief copies the phone of `who` ("A" or "B") after t messages and listens quietly from then on.
# Return the numbers (starting at 1) of the messages after t that the thief can read with the double ratchet, in order.
def exposed(senders, t, who):
    chain_of = []
    for i in range(len(senders)):
        chain_of.append(1 if i == 0 else chain_of[i - 1] + (0 if senders[i] == senders[i - 1] else 1))
    if t == 0:
        c = 1 if who == "A" else 0
    else:
        c = chain_of[t - 1] if senders[t - 1] == who else chain_of[t - 1] + 1
    return [i + 1 for i in range(t, len(senders)) if c - 1 <= chain_of[i] <= c + 1]
