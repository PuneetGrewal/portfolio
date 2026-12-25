'use client'

import { useEffect, useRef, useState } from 'react'
import { useTheme } from 'next-themes'

import { clockIn, daylight } from '@/lib/daylight'
import { cn } from '@/lib/utils'

function useDark() {
  const { resolvedTheme } = useTheme()
  return resolvedTheme === 'dark'
}

/**
 * The sky behind the landing page: a constant rainstorm with lightning.
 * In light mode the time in Vancouver still tints the top of the page; in
 * dark mode the page stays one flat shade, so no band shows where a tint ends.
 */
export function Sky({ timeZone, reduce }: { timeZone: string; reduce: boolean }) {
  const dark = useDark()
  const [light, setLight] = useState<ReturnType<typeof daylight> | null>(null)

  useEffect(() => {
    const update = () => setLight(daylight(clockIn(timeZone)))
    update()
    const id = window.setInterval(update, 60_000)
    return () => window.clearInterval(id)
  }, [timeZone])

  const w = light ?? { dawn: 0, day: 0, dusk: 0, night: 0 }
  const layers: Record<string, number> = dark
    ? {}
    : { dawn: w.dawn * 0.4, dusk: w.dusk * 0.4, overcast: 1 }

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
      <StormCanvas dark={dark} reduce={reduce} />
    </div>
  )
}

const rand = (min: number, max: number) => min + Math.random() * (max - min)

type Drop = { x: number; y: number; v: number; len: number }
type Bit = { x: number; y: number; vx: number; vy: number; age: number }
type Ripple = { x: number; age: number }

const SPLASH_LIFE = 0.35
const RIPPLE_LIFE = 0.6
/** How fast the wet shine on the name dries, per second. */
const DRY_RATE = 0.35
const DOT = 7

/**
 * The name as a solid the rain hits. `alpha` is the name's shape, drawn with
 * the page's own font, used to test where a drop lands. Each hit leaves a dot
 * of shine on `wet`, and `view` is that shine cut to the letters.
 */
type Shield = {
  left: number
  top: number
  w: number
  h: number
  dpr: number
  alpha: Uint8ClampedArray
  shape: HTMLCanvasElement
  wet: HTMLCanvasElement
  view: HTMLCanvasElement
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
    wet: make(),
    view: make(),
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

/** Heavy rain that splashes off the name and the bottom of the screen, with a fixed puddle and lightning. */
function StormCanvas({ dark, reduce }: { dark: boolean; reduce: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const props = useRef({ dark, reduce })
  props.current = { dark, reduce }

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
    let shield: Shield | null = null
    let wetDirty = false
    let puddle = 0
    let started = performance.now()
    let nextFlash = started + rand(2_500, 4_500)
    let nextShieldCheck = 0
    let last = started
    let frame = 0

    // A soft white dot, stamped wherever a drop hits the name.
    const dot = document.createElement('canvas')
    dot.width = dot.height = DOT * 2
    const dc = dot.getContext('2d')!
    const dg = dc.createRadialGradient(DOT, DOT, 0, DOT, DOT, DOT)
    dg.addColorStop(0, 'rgba(255,255,255,0.55)')
    dg.addColorStop(1, 'rgba(255,255,255,0)')
    dc.fillStyle = dg
    dc.fillRect(0, 0, DOT * 2, DOT * 2)

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      shield = buildShield()
    }

    // About 220 drops on a laptop screen.
    const dropTarget = () => Math.round((w * h) / 6_500)
    const newDrop = (anywhere: boolean): Drop => {
      const len = rand(11, 20)
      return { x: rand(-80, w), y: anywhere ? rand(-h, h) : rand(-h * 0.3, -len), v: rand(900, 1300), len }
    }

    const hitName = (sh: Shield, x: number, y: number) => {
      const wc = sh.wet.getContext('2d')!
      wc.setTransform(sh.dpr, 0, 0, sh.dpr, 0, 0)
      wc.globalCompositeOperation = 'source-over'
      wc.drawImage(dot, x - sh.left - DOT, y - sh.top - DOT)
      wetDirty = true
      // The drop breaks up and the pieces fly off to the sides.
      for (let j = 0; j < 3; j++) bits.push({ x, y: y - 1, vx: rand(-130, 130), vy: -rand(70, 160), age: 0 })
    }

    const draw = (now: number) => {
      frame = window.requestAnimationFrame(draw)
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const { dark, reduce } = props.current
      const raining = !reduce
      ctx.clearRect(0, 0, w, h)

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
        const sh = shield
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
                hitName(sh, px, py)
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
        const sh = shield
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

      // The shine the rain leaves on the name, drying slowly so new hits keep catching the light.
      const sh = shield
      if (sh) {
        const wc = sh.wet.getContext('2d')!
        wc.setTransform(1, 0, 0, 1, 0, 0)
        wc.globalCompositeOperation = 'destination-out'
        wc.fillStyle = `rgba(0,0,0,${Math.min(1, DRY_RATE * dt)})`
        wc.fillRect(0, 0, sh.wet.width, sh.wet.height)
        const vc = sh.view.getContext('2d')!
        if (wetDirty || raining) {
          vc.setTransform(1, 0, 0, 1, 0, 0)
          vc.globalCompositeOperation = 'source-over'
          vc.clearRect(0, 0, sh.view.width, sh.view.height)
          vc.drawImage(sh.wet, 0, 0)
          vc.globalCompositeOperation = 'destination-in'
          vc.drawImage(sh.shape, 0, 0)
          vc.globalCompositeOperation = 'source-in'
          vc.fillStyle = dark ? '#e2e8f0' : '#334155'
          vc.fillRect(0, 0, sh.view.width, sh.view.height)
          wetDirty = false
        }
        ctx.drawImage(sh.view, sh.left, sh.top, sh.w, sh.h)
      }

      // Lightning: a double flicker every 7 to 16 seconds.
      if (!reduce && now >= nextFlash) {
        flashes = [
          { at: now, a: dark ? 0.26 : 0.55 },
          { at: now + 110, a: dark ? 0.16 : 0.35 },
        ]
        nextFlash = now + rand(7_000, 16_000)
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
