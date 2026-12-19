"use client"

import Link from "next/link"
import { useTheme } from "next-themes"
import { MagnifyingGlassIcon, MoonIcon, SunIcon } from "@phosphor-icons/react"
import { openSearch } from "@/components/search-command"

export function SiteHeader() {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <header className="s-head">
      <div className="s-wrap">
        <Link href="/" className="s-brand" aria-label="learn.everydaycodings home">
          learn<span>.everydaycodings</span>
        </Link>
        <div className="s-tools">
          <button type="button" className="s-iconbtn" onClick={() => openSearch()} aria-label="Search" aria-keyshortcuts="Control+K Meta+K /">
            <MagnifyingGlassIcon size={16} aria-hidden />
            <span className="s-hide-sm">Search</span>
            <kbd className="s-hide-sm" aria-hidden>⌘K</kbd>
          </button>
          <button type="button" className="s-iconbtn round" aria-label="Switch between dark and light mode" onClick={() => setTheme(resolvedTheme === "light" ? "dark" : "light")}>
            <SunIcon size={16} className="hidden dark:block" aria-hidden />
            <MoonIcon size={16} className="dark:hidden" aria-hidden />
          </button>
        </div>
      </div>
    </header>
  )
}
