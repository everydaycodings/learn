// Say whether a request method may change something on the server: anything except GET, HEAD, OPTIONS and TRACE.
function isStateChanging(method: string): boolean {
  return !["GET", "HEAD", "OPTIONS", "TRACE"].includes(method)
}
