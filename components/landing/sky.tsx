'use client'

import { useEffect, useRef, useState } from 'react'
import { useTheme } from 'next-themes'
import { Cloud, CloudLightning, CloudRain, CloudSnow, Moon, Sun } from 'lucide-react'

import { clockIn, daylight } from '@/lib/daylight'
import { cn } from '@/lib/utils'

/** What the sky shows. Storm is heavy rain with lightning. */
export type Scene = 'clear' | 'clouds' | 'rain' | 'storm' | 'snow'
export type WeatherPick = 'storm' | 'clear' | 'snow' | 'live'

const picks: WeatherPick[] = ['storm', 'clear', 'snow', 'live']
const PICK_KEY = 'weather-pick-v2'

/** WMO weather codes, as Open-Meteo reports them, to a scene. */
export function sceneFromCode(code: number | null): Scene {
  if (code === null) return 'clear'
  if (code <= 1) return 'clear'
  if (code <= 48) return 'clouds'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  if (code >= 95) return 'storm'
  return 'rain'
}

export function sceneFromPick(pick: WeatherPick, live: Scene | null): Scene {
  return pick === 'live' ? (live ?? 'clear') : pick
}

/** The current weather where Puneet is, refreshed every 15 minutes. Only fetched once someone picks live. */
export function useLiveWeather(enabled: boolean) {
  const [scene, setScene] = useState<Scene | null>(null)
  useEffect(() => {
    if (!enabled) return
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
  }, [enabled])
  return scene
}

/** The visitor's weather pick, kept for the rest of their visit. A storm until they change it. */
export function useWeatherPick() {
  const [pick, setPick] = useState<WeatherPick>('storm')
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
 * The sky behind the landing page, a rainstorm with lightning unless the
 * visitor picks other weather. In light mode the time in Vancouver tints the
 * top of the page; in dark mode the page stays one flat shade, so no band
 * shows where a tint ends.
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
  const layers: Record<string, number> = dark
    ? {}
    : {
        dawn: w.dawn * (1 - overcast * 0.6),
        day: (w.day + w.night) * (1 - overcast),
        dusk: w.dusk * (1 - overcast * 0.6),
        overcast,
      }
  // Stars only on a clear night, a few through thin cloud.
  const stars = dark ? (1 - w.dusk * 0.7) * (scene === 'clear' ? 1 : scene === 'clouds' ? 0.35 : 0) : 0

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
      <StormCanvas scene={scene} dark={dark} stars={stars} reduce={reduce} />
    </div>
  )
}

const rand = (min: number, max: number) => min + Math.random() * (max - min)

type Drop = { x: number; y: number; v: number; len: number }
type Bit = { x: number; y: number; vx: number; vy: number; age: number }
type Ripple = { x: number; age: number }
type Star = { x: number; y: number; r: number; a: number; speed: number; phase: number }
type Streak = { x: number; y: number; dx: number; dy: number; age: number }
type Flake = { x: number; y: number; r: number; v: number; a: number; phase: number; amp: number; freq: number }
type Petal = { x: number; y: number; vx: number; size: number; rot: number; spin: number; phase: number; amp: number; freq: number; light: boolean }
type Bolt = { points: [number, number][]; branches: [number, number][][]; at: number }

const SPLASH_LIFE = 0.35
const RIPPLE_LIFE = 0.6
const STREAK_LIFE = 0.9
const BOLT_LIFE = 0.45
/** When the first strike lands, after the page opens. */
const REVEAL_AT = 1_500
/** When the petals, shooting star or gust set off in weather without a storm. */
const SOFT_REVEAL_AT = 600
const STAR_SPEED = 1_100
const GUST_SPEED = 1_200

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/** A petal: a small oval that tumbles as it flies, so it narrows and widens. */
function drawPetal(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rot: number, flip: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(1, 0.25 + 0.75 * Math.abs(flip))
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(0, 0, size, size * 0.6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** A jagged bolt from above the screen down to (x, y), with a branch or two. */
function makeBolt(x: number, y: number, at: number): Bolt {
  const points: [number, number][] = []
  let px = x + rand(-120, 120)
  const steps = 14
  for (let i = 0; i <= steps; i++) {
    const k = i / steps
    const py = -10 + (y + 10) * k
    px += rand(-26, 26)
    // Pull toward the target so the bolt ends where it should.
    const tx = px + (x - px) * k * k
    points.push([i === steps ? x : tx, py])
  }
  const branches: [number, number][][] = []
  for (let b = 0; b < 2; b++) {
    const start = Math.floor(rand(3, steps - 4))
    let [bx, by] = points[start]
    const dir = Math.random() < 0.5 ? -1 : 1
    const arm: [number, number][] = [[bx, by]]
    for (let i = 0; i < 5; i++) {
      bx += dir * rand(10, 26)
      by += rand(12, 26)
      arm.push([bx, by])
    }
    branches.push(arm)
  }
  return { points, branches, at }
}

/**
 * The name as a solid the rain hits. `alpha` is the name's shape, drawn with
 * the page's own font, used to test where a drop lands.
 */
type Shield = {
  left: number
  top: number
  w: number
  h: number
  dpr: number
  alpha: Uint8ClampedArray
  shape: HTMLCanvasElement
  rect: string
}

function buildShield(): Shield | null {
  const el = document.querySelector<HTMLElement>('[data-rain-name]')
  const text = el?.textContent?.trim()
  if (!el || !text) return null
  const r = el.getBoundingClientRect()
  if (!r.width || !r.height) return null
  const cs = getComputedStyle(el)
  const pad = 10
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = Math.ceil(r.width + pad * 2)
  const h = Math.ceil(r.height + pad * 2)
  const make = () => {
    const c = document.createElement('canvas')
    c.width = Math.round(w * dpr)
    c.height = Math.round(h * dpr)
    return c
  }
  const shape = make()
  const s = shape.getContext('2d', { willReadFrequently: true })
  if (!s) return null
  s.scale(dpr, dpr)
  s.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  if ('letterSpacing' in s && cs.letterSpacing !== 'normal') (s as { letterSpacing: string }).letterSpacing = cs.letterSpacing
  s.textBaseline = 'alphabetic'
  s.fillStyle = '#fff'
  const m = s.measureText(text)
  const ascent = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent
  const descent = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent
  s.fillText(text, pad + (r.width - m.width) / 2, pad + (r.height - (ascent + descent)) / 2 + ascent)
  return {
    left: r.left - pad,
    top: r.top - pad,
    w,
    h,
    dpr,
    alpha: s.getImageData(0, 0, shape.width, shape.height).data,
    shape,
    rect: `${r.left},${r.top},${r.width},${r.height}`,
  }
}

function solidAt(sh: Shield, x: number, y: number) {
  const px = Math.floor((x - sh.left) * sh.dpr)
  const py = Math.floor((y - sh.top) * sh.dpr)
  const cw = sh.shape.width
  if (px < 0 || py < 0 || px >= cw || py >= sh.shape.height) return false
  return sh.alpha[(py * cw + px) * 4 + 3] > 110
}

/**
 * Rain that splashes off the name and the bottom of the screen, a fixed
 * puddle, lightning, and for other picks stars or snow, on one canvas. The
 * first strike of a storm lands on the name and reveals it.
 */
function StormCanvas({ scene, dark, stars, reduce }: { scene: Scene; dark: boolean; stars: number; reduce: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const props = useRef({ scene, dark, stars, reduce })
  props.current = { scene, dark, stars, reduce }

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    let w = 0
    let h = 0
    let drops: Drop[] = []
    let bits: Bit[] = []
    let ripples: Ripple[] = []
    let flashes: { at: number; a: number }[] = []
    let starList: Star[] = []
    let flakes: Flake[] = []
    let streak: Streak | null = null
    let bolt: Bolt | null = null
    let revealed = false
    // The name only stops rain once it is fully showing.
    let solid = false
    let reveal: { kind: 'petals' | 'star' | 'gust'; at: number; x: number; y: number } | null = null
    let petals: Petal[] = []
    let gustFront = -Infinity
    let nameEl: HTMLElement | null = null
    let shield: Shield | null = null
    let puddle = 0
    let started = performance.now()
    let nextFlash = started + REVEAL_AT + rand(7_000, 12_000)
    let nextStreak = started + rand(5_000, 12_000)
    let nextShieldCheck = 0
    let last = started
    let frame = 0


    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      shield = buildShield()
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

    const flakeTarget = () => Math.round((w * h) / 18_000)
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

    const strike = (now: number, dark: boolean, x: number, y: number) => {
      bolt = makeBolt(x, y, now)
      flashes = [
        { at: now, a: dark ? 0.34 : 0.6 },
        { at: now + 90, a: dark ? 0.2 : 0.38 },
        { at: now + 210, a: dark ? 0.12 : 0.25 },
      ]
    }

    // About 220 drops on a laptop screen.
    const dropTarget = () => Math.round((w * h) / 6_500)
    const newDrop = (anywhere: boolean): Drop => {
      const len = rand(11, 20)
      return { x: rand(-80, w), y: anywhere ? rand(-h, h) : rand(-h * 0.3, -len), v: rand(900, 1300), len }
    }

    const hitName = (x: number, y: number) => {
      // The drop breaks up and the pieces fly off to the sides.
      for (let j = 0; j < 3; j++) bits.push({ x, y: y - 1, vx: rand(-130, 130), vy: -rand(70, 160), age: 0 })
    }

    const draw = (now: number) => {
      frame = window.requestAnimationFrame(draw)
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const t = now / 1000
      const { scene, dark, stars, reduce } = props.current
      const raining = (scene === 'rain' || scene === 'storm') && !reduce
      const snowing = scene === 'snow' && !reduce
      ctx.clearRect(0, 0, w, h)

      // The name appears once: struck by lightning in a storm, swept in by a
      // gust in snow, uncovered by petals on the wind by day or a shooting star
      // at night, and shown at once with reduced motion.
      const wait = scene === 'storm' ? REVEAL_AT : SOFT_REVEAL_AT
      if (!revealed && (reduce || now - started >= wait)) {
        nameEl = document.querySelector<HTMLElement>('[data-rain-name]')
        const el = nameEl
        const sh = shield
        if (el) {
          revealed = true
          if (reduce || !sh) {
            el.dataset.lit = 'still'
            solid = true
          } else if (scene === 'storm') {
            strike(now, dark, sh.left + sh.w * rand(0.3, 0.7), sh.top + 10)
            el.dataset.lit = 'strike'
            solid = true
          } else {
            const kind = scene === 'snow' ? 'gust' : dark ? 'star' : 'petals'
            if (kind === 'petals') {
              // A drift of petals, thickest across the name, starting just off to its left.
              const th = sh.h - 20
              petals = Array.from({ length: 46 }, () => {
                const spread = (Math.random() + Math.random() + Math.random() - 1.5) * 2
                return {
                  x: sh.left - rand(60, 520),
                  y: sh.top + sh.h / 2 + spread * th * 1.4,
                  vx: rand(440, 620),
                  size: th * rand(0.18, 0.34),
                  rot: rand(0, Math.PI * 2),
                  spin: rand(2, 6) * (Math.random() < 0.5 ? -1 : 1),
                  phase: rand(0, Math.PI * 2),
                  amp: rand(20, 60),
                  freq: rand(2, 4),
                  light: Math.random() < 0.5,
                }
              })
            }
            reveal = { kind, at: now, x: sh.left + sh.w / 2, y: sh.top + sh.h / 2 }
            el.style.setProperty('--reveal', '0')
            el.dataset.lit = kind
          }
        }
      }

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

      // The name can move when fonts load or the layout settles.
      if (now >= nextShieldCheck) {
        nextShieldCheck = now + 1_000
        const r = document.querySelector('[data-rain-name]')?.getBoundingClientRect()
        const key = r ? `${r.left},${r.top},${r.width},${r.height}` : ''
        if (key !== (shield?.rect ?? '')) shield = buildShield()
      }

      const floor = h - 3
      const puddleW = Math.min(w * 0.34, 520)
      if (raining) {
        const need = dropTarget()
        if (drops.length < need) {
          const fill = now - started < 100
          for (let i = 0; i < (fill ? need : 6) && drops.length < need; i++) drops.push(newDrop(fill))
        }
      }
      puddle = Math.min(1, Math.max(0, puddle + (raining ? dt / 4 : -dt / 2)))
      if (puddle > 0) {
        ctx.save()
        ctx.translate(w / 2, floor)
        ctx.scale(puddleW, 6)
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
        const c = dark ? '203,213,225' : '100,116,139'
        g.addColorStop(0, `rgba(${c},${0.22 * puddle})`)
        g.addColorStop(1, `rgba(${c},0)`)
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(0, 0, 1, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      if (drops.length) {
        ctx.strokeStyle = dark ? 'rgba(203,213,225,0.34)' : 'rgba(71,85,105,0.32)'
        ctx.lineWidth = 1
        ctx.beginPath()
        // Until the name shows, the rain falls straight through where it will be.
        const sh = solid ? shield : null
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i]
          const x0 = d.x
          const y0 = d.y
          d.y += d.v * dt
          d.x += d.v * 0.08 * dt
          // A fast drop moves over 15px a frame, so test the whole path, not just where it ends.
          let hit = false
          if (sh && d.y >= sh.top && y0 <= sh.top + sh.h && d.x >= sh.left - 4 && x0 <= sh.left + sh.w + 4) {
            const steps = Math.max(1, Math.ceil((d.y - y0) / 2))
            for (let k = 1; k <= steps; k++) {
              const px = x0 + ((d.x - x0) * k) / steps
              const py = y0 + ((d.y - y0) * k) / steps
              if (solidAt(sh, px, py)) {
                hitName(px, py)
                hit = true
                break
              }
            }
          }
          if (hit || d.y >= floor) {
            if (!hit) {
              for (let j = 0; j < 2; j++) bits.push({ x: d.x, y: floor, vx: rand(-70, 70), vy: -rand(90, 170), age: 0 })
              if (Math.abs(d.x - w / 2) < puddleW * 0.85) ripples.push({ x: d.x, age: 0 })
            }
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
        ctx.fillStyle = dark ? 'rgba(203,213,225,0.5)' : 'rgba(71,85,105,0.42)'
        const sh = solid ? shield : null
        bits = bits.filter((b) => (b.age += dt) < SPLASH_LIFE)
        for (const b of bits) {
          b.vy += 1400 * dt
          b.x += b.vx * dt
          b.y = Math.min(floor, b.y + b.vy * dt)
          // Pieces falling back onto a letter stop there instead of passing through it.
          if (sh && b.vy > 0 && solidAt(sh, b.x, b.y)) {
            b.age = SPLASH_LIFE
            continue
          }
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

      // Snow: small flakes drifting down and swaying, settling on the name.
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
          // The gust shoves the flakes it passes, then lets them settle.
          const behind = gustFront - f.x
          if (behind > 0 && behind < 500) f.x += 700 * (1 - behind / 500) * dt
          const fx = f.x + Math.sin(t * f.freq + f.phase) * f.amp
          if (f.y > h + 4 || (solid && shield && solidAt(shield, fx, f.y))) {
            if (snowing) flakes[i] = newFlake(false)
            else flakes.splice(i, 1)
            continue
          }
          ctx.globalAlpha = f.a * (dark ? 0.8 : 0.45)
          ctx.beginPath()
          ctx.arc(fx, f.y, f.r, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }

      if (reveal && nameEl) {
        const k = (now - reveal.at) / 1000
        const sh = shield
        let p = 0
        let done = false
        if (reveal.kind === 'petals') {
          // The wind carries the petals across and the name is there once they pass.
          for (const pt of petals) {
            pt.x += pt.vx * dt
            const py = pt.y + Math.sin(t * pt.freq + pt.phase) * pt.amp
            drawPetal(ctx, pt.x, py, pt.size, pt.rot + t * pt.spin * 0.5, Math.cos(t * pt.spin + pt.phase), pt.light ? 'rgba(248,200,212,0.9)' : 'rgba(232,150,172,0.85)')
          }
          const edge = (sh?.left ?? 0) - 290 + 530 * k - (sh?.w ?? 0) * 0.1
          p = sh ? clamp01((edge - sh.left) / sh.w) : 1
          done = petals.every((pt) => pt.x > w + 40)
          if (done) petals = []
        } else if (reveal.kind === 'star') {
          // In from the left, dipping through the middle of the name, as tall as its letters.
          const angle = 0.12
          const th = sh ? sh.h - 20 : 24
          const sx = (sh?.left ?? 0) - 260
          const sy = reveal.y - Math.tan(angle) * (260 + (sh?.w ?? 0) / 2)
          const travel = STAR_SPEED * k
          const hx = sx + Math.cos(angle) * travel
          const hy = sy + Math.sin(angle) * travel
          const len = Math.min(Math.max(260, (sh?.w ?? 0) * 0.9), travel)
          const fade = clamp01((w + 200 - hx) / 300)
          const grad = ctx.createLinearGradient(hx, hy, hx - Math.cos(angle) * len, hy - Math.sin(angle) * len)
          grad.addColorStop(0, `rgba(255,255,255,${0.95 * fade})`)
          grad.addColorStop(1, 'rgba(255,255,255,0)')
          ctx.strokeStyle = grad
          ctx.save()
          ctx.lineCap = 'round'
          ctx.lineWidth = Math.max(2, th * 0.2)
          ctx.shadowColor = 'rgba(210,225,255,0.9)'
          ctx.shadowBlur = th * 0.8
          ctx.beginPath()
          ctx.moveTo(hx, hy)
          ctx.lineTo(hx - Math.cos(angle) * len, hy - Math.sin(angle) * len)
          ctx.stroke()
          ctx.fillStyle = `rgba(255,255,255,${fade})`
          ctx.beginPath()
          ctx.arc(hx, hy, Math.max(2.5, th * 0.22), 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
          p = sh ? clamp01((hx - sh.left) / sh.w) : 1
          done = hx > w + 200
        } else {
          gustFront = (sh?.left ?? 0) - 250 + GUST_SPEED * k
          p = sh ? clamp01((gustFront - sh.left) / sh.w) : 1
          done = gustFront > w + 500
          if (done) gustFront = -Infinity
        }
        nameEl.style.setProperty('--reveal', p.toFixed(3))
        if (p >= 1) solid = true
        if (done) {
          nameEl.dataset.lit = 'still'
          nameEl.style.removeProperty('--reveal')
          solid = true
          reveal = null
        }
      }

      // Lightning in a storm every 7 to 16 seconds, a visible bolt about half the time.
      if (scene === 'storm' && !reduce && now >= nextFlash) {
        if (Math.random() < 0.5) strike(now, dark, rand(w * 0.1, w * 0.9), rand(h * 0.35, h * 0.75))
        else
          flashes = [
            { at: now, a: dark ? 0.26 : 0.55 },
            { at: now + 110, a: dark ? 0.16 : 0.35 },
          ]
        nextFlash = now + rand(7_000, 16_000)
      }
      if (bolt) {
        const k = (now - bolt.at) / 1000 / BOLT_LIFE
        if (k >= 1) bolt = null
        else {
          // Bright, then a flicker, then gone.
          const a = (k < 0.15 ? 1 : k < 0.3 ? 0.35 : 0.9) * (1 - k)
          ctx.save()
          ctx.strokeStyle = `rgba(255,255,255,${a})`
          ctx.shadowColor = dark ? 'rgba(200,215,255,0.9)' : 'rgba(120,140,190,0.9)'
          ctx.shadowBlur = 14
          ctx.lineJoin = 'round'
          ctx.lineWidth = 2
          ctx.beginPath()
          bolt.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
          ctx.stroke()
          ctx.lineWidth = 1
          for (const arm of bolt.branches) {
            ctx.beginPath()
            arm.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
            ctx.stroke()
          }
          ctx.restore()
          if (!dark) {
            // On a light page a white bolt barely shows, so give it a dark core.
            ctx.strokeStyle = `rgba(51,65,85,${a * 0.8})`
            ctx.lineWidth = 1
            ctx.beginPath()
            bolt.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
            ctx.stroke()
          }
        }
      }
      if (flashes.length) {
        let a = 0
        for (const f of flashes) if (now >= f.at) a += f.a * Math.max(0, 1 - (now - f.at) / 170)
        if (a > 0.003) {
          ctx.fillStyle = `rgba(255,255,255,${a})`
          ctx.fillRect(0, 0, w, h)
        } else if (now > flashes[flashes.length - 1].at + 220) flashes = []
      }
    }

    resize()
    // The page's font may arrive after the first frame; the name's shape has to use it.
    document.fonts?.ready.then(() => (shield = buildShield()))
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

const names: Record<Scene, string> = { clear: 'clear', clouds: 'cloudy', rain: 'rain', storm: 'a storm', snow: 'snow' }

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
 * One small button that cycles the sky: a storm, then clear, snow and the
 * live weather where Puneet is. A caption says which, and credits Open-Meteo for live.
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

  const scene = sceneFromPick(pick, live)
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
