'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTheme } from 'next-themes'
import { Cloud, CloudLightning, CloudRain, CloudSnow, Moon, Sun } from 'lucide-react'

import { clockIn, daylight } from '@/lib/daylight'
import { cn } from '@/lib/utils'

/** What the sky shows. Storm is rain with the odd flash of lightning. */
export type Scene = 'clear' | 'clouds' | 'rain' | 'storm' | 'snow'
export type WeatherPick = 'live' | 'clear' | 'clouds' | 'rain' | 'snow'

const picks: WeatherPick[] = ['live', 'clear', 'clouds', 'rain', 'snow']
const PICK_KEY = 'weather-pick'

/** WMO weather codes, as Open-Meteo reports them, to a scene. */
export function sceneFromCode(code: number | null): Scene {
  if (code === null) return 'clear'
  if (code <= 1) return 'clear'
  if (code <= 48) return 'clouds'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  if (code >= 95) return 'storm'
  return 'rain'
}

export function sceneFromPick(pick: WeatherPick, live: Scene): Scene {
  if (pick === 'live') return live
  // Picked rain gets the occasional flash of lightning; live rain only does in a storm.
  if (pick === 'rain') return 'storm'
  return pick
}

/** The current weather where Puneet is, refreshed every 15 minutes. */
export function useLiveWeather() {
  const [scene, setScene] = useState<Scene | null>(null)
  useEffect(() => {
    let cancelled = false
    const load = () =>
      fetch('/api/weather')
        .then((res) => (res.ok ? res.json() : { code: null }))
        .then((data: { code: number | null }) => !cancelled && setScene(sceneFromCode(data.code)))
        .catch(() => !cancelled && setScene('clear'))
    load()
    const id = window.setInterval(load, 15 * 60_000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])
  return scene
}

/** The visitor's weather pick, kept for the rest of their visit. */
export function useWeatherPick() {
  const [pick, setPick] = useState<WeatherPick>('live')
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PICK_KEY) as WeatherPick | null
      if (saved && picks.includes(saved)) setPick(saved)
    } catch {}
  }, [])
  const choose = (next: WeatherPick) => {
    setPick(next)
    try {
      sessionStorage.setItem(PICK_KEY, next)
    } catch {}
  }
  return [pick, choose] as const
}

function useDark() {
  const { resolvedTheme } = useTheme()
  return resolvedTheme === 'dark'
}

/**
 * The sky behind the landing page. The time in Vancouver sets the light: a
 * warm glow rising at dawn, a soft sun in the day, a pink glow at dusk and
 * darkness with stars at night. The weather adds clouds, rain or snow.
 */
export function Sky({ timeZone, scene, reduce }: { timeZone: string; scene: Scene; reduce: boolean }) {
  const dark = useDark()
  const [light, setLight] = useState<ReturnType<typeof daylight> | null>(null)

  useEffect(() => {
    const update = () => setLight(daylight(clockIn(timeZone)))
    update()
    const id = window.setInterval(update, 60_000)
    return () => window.clearInterval(id)
  }, [timeZone])

  const w = light ?? { dawn: 0, day: 0, dusk: 0, night: 0 }
  const overcast = scene === 'clear' ? 0 : scene === 'clouds' ? 0.6 : 1
  // In light mode at night (the visitor's pick) the sky reads as day.
  const layers: Record<string, number> = dark
    ? {
        'dusk-dark': w.dusk * (1 - overcast * 0.5),
        'overcast-dark': overcast * 0.8,
      }
    : {
        dawn: w.dawn * (1 - overcast * 0.6),
        day: (w.day + w.night) * (1 - overcast),
        dusk: w.dusk * (1 - overcast * 0.6),
        overcast,
      }
  const stars = dark ? (1 - w.dusk * 0.7) * (scene === 'clear' ? 1 : scene === 'clouds' ? 0.35 : 0) : 0
  const clouds = scene === 'clouds' ? 1 : scene === 'snow' ? 0.6 : scene === 'clear' ? 0 : 0.8

  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none fixed inset-0 z-0 transition-opacity duration-1000', light ? 'opacity-100' : 'opacity-0')}
    >
      {Object.entries(layers).map(([name, opacity]) => (
        <div
          key={name}
          className="sky absolute inset-0 transition-opacity duration-[2000ms]"
          data-sky={name}
          style={{ opacity }}
        />
      ))}
      <div className="absolute inset-0 transition-opacity duration-[2000ms]" style={{ opacity: clouds }}>
        <div className="sky-cloud" style={{ '--top': '5%', '--dur': '150s', '--delay': '-40s' } as CSSProperties} />
        <div className="sky-cloud" style={{ '--top': '15%', '--dur': '210s', '--delay': '-150s' } as CSSProperties} />
        <div className="sky-cloud" style={{ '--top': '26%', '--dur': '180s', '--delay': '-95s' } as CSSProperties} />
      </div>
      <WeatherCanvas scene={scene} dark={dark} stars={stars} reduce={reduce} />
    </div>
  )
}

const rand = (min: number, max: number) => min + Math.random() * (max - min)

type Star = { x: number; y: number; r: number; a: number; speed: number; phase: number }
type Drop = { x: number; y: number; v: number; len: number }
type Flake = { x: number; y: number; r: number; v: number; a: number; phase: number; amp: number; freq: number }
type Bit = { x: number; y: number; vx: number; vy: number; age: number }
type Ripple = { x: number; age: number }
type Streak = { x: number; y: number; dx: number; dy: number; age: number }

const SPLASH_LIFE = 0.35
const RIPPLE_LIFE = 0.6
const STREAK_LIFE = 0.9

/** Stars, shooting stars, rain with splashes and a puddle, lightning and snow, on one canvas. */
function WeatherCanvas({ scene, dark, stars, reduce }: { scene: Scene; dark: boolean; stars: number; reduce: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const props = useRef({ scene, dark, stars, reduce })
  props.current = { scene, dark, stars, reduce }

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    let w = 0
    let h = 0
    let starList: Star[] = []
    let drops: Drop[] = []
    let flakes: Flake[] = []
    let bits: Bit[] = []
    let ripples: Ripple[] = []
    let streak: Streak | null = null
    let flashes: { at: number; a: number }[] = []
    let puddle = 0
    let started = performance.now()
    let nextStreak = started + rand(5_000, 12_000)
    let nextFlash = started + rand(4_000, 9_000)
    let last = started
    let frame = 0

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      // Sparse on purpose: about 55 stars on a laptop screen, most near the top.
      starList = Array.from({ length: Math.round((w * h) / 24_000) }, () => ({
        x: rand(0, w),
        y: Math.pow(Math.random(), 1.6) * h * 0.8,
        r: rand(0.35, 1.05),
        a: rand(0.35, 0.9),
        speed: rand(0.4, 1.4),
        phase: rand(0, Math.PI * 2),
      }))
    }

    const dropTarget = () => Math.round((w * h) / 16_000)
    const flakeTarget = () => Math.round((w * h) / 18_000)
    const newDrop = (anywhere: boolean): Drop => {
      const len = rand(10, 18)
      return { x: rand(-60, w), y: anywhere ? rand(-h, h) : rand(-h * 0.3, -len), v: rand(850, 1200), len }
    }
    const newFlake = (anywhere: boolean): Flake => ({
      x: rand(0, w),
      y: anywhere ? rand(-h, h) : rand(-h * 0.2, -4),
      r: rand(0.9, 2.4),
      v: rand(22, 55),
      a: rand(0.5, 0.95),
      phase: rand(0, Math.PI * 2),
      amp: rand(8, 26),
      freq: rand(0.3, 0.8),
    })

    const draw = (now: number) => {
      frame = window.requestAnimationFrame(draw)
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const t = now / 1000
      const { scene, dark, stars, reduce } = props.current
      const raining = (scene === 'rain' || scene === 'storm') && !reduce
      const snowing = scene === 'snow' && !reduce
      ctx.clearRect(0, 0, w, h)

      // Stars twinkle slowly; reduced motion keeps them still.
      if (stars > 0.01) {
        ctx.fillStyle = '#fff'
        for (const s of starList) {
          const twinkle = reduce ? 1 : 0.55 + 0.45 * Math.sin(t * s.speed + s.phase)
          ctx.globalAlpha = s.a * twinkle * stars
          ctx.beginPath()
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }

      // A shooting star every 15 to 35 seconds on a clear night.
      if (!reduce && stars > 0.6 && !streak && now >= nextStreak) {
        const dir = Math.random() < 0.5 ? -1 : 1
        const angle = rand(0.35, 0.6)
        streak = { x: rand(w * 0.15, w * 0.85), y: rand(h * 0.04, h * 0.3), dx: Math.cos(angle) * dir, dy: Math.sin(angle), age: 0 }
        nextStreak = now + rand(15_000, 35_000)
      }
      if (streak) {
        streak.age += dt
        const k = streak.age / STREAK_LIFE
        if (k >= 1) streak = null
        else {
          const travel = 650 * streak.age
          const hx = streak.x + streak.dx * travel
          const hy = streak.y + streak.dy * travel
          const len = 110 * Math.min(1, k * 4)
          const grad = ctx.createLinearGradient(hx, hy, hx - streak.dx * len, hy - streak.dy * len)
          const fade = Math.sin(Math.PI * k)
          grad.addColorStop(0, `rgba(255,255,255,${0.85 * fade * stars})`)
          grad.addColorStop(1, 'rgba(255,255,255,0)')
          ctx.strokeStyle = grad
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.moveTo(hx, hy)
          ctx.lineTo(hx - streak.dx * len, hy - streak.dy * len)
          ctx.stroke()
        }
      }

      // Rain: thin drops that splash off the bottom of the screen, and a
      // puddle that fades in to one fixed size.
      const floor = h - 3
      const puddleW = Math.min(w * 0.34, 520)
      if (raining) {
        const need = dropTarget()
        if (drops.length < need) {
          const fill = now - started < 100
          for (let i = 0; i < (fill ? need : 3) && drops.length < need; i++) drops.push(newDrop(fill))
        }
      }
      puddle = Math.min(1, Math.max(0, puddle + (raining ? dt / 4 : -dt / 2)))
      if (puddle > 0) {
        ctx.save()
        ctx.translate(w / 2, floor)
        ctx.scale(puddleW, 6)
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
        const c = dark ? '203,213,225' : '100,116,139'
        g.addColorStop(0, `rgba(${c},${0.2 * puddle})`)
        g.addColorStop(1, `rgba(${c},0)`)
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(0, 0, 1, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      if (drops.length) {
        ctx.strokeStyle = dark ? 'rgba(203,213,225,0.32)' : 'rgba(71,85,105,0.3)'
        ctx.lineWidth = 1
        ctx.beginPath()
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i]
          d.y += d.v * dt
          d.x += d.v * 0.08 * dt
          if (d.y >= floor) {
            for (let j = 0; j < 2; j++)
              bits.push({ x: d.x, y: floor, vx: rand(-70, 70), vy: -rand(90, 170), age: 0 })
            if (Math.abs(d.x - w / 2) < puddleW * 0.85) ripples.push({ x: d.x, age: 0 })
            if (raining) drops[i] = newDrop(false)
            else drops.splice(i, 1)
            continue
          }
          ctx.moveTo(d.x, d.y)
          ctx.lineTo(d.x - d.len * 0.08, d.y - d.len)
        }
        ctx.stroke()
      }
      if (bits.length) {
        ctx.fillStyle = dark ? 'rgba(203,213,225,0.45)' : 'rgba(71,85,105,0.4)'
        bits = bits.filter((b) => (b.age += dt) < SPLASH_LIFE)
        for (const b of bits) {
          b.vy += 1400 * dt
          b.x += b.vx * dt
          b.y = Math.min(floor, b.y + b.vy * dt)
          ctx.fillRect(b.x, b.y, 1.2, 1.2)
        }
      }
      if (ripples.length) {
        ripples = ripples.filter((r) => (r.age += dt) < RIPPLE_LIFE)
        ctx.lineWidth = 0.8
        for (const r of ripples) {
          const k = r.age / RIPPLE_LIFE
          ctx.strokeStyle = dark ? `rgba(203,213,225,${0.4 * (1 - k)})` : `rgba(71,85,105,${0.35 * (1 - k)})`
          ctx.beginPath()
          ctx.ellipse(r.x, floor - 1, 2 + k * 12, (2 + k * 12) * 0.22, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
      }

      // Lightning in a storm: a faint double flicker every 20 to 45 seconds.
      if (scene === 'storm' && !reduce && now >= nextFlash) {
        flashes = [
          { at: now, a: dark ? 0.16 : 0.5 },
          { at: now + 110, a: dark ? 0.1 : 0.3 },
        ]
        nextFlash = now + rand(20_000, 45_000)
      }
      if (flashes.length) {
        let a = 0
        for (const f of flashes) if (now >= f.at) a += f.a * Math.max(0, 1 - (now - f.at) / 160)
        if (a > 0.003) {
          ctx.fillStyle = `rgba(255,255,255,${a})`
          ctx.fillRect(0, 0, w, h)
        } else if (now > flashes[flashes.length - 1].at + 200) flashes = []
      }

      // Snow: small flakes drifting down and swaying.
      if (snowing) {
        const need = flakeTarget()
        if (flakes.length < need) {
          const fill = now - started < 100
          for (let i = 0; i < (fill ? need : 2) && flakes.length < need; i++) flakes.push(newFlake(fill))
        }
      }
      if (flakes.length) {
        ctx.fillStyle = dark ? '#f1f5f9' : '#64748b'
        for (let i = flakes.length - 1; i >= 0; i--) {
          const f = flakes[i]
          f.y += f.v * dt
          if (f.y > h + 4) {
            if (snowing) flakes[i] = newFlake(false)
            else flakes.splice(i, 1)
            continue
          }
          ctx.globalAlpha = f.a * (dark ? 0.8 : 0.45)
          ctx.beginPath()
          ctx.arc(f.x + Math.sin(t * f.freq + f.phase) * f.amp, f.y, f.r, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }
    }

    resize()
    started = performance.now()
    last = started
    window.addEventListener('resize', resize)
    frame = window.requestAnimationFrame(draw)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return <canvas ref={ref} className="absolute inset-0 size-full" />
}

const names: Record<Scene, string> = { clear: 'clear', clouds: 'cloudy', rain: 'rain', storm: 'rain', snow: 'snow' }

function SceneIcon({ scene, className }: { scene: Scene; className?: string }) {
  if (scene === 'clouds') return <Cloud aria-hidden="true" className={className} />
  if (scene === 'rain') return <CloudRain aria-hidden="true" className={className} />
  if (scene === 'storm') return <CloudLightning aria-hidden="true" className={className} />
  if (scene === 'snow') return <CloudSnow aria-hidden="true" className={className} />
  return (
    <>
      <Sun aria-hidden="true" className={cn(className, 'dark:hidden')} />
      <Moon aria-hidden="true" className={cn(className, 'hidden dark:block')} />
    </>
  )
}

/**
 * One small button that cycles the sky: live weather where Puneet is, then
 * clear, clouds, rain and snow. A caption says which, and credits Open-Meteo.
 */
export function WeatherPicker({
  pick,
  onPick,
  live,
  place,
}: {
  pick: WeatherPick
  onPick: (pick: WeatherPick) => void
  live: Scene | null
  place: string
}) {
  const [flash, setFlash] = useState(false)
  const timer = useRef<number>()
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const scene = pick === 'live' ? (live ?? 'clear') : sceneFromPick(pick, 'clear')
  const caption =
    pick === 'live'
      ? `Live weather in ${place}${live ? `: ${names[live]}` : ''}. Data by Open-Meteo.com`
      : `Showing ${names[scene]}. Tap again for more`
  const next = picks[(picks.indexOf(pick) + 1) % picks.length]

  return (
    <div className="group relative">
      <button
        type="button"
        onClick={() => {
          onPick(next)
          setFlash(true)
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setFlash(false), 2500)
        }}
        aria-label={`Weather: ${pick === 'live' ? `live in ${place}` : names[scene]}. Change the weather`}
        className="relative my-0.5 flex h-11 w-11 cursor-pointer items-center justify-center transition-all hover:text-neutral-800 sm:m-1 sm:h-8 sm:w-8 dark:hover:text-neutral-200"
      >
        <SceneIcon scene={scene} className="h-4 w-4" />
        {pick === 'live' && (
          <span aria-hidden="true" className="absolute right-2 top-2 size-1 rounded-full bg-current sm:right-0.5 sm:top-0.5" />
        )}
      </button>
      <p
        aria-live="polite"
        className={cn(
          'pointer-events-none absolute left-1/2 top-full w-max max-w-[70vw] -translate-x-1/2 text-center text-xs text-muted-foreground transition-opacity duration-300 group-focus-within:opacity-100 group-hover:opacity-100',
          flash ? 'opacity-100' : 'opacity-0',
        )}
      >
        {caption}
      </p>
    </div>
  )
}
