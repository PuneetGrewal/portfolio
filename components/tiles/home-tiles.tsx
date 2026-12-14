'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import Image from 'next/image'
import Link from 'next/link'
import { useRef } from 'react'
import { X } from 'lucide-react'

import { About } from '@/components/about'
import { FlipTile, TilesPauseButton, TilesPauseProvider } from '@/components/flip-tile'
import { StatusLine } from '@/components/landing/landing'
import type { LandingProps } from '@/components/landing/landing'
import { cn } from '@/lib/utils'
import type { Clip, Mountain, Photo } from '@/lib/hobbies'
import { formatAltitude } from '@/lib/hobbies'
import type { Site } from '@/lib/sites'
import type { NoteImage } from '@/lib/notes'
import { useReducedMotion } from '@/lib/use-reduced-motion'

export type TileNote = { slug: string; title: string; file: string; thumb?: NoteImage }

type HomeTilesProps = {
  profile: LandingProps['profile']
  sites: Site[]
  notes: TileNote[]
  photos: Photo[]
  peaks: Mountain[]
  clip: Clip
}

const tile = 'relative overflow-hidden rounded-[22px]'
const plain = 'border bg-card text-card-foreground'
const label = 'text-xs font-medium uppercase tracking-[0.14em]'
const pill =
  'inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors'

export function HomeTiles({ profile, sites, notes, photos, peaks, clip }: HomeTilesProps) {
  const resumeLines = [
    { key: 'Education', value: 'CS at UVic, minor in Business' },
    { key: 'Experience', value: 'Two co-op terms at Lantronix' },
    { key: 'Now', value: `${profile.role} at ${profile.employer}` },
  ]

  return (
    <TilesPauseProvider>
      <div className="mb-4 flex justify-end">
        <TilesPauseButton />
      </div>

      <div className="grid grid-flow-dense auto-rows-[200px] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Intro */}
        <section className={cn(tile, plain, 'row-span-2 flex flex-col p-6 sm:col-span-2 sm:p-8')}>
          <p className={cn(label, 'text-muted-foreground')}>{profile.location}</p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Hi, I&apos;m Puneet.</h1>
          <p className="mt-3 max-w-md text-muted-foreground">
            I&apos;m a software developer in Victoria, BC. I studied Computer Science at UVic, with a minor in
            Business.
          </p>
          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            <a href={profile.links.resume} className={cn(pill, 'bg-foreground text-background hover:opacity-90')}>
              Resume ↓
            </a>
            <a
              href={profile.links.github}
              target="_blank"
              rel="noreferrer"
              className={cn(pill, 'border hover:bg-accent')}
            >
              GitHub ↗
            </a>
            <AboutDialog />
          </div>
        </section>

        {/* Live sites */}
        <FlipTile
          label="Live sites"
          items={sites}
          intervalMs={5000}
          dots
          className="row-span-2 sm:col-span-2"
          render={(site) => (
            <a
              href={site.url}
              target="_blank"
              rel="noreferrer"
              className={cn(plain, 'group flex size-full flex-col rounded-[22px] p-6 sm:p-8')}
            >
              <span className={cn(label, 'text-muted-foreground')}>Live sites</span>
              <span className="mt-3 block text-2xl font-semibold tracking-tight group-hover:underline group-hover:underline-offset-4">
                {site.name}
              </span>
              <span className="block text-sm text-muted-foreground">{site.category}</span>
              <StatusLine
                site={site}
                className={site.status === 'live' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}
              />
              <span className="relative -mb-6 mt-5 block flex-1 overflow-hidden rounded-t-xl border border-b-0 sm:-mb-8">
                <Image
                  src={site.screenshot.src}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 540px, (min-width: 640px) 50vw, 100vw"
                  className="object-cover object-top"
                />
              </span>
            </a>
          )}
        />

        {/* Right now */}
        <section className={cn(tile, 'flex flex-col bg-primary p-6 text-primary-foreground dark:bg-[#2f6fd0]')}>
          <p className={cn(label, 'opacity-80')}>Right now</p>
          <p className="mt-3 font-semibold leading-snug">The parent portal at {profile.employer}</p>
          <p className="mt-auto text-sm opacity-90">600+ automated tests gate every merge.</p>
        </section>

        {/* Notes */}
        <FlipTile
          label="Notes"
          items={notes}
          intervalMs={3000}
          offsetMs={700}
          axis="x"
          className="row-span-2"
          render={(note, index) => (
            <a
              href={note.file}
              target="_blank"
              rel="noreferrer"
              className={cn(plain, 'group flex size-full flex-col p-5')}
            >
              <span className={cn(label, 'text-muted-foreground')}>Notes</span>
              <span className="relative mt-3 block flex-1 overflow-hidden rounded-lg border bg-white">
                {note.thumb && (
                  <Image
                    src={note.thumb.src}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 260px, (min-width: 640px) 45vw, 90vw"
                    className="object-cover object-top"
                  />
                )}
              </span>
              <span className="mt-3 line-clamp-1 block font-medium group-hover:underline group-hover:underline-offset-4">
                {note.title}
              </span>
              <span className="block text-xs text-muted-foreground">
                {index + 1} / {notes.length} · PDF
              </span>
            </a>
          )}
        />

        {/* Photos */}
        <FlipTile
          label="Photos"
          items={photos}
          intervalMs={4000}
          offsetMs={1400}
          className="sm:col-span-2"
          render={(photo) => (
            <Link href="/hobbies?type=photos" className="group block size-full bg-neutral-900">
              <Image
                src={photo.src}
                alt={`${photo.caption}, ${photo.location}`}
                fill
                sizes="(min-width: 1024px) 540px, (min-width: 640px) 100vw, 100vw"
                className="object-cover"
              />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-5 pt-12 text-white">
                <span className="block font-medium">{photo.caption}</span>
                <span className="block text-sm text-white/80">{photo.location}</span>
              </span>
            </Link>
          )}
        />

        {/* Tennis */}
        <TennisTile clip={clip} />

        {/* Peaks */}
        <FlipTile
          label="Peaks"
          items={peaks}
          intervalMs={4000}
          offsetMs={2100}
          render={(peak) => (
            <Link href="/hobbies?type=hikes" className="block size-full bg-neutral-900">
              <Image
                src={peak.image}
                alt={`${peak.name}, ${peak.location}`}
                fill
                sizes="(min-width: 1024px) 270px, (min-width: 640px) 50vw, 100vw"
                className="object-cover"
              />
              <span className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/60" />
              <span className="absolute left-5 top-4 text-3xl font-semibold tracking-tight text-white">
                {formatAltitude(peak.altitudeM)}
              </span>
              <span className="absolute bottom-4 left-5 text-sm font-medium text-white">{peak.name}</span>
            </Link>
          )}
        />

        {/* Resume */}
        <FlipTile
          label="Resume"
          items={resumeLines}
          intervalMs={6000}
          offsetMs={300}
          axis="x"
          render={(line) => (
            <div className={cn(plain, 'flex size-full flex-col p-6')}>
              <span className={cn(label, 'text-muted-foreground')}>{line.key}</span>
              <span className="mt-3 font-semibold leading-snug">{line.value}</span>
              <a href={profile.links.resume} className="mt-auto inline-flex min-h-11 items-end text-sm underline underline-offset-4">
                Resume PDF ↓
              </a>
            </div>
          )}
        />

        {/* Off the clock */}
        <section className={cn(tile, 'flex flex-col bg-secondary p-6 text-secondary-foreground sm:col-span-2 dark:bg-[#0b7d73]')}>
          <p className={cn(label, 'opacity-80')}>Off the clock</p>
          <p className="mt-3 font-semibold">Tennis, hikes around BC and Alberta, and photos from both.</p>
          <div className="mt-auto flex flex-wrap gap-2">
            {[
              ['Tennis', 'tennis'],
              ['Hikes', 'hikes'],
              ['Photos', 'photos'],
            ].map(([name, type]) => (
              <Link key={type} href={`/hobbies?type=${type}`} className={cn(pill, 'bg-white/15 hover:bg-white/25')}>
                {name}
              </Link>
            ))}
            <Link href="/hobbies" className={cn(pill, 'hover:bg-white/15')}>
              All →
            </Link>
          </div>
        </section>

        {/* Self-hosted */}
        <section className={cn(tile, plain, 'flex flex-col p-6')}>
          <p className={cn(label, 'text-muted-foreground')}>Self-hosted</p>
          <p className="mt-3 font-semibold leading-snug">Some of these sites run on a Mac mini at home.</p>
          <Link href="/live" className="mt-auto inline-flex min-h-11 items-end text-sm underline underline-offset-4">
            See the live sites
          </Link>
        </section>

        {/* Say hi */}
        <section className={cn(tile, 'flex flex-col bg-foreground p-6 text-background')}>
          <p className={cn(label, 'opacity-70')}>Say hi</p>
          <ul className="mt-auto space-y-0.5 text-sm">
            {profile.links.email && (
              <li>
                <a href={`mailto:${profile.links.email}`} className="inline-flex min-h-11 items-center underline underline-offset-4">
                  Email
                </a>
              </li>
            )}
            {profile.links.linkedin && (
              <li>
                <a href={profile.links.linkedin} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4">
                  LinkedIn ↗
                </a>
              </li>
            )}
            <li>
              <a href={profile.links.github} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4">
                GitHub ↗
              </a>
            </li>
          </ul>
        </section>
      </div>
    </TilesPauseProvider>
  )
}

function TennisTile({ clip }: { clip: Clip }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const reduce = useReducedMotion()

  const play = () => {
    if (!reduce) videoRef.current?.play().catch(() => {})
  }
  const stop = () => videoRef.current?.pause()

  return (
    <Link
      href="/hobbies?type=tennis"
      onPointerEnter={play}
      onPointerLeave={stop}
      onFocus={play}
      onBlur={stop}
      className={cn(tile, 'block bg-neutral-900')}
    >
      <video
        ref={videoRef}
        src={`${clip.src}#t=0.1`}
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover"
      />
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-5 pt-10 text-white">
        <span className="block font-medium">Tennis</span>
        <span className="block text-sm text-white/80">{reduce ? 'Open the clips' : 'Hover to play'}</span>
      </span>
    </Link>
  )
}

function AboutDialog() {
  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger className={cn(pill, 'hover:bg-accent')}>More about me</DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="panel-overlay fixed inset-0 z-40 bg-black/40" />
        <DialogPrimitive.Content
          data-side="center"
          aria-describedby={undefined}
          className="panel fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-[22px] bg-background p-6 text-foreground shadow-2xl focus:outline-none sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[560px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[22px] sm:p-8"
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <DialogPrimitive.Title className="text-lg font-semibold">About me</DialogPrimitive.Title>
            <DialogPrimitive.Close className="-m-3 flex size-12 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground">
              <X className="size-5" aria-hidden="true" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          </div>
          <About />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
