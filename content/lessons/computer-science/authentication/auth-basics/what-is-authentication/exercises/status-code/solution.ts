// Return the HTTP status for a request: 401 if the caller is not authenticated, 403 if authenticated but not allowed, otherwise 200.
function statusFor(authenticated: boolean, allowed: boolean): number {
  if (!authenticated) return 401
  return allowed ? 200 : 403
}
