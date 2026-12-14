'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'

import { cn } from '@/lib/utils'
import { useReducedMotion } from '@/lib/use-reduced-motion'

/* ---------- Page-level pause ---------- */

const STORAGE_KEY = 'tiles-paused'

const PauseContext = createContext<{ paused: boolean; toggle: () => void }>({
  paused: false,
  toggle: () => {},
})

export function TilesPauseProvider({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    setPaused(window.localStorage.getItem(STORAGE_KEY) === '1')
  }, [])

  const toggle = useCallback(() => {
    setPaused((was) => {
      const next = !was
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
      } catch {
        // Private mode can refuse storage. The button still works for this visit.
      }
      return next
    })
  }, [])

  return <PauseContext.Provider value={{ paused, toggle }}>{children}</PauseContext.Provider>
}

/** "Pause tiles / Play tiles". Hidden under reduced motion, where nothing flips. */
export function TilesPauseButton({ className }: { className?: string }) {
  const { paused, toggle } = useContext(PauseContext)
  const reduce = useReducedMotion()
  if (reduce) return null

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={paused}
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm text-muted-foreground transition-colors hover:text-foreground',
        className,
      )}
    >
      {paused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
      {paused ? 'Play tiles' : 'Pause tiles'}
    </button>
  )
}

/* ---------- The tile ---------- */

type FlipTileProps<T> = {
  items: T[]
  /** One face. Called for the face showing now and the one that turns in next. */
  render: (item: T, index: number) => ReactNode
  intervalMs: number
  /** Extra wait before the first flip, so tiles don't all turn together. */
  offsetMs?: number
  axis?: 'x' | 'y'
  /** Names the region for screen readers. */
  label: string
  /** Show a dot per item. */
  dots?: boolean
  className?: string
}

const TURN_MS = 900

export function FlipTile<T>({
  items,
  render,
  intervalMs,
  offsetMs = 0,
  axis = 'y',
  label,
  dots = false,
  className,
}: FlipTileProps<T>) {
  const count = items.length
  const reduce = useReducedMotion()
  const { paused: pagePaused } = useContext(PauseContext)

  const rootRef = useRef<HTMLDivElement>(null)
  const faceRefs = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)]

  // Two faces. `turns` counts half-turns; face 0 shows when it's even.
  const [faces, setFaces] = useState<[number, number]>([0, count > 1 ? 1 : 0])
  const [turns, setTurns] = useState(0)
  const [onScreen, setOnScreen] = useState(false)
  const [docHidden, setDocHidden] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [hasFlipped, setHasFlipped] = useState(false)

  const visibleFace = turns % 2 === 0 ? 0 : 1
  const current = faces[visibleFace]

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), {
      threshold: 0.4,
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const update = () => setDocHidden(document.hidden)
    update()
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])

  // Only the face in front is reachable; `inert` keeps the back one out of
  // the tab order and the accessibility tree. (React 18 has no inert prop.)
  useEffect(() => {
    faceRefs.forEach((ref, face) => {
      const el = ref.current
      if (!el) return
      el.toggleAttribute('inert', face !== visibleFace)
    })
  })

  const running =
    count > 1 && !reduce && onScreen && !docHidden && !hovered && !focused && !pagePaused

  // One flip per interval while running. The first wait includes the offset.
  useEffect(() => {
    if (!running) return
    const id = window.setTimeout(
      () => {
        setHasFlipped(true)
        setTurns((t) => t + 1)
      },
      intervalMs + (hasFlipped ? 0 : offsetMs),
    )
    return () => window.clearTimeout(id)
  }, [running, turns, intervalMs, offsetMs, hasFlipped])

  // Once the turn finishes, load the next item onto the face now at the back,
  // so it is ready (and its image fetched) before it comes round.
  useEffect(() => {
    if (turns === 0 || count < 2) return
    const id = window.setTimeout(() => {
      setFaces((was) => {
        const front = turns % 2 === 0 ? 0 : 1
        const next = [...was] as [number, number]
        next[1 - front] = (was[front] + 1) % count
        return next
      })
    }, TURN_MS + 50)
    return () => window.clearTimeout(id)
  }, [turns, count])

  // Reduced motion: no turning, the front face just changes.
  const step = (by: 1 | -1) => {
    setFaces((was) => {
      const next = [...was] as [number, number]
      const shown = (was[visibleFace] + by + count) % count
      next[visibleFace] = shown
      next[1 - visibleFace] = (shown + 1) % count
      return next
    })
  }

  const rotate = turns * 180
  const transform = axis === 'y' ? `rotateY(${rotate}deg)` : `rotateX(${rotate}deg)`
  const backTransform = axis === 'y' ? 'rotateY(180deg)' : 'rotateX(180deg)'

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      aria-live="off"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false)
      }}
      className={cn('relative [perspective:1400px]', className)}
    >
      <div className="flip-card relative size-full" style={{ transform }}>
        {[0, 1].map((face) => (
          <div
            key={face}
            ref={faceRefs[face]}
            aria-hidden={face !== visibleFace}
            className="flip-face absolute inset-0 overflow-hidden rounded-[22px]"
            style={face === 1 ? { transform: backTransform } : undefined}
          >
            {count > 0 && render(items[faces[face]], faces[face])}
          </div>
        ))}
      </div>

      {dots && count > 1 && (
        <div aria-hidden="true" className="pointer-events-none absolute right-5 top-5 z-10 flex gap-1.5">
          {items.map((_, i) => (
            <span
              key={i}
              className={cn(
                'size-1.5 rounded-full bg-current transition-opacity duration-300',
                i === current ? 'opacity-100' : 'opacity-30',
              )}
            />
          ))}
        </div>
      )}

      {reduce && count > 1 && (
        <div className="absolute bottom-2 right-2 z-10 flex gap-1">
          <StepButton label={`Previous in ${label}`} onClick={() => step(-1)}>
            <ChevronLeft className="size-4" aria-hidden="true" />
          </StepButton>
          <StepButton label={`Next in ${label}`} onClick={() => step(1)}>
            <ChevronRight className="size-4" aria-hidden="true" />
          </StepButton>
        </div>
      )}
    </div>
  )
}

function StepButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-11 items-center justify-center rounded-full bg-background/80 text-foreground shadow-sm backdrop-blur transition-colors hover:bg-background"
    >
      {children}
    </button>
  )
}
