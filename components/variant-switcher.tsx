"use client"

import Link from "next/link"
import { useTheme } from "next-themes"
import { VARIANTS } from "@/lib/variants"
import { CaretLeftIcon, CaretRightIcon, MoonIcon, SunIcon, SquaresFourIcon } from "@phosphor-icons/react"


/** Review-only floating pill for comparing variants. Delete once a variant is chosen. */
export function VariantSwitcher({ current }: { current: number }) {
  const { resolvedTheme, setTheme } = useTheme()
  const total = VARIANTS.length
  const prev = ((current + total - 2) % total) + 1
  const next = (current % total) + 1
  const btn = "grid size-9 place-items-center rounded-full hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
  return (
    <nav
      aria-label="Design variants"
      className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full bg-neutral-950/90 px-2 py-1 font-sans text-sm text-white shadow-[0_8px_24px_rgb(0_0_0/0.25)]"
    >
      <Link href={`/v/${prev}`} className={btn} aria-label={`Previous variant: ${VARIANTS[prev - 1].name}`}>
        <CaretLeftIcon />
      </Link>
      <Link href="/" className="flex items-center gap-2 rounded-full px-3 py-1.5 hover:bg-white/15">
        <SquaresFourIcon aria-hidden />
        <span className="tabular-nums">{current}/{total}</span>
        <span className="hidden sm:inline">{VARIANTS[current - 1].name}</span>
      </Link>
      <Link href={`/v/${next}`} className={btn} aria-label={`Next variant: ${VARIANTS[next - 1].name}`}>
        <CaretRightIcon />
      </Link>
      <button
        type="button"
        className={btn}
        aria-label="Toggle dark mode"
        onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      >
        <SunIcon className="hidden dark:block" />
        <MoonIcon className="dark:hidden" />
      </button>
    </nav>
  )
}
