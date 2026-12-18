'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import type { HandLandmarker } from '@mediapipe/tasks-vision'
import type { Motion } from './Hologram'

type Props = {
  motion: RefObject<Motion>
  sample: (ms: number, detected: boolean) => void
  attempt: () => void
  pinch: () => void
  stop: (message: string) => void
  ghost: boolean
}
export default function Hands(props: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const latest = useRef(props)
  latest.current = props
  const [state, setState] = useState('Starting camera…')
  useEffect(() => {
    const camera = video.current!
    let model: HandLandmarker | undefined,
      stream: MediaStream | undefined,
      timer = 0,
      closed = false
    let pinched = false,
      hits = 0,
      previous = -1
    const shutdown = () => {
      closed = true
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
      model?.close()
      model = undefined
      latest.current.motion.current.x = latest.current.motion.current.y = 0
    }
    function fail() {
      if (!closed)
        latest.current.stop(
          'Camera unavailable. Allow camera access and check WebAssembly SIMD support.',
        )
      shutdown()
    }
    function read() {
      if (closed || !model) return
      try {
        if (!document.hidden && camera.readyState >= 2 && camera.currentTime !== previous) {
          previous = camera.currentTime
          const now = performance.now()
          const hand = model.detectForVideo(camera, now).landmarks[0]
          const { motion, sample, pinch } = latest.current
          sample(performance.now() - now, !!hand)
          motion.current.x = hand ? 1 - 2 * hand[9].x : 0
          motion.current.y = hand ? 2 * hand[9].y - 1 : 0
          if (hand) {
            const distance = (a: number, b: number) =>
              Math.hypot(hand[a].x - hand[b].x, hand[a].y - hand[b].y)
            const ratio = distance(4, 8) / distance(0, 9)
            hits = ratio < 0.27 ? hits + 1 : 0
            if (hits === 1 && !pinched) latest.current.attempt()
            if (hits >= 3 && !pinched) {
              pinched = true
              motion.current.pulse = now
              pinch()
            } else if (ratio > 0.55) pinched = false
            setState(pinched ? 'Pinch detected' : 'Pinch to focus')
          } else {
            hits = 0
            setState('Show your hand')
          }
        }
        timer = window.setTimeout(read, 90)
      } catch {
        fail()
      }
    }
    async function start() {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 480, height: 360 },
        audio: false,
      })
      if (closed) return shutdown()
      camera.srcObject = stream
      await camera.play()
      const { HandLandmarker } = await import('@mediapipe/tasks-vision')
      if (closed) return
      model = await HandLandmarker.createFromOptions(
        {
          wasmLoaderPath: '/vision/vision_wasm_internal.js',
          wasmBinaryPath: '/vision/vision_wasm_internal.wasm',
        },
        { baseOptions: { modelAssetPath: '/vision/hand.task' }, runningMode: 'VIDEO', numHands: 1 },
      )
      if (closed) return shutdown()
      read()
    }
    void start().catch(fail)
    return shutdown
  }, [])
  return (
    <div
      hidden={props.ghost}
      className="fixed z-20 bottom-5 left-5 overflow-hidden rounded-2xl border border-white/15 bg-[#17151f] text-xs shadow-lg"
    >
      <video muted playsInline ref={video} className="w-40 -scale-x-100" />
      <button onClick={() => props.stop('Gestures paused')} className="w-full p-3">
        {state} · Stop
      </button>
    </div>
  )
}
