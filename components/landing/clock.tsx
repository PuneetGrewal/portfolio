'use client'

import { useEffect, useState } from 'react'

/**
 * Local time where Puneet is. Renders nothing on the server, so the HTML
 * never disagrees with the visitor's clock when React hydrates.
 */
export function Clock({ timeZone }: { timeZone: string }) {
  const [time, setTime] = useState<string | null>(null)

  useEffect(() => {
    const format = new Intl.DateTimeFormat('en-CA', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone,
    })
    const tick = () => setTime(format.format(new Date()))
    tick()
    const id = window.setInterval(tick, 30_000)
    return () => window.clearInterval(id)
  }, [timeZone])

  if (!time) return null

  return (
    <>
      {' · '}
      <time suppressHydrationWarning>{time}</time>
    </>
  )
}
