"use client"

import { createContext, useContext } from "react"
import { Popover } from "@base-ui/react/popover"
import type { GlossaryEntry } from "@/lib/lesson-types"

const Glossary = createContext<Record<string, GlossaryEntry>>({})

export function GlossaryProvider({ glossary, children }: { glossary: Record<string, GlossaryEntry>; children: React.ReactNode }) {
  return <Glossary value={glossary}>{children}</Glossary>
}

/** Inline term that opens its definition on click, tap, Enter or Space. Unknown ids render plain text. */
export function Term({ id, children }: { id: string; children: React.ReactNode }) {
  const entry = useContext(Glossary)[id]
  if (!entry) return <>{children}</>
  return (
    <Popover.Root>
      <Popover.Trigger className="l-term">{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} collisionPadding={12}>
          <Popover.Popup className="l-term-pop">
            <Popover.Title className="l-term-title">{entry.term}</Popover.Title>
            <Popover.Description className="l-term-def">{entry.definition}</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
