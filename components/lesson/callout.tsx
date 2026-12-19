import { InfoIcon, LockKeyIcon, WarningIcon } from "@phosphor-icons/react/dist/ssr"

const KINDS = { note: InfoIcon, pitfall: WarningIcon, security: LockKeyIcon } as const

/** Quiet subject-tinted panel with an icon and a title. Icons stay ink: amber and red mean key and locked, inside diagrams only. */
export function Callout({ kind = "note", title, children }: { kind?: keyof typeof KINDS; title: string; children: React.ReactNode }) {
  const Icon = KINDS[kind]
  return (
    <aside className={`l-callout l-callout-${kind}`} aria-label={title}>
      <Icon className="l-callout-icon" size={22} weight="duotone" aria-hidden />
      <div>
        <p className="l-callout-title">{title}</p>
        {children}
      </div>
    </aside>
  )
}
