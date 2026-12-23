// Decide the HTTP status of a license request. ticket is "good", "missing", "edited" or "expired". Refuse a ticket that is not good with 401. If any requested key ID is not the ticket's key ID, answer 403. If any requested key ID is not in known, answer 404. Otherwise 200.
function licenseStatus(ticket: string, ticketKid: string, requested: string[], known: string[]): number {
  if (ticket !== "good") return 401
  if (requested.some((k) => k !== ticketKid)) return 403
  if (requested.some((k) => !known.includes(k))) return 404
  return 200
}
