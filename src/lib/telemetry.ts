export const phases = [
  'Starting',
  'Ready',
  'Thinking',
  'Planning',
  'Acting',
  'Verifying',
  'Error',
] as const
export const tools = [
  'Workspace',
  'Canvas',
  'Diagnostics',
  'Ollama',
  'Document',
  'Edge',
  'Windows',
  'Gesture',
  'Undo',
  'Speech',
  'None',
] as const
export type Tool = (typeof tools)[number]
export type Phase = (typeof phases)[number]
export type Frame = {
  fps: number
  draw: number
  particles: number
  blank: boolean
  reduced: boolean
}
export type Sample = Frame & {
  phase: Phase
  confidence: number
  tool: Tool
  ghost: boolean
  heap: number | null
  gestureMs: number | null
  detections: number
  attempts: number
  actions: number
  errors: number
  events: number
  chunks: number
  stalls: number
  pinches: number
  candidates: number
}
export function validSample(value: unknown): value is Sample {
  if (!value || typeof value !== 'object') return false
  const s = value as Sample
  const numbers = [
    s.fps,
    s.draw,
    s.particles,
    s.confidence,
    s.attempts,
    s.detections,
    s.actions,
    s.errors,
    s.events,
    s.chunks,
    s.stalls,
    s.pinches,
    s.candidates,
  ]
  if (s.heap !== null) numbers.push(s.heap)
  if (s.gestureMs !== null) numbers.push(s.gestureMs)
  return (
    Object.keys(s).length === 20 &&
    s.pinches <= s.candidates &&
    phases.includes(s.phase) &&
    tools.includes(s.tool) &&
    [s.blank, s.ghost, s.reduced].every((v) => typeof v === 'boolean') &&
    numbers.every((n) => Number.isFinite(n) && n >= 0 && n <= 1e9) &&
    s.confidence <= 100 &&
    s.detections <= s.attempts
  )
}
export function health(s: Frame) {
  if (s.blank) return 'Check projection'
  if (s.fps && s.fps < (s.reduced ? 8 : 30)) return 'Low frame rate'
  if (s.draw > 16.7) return 'Slow renderer'
  return 'Healthy'
}
