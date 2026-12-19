"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { PrinterIcon } from "@phosphor-icons/react"
import "./memory.css"

/**
 * A one-page summary. "Print this page" renders a second copy straight under <body> and prints only that
 * (see memory.css), so it works even when the recap sits inside a closed <details>. Ctrl+P still prints the lesson.
 */
export function Recap({ title, children }: { title: string; children: React.ReactNode }) {
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    if (!printing) return
    const root = document.documentElement
    const done = () => setPrinting(false)
    root.dataset.printRecap = ""
    window.addEventListener("afterprint", done)
    window.print()
    return () => {
      delete root.dataset.printRecap
      window.removeEventListener("afterprint", done)
    }
  }, [printing])

  return (
    <section className="u-panel mem-recap" aria-label={`Recap: ${title}`}>
      <div className="mem-recap-head">
        <h3>{title}</h3>
        <button type="button" className="u-btn-quiet" onClick={() => setPrinting(true)}>
          <PrinterIcon size={18} aria-hidden /> Print this page
        </button>
      </div>
      <div className="mem-recap-body">{children}</div>
      {printing && createPortal(
        <div className="mem-print" aria-hidden>
          <h1>{title}</h1>
          {children}
          <p className="mem-print-foot">learn.everydaycodings</p>
        </div>,
        document.body,
      )}
    </section>
  )
}
