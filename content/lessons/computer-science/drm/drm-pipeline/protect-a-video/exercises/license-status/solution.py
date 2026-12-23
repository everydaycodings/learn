# Decide the HTTP status of a license request. ticket is "good", "missing", "edited" or "expired". Refuse a ticket that is not good with 401. If any requested key ID is not the ticket's key ID, answer 403. If any requested key ID is not in known, answer 404. Otherwise 200.
def license_status(ticket, ticket_kid, requested, known):
    if ticket != "good":
        return 401
    if any(k != ticket_kid for k in requested):
        return 403
    if any(k not in known for k in requested):
        return 404
    return 200
