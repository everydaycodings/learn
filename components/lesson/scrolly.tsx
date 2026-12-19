"use client"
// Scrollytelling: prose steps on the left, one sticky figure on the right.
// The step crossing the viewport middle (or holding keyboard focus) sets `show`, an opaque key the subject's Figure understands.
// Functions cannot cross the server to client boundary, so each subject exports a client wrapper:
//   const ModesScrolly = ({ children }) => <Scrolly Figure={ModesFigure}>{children}</Scrolly>
import { createContext, useContext, useEffect, useId, useRef, useState, type ComponentType, type ReactNode } from "react"
import "./scrolly.css"

type Active = { id: string; show: string }

const Ctx = createContext<{ activeId: string | null; activate: (a: Active) => void }>({ activeId: null, activate: () => {} })

export function Scrolly({ Figure, children }: { Figure: ComponentType<{ show: string; cycle: boolean }>; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<Active | null>(null)
  const [inView, setInView] = useState(false)
  const [reduced, setReduced] = useState(true)

  useEffect(() => {
    const el = root.current!
    const read = (n: Element): Active => ({ id: (n as HTMLElement).dataset.id!, show: (n as HTMLElement).dataset.show! })
    const steps = el.querySelectorAll("[data-step]")
    setActive((a) => a ?? (steps[0] ? read(steps[0]) : null))
    const stepIO = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(read(e.target))), { rootMargin: "-50% 0px -50% 0px" })
    steps.forEach((s) => stepIO.observe(s))
    const viewIO = new IntersectionObserver(([e]) => setInView(e.isIntersecting))
    viewIO.observe(el)
    const mq = matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => setReduced(mq.matches)
    sync(); mq.addEventListener("change", sync)
    return () => { stepIO.disconnect(); viewIO.disconnect(); mq.removeEventListener("change", sync) }
  }, [])

  return (
    <Ctx.Provider value={{ activeId: active?.id ?? null, activate: setActive }}>
      <div className="scr" ref={root}>
        <div className="scr-prose">{children}</div>
        <aside className="scr-fig u-panel">{active && <Figure key={active.show} show={active.show} cycle={inView && !reduced} />}</aside>
      </div>
    </Ctx.Provider>
  )
}

export function ScrollyStep({ show, children }: { show: string; children: ReactNode }) {
  const id = useId()
  const { activeId, activate } = useContext(Ctx)
  return (
    <section className="scr-step" data-step data-id={id} data-show={show} data-active={activeId === id || undefined} onFocus={() => activate({ id, show })}>
      {children}
    </section>
  )
}

/** Index that advances every `ms` while `on`, else rests at 0. */
export function useCycle(n: number, ms: number, on: boolean) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (!on) return
    const t = setInterval(() => setI((v) => (v + 1) % n), ms)
    return () => clearInterval(t)
  }, [n, ms, on])
  return on ? i : 0
}
