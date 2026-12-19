/** Optional depth: a native disclosure, collapsed by default and printed open. No client JS. */
export function Deeper({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="l-deeper">
      <summary>{title}</summary>
      <div className="l-deeper-body">{children}</div>
    </details>
  )
}
