'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import Image from 'next/image'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Play, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { formatAltitude, formatClipLength, type Clip, type Mountain, type Photo } from '@/lib/hobbies'
import { useReducedMotion } from '@/lib/use-reduced-motion'

export type ReelItem =
  | { kind: 'clip'; id: string; clip: Clip; number: number }
  | { kind: 'peak'; id: string; peak: Mountain }
  | { kind: 'photo'; id: string; photo: Photo }

const filters = [
  { type: null, name: 'All' },
  { type: 'tennis', name: 'Tennis', kind: 'clip' },
  { type: 'hikes', name: 'Hikes', kind: 'peak' },
  { type: 'photos', name: 'Photos', kind: 'photo' },
] as const

/** Reads `?type=` from the address. */
export function Reel({ items }: { items: ReelItem[] }) {
  const params = useSearchParams()
  return <ReelView items={items} type={params.get('type')} />
}

/** The reel for one filter. Also the static fallback, so the page has HTML before JS runs. */
export function ReelView({ items, type }: { items: ReelItem[]; type: string | null }) {
  const reduce = useReducedMotion()
  const stripRef = useRef<HTMLDivElement>(null)
  const [progress, setProgress] = useState(0)
  const [enlarged, setEnlarged] = useState<ReelItem | null>(null)

  const active = filters.find((f) => f.type === type) ?? filters[0]
  const shown = 'kind' in active ? items.filter((item) => item.kind === active.kind) : items

  // A new filter starts the strip from the beginning.
  useEffect(() => {
    stripRef.current?.scrollTo({ left: 0 })
    setProgress(0)
  }, [active.type])

  const onScroll = () => {
    const el = stripRef.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setProgress(max > 0 ? el.scrollLeft / max : 0)
  }

  const scroll = (by: number) =>
    stripRef.current?.scrollBy({ left: by, behavior: reduce ? 'auto' : 'smooth' })

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tighter">Off the clock</h1>
          <nav aria-label="Filter" className="mt-4 flex flex-wrap gap-2">
            {filters.map((filter) => {
              const current = filter.type === active.type
              return (
                <Link
                  key={filter.name}
                  href={filter.type ? `/hobbies?type=${filter.type}` : '/hobbies'}
                  scroll={false}
                  aria-current={current ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors',
                    current ? 'border-foreground bg-foreground text-background' : 'hover:bg-accent',
                  )}
                >
                  {filter.name}
                </Link>
              )
            })}
          </nav>
        </div>
        <div className="flex gap-2">
          <ArrowButton label="Scroll back" onClick={() => scroll(-420)} disabled={progress <= 0.001}>
            <ArrowLeft className="size-4" aria-hidden="true" />
          </ArrowButton>
          <ArrowButton label="Scroll on" onClick={() => scroll(420)} disabled={progress >= 0.999}>
            <ArrowRight className="size-4" aria-hidden="true" />
          </ArrowButton>
        </div>
      </div>

      <div
        ref={stripRef}
        onScroll={onScroll}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 sm:-mx-6 sm:scroll-px-6 sm:px-6"
      >
        {shown.map((item) => (
          <ReelCard key={item.id} item={item} reduce={reduce} onOpen={() => setEnlarged(item)} />
        ))}
      </div>

      <div className="mt-4 h-0.5 overflow-hidden rounded-full bg-border" aria-hidden="true">
        <div className="h-full origin-left bg-foreground" style={{ transform: `scaleX(${Math.max(progress, 0.04)})` }} />
      </div>

      <Lightbox item={enlarged} reduce={reduce} onClose={() => setEnlarged(null)} />
    </section>
  )
}

function ArrowButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex size-11 items-center justify-center rounded-full border transition-colors hover:bg-accent disabled:opacity-40 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  )
}

const card =
  'group relative h-[360px] max-w-[85vw] shrink-0 snap-start overflow-hidden rounded-[22px] bg-neutral-900 text-left text-white sm:h-[540px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground'
const caption = 'absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-5 pt-16'

function ReelCard({ item, reduce, onOpen }: { item: ReelItem; reduce: boolean; onOpen: () => void }) {
  if (item.kind === 'clip') return <ClipCard item={item} reduce={reduce} onOpen={onOpen} />

  if (item.kind === 'peak') {
    const { peak } = item
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Enlarge ${peak.name}, ${formatAltitude(peak.altitudeM)}`}
        className={card}
        style={{ aspectRatio: '3 / 4' }}
      >
        <Image src={peak.image} alt="" fill sizes="(min-width: 640px) 405px, 270px" className="object-cover" />
        <span className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-transparent" />
        <span className="absolute left-5 top-4 text-4xl font-semibold tracking-tight sm:text-5xl">
          {formatAltitude(peak.altitudeM)}
        </span>
        <span className={caption}>
          <span className="block font-medium">{peak.name}</span>
          <span className="block text-sm text-white/80">{peak.location}</span>
        </span>
      </button>
    )
  }

  const { photo } = item
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Enlarge ${photo.caption}`}
      className={card}
      style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
    >
      <Image
        src={photo.src}
        alt={`${photo.caption}, ${photo.location}`}
        fill
        sizes="(min-width: 640px) 405px, 270px"
        className="object-cover"
      />
      <span className={caption}>
        <span className="block font-medium">{photo.caption}</span>
        <span className="block text-sm text-white/80">{photo.location}</span>
      </span>
    </button>
  )
}

function ClipCard({
  item,
  reduce,
  onOpen,
}: {
  item: Extract<ReelItem, { kind: 'clip' }>
  reduce: boolean
  onOpen: () => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)

  // Plays only while mostly on screen, and never under reduced motion.
  useEffect(() => {
    const video = videoRef.current
    const el = ref.current
    if (!video || !el) return
    if (reduce) {
      video.pause()
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.6) video.play().catch(() => {})
        else video.pause()
      },
      { threshold: [0, 0.6, 1] },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [reduce])

  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      aria-label={`Enlarge tennis clip ${item.number}`}
      className={card}
      style={{ aspectRatio: '16 / 9' }}
    >
      <video
        ref={videoRef}
        src={`${item.clip.src}#t=0.1`}
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
        tabIndex={-1}
        className="absolute inset-0 size-full object-cover"
      />
      <span className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium backdrop-blur">
        <Play className="size-3 fill-current" aria-hidden="true" />
        {formatClipLength(item.clip.seconds)}
      </span>
      <span className={caption}>
        <span className="block font-medium">Tennis</span>
        <span className="block text-sm text-white/80">Clip {item.number}</span>
      </span>
    </button>
  )
}

/** One full-screen view for every card type. */
function Lightbox({ item, reduce, onClose }: { item: ReelItem | null; reduce: boolean; onClose: () => void }) {
  let title = ''
  let sub = ''
  if (item?.kind === 'clip') {
    title = 'Tennis'
    sub = `Clip ${item.number}`
  } else if (item?.kind === 'peak') {
    title = `${item.peak.name} · ${formatAltitude(item.peak.altitudeM)}`
    sub = item.peak.location
  } else if (item?.kind === 'photo') {
    title = item.photo.caption
    sub = item.photo.location
  }

  return (
    <DialogPrimitive.Root open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="panel-overlay fixed inset-0 z-40 bg-black/90" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="panel-overlay fixed inset-0 z-50 flex flex-col p-4 text-white focus:outline-none sm:p-8"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogPrimitive.Title className="font-medium">{title}</DialogPrimitive.Title>
              <p className="text-sm text-white/70">{sub}</p>
            </div>
            <DialogPrimitive.Close className="-m-2 flex size-12 shrink-0 items-center justify-center rounded-full text-white/80 hover:text-white focus-visible:outline-2 focus-visible:outline-white">
              <X className="size-6" aria-hidden="true" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          </div>
          <div className="relative mt-4 min-h-0 flex-1">
            {item?.kind === 'clip' && (
              <video
                src={item.clip.src}
                controls
                autoPlay={!reduce}
                playsInline
                className="absolute inset-0 size-full object-contain"
              />
            )}
            {item?.kind === 'peak' && (
              <Image src={item.peak.image} alt={item.peak.name} fill sizes="100vw" className="object-contain" />
            )}
            {item?.kind === 'photo' && (
              <Image src={item.photo.src} alt={item.photo.caption} fill sizes="100vw" className="object-contain" />
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
