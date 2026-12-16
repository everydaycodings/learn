"use client"

import Link from "next/link"

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="s-wrap s-page">
      <h1>This page failed to load.</h1>
      <p className="s-page-lede">
        Something went wrong while rendering it. Try loading it again, or go back to the <Link href="/">home page</Link>.
      </p>
      <button type="button" className="s-btn" onClick={reset}>
        Load it again
      </button>
    </div>
  )
}
