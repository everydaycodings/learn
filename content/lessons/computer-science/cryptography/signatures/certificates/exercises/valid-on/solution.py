# Is the certificate valid on `today`? The dates are text such as "2026-12-21", and text in this form sorts in date order.
# The first day and the last day both count.
def valid_on(not_before, not_after, today):
    return not_before <= today <= not_after
