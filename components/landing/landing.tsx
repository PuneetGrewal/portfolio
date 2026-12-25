'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import Image from 'next/image'
import Link from 'next/link'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { X } from 'lucide-react'

import { Counter } from '@/components/counter'
import { Clock } from '@/components/landing/clock'
import { SiteMenu } from '@/components/landing/site-menu'
import { Sky, WeatherPicker, sceneFromPick, useLiveWeather, useWeatherPick } from '@/components/landing/sky'
import { ThemeToggle } from '@/components/theme-toggle'
import { cn } from '@/lib/utils'
import type { Site } from '@/lib/sites'
import type { Clip, Mountain, Photo } from '@/lib/hobbies'
import { formatAltitude } from '@/lib/hobbies'
import { resume } from '@/lib/resume'
import { useReducedMotion } from '@/lib/use-reduced-motion'

type Corner = 'work' | 'resume' | 'hobbies' | 'contact'

export type LandingProps = {
  profile: {
    name: string
    role: string
    employer: string
    location: string
    timeZone: string
    links: {
      github: string
      resume: string
      linkedin: string | null
      email: string | null
    }
  }
  sites: Site[]
  clip: Clip
  peak: Mountain
  photos: Photo[]
}

const corners: { id: Corner; label: string; x: 'left' | 'right'; y: 'top' | 'bottom' }[] = [
  { id: 'work', label: 'work', x: 'left', y: 'top' },
  { id: 'resume', label: 'resume', x: 'right', y: 'top' },
  { id: 'hobbies', label: 'hobbies', x: 'left', y: 'bottom' },
  { id: 'contact', label: 'contact', x: 'right', y: 'bottom' },
]
const cornerIds = corners.map((c) => c.id)

const tickBorder = {
  'left-top': 'border-l border-t',
  'right-top': 'border-r border-t',
  'left-bottom': 'border-b border-l',
  'right-bottom': 'border-b border-r',
} as const

/**
 * A thin diagonal line just inside each corner tick, with a short bar that
 * slides along it toward the corner, a hint that the corner opens. It follows
 * the scroll hint on manraj.me: a 1px dim track with a brighter bar running
 * along it and clipped at its ends. It fades once the corner peeks, is hovered,
 * is focused or is open, since by then it has done its job.
 */
const hintSpot = {
  'left-top': 'left-[38px] top-[41px] sm:left-[46px] sm:top-[49px]',
  'right-top': 'right-[38px] top-[41px] sm:right-[46px] sm:top-[49px]',
  'left-bottom': 'left-[38px] bottom-[41px] sm:left-[46px] sm:bottom-[49px]',
  'right-bottom': 'right-[38px] bottom-[41px] sm:right-[46px] sm:bottom-[49px]',
} as const
/** Turns a line that runs down from its anchor so it runs inward, away from the corner. */
const hintTurn = {
  'left-top': '-rotate-45',
  'right-top': 'rotate-45',
  'left-bottom': '-rotate-[135deg]',
  'right-bottom': 'rotate-[135deg]',
} as const

function CornerHint({ x, y }: { x: 'left' | 'right'; y: 'top' | 'bottom' }) {
  const key = `${x}-${y}` as const
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute size-0 transition-opacity duration-300 group-hover:opacity-0 group-focus-visible:opacity-0 group-aria-expanded:opacity-0 group-data-[peek=true]:opacity-0',
        hintSpot[key],
      )}
    >
      <span className={cn('corner-hint absolute left-0 top-0 block h-8 w-px origin-top overflow-hidden', hintTurn[key])}>
        <span className="corner-hint-bar block h-[45%] w-full bg-current" />
      </span>
    </span>
  )
}

/** For panels opened by tap, click or keyboard: room left at the opposite corner for the X. */
const X_ROOM = 190
const X_ROOM_PHONE = 230
/** How far the X sits in from the opposite corner, along the diagonal, at least. Clears that corner's label. */
const X_INSET = 180
const X_INSET_PHONE = 165
const X_SIZE = 88
const MODAL_MARGIN_PHONE = 28

/*
 * Hover on desktop works like a magnet. "Reach" is how far the mouse is along
 * the line from the centre of the screen (0) to a corner (1), so the left edge
 * halfway down is 0.5 for both left corners.
 *
 * - Past PEEK_START a corner starts to creep out, and grows to PEEK_MAX by
 *   PEEK_FULL. Moving back toward the centre pulls it in again.
 * - Over a corner's label it opens to just past its text (HUG_MARGIN).
 * - An open panel holds while the mouse is on its text or past HOLD, recedes
 *   as the mouse comes back toward the centre, and closes at RELEASE.
 *
 * The circle follows its target smoothly every frame. TAU_* are how quickly
 * (in ms) it closes about two thirds of the gap: bigger is slower.
 */
const PEEK_START = 0.5
const PEEK_FULL = 0.92
const PEEK_MAX = 170
const HUG_MARGIN = 112
const HOLD = 0.6
const RELEASE = 0.42
const RECEDE = 0.45
const TEXT_SLOP = 16
const BUTTON_SLOP = 8
const TAU_PEEK = 140
const TAU_OPEN = 280
const TAU_RECEDE = 160
const TAU_CLOSE = 130

const panelLink =
  'inline-flex min-h-11 items-center gap-1 font-medium underline decoration-background/40 underline-offset-4 transition-colors hover:decoration-background'

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/** How far the point is from the centre toward the corner: 0 at the centre, 1 at the corner. */
function reach(corner: (typeof corners)[number], x: number, y: number) {
  const hw = window.innerWidth / 2
  const hh = window.innerHeight / 2
  const u = ((x - hw) / hw) * (corner.x === 'left' ? -1 : 1)
  const v = ((y - hh) / hh) * (corner.y === 'top' ? -1 : 1)
  return (u + v) / 2
}

function distanceToRect(x: number, y: number, rect: DOMRect) {
  const dx = Math.max(rect.left - x, 0, x - rect.right)
  const dy = Math.max(rect.top - y, 0, y - rect.bottom)
  return Math.hypot(dx, dy)
}

/** Desktop pointer and room for hovering. Touch screens tap instead. */
function useDesktop() {
  const [desktop, setDesktop] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)')
    const update = () => setDesktop(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return desktop
}

export function Landing(props: LandingProps) {
  const { profile } = props
  const desktop = useDesktop()
  const reduce = useReducedMotion()
  const [open, setOpen] = useState<Corner | null>(null)
  const [pick, setPick] = useWeatherPick()
  const live = useLiveWeather(pick === 'live')
  const place = profile.location.split(',')[0]

  // Which corner's hover content is in the page. Everything else about hover
  // lives in refs and is drawn straight to the page each frame, so React
  // doesn't re-render while the mouse moves.
  const [mounted, setMounted] = useState<Corner | null>(null)
  const engine = useRef({
    open: null as Corner | null,
    r: { work: 0, resume: 0, hobbies: 0, contact: 0 } as Record<Corner, number>,
    full: { work: 0, resume: 0, hobbies: 0, contact: 0 } as Record<Corner, number>,
    x: 0,
    y: 0,
    pointer: false,
    moved: false,
    // After the close button, wait for the mouse to leave the label before reopening.
    hold: false,
    mounted: null as Corner | null,
    frame: 0,
    last: 0,
  })
  const layers = useRef<Partial<Record<Corner, HTMLDivElement | null>>>({})
  const inners = useRef<Partial<Record<Corner, HTMLDivElement | null>>>({})
  const buttons = useRef<Partial<Record<Corner, HTMLButtonElement | null>>>({})
  const modalRef = useRef<Corner | null>(null)
  modalRef.current = open
  const settings = useRef({ desktop, reduce })
  settings.current = { desktop, reduce }

  const tick = useCallback((now: number) => {
    const e = engine.current
    e.frame = 0
    const dt = e.last ? Math.min(now - e.last, 64) : 16
    e.last = now
    const { desktop, reduce } = settings.current
    const diag = Math.hypot(window.innerWidth, window.innerHeight)
    const targets: Record<Corner, number> = { work: 0, resume: 0, hobbies: 0, contact: 0 }
    let receding = false

    if (desktop && e.pointer && !modalRef.current) {
      if (e.open) {
        const corner = corners.find((c) => c.id === e.open)!
        const box = inners.current[e.open]?.getBoundingClientRect()
        const onText = box ? distanceToRect(e.x, e.y, box) <= TEXT_SLOP : false
        const p = reach(corner, e.x, e.y)
        if (!onText && p < RELEASE) {
          e.open = null
        } else {
          const recede = onText ? 0 : clamp((HOLD - p) / (HOLD - RELEASE), 0, 1)
          receding = recede > 0
          targets[corner.id] = (e.full[corner.id] || diag * 0.55) * (1 - RECEDE * recede)
        }
      }

      if (!e.open) {
        let overLabel: Corner | null = null
        for (const corner of corners) {
          const rect = buttons.current[corner.id]?.getBoundingClientRect()
          if (
            rect &&
            e.x >= rect.left - BUTTON_SLOP &&
            e.x <= rect.right + BUTTON_SLOP &&
            e.y >= rect.top - BUTTON_SLOP &&
            e.y <= rect.bottom + BUTTON_SLOP
          )
            overLabel = corner.id
        }
        if (!overLabel) e.hold = false
        if (overLabel && !e.hold) {
          e.open = overLabel
          targets[overLabel] = e.full[overLabel] || diag * 0.55
        } else if (!reduce) {
          let best = corners[0]
          let bestP = -Infinity
          for (const corner of corners) {
            const p = reach(corner, e.x, e.y)
            if (p > bestP) {
              best = corner
              bestP = p
            }
          }
          const k = clamp((bestP - PEEK_START) / (PEEK_FULL - PEEK_START), 0, 1)
          targets[best.id] = PEEK_MAX * Math.pow(k, 1.3)
        }
      }
    } else {
      e.open = null
    }

    // The content goes in the page as soon as a corner opens, and comes out
    // once its circle has closed.
    if (e.open && e.mounted !== e.open) {
      e.mounted = e.open
      setMounted(e.open)
    }

    let settled = true
    for (const id of cornerIds) {
      const target = targets[id]
      let r = e.r[id]
      const tau =
        id === e.open
          ? r < target
            ? TAU_OPEN
            : receding
              ? TAU_RECEDE
              : TAU_OPEN
          : id === e.mounted
            ? TAU_CLOSE
            : TAU_PEEK
      r = reduce ? target : r + (target - r) * (1 - Math.exp(-dt / tau))
      if (Math.abs(target - r) < 0.4) r = target
      else settled = false
      e.r[id] = r

      const layer = layers.current[id]
      if (layer) {
        const corner = corners.find((c) => c.id === id)!
        layer.style.clipPath = `circle(${r.toFixed(1)}px at ${corner.x === 'left' ? '0px' : '100%'} ${corner.y === 'top' ? '0px' : '100%'})`
        layer.style.visibility = r < 0.5 ? 'hidden' : 'visible'
        const isOpen = id === e.open
        layer.style.pointerEvents = isOpen ? 'auto' : 'none'
        layer.style.zIndex = id === e.mounted ? '20' : '5'
        layer.dataset.peek = !isOpen && r > 8 ? 'true' : 'false'
        const inner = inners.current[id]
        if (inner) {
          // The text fades in over the last stretch of the circle and out as it recedes.
          const full = e.full[id] || diag * 0.55
          inner.style.opacity = String(clamp((r / full - 0.72) / 0.23, 0, 1))
        }
      }
      const button = buttons.current[id]
      if (button) button.dataset.peek = id !== e.open && r > 8 ? 'true' : 'false'
    }

    if (e.mounted && e.mounted !== e.open && e.r[e.mounted] === 0) {
      e.mounted = null
      setMounted(null)
    }

    if (!settled || e.moved) {
      e.moved = false
      e.frame = window.requestAnimationFrame(tick)
    }
  }, [])

  const kick = useCallback(() => {
    const e = engine.current
    if (!e.frame) {
      e.last = 0
      e.frame = window.requestAnimationFrame(tick)
    }
  }, [tick])

  const closeHover = useCallback(() => {
    const e = engine.current
    if (e.open) e.hold = true
    e.open = null
    kick()
  }, [kick])

  useEffect(() => {
    const e = engine.current
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      e.x = event.clientX
      e.y = event.clientY
      e.pointer = true
      e.moved = true
      kick()
    }
    const onOut = (event: MouseEvent) => {
      if (event.relatedTarget) return
      e.pointer = false
      e.open = null
      kick()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && e.open) closeHover()
    }
    document.addEventListener('pointermove', onMove)
    document.addEventListener('mouseout', onOut)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('mouseout', onOut)
      document.removeEventListener('keydown', onKey)
      window.cancelAnimationFrame(e.frame)
      e.frame = 0
    }
  }, [kick, closeHover])

  // A modal or a switch to touch closes any hover panel.
  useEffect(() => {
    if (open || !desktop) {
      engine.current.open = null
      kick()
    }
  }, [open, desktop, kick])

  // Size an open panel's circle to hug its text instead of the whole screen.
  useLayoutEffect(() => {
    if (!mounted) return
    const el = inners.current[mounted]
    if (!el) return
    const measure = () => {
      const box = el.getBoundingClientRect()
      const diag = Math.hypot(window.innerWidth, window.innerHeight)
      engine.current.full[mounted] = Math.min(Math.hypot(box.width, box.height) + HUG_MARGIN, diag * 0.92)
      kick()
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [mounted, kick])

  const showModal = (corner: Corner) => {
    engine.current.open = null
    setOpen(corner)
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-6 text-[15px] leading-relaxed">
      <Sky timeZone={profile.timeZone} scene={sceneFromPick(pick, live)} ready={pick !== 'live' || live !== null} reduce={reduce} />

      <div className="relative z-[1] text-center">
        {/* The weather forms this name out of points as the page opens, and the rain bounces off it. */}
        <h1 className="mb-3 whitespace-nowrap text-4xl font-semibold leading-none sm:text-6xl">
          <span data-rain-name className="rain-name">
            {profile.name}
          </span>
        </h1>
        <p>{profile.role}</p>
        <p className="text-muted-foreground">
          {profile.location}
          <Clock timeZone={profile.timeZone} />
        </p>
      </div>

      <noscript>
        <nav aria-label="Sections" className="mt-8 flex flex-wrap justify-center gap-4 underline underline-offset-4">
          <a href="/projects">work</a>
          <a href="/resume">resume</a>
          <a href="/hobbies">hobbies</a>
          <a href="/notes">notes</a>
        </nav>
      </noscript>

      <div className="fixed left-1/2 top-0 z-10 flex -translate-x-1/2 items-start p-2 text-muted-foreground sm:p-4">
        <ThemeToggle />
        <WeatherPicker pick={pick} onPick={setPick} live={live} place={place} />
      </div>

      {desktop &&
        corners.map((corner) => (
          <HoverPanel
            key={corner.id}
            corner={corner}
            mounted={mounted === corner.id}
            layerRef={(el) => {
              layers.current[corner.id] = el
            }}
            innerRef={(el) => {
              inners.current[corner.id] = el
            }}
            onClose={closeHover}
          >
            <PanelBody corner={corner.id} {...props} />
          </HoverPanel>
        ))}

      {corners.map((corner) => (
        <button
          key={corner.id}
          ref={(el) => {
            buttons.current[corner.id] = el
          }}
          type="button"
          onClick={() => showModal(corner.id)}
          aria-expanded={open === corner.id}
          aria-controls={`panel-${corner.id}`}
          aria-haspopup="dialog"
          data-peek="false"
          className={cn(
            // White plus difference blending reads dark on the page and
            // light on the circle as it creeps under the label.
            'group fixed z-10 flex min-h-12 min-w-12 items-center gap-2 p-4 text-sm text-white opacity-60 mix-blend-difference transition-opacity duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none data-[peek=true]:opacity-100 sm:p-6',
            corner.x === 'left' ? 'left-0' : 'right-0 flex-row-reverse',
            corner.y === 'top' ? 'top-0' : 'bottom-0',
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'block size-3.5 shrink-0 border-current transition-[width,height] duration-300 ease-out group-hover:size-6 group-focus-visible:size-6 group-data-[peek=true]:size-6',
              tickBorder[`${corner.x}-${corner.y}`],
            )}
          />
          <span className="group-focus-visible:underline group-focus-visible:underline-offset-4">{corner.label}</span>
          <CornerHint x={corner.x} y={corner.y} />
        </button>
      ))}

      <SiteMenu desktop={desktop} />

      {corners.map((corner) => (
        <Panel
          key={corner.id}
          corner={corner}
          open={open === corner.id}
          phone={!desktop}
          onClose={() => setOpen((was) => (was === corner.id ? null : was))}
        >
          <PanelBody corner={corner.id} {...props} />
        </Panel>
      ))}
    </div>
  )
}

/** The mouse-driven quarter circle. The landing draws its size every frame. */
function HoverPanel({
  corner,
  mounted,
  layerRef,
  innerRef,
  onClose,
  children,
}: {
  corner: (typeof corners)[number]
  mounted: boolean
  layerRef: (el: HTMLDivElement | null) => void
  innerRef: (el: HTMLDivElement | null) => void
  onClose: () => void
  children: ReactNode
}) {
  const title = corner.label.charAt(0).toUpperCase() + corner.label.slice(1)
  return (
    <div
      ref={(el) => {
        layerRef(el)
        el?.toggleAttribute('inert', !mounted)
      }}
      role={mounted ? 'region' : undefined}
      aria-label={mounted ? title : undefined}
      aria-hidden={mounted ? undefined : true}
      className="fixed inset-0 z-[5] bg-foreground text-background"
      style={{ clipPath: 'circle(0px at 0px 0px)', visibility: 'hidden', pointerEvents: 'none' }}
    >
      {mounted && (
        <div
          ref={innerRef}
          className={cn(
            'absolute flex max-h-[calc(100dvh-5rem)] w-[min(600px,48vw)] flex-col overflow-y-auto p-10 lg:p-12',
            corner.x === 'left' ? 'left-0' : 'right-0',
            corner.y === 'top' ? 'top-0' : 'bottom-0',
          )}
          style={{ opacity: 0 }}
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-background/70">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              className="-m-3 flex size-12 shrink-0 items-center justify-center rounded-full text-background/70 transition-colors hover:text-background focus-visible:outline-2 focus-visible:outline-background"
            >
              <X className="size-5" aria-hidden="true" />
              <span className="sr-only">Close</span>
            </button>
          </div>
          {children}
        </div>
      )}
    </div>
  )
}

/**
 * Click, tap or keyboard. The same quarter circle grows from the corner as a
 * proper dialog and stops just past its text. The space it leaves at the
 * opposite corner holds a big X, and a tap anywhere there closes it too.
 */
function Panel({
  corner,
  open,
  phone,
  onClose,
  children,
}: {
  corner: (typeof corners)[number]
  open: boolean
  phone: boolean
  onClose: () => void
  children: ReactNode
}) {
  const title = corner.label.charAt(0).toUpperCase() + corner.label.slice(1)
  const ox = corner.x === 'left' ? '0%' : '100%'
  const oy = corner.y === 'top' ? '0%' : '100%'
  const [inner, setInner] = useState<HTMLDivElement | null>(null)
  const [size, setSize] = useState({ radius: 0, maxHeight: 0, xLeft: 0, xTop: 0 })

  useLayoutEffect(() => {
    if (!inner) return
    const measure = () => {
      const diagonal = Math.hypot(window.innerWidth, window.innerHeight)
      const margin = phone ? MODAL_MARGIN_PHONE : HUG_MARGIN
      // Leave room at the opposite corner for the X.
      const cap = diagonal - (phone ? X_ROOM_PHONE : X_ROOM)
      const box = inner.getBoundingClientRect()
      // The tallest the text can be and still sit inside the circle.
      const maxHeight = Math.floor(Math.sqrt(Math.max(0, (cap - margin) ** 2 - box.width ** 2)))
      const radius = Math.min(Math.hypot(box.width, Math.min(box.height, maxHeight)) + margin, cap)
      // The X sits in the open space, on the diagonal from the opposite
      // corner, halfway to the circle's edge and clear of that corner's label.
      const w = window.innerWidth
      const h = window.innerHeight
      const fromX = corner.x === 'left' ? w : 0
      const fromY = corner.y === 'top' ? h : 0
      const toX = corner.x === 'left' ? 0 : w
      const toY = corner.y === 'top' ? 0 : h
      const d = Math.max(phone ? X_INSET_PHONE : X_INSET, (diagonal - radius) / 2)
      const xLeft = Math.round(fromX + ((toX - fromX) / diagonal) * d - X_SIZE / 2)
      const xTop = Math.round(fromY + ((toY - fromY) / diagonal) * d - X_SIZE / 2)
      setSize((was) =>
        Math.abs(was.radius - radius) < 1 && was.maxHeight === maxHeight && was.xLeft === xLeft && was.xTop === xTop
          ? was
          : { radius, maxHeight, xLeft, xTop },
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(inner)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [inner, phone, corner.x, corner.y])

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          id={`panel-${corner.id}`}
          aria-describedby={undefined}
          className="quad-root fixed inset-0 z-50 focus:outline-none"
          // The open space around the circle closes the panel.
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) onClose()
          }}
        >
          <DialogPrimitive.Close
            className="quad-x absolute z-10 flex items-center justify-center rounded-full text-foreground transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-foreground"
            style={{ left: size.xLeft, top: size.xTop, width: X_SIZE, height: X_SIZE, visibility: size.radius ? 'visible' : 'hidden' }}
          >
            <X className="size-16" strokeWidth={1} aria-hidden="true" />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
          <div
            className="quad absolute inset-0 bg-foreground text-background"
            style={
              {
                '--ox': ox,
                '--oy': oy,
                clipPath: `circle(${size.radius}px at ${ox} ${oy})`,
              } as CSSProperties
            }
          >
            <div
              ref={setInner}
              className={cn(
                'quad-inner absolute flex flex-col overflow-y-auto overscroll-contain',
                phone ? 'w-full p-6' : 'w-[min(600px,48vw)] p-10 lg:p-12',
                phone && corner.y === 'bottom' && 'pb-[max(1.5rem,env(safe-area-inset-bottom))]',
                corner.x === 'left' ? 'left-0' : 'right-0',
                corner.y === 'top' ? 'top-0' : 'bottom-0',
              )}
              style={size.maxHeight ? { maxHeight: size.maxHeight } : undefined}
            >
              <DialogPrimitive.Title className="mb-5 text-sm font-semibold uppercase tracking-[0.14em] text-background/70">
                {title}
              </DialogPrimitive.Title>
              {children}
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function PanelBody({ corner, profile, sites, clip, peak, photos }: LandingProps & { corner: Corner }) {
  if (corner === 'work') {
    return (
      <>
        <p className="text-background/70">Sites I&apos;ve built for real businesses.</p>
        <ul className="mt-6 space-y-6">
          {sites.map((site) => (
            <li key={site.slug}>
              <a
                href={site.url}
                target="_blank"
                rel="noreferrer"
                className="group -m-1 flex gap-4 rounded-xl p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-background"
              >
                <span className="relative block h-[84px] w-[132px] shrink-0 overflow-hidden rounded-lg bg-background/10">
                  <Image
                    src={site.screenshot.src}
                    alt=""
                    fill
                    sizes="132px"
                    className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold group-hover:underline group-hover:underline-offset-4">
                    {site.name}
                  </span>
                  <StatusLine site={site} />
                  {site.stats && (
                    <span className="mt-2 flex gap-5">
                      {site.stats.map((stat, i) => (
                        <span key={stat.label} className="block">
                          <Counter
                            value={stat.value}
                            suffix={stat.suffix}
                            delayMs={300 + i * 150}
                            className="text-xl font-semibold"
                          />
                          <span className="block text-xs text-background/60">{stat.label}</span>
                        </span>
                      ))}
                    </span>
                  )}
                </span>
              </a>
            </li>
          ))}
        </ul>
        <Link href="/projects" className={cn(panelLink, 'mt-6 self-start')}>
          All projects →
        </Link>
      </>
    )
  }

  if (corner === 'resume') {
    return (
      <>
        <ul className="grid grid-cols-3 items-start gap-4">
          {resume.highlights.map((item, i) => (
            <li key={item.label}>
              <Counter
                value={item.value}
                suffix={item.suffix}
                grouping={item.grouping}
                delayMs={300 + i * 150}
                className="text-2xl font-semibold lg:text-3xl"
              />
              <span className="mt-1 block text-xs leading-snug text-background/60">{item.label}</span>
            </li>
          ))}
        </ul>
        <ol className="mt-6 space-y-3 border-t border-background/15 pt-5">
          {resume.roles.map((role) => (
            <li key={role.title + role.when}>
              <span className="block font-medium">{role.title}</span>
              <span className="block text-sm text-background/70">
                {role.org} · {role.when}
              </span>
            </li>
          ))}
          <li>
            <span className="block font-medium">{resume.education.degree}</span>
            <span className="block text-sm text-background/70">
              {resume.education.school} · {resume.education.when}
            </span>
          </li>
        </ol>
        <div className="mt-5 flex flex-wrap gap-x-6">
          <Link href="/resume" className={panelLink}>
            Full resume →
          </Link>
          <a href={profile.links.resume} download className={panelLink}>
            Download PDF ↓
          </a>
        </div>
      </>
    )
  }

  if (corner === 'hobbies') {
    return (
      <>
        <div className="no-scrollbar -mx-6 flex gap-3 overflow-x-auto px-6 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0">
          <HobbyCard caption="Tennis" sub="Clips on the reel">
            {/* A still, not the video: a playing video inside the growing
                circle made the panel flicker while it opened. */}
            {clip.poster ? (
              <Image src={clip.poster} alt="" fill sizes="(min-width: 768px) 260px, 200px" className="object-cover" />
            ) : null}
          </HobbyCard>
          <HobbyCard caption={peak.name} sub={`${formatAltitude(peak.altitudeM)} · highest so far`}>
            <Image src={peak.image} alt="" fill sizes="(min-width: 768px) 260px, 200px" className="object-cover" />
          </HobbyCard>
          {photos.map((photo) => (
            <HobbyCard key={photo.src} caption={photo.caption} sub={photo.location}>
              <Image src={photo.src} alt="" fill sizes="(min-width: 768px) 260px, 200px" className="object-cover" />
            </HobbyCard>
          ))}
        </div>
        <Link href="/hobbies" className={cn(panelLink, 'mt-4 self-start')}>
          Open the reel →
        </Link>
      </>
    )
  }

  return (
    <>
      <p className="text-background/70">The quickest ways to reach me.</p>
      <ul className="mt-4 space-y-1">
        {profile.links.email && (
          <li>
            <a href={`mailto:${profile.links.email}`} className={panelLink}>
              {profile.links.email}
            </a>
          </li>
        )}
        {profile.links.linkedin && (
          <li>
            <a href={profile.links.linkedin} target="_blank" rel="noreferrer" className={panelLink}>
              LinkedIn ↗
            </a>
          </li>
        )}
        <li>
          <a href={profile.links.github} target="_blank" rel="noreferrer" className={panelLink}>
            GitHub ↗
          </a>
        </li>
        <li>
          <a href={profile.links.resume} download className={panelLink}>
            Resume (PDF) ↓
          </a>
        </li>
      </ul>
    </>
  )
}

function HobbyCard({ caption, sub, children }: { caption: string; sub: string; children: ReactNode }) {
  return (
    <figure className="w-[200px] shrink-0 md:w-auto">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-background/10">{children}</div>
      <figcaption className="mt-2 text-sm">
        <span className="block font-medium">{caption}</span>
        <span className="block text-background/70">{sub}</span>
      </figcaption>
    </figure>
  )
}

export function StatusLine({ site, className }: { site: Site; className?: string }) {
  const live = site.status === 'live'
  return (
    <span className={cn('mt-1 flex items-center gap-1.5 text-xs', className)}>
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', live ? 'bg-emerald-500' : 'bg-amber-500')} />
      {live ? `Live at ${site.host}` : 'Preview build'}
    </span>
  )
}
