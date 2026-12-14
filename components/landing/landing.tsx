'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import Image from 'next/image'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { X } from 'lucide-react'

import { Clock } from '@/components/landing/clock'
import { cn } from '@/lib/utils'
import type { Site } from '@/lib/sites'
import type { Clip, Mountain, Photo } from '@/lib/hobbies'
import { formatAltitude } from '@/lib/hobbies'
import type { NoteImage } from '@/lib/notes'

type Corner = 'work' | 'notes' | 'clock' | 'contact'

export type LandingNote = {
  slug: string
  title: string
  file: string
  thumb?: NoteImage
}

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
  notes: LandingNote[]
  noteCount: number
  clip: Clip
  peak: Mountain
  photos: Photo[]
}

const corners: {
  id: Corner
  label: string
  position: string
  tick: string
}[] = [
  { id: 'work', label: 'work', position: 'left-0 top-0', tick: 'border-l border-t' },
  { id: 'notes', label: 'notes', position: 'right-0 top-0 flex-row-reverse', tick: 'border-r border-t' },
  { id: 'clock', label: 'off the clock', position: 'bottom-0 left-0', tick: 'border-b border-l' },
  { id: 'contact', label: 'contact', position: 'bottom-0 right-0 flex-row-reverse', tick: 'border-b border-r' },
]

const panelLayout: Record<Corner, { side: 'left' | 'right' | 'bottom'; className: string }> = {
  work: {
    side: 'left',
    className: 'sm:inset-y-0 sm:left-0 sm:right-auto sm:h-full sm:max-h-none sm:w-[560px] sm:rounded-none',
  },
  notes: {
    side: 'right',
    className: 'sm:inset-y-0 sm:right-0 sm:left-auto sm:h-full sm:max-h-none sm:w-[480px] sm:rounded-none',
  },
  clock: {
    side: 'bottom',
    className: 'sm:h-[380px]',
  },
  contact: {
    side: 'bottom',
    className:
      'sm:bottom-4 sm:right-4 sm:left-auto sm:h-[340px] sm:w-[420px] sm:rounded-[22px]',
  },
}

const panelLink =
  'inline-flex min-h-11 items-center gap-1 font-medium underline decoration-background/40 underline-offset-4 transition-colors hover:decoration-background'

export function Landing(props: LandingProps) {
  const { profile } = props
  const [open, setOpen] = useState<Corner | null>(null)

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
          <a href="/notes">notes</a>
          <a href="/hobbies">off the clock</a>
          <a href="/resume">resume</a>
          <a href="/home">see everything</a>
        </nav>
      </noscript>

      {corners.map((corner) => (
        <button
          key={corner.id}
          type="button"
          onClick={() => setOpen(corner.id)}
          aria-expanded={open === corner.id}
          aria-controls={`panel-${corner.id}`}
          aria-haspopup="dialog"
          className={cn(
            'group fixed z-10 flex min-h-12 min-w-12 items-center gap-2 p-4 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-none sm:p-6',
            corner.position,
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'block size-3.5 shrink-0 border-current transition-[width,height] duration-300 ease-out group-hover:size-6 group-focus-visible:size-6',
              corner.tick,
            )}
          />
          <span className="group-focus-visible:underline group-focus-visible:underline-offset-4">
            {corner.label}
          </span>
        </button>
      ))}

      <Link
        href="/home"
        className="fixed bottom-0 left-1/2 z-10 flex min-h-12 -translate-x-1/2 items-center px-4 pb-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:text-foreground focus-visible:underline focus-visible:outline-none sm:pb-3"
      >
        see everything
      </Link>

      <Panel corner="work" title="Work" open={open} onOpenChange={setOpen}>
        <p className="max-w-md text-background/70">
          Sites I&apos;ve built for real businesses.
        </p>
        <ul className="mt-6 space-y-5">
          {props.sites.map((site) => (
            <li key={site.slug}>
              <a
                href={site.url}
                target="_blank"
                rel="noreferrer"
                className="group flex gap-4 rounded-xl p-1 -m-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-background"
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
                  <span className="block text-sm text-background/70">{site.category}</span>
                  <StatusLine site={site} />
                </span>
              </a>
            </li>
          ))}
        </ul>
        <Link href="/projects" className={cn(panelLink, 'mt-6')}>
          All projects →
        </Link>
      </Panel>

      <Panel corner="notes" title={`Notes · ${props.noteCount}`} open={open} onOpenChange={setOpen}>
        <p className="text-background/70">
          Handwritten notes from teaching at Math4Me. Each opens as a PDF.
        </p>
        <ul className="mt-6 grid grid-cols-3 gap-3">
          {props.notes.map((note) => (
            <li key={note.slug}>
              <a
                href={note.file}
                target="_blank"
                rel="noreferrer"
                className="group block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-background"
              >
                <span className="relative block aspect-[640/905] overflow-hidden rounded-md bg-white">
                  {note.thumb && (
                    <Image src={note.thumb.src} alt="" fill sizes="140px" className="object-cover object-top" />
                  )}
                </span>
                <span className="mt-1.5 line-clamp-2 block text-xs leading-snug text-background/80 group-hover:underline">
                  {note.title}
                </span>
              </a>
            </li>
          ))}
        </ul>
        <Link href="/notes" className={cn(panelLink, 'mt-6')}>
          All notes →
        </Link>
      </Panel>

      <Panel corner="clock" title="Off the clock" open={open} onOpenChange={setOpen}>
        <div className="no-scrollbar -mx-6 flex gap-3 overflow-x-auto px-6 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
          <ClockCard caption="Tennis" sub="Clip, muted">
            <video
              src={`${props.clip.src}#t=0.1`}
              muted
              playsInline
              preload="metadata"
              aria-hidden="true"
              tabIndex={-1}
              className="absolute inset-0 size-full object-cover"
            />
          </ClockCard>
          <ClockCard caption={props.peak.name} sub={`${formatAltitude(props.peak.altitudeM)} · highest so far`}>
            <Image src={props.peak.image} alt="" fill sizes="(min-width: 640px) 25vw, 200px" className="object-cover" />
          </ClockCard>
          {props.photos.map((photo) => (
            <ClockCard key={photo.src} caption={photo.caption} sub={photo.location}>
              <Image src={photo.src} alt="" fill sizes="(min-width: 640px) 25vw, 200px" className="object-cover" />
            </ClockCard>
          ))}
        </div>
        <Link href="/hobbies" className={cn(panelLink, 'mt-4')}>
          Open the reel →
        </Link>
      </Panel>

      <Panel corner="contact" title="Contact" open={open} onOpenChange={setOpen}>
        <p className="text-background/70">The quickest way to reach me.</p>
        <ul className="mt-4 space-y-1">
          {profile.links.email && (
            <li>
              <a href={`mailto:${profile.links.email}`} className={panelLink}>
                {profile.links.email}
              </a>
            </li>
          )}
          <li>
            <a href={profile.links.github} target="_blank" rel="noreferrer" className={panelLink}>
              GitHub ↗
            </a>
          </li>
          {profile.links.linkedin && (
            <li>
              <a href={profile.links.linkedin} target="_blank" rel="noreferrer" className={panelLink}>
                LinkedIn ↗
              </a>
            </li>
          )}
          <li>
            <a href={profile.links.resume} className={panelLink}>
              Resume (PDF) ↓
            </a>
          </li>
        </ul>
      </Panel>
    </div>
  )
}

function Panel({
  corner,
  title,
  open,
  onOpenChange,
  children,
}: {
  corner: Corner
  title: string
  open: Corner | null
  onOpenChange: (corner: Corner | null) => void
  children: ReactNode
}) {
  const layout = panelLayout[corner]

  return (
    <DialogPrimitive.Root open={open === corner} onOpenChange={(isOpen) => onOpenChange(isOpen ? corner : null)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="panel-overlay fixed inset-0 z-40 bg-black/20 dark:bg-black/50" />
        <DialogPrimitive.Content
          id={`panel-${corner}`}
          data-side={layout.side}
          aria-describedby={undefined}
          className={cn(
            'panel fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col overflow-y-auto rounded-t-[22px] bg-foreground p-6 text-background shadow-2xl focus:outline-none sm:p-8',
            layout.className,
          )}
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <DialogPrimitive.Title className="text-sm font-semibold uppercase tracking-[0.14em] text-background/70">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close className="-m-3 flex size-12 shrink-0 items-center justify-center rounded-full text-background/70 transition-colors hover:text-background focus-visible:outline-2 focus-visible:outline-background">
              <X className="size-5" aria-hidden="true" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          </div>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function ClockCard({ caption, sub, children }: { caption: string; sub: string; children: ReactNode }) {
  return (
    <figure className="w-[200px] shrink-0 sm:w-auto">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-background/10 sm:aspect-auto sm:h-[200px]">
        {children}
      </div>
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
      <span
        aria-hidden="true"
        className={cn('size-1.5 rounded-full', live ? 'bg-emerald-500' : 'bg-amber-500')}
      />
      {live ? `Live at ${site.host}` : 'Preview build'}
    </span>
  )
}
