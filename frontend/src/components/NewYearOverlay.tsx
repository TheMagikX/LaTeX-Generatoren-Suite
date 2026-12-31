// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 C. Meyer

import { useEffect, useRef } from 'react'

interface TrailPoint {
  x: number
  y: number
}

interface Flash {
  x: number
  y: number
  radius: number
  maxRadius: number
  color: string
  alpha: number
}

type Pattern = 'burst' | 'ring' | 'double' | 'rainbow' | 'crackle' | 'willow'

interface Rocket {
  x: number
  y: number
  vx: number
  vy: number
  targetY: number
  colors: string[]
  pattern: Pattern
  scale: number
  trail: TrailPoint[]
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  color: string
  alpha: number
  decay: number
  size: number
  gravity: number
  drag: number
  twinkle: boolean
  splitOnFade: boolean
  trailLength: number
  trail: TrailPoint[]
}

const VIVID_COLORS = [
  '#ff2e63', // Neon-Rot/Pink
  '#ffbe0b', // Sonnengold
  '#00f5d4', // Türkis-Neon
  '#00bbf9', // Elektro-Blau
  '#9b5de5', // Violett
  '#ff5400', // Feuer-Orange
  '#aacc00', // Limette
  '#f15bb5', // Magenta
  '#38bdf8', // Himmelblau
  '#4ade80', // Smaragd
  '#fde047', // Leuchtgelb
  '#ffffff', // Blitzweiß
]

const PALETTES: string[][] = [
  ['#ffbe0b', '#ff5400', '#fff3b0'], // Gold-Feuer-Champagner
  ['#ff2e63', '#f15bb5', '#ffd6e7'], // Neon-Pink & Magenta
  ['#00f5d4', '#00bbf9', '#e0f2fe'], // Cyan & Elektro-Blau
  ['#9b5de5', '#f15bb5', '#38bdf8'], // Synthwave
  ['#4ade80', '#aacc00', '#fde047'], // Limette & Smaragd
  ['#ff5400', '#ff2e63', '#fde047'], // Inferno
  ['#ffffff', '#ffbe0b', '#38bdf8'], // Eis & Gold
  ['#ff2e63', '#ffbe0b', '#00f5d4', '#9b5de5'], // Konfetti-Mix
]

const randomRange = (min: number, max: number) => min + Math.random() * (max - min)

const pickPalette = (): string[] =>
  PALETTES[Math.floor(Math.random() * PALETTES.length)]

const pickColor = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)]

const pickPattern = (): Pattern => {
  const r = Math.random()
  if (r < 0.25) return 'burst'
  if (r < 0.43) return 'rainbow'
  if (r < 0.6) return 'double'
  if (r < 0.74) return 'ring'
  if (r < 0.88) return 'crackle'
  return 'willow'
}

export const NewYearOverlay = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animationId = 0
    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const rockets: Rocket[] = []
    const sparks: Spark[] = []
    const flashes: Flash[] = []

    const spawnRocket = (x?: number, vxOverride?: number, scaleOverride?: number) => {
      const colors = pickPalette()
      const startX = x ?? randomRange(width * 0.06, width * 0.94)
      const targetY = randomRange(height * 0.08, height * 0.48)
      const speedY = randomRange(9.2, 13.8)
      rockets.push({
        x: startX,
        y: height + 12,
        vx: vxOverride ?? randomRange(-2.0, 2.0),
        vy: -speedY,
        targetY,
        colors,
        pattern: pickPattern(),
        scale: scaleOverride ?? randomRange(0.95, 1.4),
        trail: [],
      })
    }

    const spawnFanSalvo = () => {
      const count = 4 + Math.floor(Math.random() * 3) // 4–6 Raketen
      const center = randomRange(width * 0.3, width * 0.7)
      const spread = Math.min(width * 0.16, 220)
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1 // -1 .. 1
        spawnRocket(center + t * spread, t * randomRange(1.8, 3.2), randomRange(1.0, 1.35))
      }
    }

    const addFlash = (x: number, y: number, color: string, maxRadius: number) => {
      flashes.push({
        x,
        y,
        radius: 10,
        maxRadius,
        color,
        alpha: 0.65,
      })
    }

    const explode = (r: Rocket) => {
      const { x, y, colors, pattern, scale } = r
      const primary = colors[0]

      addFlash(x, y, primary, 110 * scale)

      if (pattern === 'rainbow') {
        const count = Math.floor(68 * scale)
        const baseSpeed = randomRange(3.6, 5.8) * scale
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + randomRange(-0.06, 0.06)
          const speed = baseSpeed * randomRange(0.45, 1.15)
          const col = VIVID_COLORS[i % VIVID_COLORS.length]
          sparks.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: col,
            alpha: 1,
            decay: randomRange(0.0085, 0.0145),
            size: randomRange(2.4, 4.2),
            gravity: 0.055,
            drag: 0.964,
            twinkle: Math.random() < 0.35,
            splitOnFade: false,
            trailLength: 8,
            trail: [],
          })
        }
        return
      }

      if (pattern === 'ring') {
        const count = Math.floor(42 * scale)
        const baseSpeed = randomRange(3.8, 5.2) * scale
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + randomRange(-0.03, 0.03)
          const speed = baseSpeed * randomRange(0.94, 1.06)
          sparks.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: colors[i % colors.length],
            alpha: 1,
            decay: randomRange(0.009, 0.014),
            size: randomRange(2.8, 4.4),
            gravity: 0.045,
            drag: 0.966,
            twinkle: i % 3 === 0,
            splitOnFade: false,
            trailLength: 7,
            trail: [],
          })
        }
        // Kleiner Kontrast-Kern
        for (let i = 0; i < 18; i++) {
          const angle = randomRange(0, Math.PI * 2)
          const speed = randomRange(0.6, 2.0) * scale
          sparks.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: '#ffffff',
            alpha: 1,
            decay: randomRange(0.018, 0.028),
            size: randomRange(1.8, 2.8),
            gravity: 0.04,
            drag: 0.96,
            twinkle: true,
            splitOnFade: false,
            trailLength: 4,
            trail: [],
          })
        }
        return
      }

      if (pattern === 'double') {
        const outerCount = Math.floor(46 * scale)
        const innerCount = Math.floor(26 * scale)
        const outerSpeed = randomRange(4.4, 6.2) * scale
        const innerSpeed = outerSpeed * 0.54
        for (let i = 0; i < outerCount; i++) {
          const angle = (Math.PI * 2 * i) / outerCount + randomRange(-0.07, 0.07)
          const speed = outerSpeed * randomRange(0.86, 1.12)
          sparks.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: colors[0],
            alpha: 1,
            decay: randomRange(0.0085, 0.0135),
            size: randomRange(2.6, 4.2),
            gravity: 0.055,
            drag: 0.963,
            twinkle: false,
            splitOnFade: i % 9 === 0,
            trailLength: 8,
            trail: [],
          })
        }
        for (let i = 0; i < innerCount; i++) {
          const angle = (Math.PI * 2 * i) / innerCount + randomRange(-0.09, 0.09)
          const speed = innerSpeed * randomRange(0.84, 1.16)
          sparks.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: colors[1] ?? '#ffffff',
            alpha: 1,
            decay: randomRange(0.011, 0.017),
            size: randomRange(2.4, 3.6),
            gravity: 0.045,
            drag: 0.962,
            twinkle: true,
            splitOnFade: false,
            trailLength: 6,
            trail: [],
          })
        }
        return
      }

      if (pattern === 'willow') {
        const count = Math.floor(44 * scale)
        const maxSpeed = randomRange(4.0, 5.8) * scale
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + randomRange(-0.08, 0.08)
          const speed = randomRange(maxSpeed * 0.45, maxSpeed)
          sparks.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: i % 4 === 0 ? (colors[1] ?? '#fff3b0') : colors[0],
            alpha: 1,
            decay: randomRange(0.006, 0.01),
            size: randomRange(2.2, 3.6),
            gravity: 0.095,
            drag: 0.958,
            twinkle: true,
            splitOnFade: false,
            trailLength: 12,
            trail: [],
          })
        }
        return
      }

      if (pattern === 'crackle') {
        const count = Math.floor(52 * scale)
        for (let i = 0; i < count; i++) {
          const angle = randomRange(0, Math.PI * 2)
          const speed = randomRange(1.6, 6.2) * scale
          sparks.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: pickColor(colors),
            alpha: 1,
            decay: randomRange(0.01, 0.017),
            size: randomRange(2.2, 3.8),
            gravity: 0.06,
            drag: 0.958,
            twinkle: true,
            splitOnFade: i % 5 === 0,
            trailLength: 7,
            trail: [],
          })
        }
        return
      }

      // Default: fette bunte Kugel-Explosion
      const count = Math.floor(randomRange(54, 78) * scale)
      const maxSpeed = randomRange(4.4, 6.8) * scale
      for (let i = 0; i < count; i++) {
        const angle = randomRange(0, Math.PI * 2)
        const speed = randomRange(1.0, maxSpeed)
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: pickColor(colors),
          alpha: 1,
          decay: randomRange(0.0085, 0.016),
          size: randomRange(2.2, 4.2),
          gravity: 0.055,
          drag: 0.962,
          twinkle: Math.random() < 0.4,
          splitOnFade: i % 11 === 0,
          trailLength: 8,
          trail: [],
        })
      }
    }

    const spawnMiniCrackle = (x: number, y: number, color: string) => {
      const count = 9
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + randomRange(-0.2, 0.2)
        const speed = randomRange(1.2, 2.8)
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: i % 2 === 0 ? '#ffffff' : color,
          alpha: 0.95,
          decay: randomRange(0.025, 0.042),
          size: randomRange(1.6, 2.5),
          gravity: 0.06,
          drag: 0.94,
          twinkle: true,
          splitOnFade: false,
          trailLength: 4,
          trail: [],
        })
      }
    }

    // Eröffnungs-Feuerwerk
    const introTimers = [
      window.setTimeout(() => spawnFanSalvo(), 0),
      window.setTimeout(() => spawnRocket(width * 0.2, 0.8, 1.35), 220),
      window.setTimeout(() => spawnRocket(width * 0.8, -0.8, 1.35), 340),
    ]

    let lastTime = performance.now()
    let launchCooldown = randomRange(0.18, 0.38)

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 16.667, 2.5)
      lastTime = now

      ctx.clearRect(0, 0, width, height)

      // Hohe Frequenz mit Salven & Fächern
      launchCooldown -= (dt * 16.667) / 1000
      if (launchCooldown <= 0) {
        const roll = Math.random()
        if (roll < 0.22) {
          spawnFanSalvo()
          launchCooldown = randomRange(0.65, 1.15)
        } else if (roll < 0.6) {
          const salvoCount = 2 + Math.floor(Math.random() * 3) // 2–4
          for (let i = 0; i < salvoCount; i++) {
            spawnRocket()
          }
          launchCooldown = randomRange(0.38, 0.72)
        } else {
          spawnRocket()
          launchCooldown = randomRange(0.14, 0.36)
        }
      }

      // Explosions-Blitze (Halo)
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i]
        f.radius += (f.maxRadius - f.radius) * 0.18 * dt
        f.alpha -= 0.045 * dt
        if (f.alpha <= 0) {
          flashes.splice(i, 1)
          continue
        }
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius)
        grad.addColorStop(0, `${f.color}`)
        grad.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.globalAlpha = Math.max(0, f.alpha * 0.55)
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2)
        ctx.fill()
      }

      // Raketen
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i]
        r.trail.push({ x: r.x, y: r.y })
        if (r.trail.length > 13) r.trail.shift()

        r.x += r.vx * dt
        r.y += r.vy * dt
        r.vy += 0.055 * dt

        for (let t = 0; t < r.trail.length - 1; t++) {
          const p0 = r.trail[t]
          const p1 = r.trail[t + 1]
          const frac = (t + 1) / r.trail.length
          ctx.beginPath()
          ctx.moveTo(p0.x, p0.y)
          ctx.lineTo(p1.x, p1.y)
          ctx.strokeStyle = r.colors[t % r.colors.length]
          ctx.globalAlpha = frac * 0.85
          ctx.lineWidth = frac * 3.4
          ctx.stroke()
        }

        // Leuchtender Raketenkopf
        ctx.beginPath()
        ctx.arc(r.x, r.y, 3.2, 0, Math.PI * 2)
        ctx.fillStyle = '#fff9db'
        ctx.globalAlpha = 1
        ctx.fill()

        if (r.y <= r.targetY || r.vy >= -0.8) {
          explode(r)
          rockets.splice(i, 1)
        }
      }

      // Funken
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        s.trail.push({ x: s.x, y: s.y })
        if (s.trail.length > s.trailLength) s.trail.shift()

        const dragFactor = Math.pow(s.drag, dt)
        s.vx *= dragFactor
        s.vy *= dragFactor
        s.vy += s.gravity * dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        s.alpha -= s.decay * dt

        if (s.alpha <= 0) {
          if (s.splitOnFade && sparks.length < 1800) {
            spawnMiniCrackle(s.x, s.y, s.color)
          }
          sparks.splice(i, 1)
          continue
        }

        const flicker = s.twinkle && Math.random() < 0.35 ? 0.3 : 1
        const alpha = Math.max(0, s.alpha * flicker)

        if (s.trail.length > 1) {
          ctx.beginPath()
          ctx.moveTo(s.trail[0].x, s.trail[0].y)
          for (let t = 1; t < s.trail.length; t++) {
            ctx.lineTo(s.trail[t].x, s.trail[t].y)
          }
          ctx.strokeStyle = s.color
          ctx.globalAlpha = alpha * 0.6
          ctx.lineWidth = Math.max(1.2, s.size * 0.72)
          ctx.stroke()
        }

        ctx.beginPath()
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2)
        ctx.fillStyle = s.color
        ctx.globalAlpha = alpha
        ctx.fill()
      }

      if (sparks.length > 2200) {
        sparks.splice(0, sparks.length - 2200)
      }

      ctx.globalAlpha = 1
      animationId = requestAnimationFrame(tick)
    }

    animationId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(animationId)
      introTimers.forEach(id => window.clearTimeout(id))
      window.removeEventListener('resize', resize)
      ctx.clearRect(0, 0, width, height)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-40 pointer-events-none select-none"
    />
  )
}
