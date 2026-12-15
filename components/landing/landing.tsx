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
import { Sky } from '@/components/landing/sky'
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

const tickBorder = {
  'left-top': 'border-l border-t',
  'right-top': 'border-r border-t',
  'left-bottom': 'border-b border-l',
  'right-bottom': 'border-b border-r',
} as const

/** How much of the diagonal the quarter circle covers when opened by click or keyboard. */
const REACH = 0.84

/*
 * Hover on desktop, all in px and ms. Tune these to taste.
 *
 * As the mouse comes within PEEK_RANGE of a corner, that corner's circle
 * creeps out, up to PEEK_MAX when the mouse reaches the label. Over the label
 * it opens to just past its text (HUG_MARGIN beyond the text block). Once the
 * mouse is CLOSE_NEAR away from the text it starts to shrink, and past
 * CLOSE_FAR it closes.
 */
const PEEK_MAX = 150
const PEEK_RANGE_MIN = 220
const PEEK_RANGE_MAX = 340
const HUG_MARGIN = 112
const CLOSE_NEAR = 32
const CLOSE_FAR = 160
const PULL_SHRINK = 0.28
const BUTTON_SLOP = 8
const OPEN_MS = 1000
const PEEK_MS = 260
const PULL_MS = 320
const CLOSE_MS = 650

const panelLink =
  'inline-flex min-h-11 items-center gap-1 font-medium underline decoration-background/40 underline-offset-4 transition-colors hover:decoration-background'

type HoverMode = 'idle' | 'peek' | 'open' | 'closing'
type Hover = { corner: Corner | null; mode: HoverMode; peekR: number; pull: number; fullR: number }
const resting: Hover = { corner: null, mode: 'idle', peekR: 0, pull: 0, fullR: 0 }

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

function cornerPoint(corner: (typeof corners)[number]) {
  return {
    x: corner.x === 'left' ? 0 : window.innerWidth,
    y: corner.y === 'top' ? 0 : window.innerHeight,
  }
}

function distanceToRect(x: number, y: number, rect: DOMRect) {
  const dx = Math.max(rect.left - x, 0, x - rect.right)
  const dy = Math.max(rect.top - y, 0, y - rect.bottom)
  return Math.hypot(dx, dy)
}

/** Desktop pointer and room for the quarter circles. Touch screens get bottom sheets. */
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

function useRadius() {
  const [radius, setRadius] = useState(0)
  useEffect(() => {
    const update = () => setRadius(Math.hypot(window.innerWidth, window.innerHeight) * REACH)
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return radius
}

export function Landing(props: LandingProps) {
  const { profile } = props
  const desktop = useDesktop()
  const reduce = useReducedMotion()
  const radius = useRadius()
  const [open, setOpen] = useState<Corner | null>(null)

  // Hover state lives in a ref too, so the pointer listener reads it fresh.
  const [hover, setHover] = useState<Hover>(resting)
  const hoverRef = useRef<Hover>(resting)
  const modalRef = useRef<Corner | null>(null)
  modalRef.current = open
  const buttons = useRef<Partial<Record<Corner, HTMLButtonElement | null>>>({})
  const inners = useRef<Partial<Record<Corner, HTMLDivElement | null>>>({})
  const closeTimer = useRef<number>()

  const apply = useCallback((next: Hover) => {
    const prev = hoverRef.current
    if (
      prev.corner === next.corner &&
      prev.mode === next.mode &&
      Math.abs(prev.peekR - next.peekR) < 0.5 &&
      Math.abs(prev.pull - next.pull) < 0.01 &&
      Math.abs(prev.fullR - next.fullR) < 0.5
    )
      return
    hoverRef.current = next
    setHover(next)
  }, [])

  const closeHover = useCallback(() => {
    const h = hoverRef.current
    if (h.mode !== 'open') {
      if (h.mode === 'peek') apply({ ...h, mode: 'idle', peekR: 0 })
      return
    }
    apply({ ...h, mode: 'closing', pull: 0 })
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => apply(resting), CLOSE_MS)
  }, [apply])

  const showModal = useCallback(
    (corner: Corner) => {
      window.clearTimeout(closeTimer.current)
      apply(resting)
      setOpen(corner)
    },
    [apply],
  )

  // One pointer listener drives peek, open and close for all four corners.
  useEffect(() => {
    if (!desktop) {
      apply(resting)
      return
    }
    let frame = 0
    let x = 0
    let y = 0

    const update = () => {
      frame = 0
      if (modalRef.current) return
      const h = hoverRef.current

      if (h.mode === 'open' && h.corner) {
        const box = inners.current[h.corner]?.getBoundingClientRect()
        const d = box ? distanceToRect(x, y, box) : 0
        if (d > CLOSE_FAR) closeHover()
        else apply({ ...h, pull: clamp((d - CLOSE_NEAR) / (CLOSE_FAR - CLOSE_NEAR), 0, 1) })
        return
      }
      if (h.mode === 'closing') return

      for (const corner of corners) {
        const rect = buttons.current[corner.id]?.getBoundingClientRect()
        if (
          rect &&
          x >= rect.left - BUTTON_SLOP &&
          x <= rect.right + BUTTON_SLOP &&
          y >= rect.top - BUTTON_SLOP &&
          y <= rect.bottom + BUTTON_SLOP
        ) {
          const estimate = Math.hypot(window.innerWidth, window.innerHeight) * 0.55
          apply({ corner: corner.id, mode: 'open', peekR: h.peekR, pull: 0, fullR: h.fullR || estimate })
          return
        }
      }

      if (reduce) {
        if (h.mode !== 'idle') apply(resting)
        return
      }

      const range = clamp(Math.min(window.innerWidth, window.innerHeight) * 0.35, PEEK_RANGE_MIN, PEEK_RANGE_MAX)
      let best: Corner | null = null
      let bestD = range
      for (const corner of corners) {
        const p = cornerPoint(corner)
        const d = Math.hypot(x - p.x, y - p.y)
        if (d < bestD) {
          best = corner.id
          bestD = d
        }
      }
      if (best) {
        apply({ ...h, corner: best, mode: 'peek', peekR: PEEK_MAX * Math.pow(1 - bestD / range, 1.5), pull: 0 })
      } else if (h.mode === 'peek') {
        apply({ ...h, mode: 'idle', peekR: 0 })
      }
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      x = event.clientX
      y = event.clientY
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    const onOut = (event: MouseEvent) => {
      if (!event.relatedTarget) closeHover()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeHover()
    }

    document.addEventListener('pointermove', onMove)
    document.addEventListener('mouseout', onOut)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('mouseout', onOut)
      document.removeEventListener('keydown', onKey)
      window.cancelAnimationFrame(frame)
    }
  }, [desktop, reduce, apply, closeHover])

  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  // Once a panel is open, size its circle to hug the text instead of the screen.
  const openCorner = hover.mode === 'open' ? hover.corner : null
  useLayoutEffect(() => {
    if (!openCorner) return
    const el = inners.current[openCorner]
    if (!el) return
    const measure = () => {
      const h = hoverRef.current
      if (h.mode !== 'open' || h.corner !== openCorner) return
      const box = el.getBoundingClientRect()
      const diagonal = Math.hypot(window.innerWidth, window.innerHeight)
      apply({ ...h, fullR: Math.min(Math.hypot(box.width, box.height) + HUG_MARGIN, diagonal * 0.92) })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [openCorner, apply])

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-6 text-[15px] leading-relaxed">
      <Sky timeZone={profile.timeZone} />

      <div className="relative z-[1] text-center">
        <h1 className="font-semibold">{profile.name}</h1>
        <p>
          {profile.role} at {profile.employer}
        </p>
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

      <div className="fixed left-1/2 top-0 z-10 -translate-x-1/2 p-2 text-muted-foreground sm:p-4">
        <ThemeToggle />
      </div>

      {desktop &&
        corners.map((corner) => (
          <HoverPanel
            key={corner.id}
            corner={corner}
            hover={hover}
            reduce={reduce}
            innerRef={(el) => {
              inners.current[corner.id] = el
            }}
            onClose={closeHover}
          >
            <PanelBody corner={corner.id} {...props} />
          </HoverPanel>
        ))}

      {corners.map((corner) => {
        const peeking = hover.corner === corner.id && hover.mode === 'peek' && hover.peekR > 8
        return (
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
            className={cn(
              // White plus difference blending reads dark on the page and
              // light on the circle as it creeps under the label.
              'group fixed z-10 flex min-h-12 min-w-12 items-center gap-2 p-4 text-sm text-white mix-blend-difference transition-opacity duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none sm:p-6',
              peeking ? 'opacity-100' : 'opacity-60',
              corner.x === 'left' ? 'left-0' : 'right-0 flex-row-reverse',
              corner.y === 'top' ? 'top-0' : 'bottom-0',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'block size-3.5 shrink-0 border-current transition-[width,height] duration-300 ease-out group-hover:size-6 group-focus-visible:size-6',
                peeking && 'size-6',
                tickBorder[`${corner.x}-${corner.y}`],
              )}
            />
            <span className="group-focus-visible:underline group-focus-visible:underline-offset-4">{corner.label}</span>
          </button>
        )
      })}

      <SiteMenu desktop={desktop} />

      {corners.map((corner) => (
        <Panel
          key={corner.id}
          corner={corner}
          open={open === corner.id}
          quad={desktop}
          radius={radius}
          onClose={() => setOpen((was) => (was === corner.id ? null : was))}
        >
          <PanelBody corner={corner.id} {...props} />
        </Panel>
      ))}
    </div>
  )
}

/** The mouse-driven quarter circle: peeks, opens to hug its text, shrinks and closes. */
function HoverPanel({
  corner,
  hover,
  reduce,
  innerRef,
  onClose,
  children,
}: {
  corner: (typeof corners)[number]
  hover: Hover
  reduce: boolean
  innerRef: (el: HTMLDivElement | null) => void
  onClose: () => void
  children: ReactNode
}) {
  const active = hover.corner === corner.id
  const mode: HoverMode = active ? hover.mode : 'idle'
  const isOpen = mode === 'open'
  const mounted = isOpen || mode === 'closing'
  const title = corner.label.charAt(0).toUpperCase() + corner.label.slice(1)
  const ox = corner.x === 'left' ? '0px' : '100%'
  const oy = corner.y === 'top' ? '0px' : '100%'

  const r =
    mode === 'peek' ? hover.peekR : isOpen ? hover.fullR * (1 - PULL_SHRINK * hover.pull) : 0
  const transition = reduce
    ? 'none'
    : mode === 'open'
      ? hover.pull > 0
        ? `clip-path ${PULL_MS}ms cubic-bezier(0.2, 0.7, 0.3, 1)`
        : `clip-path ${OPEN_MS}ms cubic-bezier(0.25, 0.8, 0.25, 1)`
      : mode === 'closing'
        ? `clip-path ${CLOSE_MS}ms cubic-bezier(0.4, 0, 0.9, 0.6)`
        : `clip-path ${PEEK_MS}ms cubic-bezier(0.2, 0.7, 0.3, 1)`

  return (
    <div
      ref={(el) => el?.toggleAttribute('inert', !isOpen)}
      role={isOpen ? 'region' : undefined}
      aria-label={isOpen ? title : undefined}
      aria-hidden={isOpen ? undefined : true}
      className="fixed inset-0 bg-foreground text-background"
      style={{
        clipPath: `circle(${r}px at ${ox} ${oy})`,
        transition,
        zIndex: mounted ? 20 : 5,
        pointerEvents: isOpen ? 'auto' : 'none',
      }}
    >
      {mounted && (
        <div
          ref={innerRef}
          className={cn(
            'absolute flex max-h-[calc(100dvh-5rem)] w-[min(600px,48vw)] flex-col overflow-y-auto p-10 lg:p-12',
            corner.x === 'left' ? 'left-0' : 'right-0',
            corner.y === 'top' ? 'top-0' : 'bottom-0',
          )}
          style={{
            opacity: isOpen ? 1 : 0,
            transition: reduce ? 'none' : isOpen ? 'opacity 450ms ease 400ms' : 'opacity 150ms ease',
          }}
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

function Panel({
  corner,
  open,
  quad,
  radius,
  onClose,
  children,
}: {
  corner: (typeof corners)[number]
  open: boolean
  quad: boolean
  radius: number
  onClose: () => void
  children: ReactNode
}) {
  const title = corner.label.charAt(0).toUpperCase() + corner.label.slice(1)
  const ox = corner.x === 'left' ? '0%' : '100%'
  const oy = corner.y === 'top' ? '0%' : '100%'
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogPrimitive.Portal>
        {!quad && <DialogPrimitive.Overlay className="panel-overlay fixed inset-0 z-40 bg-black/30 dark:bg-black/50" />}
        <DialogPrimitive.Content
          id={`panel-${corner.id}`}
          aria-describedby={undefined}
          data-side="bottom"
          style={
            quad
              ? ({
                  '--ox': ox,
                  '--oy': oy,
                  clipPath: `circle(${radius}px at ${ox} ${oy})`,
                } as CSSProperties)
              : undefined
          }
          className={cn(
            'z-50 bg-foreground text-background focus:outline-none',
            quad
              ? 'quad fixed inset-0'
              : 'panel fixed inset-x-0 bottom-0 flex max-h-[85dvh] flex-col overflow-y-auto rounded-t-[22px] p-6 shadow-2xl',
          )}
        >
          <div
            className={cn(
              quad &&
                'quad-inner absolute flex max-h-[calc(100dvh-5rem)] w-[min(600px,48vw)] flex-col overflow-y-auto p-10 lg:p-12',
              quad && (corner.x === 'left' ? 'left-0' : 'right-0'),
              quad && (corner.y === 'top' ? 'top-0' : 'bottom-0'),
              !quad && 'flex flex-col',
            )}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <DialogPrimitive.Title className="text-sm font-semibold uppercase tracking-[0.14em] text-background/70">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Close className="-m-3 flex size-12 shrink-0 items-center justify-center rounded-full text-background/70 transition-colors hover:text-background focus-visible:outline-2 focus-visible:outline-background">
                <X className="size-5" aria-hidden="true" />
                <span className="sr-only">Close</span>
              </DialogPrimitive.Close>
            </div>
            {children}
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
        <ul className="grid grid-cols-3 gap-4">
          {resume.highlights.map((item, i) => (
            <li key={item.label}>
              <Counter
                value={item.value}
                suffix={item.suffix}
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
            <video
              src={`${clip.src}#t=0.1`}
              muted
              playsInline
              preload="metadata"
              aria-hidden="true"
              tabIndex={-1}
              className="absolute inset-0 size-full object-cover"
            />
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
