/** One large set line in the reading column. Use sparingly (twice per lesson at most). */
export function PullQuote({ children }: { children: React.ReactNode }) {
  return <p className="l-pull">{children}</p>
}
