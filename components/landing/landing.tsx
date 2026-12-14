'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { X } from 'lucide-react'

import { Counter } from '@/components/counter'
import { Clock } from '@/components/landing/clock'
import { SiteMenu } from '@/components/landing/site-menu'
import { ThemeToggle } from '@/components/theme-toggle'
import { cn } from '@/lib/utils'
import type { Site } from '@/lib/sites'
import type { Clip, Mountain, Photo } from '@/lib/hobbies'
import { formatAltitude } from '@/lib/hobbies'
import { resume } from '@/lib/resume'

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

/** How much of the diagonal the quarter circle covers. The rest is the opposite corner. */
const REACH = 0.84
const HOVER_OPEN_MS = 140
const HOVER_CLOSE_MS = 240

const panelLink =
  'inline-flex min-h-11 items-center gap-1 font-medium underline decoration-background/40 underline-offset-4 transition-colors hover:decoration-background'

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
  const radius = useRadius()
  const [open, setOpen] = useState<Corner | null>(null)
  const [via, setVia] = useState<'hover' | 'click'>('click')
  const openTimer = useRef<number>()

  const show = useCallback((corner: Corner, how: 'hover' | 'click') => {
    setVia(how)
    setOpen(corner)
  }, [])

  // While a panel opened by hover is up, close it once the pointer has been
  // outside its quarter circle for a moment.
  useEffect(() => {
    if (!open || via !== 'hover' || !desktop) return
    const corner = corners.find((c) => c.id === open)!
    let closeTimer: number | undefined

    const onMove = (event: PointerEvent) => {
      const ox = corner.x === 'left' ? 0 : window.innerWidth
      const oy = corner.y === 'top' ? 0 : window.innerHeight
      const inside = Math.hypot(event.clientX - ox, event.clientY - oy) <= radius
      if (inside) {
        window.clearTimeout(closeTimer)
        closeTimer = undefined
      } else if (closeTimer === undefined) {
        closeTimer = window.setTimeout(() => setOpen(null), HOVER_CLOSE_MS)
      }
    }

    document.addEventListener('pointermove', onMove)
    return () => {
      document.removeEventListener('pointermove', onMove)
      window.clearTimeout(closeTimer)
    }
  }, [open, via, desktop, radius])

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-6 text-[15px] leading-relaxed">
      <div className="text-center">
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

      {corners.map((corner) => (
        <button
          key={corner.id}
          type="button"
          onClick={() => show(corner.id, 'click')}
          onPointerEnter={(event) => {
            if (!desktop || event.pointerType !== 'mouse') return
            window.clearTimeout(openTimer.current)
            openTimer.current = window.setTimeout(() => show(corner.id, 'hover'), HOVER_OPEN_MS)
          }}
          onPointerLeave={() => window.clearTimeout(openTimer.current)}
          aria-expanded={open === corner.id}
          aria-controls={`panel-${corner.id}`}
          aria-haspopup="dialog"
          className={cn(
            'group fixed z-10 flex min-h-12 min-w-12 items-center gap-2 p-4 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-none sm:p-6',
            corner.x === 'left' ? 'left-0' : 'right-0 flex-row-reverse',
            corner.y === 'top' ? 'top-0' : 'bottom-0',
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'block size-3.5 shrink-0 border-current transition-[width,height] duration-300 ease-out group-hover:size-6 group-focus-visible:size-6',
              tickBorder[`${corner.x}-${corner.y}`],
            )}
          />
          <span className="group-focus-visible:underline group-focus-visible:underline-offset-4">{corner.label}</span>
        </button>
      ))}

      <SiteMenu desktop={desktop} />

      {corners.map((corner) => (
        <Panel
          key={corner.id}
          corner={corner}
          open={open === corner.id}
          quad={desktop}
          hover={via === 'hover'}
          radius={radius}
          onClose={() => setOpen((was) => (was === corner.id ? null : was))}
        >
          <PanelBody corner={corner.id} {...props} />
        </Panel>
      ))}
    </div>
  )
}

function Panel({
  corner,
  open,
  quad,
  hover,
  radius,
  onClose,
  children,
}: {
  corner: (typeof corners)[number]
  open: boolean
  quad: boolean
  hover: boolean
  radius: number
  onClose: () => void
  children: ReactNode
}) {
  const title = corner.label.charAt(0).toUpperCase() + corner.label.slice(1)
  const ox = corner.x === 'left' ? '0%' : '100%'
  const oy = corner.y === 'top' ? '0%' : '100%'
  // Hover keeps the page usable around the panel and focus where it was. A
  // click or Enter makes it a proper modal with focus inside.
  const modal = !(quad && hover)

  return (
    <DialogPrimitive.Root modal={modal} open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogPrimitive.Portal>
        {!quad && <DialogPrimitive.Overlay className="panel-overlay fixed inset-0 z-40 bg-black/30 dark:bg-black/50" />}
        <DialogPrimitive.Content
          id={`panel-${corner.id}`}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            if (!modal) event.preventDefault()
          }}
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
