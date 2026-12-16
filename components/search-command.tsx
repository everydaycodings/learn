"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  CommandDialog,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { searchCatalog, latestLessons, subjects, entries, lessons, type Entry } from "@/lib/catalog"
import { recordVisit } from "@/hooks/use-continue-learning"

const OPEN_EVENT = "learn:open-search"

/** Open the ⌘K palette from anywhere (e.g. a hero search button), optionally prefilled. */
export function openSearch(query = "") {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: query }))
}

/** Navigate to a catalog entry, remembering lessons for "continue learning". */
export function useGoTo() {
  const router = useRouter()
  return React.useCallback(
    (e: Entry) => {
      if (e.kind === "lesson") recordVisit(e.id)
      router.push(e.href)
    },
    [router]
  )
}

const LABEL: Record<Entry["kind"], string> = {
  subject: "Subjects",
  topic: "Topics",
  subtopic: "Subtopics",
  lesson: "Lessons",
}

/** Mount once per page. Opens on ⌘K / Ctrl+K, on `/`, and on openSearch(). */
export function SearchCommand() {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const goTo = useGoTo()

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target
      const typing = t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
      if ((e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    const onOpen = (e: Event) => {
      setQuery((e as CustomEvent<string>).detail ?? "")
      setOpen(true)
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener(OPEN_EVENT, onOpen)
    }
  }, [])

  const q = query.trim()
  const results = q ? searchCatalog(q, 20) : [...latestLessons.slice(0, 5), ...entries.filter((e) => e.kind === "subject")]
  const groups = (["lesson", "topic", "subtopic", "subject"] as const)
    .map((k) => [k, results.filter((r) => r.kind === k)] as const)
    .filter(([, list]) => list.length)

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Search lessons"
      description={`Search ${subjects.length} subjects and ${lessons.length} lessons`}
    >
      <Command shouldFilter={false}>
        <CommandInput value={query} onValueChange={setQuery} placeholder="Search a topic, e.g. AES, Widevine, DNS…" />
        <CommandList>
          <CommandEmpty>Nothing matches “{q}”. Try a broader word like “cipher”.</CommandEmpty>
          {groups.map(([kind, list]) => (
            <CommandGroup key={kind} heading={q ? LABEL[kind] : kind === "lesson" ? "Latest lessons" : "Subjects"}>
              {list.map((e) => (
                <CommandItem
                  key={e.id}
                  value={e.id}
                  onSelect={() => {
                    setOpen(false)
                    goTo(e)
                  }}
                >
                  <span className="truncate">{e.title}</span>
                  {e.path.length > 0 && (
                    <span className="ml-auto max-w-[50%] truncate text-muted-foreground">{e.path.join(" › ")}</span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
