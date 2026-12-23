// Say whether a request method may change something on the server: anything except GET, HEAD, OPTIONS and TRACE.
function isStateChanging(method: string): boolean {
  return method === "POST" // not finished: which other methods change things?
}
