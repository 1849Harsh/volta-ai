'use client'

import { useEffect, useRef, type RefObject } from 'react'
import type { Frame } from '@/lib/telemetry'

export type Motion = { x: number; y: number; pulse: number }
type Props = {
  ghost: boolean
  busy: boolean
  motion: RefObject<Motion>
  onFrame: (f: Frame) => void
  onReady: () => void
  onError: () => void
}

export default function Hologram(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const latest = useRef(props)
  latest.current = props
  useEffect(() => {
    const node = canvas.current!
    const ctx = node.getContext('2d')
    if (!ctx) {
      latest.current.onError()
      return
    }
    const avatar = new Image()
    avatar.src = '/volta.webp'
    let loaded = false,
      ready = false,
      stopped = false
    avatar.onload = () => {
      loaded = true
    }
    avatar.onerror = () => latest.current.onError()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const stars = Array.from({ length: 1650 }, () => [
      Math.random() - 0.5,
      Math.random(),
      Math.random(),
      Math.random(),
    ])
    let width = 0,
      height = 0,
      dpr = 1
    const resize = () => {
      width = node.clientWidth
      height = node.clientHeight
      dpr = Math.min(devicePixelRatio, 1.75, 2700 / Math.max(1, width))
      node.width = width * dpr
      node.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    resize()
    let start = performance.now(),
      last = 0,
      drawTime = 0,
      count = 0,
      amount = stars.length,
      raf = 0
    let dx = 0,
      dy = 0
    const visible = () => {
      start = performance.now()
      count = 0
      drawTime = 0
    }
    document.addEventListener('visibilitychange', visible)
    const tick = (now: number) => {
      if (stopped) return
      raf = requestAnimationFrame(tick)
      if (document.hidden || !width || !height || now - last < (reduced.matches ? 79 : 14)) return
      last = now
      const began = performance.now()
      const { busy, ghost, motion } = latest.current
      const hand = motion.current
      const t = reduced.matches ? 0 : now * 0.001
      const pulse = reduced.matches ? 0 : Math.max(0, 1 - (now - hand.pulse) / 850)
      dx += (hand.x - dx) * 0.09
      dy += (hand.y - dy) * 0.09
      const small = width < 980
      const size = Math.min(height * 0.9, width * (ghost ? 0.95 : small ? 0.98 : 0.45))
      const x = width / 2,
        y = height * 0.51 + size * 0.404
      const strength = busy ? 1 : 0.72
      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.translate(x, y)
      ctx.globalCompositeOperation = 'lighter'
      // Translucent light column above the emitter.
      const light = ctx.createLinearGradient(0, 0, 0, -size * 0.6)
      light.addColorStop(0, `rgba(124,63,255,${strength * 0.34})`)
      light.addColorStop(1, 'rgba(80,30,230,0)')
      ctx.fillStyle = light
      ctx.beginPath()
      ctx.moveTo(-size * 0.16, 0)
      ctx.lineTo(-size * 0.38, -size * 0.6)
      ctx.lineTo(size * 0.38, -size * 0.6)
      ctx.lineTo(size * 0.16, 0)
      ctx.fill()
      ctx.save()
      ctx.scale(1, 0.13)
      const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.54)
      pool.addColorStop(0, '#fbeaff')
      pool.addColorStop(0.095, '#b980ffda')
      pool.addColorStop(0.27, '#883aff6a')
      pool.addColorStop(0.68, '#5c29d521')
      pool.addColorStop(1, '#480c9f00')
      ctx.fillStyle = pool
      ctx.fillRect(-size, -size, size * 2, size * 2)
      ctx.restore()
      for (let j = 0; j < 8; j++) {
        const r =
          size * [0.138, 0.18, 0.203, 0.278, 0.31, 0.356, 0.421, 0.49][j] * (1 + pulse * 0.2)
        ctx.lineWidth = j === 2 ? 1.5 : j === 4 ? 1 : 0.72
        ctx.strokeStyle = [
          '#edd5ff95',
          '#a06bffe3',
          '#cc91ffd9',
          '#9b63ff80',
          '#b179ffac',
          '#7746f64a',
          '#9261ff46',
          '#995fff27',
        ][j]
        ctx.setLineDash(j === 5 ? [2, 6] : [])
        ctx.beginPath()
        ctx.ellipse(0, 0, r, r * 0.156, 0, 0, Math.PI * 2)
        ctx.stroke()
        if (j % 2 === 0) {
          const a = t * (j % 4 === 0 ? 0.45 : -0.68) + j
          ctx.strokeStyle = '#ebceffd0'
          ctx.lineWidth = 1.3
          ctx.beginPath()
          ctx.ellipse(0, 0, r, r * 0.156, 0, a, a + 0.57)
          ctx.stroke()
        }
      }
      ctx.setLineDash([])
      const beam = ctx.createLinearGradient(-size * 0.8, 0, size * 0.8, 0)
      for (const [i, c] of [
        '#6b21dc00',
        '#823bfc35',
        '#c893ff83',
        '#ffeeff',
        '#c893ff83',
        '#823bfc35',
        '#6b21dc00',
      ].entries())
        beam.addColorStop(i / 6, c)
      ctx.fillStyle = beam
      ctx.fillRect(-size, 0, 2 * size, 1)
      if (loaded) {
        const side = size * (0.99 + Math.sin(t * 1.1) * 0.007 + 0.045 * pulse)
        ctx.globalAlpha = busy ? 1 : 0.96
        ctx.drawImage(
          avatar,
          -side * 0.5 + dx * size * 0.05,
          -side * 0.96 + Math.sin(t * 1.15) * size * 0.009 + dy * size * 0.035,
          side,
          side,
        )
        ctx.globalAlpha = 1
        if (!ready) {
          ready = true
          latest.current.onReady()
        }
      }
      for (let i = 0; i < amount; i++) {
        const [a, b, c, d] = stars[i]
        const z = (b + t * (0.015 + c * 0.045) * (busy ? 1.8 : 1)) % 1
        const spread = i % 3 === 1 ? 1.9 : 0.48 + z * 0.86
        const left =
          (a * spread + 0.012 * Math.sin(t * c + 120 * b) + dx * z * 0.048) *
          size *
          (1 + pulse * 0.32)
        const top = -z * size * 0.94
        const radius = (0.45 + 1.35 * d ** 3) * Math.min(1.3, size / 400)
        ctx.globalAlpha =
          (0.48 + 0.46 * Math.cos(7 * b + t * (0.75 + 3 * c))) * Math.min(1, 8 * (1 - z)) * strength
        ctx.fillStyle = c < 0.45 ? '#9f79ff' : c > 0.8 ? '#e6caff' : '#8345ff'
        ctx.fillRect(left, top, radius, radius)
      }
      ctx.restore()
      count++
      drawTime += performance.now() - began
      if (now - start >= 1200) {
        const fps = Math.round((count * 1000) / (now - start))
        const draw = +(drawTime / count).toFixed(2)
        let blank = false
        if (ghost) {
          // Check a luminous emitter sample and the required black outer margin.
          const center = ctx.getImageData(x * dpr, y * dpr, 1, 1).data
          blank = !loaded || center[2] < 70 || ctx.getImageData(0, 0, 1, 1).data[3] > 30
        }
        latest.current.onFrame({ fps, draw, particles: amount, blank, reduced: reduced.matches })
        if (!reduced.matches)
          amount =
            fps < 32
              ? Math.max(400, amount - 250)
              : fps >= 53
                ? Math.min(stars.length, amount + 100)
                : amount
        count = 0
        start = now
        drawTime = 0
      }
    }
    raf = requestAnimationFrame(tick)
    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      observer.disconnect()
      document.removeEventListener('visibilitychange', visible)
      avatar.onerror = null
    }
  }, [])
  return (
    <canvas
      ref={canvas}
      className="absolute inset-0 size-full"
      aria-label="Volta particle hologram"
    />
  )
}
