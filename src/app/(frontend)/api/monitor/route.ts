import { health, validSample, type Sample } from '@/lib/telemetry'

type Channel = {
  updated: number
  seq: number
  last?: string
  subscribers: Set<(message: string) => void>
}
const channels = new Map<string, Channel>()
const headers = {
  'Cache-Control': 'private, no-store, no-transform',
  'X-Content-Type-Options': 'nosniff',
}
function channel(req: Request) {
  const key = req.headers.get('x-volta-channel')
  if (!key || !/^[a-f0-9-]{36}$/.test(key) || req.headers.get('sec-fetch-site') === 'cross-site')
    return
  const now = Date.now()
  for (const [id, c] of channels)
    if (!c.subscribers.size && now - c.updated > 60000) channels.delete(id)
  if (!channels.has(key) && channels.size < 256)
    channels.set(key, { updated: now, seq: 0, subscribers: new Set() })
  return channels.get(key)
}
function snapshot(c: Channel, s: Sample) {
  const status = health(s)
  const previous = c.last && JSON.parse(c.last)
  const recovery =
    previous &&
    ((previous.status !== 'Healthy' && status === 'Healthy') ||
      (previous.phase === 'Error' && s.phase === 'Ready'))
  const time = Date.now()
  if (previous?.status !== status || previous?.errors !== s.errors || recovery)
    console.info(
      JSON.stringify({
        time,
        status,
        phase: s.phase,
        tool: s.tool,
        errors: s.errors,
        recovery: !!recovery,
      }),
    )
  c.updated = time
  c.last = JSON.stringify({ ...s, status, time, seq: ++c.seq, recovery: !!recovery })
  for (const send of c.subscribers) send(c.last)
  return new Response(c.last, { headers: { ...headers, 'Content-Type': 'application/json' } })
}
export async function POST(req: Request) {
  const c = channel(req)
  if (!c) return Response.json({ error: 'Channel unavailable' }, { status: 403 })
  const length = Number(req.headers.get('content-length'))
  if (!(length > 0 && length <= 1024))
    return Response.json({ error: 'Invalid size' }, { status: 413 })
  const sample = await req.json().catch(() => null)
  if (!validSample(sample)) return Response.json({ error: 'Invalid sample' }, { status: 400 })
  return snapshot(c, sample)
}
export function GET(req: Request) {
  const c = channel(req)
  if (!c || c.subscribers.size >= 4) return new Response(null, { status: 403 })
  if (!req.headers.get('accept')?.includes('text/event-stream'))
    return new Response(c.last ?? 'null', {
      headers: { ...headers, 'Content-Type': 'application/json' },
    })
  let cleanup = () => {}
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder()
      const send = (text: string) => {
        if ((controller.desiredSize ?? 0) > 0)
          controller.enqueue(encoder.encode(`data: ${text}\n\n`))
      }
      c.subscribers.add(send)
      send(c.last ?? 'null')
      const pulse = setInterval(() => send('null'), 10000)
      const end = setTimeout(close, 55000)
      function close() {
        cleanup()
        controller.close()
      }
      cleanup = () => {
        clearInterval(pulse)
        clearTimeout(end)
        req.signal.removeEventListener('abort', close)
        c.subscribers.delete(send)
      }
      req.signal.addEventListener('abort', close, { once: true })
    },
    cancel() {
      cleanup()
    },
  })
  return new Response(body, {
    headers: { ...headers, 'Content-Type': 'text/event-stream', 'X-Accel-Buffering': 'no' },
  })
}
