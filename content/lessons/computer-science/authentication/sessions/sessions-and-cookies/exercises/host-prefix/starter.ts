// Say whether a cookie may carry the name prefix __Host-: it needs Secure, Path=/ and no Domain. Names without the prefix have no such rule.
function hostPrefixOk(name: string, secure: boolean, path: string, domain: string): boolean {
  return secure && domain === "" // not finished: the path, and names without the prefix
}
