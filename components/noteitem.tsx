'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Download, FileText, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Note } from '@/lib/notes'

// One spring for the card-to-lightbox morph and back, so opening and closing
// feel like the same gesture.
const morph = { type: 'spring', stiffness: 260, damping: 30 } as const

export function NoteItem({ note }: { note: Note }) {
  const [isOpen, setIsOpen] = useState(false)
  const [isSharp, setIsSharp] = useState(false)

  const details = [
    note.date,
    note.pages.length
      ? `${note.pages.length} ${note.pages.length === 1 ? 'page' : 'pages'}`
      : null,
    note.size,
  ].filter(Boolean)

  useEffect(() => {
    if (!isOpen) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }

    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen])

  const open = () => {
    setIsSharp(false)
    setIsOpen(true)
  }

  return (
    <>
      {/* An app icon: the top of page one in a rounded square, the title
          under it. On a desktop pointer the icon grows into the whole first
          page; a click (or tap) opens every page. */}
      <div className="note-app relative">
        <button
          type="button"
          onClick={open}
          aria-label={`Preview ${note.title}, ${details.join(', ')}`}
          className="note-app-icon group absolute left-1/2 top-0 z-0 block -translate-x-1/2 overflow-hidden rounded-[22%] border border-neutral-200 bg-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-800 dark:focus-visible:outline-neutral-100"
        >
          {note.thumb ? (
            <motion.img
              layoutId={`note-page-${note.slug}`}
              src={note.thumb.src}
              alt=""
              width={note.thumb.width}
              height={note.thumb.height}
              loading="lazy"
              className="size-full object-cover object-top"
            />
          ) : (
            <span className="flex size-full items-center justify-center">
              <FileText className="h-8 w-8 text-neutral-500" />
            </span>
          )}
          <span className="note-app-details pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 pt-10 text-left text-white">
            <span className="block text-sm font-medium leading-snug">{note.title}</span>
            <span className="block text-xs text-white/80">{details.join(' · ')}</span>
          </span>
        </button>
        <p className="mt-2 line-clamp-2 text-center text-xs leading-snug text-neutral-700 dark:text-neutral-300">
          {note.title}
        </p>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-black/80 backdrop-blur-xs p-4 sm:p-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setIsOpen(false)}
          >
            <motion.button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close preview"
              className="fixed right-4 top-4 z-10 rounded-full p-2 text-white transition-colors hover:bg-white/20"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <X className="h-6 w-6" />
            </motion.button>

            <div
              className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4"
              onClick={(event) => event.stopPropagation()}
            >
              {note.pages.map((page, index) => {
                const isFirst = index === 0

                return (
                  <motion.div
                    key={page.src}
                    // Only page one morphs out of the card; the rest just fade
                    // in underneath it.
                    layoutId={isFirst ? `note-page-${note.slug}` : undefined}
                    initial={isFirst ? undefined : { opacity: 0, y: 12 }}
                    animate={isFirst ? undefined : { opacity: 1, y: 0 }}
                    transition={isFirst ? morph : { delay: 0.15 }}
                    className="relative w-full overflow-hidden rounded-xl bg-white shadow-2xl"
                  >
                    {/* The card's thumbnail scales up first so the morph has
                        something to show, then the full render fades in. */}
                    {isFirst && note.thumb && (
                      <img
                        src={note.thumb.src}
                        alt=""
                        aria-hidden
                        className="h-auto w-full"
                      />
                    )}
                    <img
                      src={page.src}
                      alt={`${note.title}, page ${index + 1}`}
                      width={page.width}
                      height={page.height}
                      onLoad={isFirst ? () => setIsSharp(true) : undefined}
                      className={
                        isFirst && note.thumb
                          ? `absolute inset-0 h-full w-full transition-opacity duration-200 ${
                              isSharp ? 'opacity-100' : 'opacity-0'
                            }`
                          : 'h-auto w-full'
                      }
                    />
                  </motion.div>
                )
              })}

              <motion.div
                className="flex flex-wrap justify-center gap-2 pb-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 }}
              >
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                  className="h-11 sm:h-8 border-white/30 bg-transparent text-white hover:bg-white hover:text-black focus-visible:ring-white"
                >
                  <a href={note.file} download>
                    <Download />
                    Download PDF
                  </a>
                </Button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
