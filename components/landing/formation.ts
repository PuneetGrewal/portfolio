/**
 * The landing name forming out of the weather: thousands of points sampled
 * from the name's own letters, each carried in from somewhere else and set
 * down in place. A flock of crows sweeps in from a corner by day, a shooting star sheds
 * stardust at night, snowflakes drift together in snow, and in a storm the
 * lightning runs through the letters from where it strikes.
 */

export type FormKind = 'crows' | 'petals' | 'stardust' | 'snow' | 'spark'

type Part = {
  tx: number
  ty: number
  sx: number
  sy: number
  cx: number
  cy: number
  delay: number
  dur: number
  size: number
  rot: number
  spin: number
  phase: number
  amp: number
  freq: number
}

export type Formation = {
  kind: FormKind
  at: number
  parts: Part[]
  /** Seconds after `at` when the last point is in place. */
  end: number
  /** The shooting star's path, for stardust. */
  star?: { x0: number; y0: number; angle: number; speed: number }
  /** Where and when each bolt lands, for spark, in seconds after `at`. */
  strikes: { x: number; y: number; t: number; fired: boolean }[]
  /** The name's shape, for spark, which lights the letters themselves rather than points. */
  sheet?: Sheet
  tint?: { dark: boolean; canvas: HTMLCanvasElement }
  /** Set once the real text has started to take over. */
  handedOver: boolean
  /** Petals the wind carries past the name and off the right of the screen, after it forms. */
  strays: Part[]
  /** Grey streaks that show the wind, for petals. */
  gusts: Gust[]
  /** Seconds after `at` when the last stray has left the screen. */
  straysEnd: number
}

export type Sheet = { canvas: HTMLCanvasElement; left: number; top: number; w: number; h: number; dpr: number }

type Gust = { y: number; delay: number; speed: number; len: number; amp: number; freq: number; phase: number }

const rand = (min: number, max: number) => min + Math.random() * (max - min)
const clamp01 = (n: number) => Math.min(1, Math.max(0, n))
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3)

/** How long the points stay as points before the crisp text takes over, and how long that takes. */
const HOLD = 0.15
const HANDOVER = 0.7
const STAR_SPEED = 1_300

/** Points spread evenly over the letters, read from the name's shape. */
export function sampleTargets(
  alpha: Uint8ClampedArray,
  cw: number,
  ch: number,
  dpr: number,
  left: number,
  top: number,
  max: number,
): [number, number][] {
  let step = Math.max(1, Math.round(dpr * 1.6))
  let out: [number, number][] = []
  for (;;) {
    out = []
    for (let py = 0; py < ch; py += step)
      for (let px = 0; px < cw; px += step)
        if (alpha[(py * cw + px) * 4 + 3] > 110)
          out.push([left + (px + Math.random() * step) / dpr, top + (py + Math.random() * step) / dpr])
    if (out.length <= max) return out
    step++
  }
}

export function makeFormation(
  kind: FormKind,
  targets: [number, number][],
  at: number,
  view: { w: number; h: number },
  name: { left: number; top: number; w: number; h: number },
  sheet?: Sheet,
): Formation {
  const { w, h } = view
  // Bigger letters get bigger points.
  const scale = Math.min(1.5, Math.max(0.7, name.h / 60))
  const f: Formation = { kind, at, parts: [], end: 0, handedOver: false, strays: [], gusts: [], straysEnd: 0, strikes: [], sheet }

  if (kind === 'stardust') {
    const angle = 0.1
    const x0 = name.left - 320
    const y0 = name.top + name.h / 2 - Math.tan(angle) * (320 + name.w / 2)
    f.star = { x0, y0, angle, speed: STAR_SPEED }
  }
  if (kind === 'spark') {
    // Five bolts in quick succession, each landing on a different part of the
    // name, so between them they light every letter.
    const spots = [0.1, 0.3, 0.5, 0.7, 0.9].sort(() => Math.random() - 0.5)
    let time = 0
    for (const spot of spots) {
      const x = name.left + name.w * (spot + rand(-0.05, 0.05))
      const near = targets.filter(([tx]) => Math.abs(tx - x) < name.w * 0.05)
      const y = near.length ? near.reduce((a, b) => (b[1] < a[1] ? b : a))[1] : name.top
      f.strikes.push({ x, y, t: time, fired: false })
      time += rand(0.16, 0.28)
    }
    f.end = time + 0.4
    return f
  }

  for (const [tx, ty] of targets) {
    const p: Part = { tx, ty, sx: tx, sy: ty, cx: tx, cy: ty, delay: 0, dur: 0, size: 1, rot: 0, spin: 0, phase: rand(0, Math.PI * 2), amp: 0, freq: rand(2, 4) }
    if (kind === 'petals') {
      // Blown in from the left on the gust, low and high around the name, and
      // set down on the letters from left to right.
      p.sx = -rand(20, 420)
      p.sy = ty + rand(-170, 170)
      p.cx = (p.sx + tx) / 2 + rand(-60, 120)
      p.cy = ty + rand(-140, 140)
      p.delay = rand(0, 0.35) + ((tx - name.left) / Math.max(1, name.w)) * 0.6
      p.dur = rand(1.3, 1.8)
      p.size = rand(1.2, 2.1) * scale
      p.rot = rand(0, Math.PI * 2)
      p.spin = rand(4, 9) * (Math.random() < 0.5 ? -1 : 1)
      p.amp = rand(6, 20)
    } else if (kind === 'crows') {
      // One flock from off the bottom left corner, swooping up over the name and
      // dropping onto it, the first letters first.
      const a = rand(0, Math.PI * 2)
      const r = Math.sqrt(Math.random()) * 170
      p.sx = -80 + Math.cos(a) * r
      p.sy = h + 80 + Math.sin(a) * r * 0.6
      p.cx = name.left + (tx - name.left) * 0.4 + rand(-120, 120)
      p.cy = name.top - rand(90, 280)
      p.delay = ((tx - name.left) / Math.max(1, name.w)) * 0.9 + rand(0, 0.35)
      p.dur = rand(1.5, 2.1)
      p.size = rand(1.3, 2.1) * scale
      p.spin = rand(11, 16)
      p.amp = rand(4, 12)
    } else if (kind === 'stardust') {
      // Shed from the star's trail as it passes overhead, then drawn into place.
      const s = f.star!
      const reach = (tx - s.x0) / Math.cos(s.angle) / s.speed
      p.sx = tx + rand(-10, 10)
      p.sy = s.y0 + Math.tan(s.angle) * (tx - s.x0) + rand(-6, 6)
      p.cx = p.sx + rand(-90, 90)
      p.cy = p.sy + rand(-90, 90)
      p.delay = Math.max(0, reach) + rand(0, 0.08)
      p.dur = rand(0.9, 1.6)
      p.size = rand(0.8, 1.6) * scale
    } else if (kind === 'snow') {
      // Falling from above, swaying, and gathering into the letters.
      p.sx = tx + rand(-260, 260)
      p.sy = -rand(10, h * 0.5)
      p.cx = tx + rand(-140, 140)
      p.cy = ty - rand(60, 200)
      p.delay = rand(0, 0.9)
      p.dur = rand(2, 2.8)
      p.size = rand(1, 1.8) * scale
      p.amp = rand(10, 30)
    }
    f.end = Math.max(f.end, p.delay + p.dur)
    f.parts.push(p)
  }

  if (kind === 'petals') {
    // One gust carries everything. The petals in the middle settle onto the
    // name; the ones above and below it ride the same wind on past the name
    // and off the right of the screen.
    const mid = name.top + name.h / 2
    const last = f.end
    for (let i = 0; i < 10; i++) {
      f.gusts.push({
        y: mid + rand(-200, 200),
        delay: rand(-0.3, last * 0.6),
        speed: rand(1_150, 1_500),
        len: rand(180, 340),
        amp: rand(6, 18),
        freq: rand(0.008, 0.016),
        phase: rand(0, Math.PI * 2),
      })
    }
    for (let i = 0; i < 120; i++) {
      const side = Math.random() < 0.5 ? -1 : 1
      const y = mid + side * rand(name.h * 0.8, 230)
      const dur = rand(2.2, 3)
      const p: Part = {
        tx: w + rand(60, 300),
        ty: y + rand(-80, 80),
        sx: -rand(20, 420),
        sy: y + rand(-60, 60),
        cx: w * rand(0.35, 0.65),
        cy: y + rand(-90, 90),
        // Same start window as the petals that land, so it is all one wave.
        delay: rand(0, 1),
        dur,
        size: rand(1.2, 2.2) * scale,
        rot: rand(0, Math.PI * 2),
        spin: rand(4, 9) * (Math.random() < 0.5 ? -1 : 1),
        phase: rand(0, Math.PI * 2),
        amp: rand(10, 24),
        freq: rand(2, 4),
      }
      f.straysEnd = Math.max(f.straysEnd, p.delay + p.dur)
      f.strays.push(p)
    }
  }
  return f
}

/**
 * Draws one frame. Returns 'forming' while the points move, 'handover' once
 * the crisp text should start to show, and 'done' when the points are gone.
 */
export function drawFormation(
  ctx: CanvasRenderingContext2D,
  f: Formation,
  now: number,
  dark: boolean,
  view: { w: number; h: number },
): 'forming' | 'handover' | 'done' {
  const k = (now - f.at) / 1000
  const t = now / 1000
  const fade = 1 - clamp01((k - f.end - HOLD) / HANDOVER)
  const straysGone = k >= f.straysEnd
  if (fade <= 0 && straysGone) return 'done'

  if (f.kind === 'stardust' && f.star) {
    // The star itself, bright and as tall as a letter stroke, until it leaves the screen.
    const s = f.star
    const travel = s.speed * k
    const hx = s.x0 + Math.cos(s.angle) * travel
    const hy = s.y0 + Math.sin(s.angle) * travel
    if (hx < view.w + 300) {
      const len = Math.min(320, travel)
      const tx = hx - Math.cos(s.angle) * len
      const ty = hy - Math.sin(s.angle) * len
      const g = ctx.createLinearGradient(hx, hy, tx, ty)
      g.addColorStop(0, 'rgba(255,255,255,0.95)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.save()
      ctx.strokeStyle = g
      ctx.lineCap = 'round'
      ctx.lineWidth = 3
      ctx.shadowColor = 'rgba(210,225,255,0.9)'
      ctx.shadowBlur = 16
      ctx.beginPath()
      ctx.moveTo(hx, hy)
      ctx.lineTo(tx, ty)
      ctx.stroke()
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(hx, hy, 3.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }

  if (f.kind === 'spark' && f.sheet) {
    // The letters themselves light up where each bolt lands, flicker, and stay
    // faintly charged; a last flash lights the whole name before the text settles.
    const S = f.sheet
    if (!f.tint || f.tint.dark !== dark) {
      const c = document.createElement('canvas')
      c.width = S.canvas.width
      c.height = S.canvas.height
      const cc = c.getContext('2d')!
      cc.drawImage(S.canvas, 0, 0)
      cc.globalCompositeOperation = 'source-in'
      cc.fillStyle = dark ? '#ffffff' : '#1e293b'
      cc.fillRect(0, 0, c.width, c.height)
      f.tint = { dark, canvas: c }
    }
    const reach = S.w * 0.3
    const flashAt = f.end - 0.3
    const slices = 40
    const sw = S.canvas.width / slices
    ctx.save()
    ctx.shadowColor = 'rgba(150,185,255,0.95)'
    for (let i = 0; i < slices; i++) {
      const cx = S.left + ((i + 0.5) / slices) * S.w
      let b = 0
      for (const s of f.strikes) {
        const a = k - s.t
        if (a < 0) continue
        const near = clamp01(1 - Math.abs(cx - s.x) / reach)
        if (!near) continue
        const pulse = a < 0.06 ? 1 : a < 0.3 ? (Math.sin(a * 70 + s.x) > 0 ? 0.9 : 0.15) : 0.4
        b = Math.max(b, pulse * near)
      }
      if (k >= flashAt) {
        const a = k - flashAt
        b = Math.max(b, a < 0.08 ? 1 : 0.6 + 0.4 * Math.exp(-(a - 0.08) * 6))
      }
      b = Math.min(1, b) * fade
      if (b < 0.02) continue
      ctx.globalAlpha = b
      ctx.shadowBlur = 6 + 20 * b
      ctx.drawImage(f.tint.canvas, i * sw, 0, sw, S.canvas.height, S.left + (i * sw) / S.dpr, S.top, sw / S.dpr, S.canvas.height / S.dpr)
    }
    ctx.restore()
    return k >= f.end + HOLD ? 'handover' : 'forming'
  }

  if (f.kind === 'petals') {
    // Grey streaks for the wind, each a short wavy line moving left to right.
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineWidth = 1.2
    for (const g of f.gusts) {
      const a = k - g.delay
      if (a < 0) continue
      const head = -g.len + g.speed * a
      if (head - g.len > view.w) continue
      const steps = 16
      for (let i = 0; i < steps; i++) {
        // Fade in at the tail and out at the head, so each streak has soft ends.
        const k0 = i / steps
        const k1 = (i + 1) / steps
        const x0 = head - g.len * (1 - k0)
        const x1 = head - g.len * (1 - k1)
        const alpha = 0.32 * Math.sin(Math.PI * k0)
        ctx.strokeStyle = dark ? `rgba(203,213,225,${alpha})` : `rgba(100,116,139,${alpha})`
        ctx.beginPath()
        ctx.moveTo(x0, g.y + Math.sin(x0 * g.freq + g.phase) * g.amp)
        ctx.lineTo(x1, g.y + Math.sin(x1 * g.freq + g.phase) * g.amp)
        ctx.stroke()
      }
    }
    ctx.restore()

    const ink = (alpha: number) => (dark ? `rgba(226,232,240,${alpha})` : `rgba(15,23,42,${alpha})`)
    const drawPetals = (list: Part[], alpha: number, settle: boolean) => {
      if (alpha <= 0) return
      ctx.fillStyle = ink(alpha)
      ctx.beginPath()
      for (const p of list) {
        const raw = (k - p.delay) / p.dur
        if (raw < 0 || (!settle && raw > 1)) continue
        const u = settle ? easeOut(clamp01(raw)) : clamp01(raw)
        const v = 1 - u
        const x = v * v * p.sx + 2 * u * v * p.cx + u * u * p.tx
        const loose = settle ? Math.pow(v, 1.5) : 1
        const y = v * v * p.sy + 2 * u * v * p.cy + u * u * p.ty + Math.sin(t * p.freq + p.phase) * p.amp * loose
        // Tumbling in the wind, lying flat once it lands.
        const flip = Math.abs(Math.cos(t * p.spin + p.phase))
        const rx = p.size * (1 + 0.7 * loose)
        const ry = Math.max(p.size * 0.45, p.size * (0.25 + 0.65 * (loose > 0.05 ? flip : 1)))
        const rot = p.rot + t * p.spin * 0.4 * loose
        ctx.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot))
        ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2)
      }
      ctx.fill()
    }
    drawPetals(f.parts, 0.9 * fade, true)
    drawPetals(f.strays, 0.85, false)
    return fade <= 0 || k >= f.end + HOLD ? 'handover' : 'forming'
  }

  if (f.kind === 'crows') {
    // Each crow flaps on the way in and folds its wings to a dot once it lands.
    const ink = dark ? `rgba(226,232,240,${0.9 * fade})` : `rgba(15,23,42,${0.9 * fade})`
    ctx.strokeStyle = ink
    ctx.fillStyle = ink
    ctx.lineWidth = 1.1
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const wings = new Path2D()
    const bodies = new Path2D()
    for (const p of f.parts) {
      const raw = (k - p.delay) / p.dur
      if (raw < 0) continue
      const u = easeOut(clamp01(raw))
      const v = 1 - u
      let x = v * v * p.sx + 2 * u * v * p.cx + u * u * p.tx
      const y0 = v * v * p.sy + 2 * u * v * p.cy + u * u * p.ty
      const loose = Math.pow(v, 1.2)
      x += Math.sin(t * 2 + p.phase) * p.amp * loose
      const y = y0 + Math.cos(t * 2.4 + p.phase) * p.amp * 0.5 * loose
      if (raw < 0.9) {
        // In flight: two wings from the body, beating, a few pixels across.
        const span = p.size * (1.6 + 2.6 * loose)
        const beat = Math.sin(t * p.spin + p.phase) * span * 0.55
        wings.moveTo(x - span, y + beat)
        wings.quadraticCurveTo(x - span * 0.45, y - span * 0.15, x, y)
        wings.quadraticCurveTo(x + span * 0.45, y - span * 0.15, x + span, y + beat)
      }
      const b = p.size * (raw < 0.9 ? 0.7 : 1)
      bodies.rect(x - b / 2, y - b / 2, b, b)
    }
    ctx.stroke(wings)
    ctx.fill(bodies)
    return k >= f.end + HOLD ? 'handover' : 'forming'
  }

  const color =
    f.kind === 'stardust'
      ? `rgba(255,255,255,${fade})`
      : dark
        ? `rgba(241,245,249,${0.9 * fade})`
        : `rgba(71,85,105,${0.9 * fade})`
  ctx.fillStyle = color
  ctx.beginPath()
  for (const p of f.parts) {
    const raw = (k - p.delay) / p.dur
    if (raw < 0) continue
    const u = easeOut(clamp01(raw))
    const v = 1 - u
    let x = v * v * p.sx + 2 * u * v * p.cx + u * u * p.tx
    const y = v * v * p.sy + 2 * u * v * p.cy + u * u * p.ty
    const loose = Math.pow(v, 1.5)
    if (p.amp) x += Math.sin(t * p.freq + p.phase) * p.amp * loose
    // Stardust twinkles on its way in.
    const s = f.kind === 'stardust' && raw < 1 ? p.size * (0.7 + 0.5 * Math.abs(Math.sin(t * 9 + p.phase))) : p.size
    ctx.rect(x - s / 2, y - s / 2, s, s)
  }
  ctx.fill()
  return k >= f.end + HOLD ? 'handover' : 'forming'
}
