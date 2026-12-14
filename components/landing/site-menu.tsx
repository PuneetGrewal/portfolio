'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'

import { profile } from '@/lib/profile'
import { cn } from '@/lib/utils'

const links = [
  { href: '/projects', label: 'projects' },
  { href: '/resume', label: 'resume' },
  { href: '/hobbies', label: 'hobbies' },
  { href: '/notes', label: 'notes' },
]

/**
 * The bottom-centre menu: three lines that open a list of every page. A
 * desktop pointer opens it on hover; touch and keyboard open it on press.
 */
export function SiteMenu({ desktop }: { desktop: boolean }) {
  const [open, setOpen] = useState(false)
  const closeTimer = useRef<number>()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  return (
    <div
      ref={wrapperRef}
      className="fixed bottom-0 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center pb-2 sm:pb-4"
      onPointerEnter={(event) => {
        if (!desktop || event.pointerType !== 'mouse') return
        window.clearTimeout(closeTimer.current)
        setOpen(true)
      }}
      onPointerLeave={(event) => {
        if (!desktop || event.pointerType !== 'mouse') return
        closeTimer.current = window.setTimeout(() => setOpen(false), 200)
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <nav
        id={menuId}
        aria-label="All pages"
        className={cn(
          'mb-1 rounded-2xl border bg-background px-2 py-2 text-sm shadow-lg transition duration-200',
          open ? 'visible translate-y-0 opacity-100' : 'invisible translate-y-1 opacity-0',
        )}
      >
        <ul className="flex flex-col items-stretch">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="flex min-h-11 items-center rounded-lg px-4 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                {link.label}
              </Link>
            </li>
          ))}
          <li>
            <a
              href={profile.links.github}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-11 items-center rounded-lg px-4 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              github ↗
            </a>
          </li>
        </ul>
      </nav>

      <button
        type="button"
        onClick={() => setOpen((was) => !was)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? 'Close menu' : 'All pages'}
        className="group flex size-12 flex-col items-center justify-center gap-[5px] text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-none"
      >
        <span
          className={cn(
            'block h-px w-5 bg-current transition-transform duration-200',
            open && 'translate-y-[6px] rotate-45',
          )}
        />
        <span className={cn('block h-px w-5 bg-current transition-opacity duration-200', open && 'opacity-0')} />
        <span
          className={cn(
            'block h-px w-5 bg-current transition-transform duration-200',
            open && '-translate-y-[6px] -rotate-45',
          )}
        />
      </button>
    </div>
  )
}
