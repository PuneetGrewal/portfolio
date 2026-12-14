'use client'

import { useEffect, useState } from 'react'

/** True when the visitor asked their OS for less motion. False on the server. */
export function useReducedMotion() {
  const [reduce, setReduce] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduce(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return reduce
}
