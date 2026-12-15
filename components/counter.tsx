'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect
// Each digit sits in a window a little taller than the font, so no glyph
// bleeds into the next one, and every character shares one line height so
// the digits, commas and suffix sit on the same baseline.
const LINE = 1.2
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

/**
 * A number that rolls up digit by digit, like an odometer, the first time it
 * comes into view. The server renders the final number, so it reads right
 * without JavaScript and to screen readers; reduced motion skips the roll.
 */
export function Counter({
  value,
  suffix = '',
  className,
  delayMs = 0,
  grouping = true,
}: {
  value: number
  suffix?: string
  className?: string
  delayMs?: number
  /** False for years, so 2024 doesn't read 2,024. */
  grouping?: boolean
}) {
  const ref = useRef<HTMLSpanElement>(null)
  // 'final' on the server, 'zero' once hydrated and waiting, 'rolling' after.
  const [phase, setPhase] = useState<'final' | 'zero' | 'rolling'>('final')
  const text = value.toLocaleString('en-CA', { useGrouping: grouping })

  useIsoLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setPhase('zero')
  }, [])

  useEffect(() => {
    if (phase !== 'zero') return
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        window.setTimeout(() => setPhase('rolling'), delayMs)
      },
      { threshold: 0.6 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [phase, delayMs])

  const chars = text.split('')
  const digitCount = chars.filter((c) => /\d/.test(c)).length
  let seen = 0

  return (
    <span ref={ref} className={cn('inline-flex tabular-nums', className)}>
      <span className="sr-only">
        {text}
        {suffix}
      </span>
      <span aria-hidden="true" className="inline-flex items-start">
        {chars.map((char, i) => {
          if (!/\d/.test(char))
            return (
              <span key={i} className="block" style={{ height: `${LINE}em`, lineHeight: `${LINE}em` }}>
                {char}
              </span>
            )
          const digit = Number(char)
          // Leading digits roll for longer, so the number settles left to right.
          const order = seen++
          const shown = phase === 'zero' ? 0 : digit
          return (
            <span key={i} className="relative block overflow-hidden" style={{ height: `${LINE}em` }}>
              <span
                className="block"
                style={{
                  transform: `translateY(-${shown * LINE}em)`,
                  transition:
                    phase === 'rolling'
                      ? `transform ${1100 + (digitCount - order) * 250}ms cubic-bezier(0.2, 0.8, 0.2, 1)`
                      : 'none',
                }}
              >
                {DIGITS.map((d) => (
                  <span key={d} className="block" style={{ height: `${LINE}em`, lineHeight: `${LINE}em` }}>
                    {d}
                  </span>
                ))}
              </span>
            </span>
          )
        })}
        {suffix && (
          <span className="block" style={{ height: `${LINE}em`, lineHeight: `${LINE}em` }}>
            {suffix}
          </span>
        )}
      </span>
    </span>
  )
}
