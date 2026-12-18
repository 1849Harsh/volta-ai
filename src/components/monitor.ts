import { useCallback, useEffect, useRef, useState } from 'react'
import { health, type Frame, type Phase, type Sample, type Tool } from '@/lib/telemetry'

export async function* events(response: Response, signal: AbortSignal) {
  if (!response.ok || !response.body)
    throw Error((await response.json().catch(() => null))?.error || 'Stream unavailable')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += value
      const frames = buffer.split('\n\n')
      buffer = frames.pop()!
      for (const part of frames) if (part.startsWith('data: ')) yield JSON.parse(part.slice(6))
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}
export function useMonitor(
  phase: Phase,
  confidence: number,
  tool: Tool,
  ghost: boolean,
  notice: (msg: string, error?: boolean) => void,
) {
  const counters = useRef({
    attempts: 0,
    detections: 0,
    gestureMs: null as number | null,
    actions: 0,
    errors: 0,
    events: 0,
    chunks: 0,
    stalls: 0,
    pinches: 0,
    candidates: 0,
  })
  const frame = useRef<Frame>({ fps: 0, draw: 0, particles: 0, blank: false, reduced: false })
  const [snapshot, setSnapshot] = useState<Sample>()
  const [online, setOnline] = useState<boolean>()
  const [stream, setStream] = useState(false)
  const [latency, setLatency] = useState<number>()
  const channel = useRef('')
  const latest = useRef({ phase, confidence, tool, ghost, notice })
  latest.current = { phase, confidence, tool, ghost, notice }
  const prev = useRef('Healthy')
  const onFrame = useCallback((f: Frame) => {
    frame.current = f
    const next = health(f)
    if (next !== prev.current) {
      prev.current = next
      latest.current.notice(next === 'Healthy' ? 'Renderer recovered' : next, next !== 'Healthy')
    }
  }, [])
  useEffect(() => {
    channel.current ||= crypto.randomUUID()
    const error = () => latest.current.notice('Runtime error detected', true)
    const click = () => {
      counters.current.actions++
    }
    window.addEventListener('error', error)
    window.addEventListener('unhandledrejection', error)
    window.addEventListener('click', click)
    const observer =
      typeof PerformanceObserver !== 'undefined' &&
      PerformanceObserver.supportedEntryTypes.includes('longtask')
        ? new PerformanceObserver((list) => {
            counters.current.stalls += list.getEntries().length
          })
        : null
    observer?.observe({ type: 'longtask' })
    const ctrl = new AbortController()
    const headers = { 'x-volta-channel': channel.current }
    let timer = 0,
      lastSeen = 0
    const listen = async () => {
      try {
        const response = await fetch('/api/monitor', {
          headers: { ...headers, Accept: 'text/event-stream' },
          signal: ctrl.signal,
        })
        for await (const update of events(response, ctrl.signal)) {
          if (update) {
            lastSeen = Date.now()
            setStream(true)
          }
        }
      } catch {
        /* Snapshot POSTs remain available through buffering proxies. */
      }
      if (!ctrl.signal.aborted) {
        setStream(false)
        timer = window.setTimeout(listen, 2200)
      }
    }
    void listen()
    const check = setInterval(() => {
      if (Date.now() - lastSeen > 6500) setStream(false)
    }, 4000)
    return () => {
      ctrl.abort()
      clearTimeout(timer)
      clearInterval(check)
      observer?.disconnect()
      window.removeEventListener('error', error)
      window.removeEventListener('unhandledrejection', error)
      window.removeEventListener('click', click)
    }
  }, [])
  useEffect(() => {
    const ctrl = new AbortController()
    let timer = 0
    async function sync() {
      if (!document.hidden) {
        const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
        const s: Sample = {
          phase,
          confidence,
          tool,
          ghost,
          ...counters.current,
          ...frame.current,
          heap: memory ? Math.round(memory.usedJSHeapSize / 1048576) : null,
        }
        setSnapshot(s)
        const start = performance.now()
        try {
          const response = await fetch('/api/monitor', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-volta-channel': channel.current },
            body: JSON.stringify(s),
            signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(5000)]),
          })
          if (!response.ok) throw Error()
          await response.json()
          if (!ctrl.signal.aborted) {
            setLatency(Math.round(performance.now() - start))
            setOnline(true)
          }
        } catch {
          if (!ctrl.signal.aborted) setOnline(false)
        }
      }
      if (!ctrl.signal.aborted) timer = window.setTimeout(sync, 1800)
    }
    timer = window.setTimeout(sync, 65)
    return () => {
      ctrl.abort()
      clearTimeout(timer)
    }
  }, [phase, confidence, tool, ghost])
  return { snapshot, online, latency, stream, counters, onFrame, channel }
}
