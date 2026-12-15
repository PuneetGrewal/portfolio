'use client'

import { useEffect, useState } from 'react'

import { cn } from '@/lib/utils'

type Phase = 'dawn' | 'day' | 'dusk' | 'night'

const phases: Phase[] = ['dawn', 'day', 'dusk', 'night']

/** Which part of the day it is where Puneet lives. */
function phaseAt(timeZone: string, now = new Date()): Phase {
  const parts = new Intl.DateTimeFormat('en-CA', {
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
    timeZone,
  }).formatToParts(now)
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 12)
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0)
  const t = hour + minute / 60
  if (t >= 5 && t < 8) return 'dawn'
  if (t >= 8 && t < 17) return 'day'
  if (t >= 17 && t < 20) return 'dusk'
  return 'night'
}

/**
 * A faint sky tint at the top of the landing page that follows the time in
 * Victoria: warm at dawn, blue in the day, pink at dusk, deep blue at night.
 * It works in both themes and fades in after load, so the server never
 * guesses the time.
 */
export function Sky({ timeZone }: { timeZone: string }) {
  const [phase, setPhase] = useState<Phase | null>(null)

  useEffect(() => {
    const update = () => setPhase(phaseAt(timeZone))
    update()
    const id = window.setInterval(update, 5 * 60_000)
    return () => window.clearInterval(id)
  }, [timeZone])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
      {phases.map((p) => (
        <div
          key={p}
          className={cn('sky absolute inset-0 transition-opacity duration-[3000ms]', phase === p ? 'opacity-100' : 'opacity-0')}
          data-phase={p}
        />
      ))}
    </div>
  )
}
