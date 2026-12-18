import type { Sample, Tool } from '@/lib/telemetry'
import { health } from '@/lib/telemetry'
import { events } from './monitor'

export type Doc = { name: string; text: string }
export type Turn = { goal: string; answer: string; time: number }
export type Project = { name: string; style: string; memory: string; turns: Turn[] }
export const emptyProject = (name: string): Project => ({ name, style: '', memory: '', turns: [] })
export function loadProject(raw: string): Project {
  const p = JSON.parse(raw)
  const text = (s: unknown, length: number) => typeof s === 'string' && s.length <= length
  if (
    !text(p.name, 48) ||
    !p.name.trim() ||
    !text(p.style, 600) ||
    !text(p.memory, 2000) ||
    !Array.isArray(p.turns) ||
    p.turns.length > 30
  )
    throw Error('Invalid workspace')
  const turns = p.turns.map((t: Turn) => {
    if (!text(t.goal, 3000) || !text(t.answer, 32000) || !Number.isFinite(t.time))
      throw Error('Invalid task')
    return { goal: t.goal, answer: t.answer, time: t.time }
  })
  return { name: p.name, style: p.style, memory: p.memory, turns }
}
export const bridge = 'http://127.0.0.1:4318'
export async function inventory() {
  const r = await fetch(bridge + '/models', {
    headers: { 'x-volta': '1' },
    signal: AbortSignal.timeout(5500),
  }).catch(() => {
    throw Error(
      'Local companion unavailable. Start it on your computer and allow local network access.',
    )
  })
  const data = await r.json()
  if (!r.ok) throw Error(data.error)
  return data.models as string[]
}
export function classify(goal: string, doc?: Doc) {
  if (
    /^(run |check |show |report )?(my |the )?(workspace |system |ui |rendering |performance )?(health|diagnostics?|status|performance|health check)\b/i.test(
      goal,
    )
  )
    return 'health'
  if (/^remember[: ]/i.test(goal)) return 'memory'
  if (doc && /^(summari[sz]e|analy[zs]e|extract key|review)/i.test(goal)) return 'extract'
  if (/^(make|create|draft|build|plan)\b.*\b(plan|checklist|steps)\b/i.test(goal)) return 'plan'
  if (/^(hi|hey|hello|help|what can you do)[\s?.!]*$/i.test(goal)) return 'help'
  return 'model'
}
export function analyze(doc: Doc) {
  const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  const tokens = words(doc.text)
  const freq = new Map<string, number>()
  for (const token of tokens)
    if (
      token.length > 3 &&
      !/^(that|from|this|have|will|they|with|your|their|more|about|into|would|when|which|were|there|what|some|than|been|other|also)$/.test(
        token,
      )
    )
      freq.set(token, (freq.get(token) ?? 0) + 1)
  const phrases = doc.text.split(/(?<=[.!?])\s+|\n+/).filter((s) => s.trim().length)
  const ranked = phrases
    .map((phrase, i) => {
      const parts = words(phrase)
      return {
        phrase,
        i,
        score: parts.reduce((v, k) => v + (freq.get(k) ?? 0), 0) / Math.sqrt(parts.length + 1),
      }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .sort((a, b) => a.i - b.i)
  const terms = [...freq]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([w]) => w)
  return `${doc.name} · ${tokens.length.toLocaleString()} words\n\nKey passages\n${ranked.map((r) => '• ' + r.phrase.trim().slice(0, 500)).join('\n\n')}${terms.length ? '\n\nKey terms: ' + terms.join(', ') : ''}`
}
export function localAnswer(
  kind: string,
  goal: string,
  s: Sample | undefined,
  doc: Doc | undefined,
  project: Project,
) {
  switch (kind) {
    case 'health':
      return s
        ? `${health(s)} · ${s.ghost ? 'Pepper’s Ghost' : 'Workspace'}\n\n${s.fps || 'Sampling'} FPS · ${s.draw} ms canvas draw time\n${s.particles} active particles · ${s.stalls} long tasks\nJS heap: ${s.heap === null ? 'not available' : s.heap + ' MB (estimate)'}\nGesture inference: ${s.gestureMs === null ? 'inactive' : s.gestureMs + ' ms'}\n${s.errors} session errors`
        : 'Frame samples are warming up. Run the check again in a moment.'
    case 'extract':
      return analyze(doc!)
    case 'memory': {
      const memory = goal.replace(/^remember[: ]*/i, '').trim()
      if (!memory || memory.length > 2000) throw Error('Provide a note of 1–2,000 characters.')
      return 'Workspace memory updated:\n' + memory
    }
    case 'plan': {
      const topic = goal.replace(/^.*?\b(plan|checklist|steps)\b\s*(?:for|to|:)?\s*/i, '') || goal
      return `Planning template · ${topic}\n\n1. Define a measurable outcome for ${topic}.\n2. List the required inputs${doc ? `, starting with ${doc.name}` : ''}, available time and collaborators.\n3. Draft a small first version and flag assumptions.\n4. Review it against the desired outcome and record the next action.\n\nConnect Ollama for a tailored plan.`
    }
    default:
      return `I can check UI health, extract key passages from a document, or save a note with “Remember: …”.${project.memory ? '\n\nCurrent memory: ' + project.memory : ''}\n\nConnect a local Ollama model for open-ended requests or approved Edge and Windows actions.`
  }
}
type ModelInput = { goal: string; model: string; project: Project; doc?: Doc; sample?: Sample }
export async function ask(
  input: ModelInput,
  signal: AbortSignal,
  progress: (message: string, tool: Tool) => void,
  onText: (piece: string) => void,
) {
  const { goal, model, project, doc, sample } = input
  const context = JSON.stringify({
    memory: project.memory,
    style: project.style,
    recent: project.turns.slice(0, 3).map((t) => [t.goal.slice(0, 300), t.answer.slice(0, 650)]),
  }).slice(0, 6000)
  const response = await fetch(bridge + '/agent', {
    method: 'POST',
    headers: { 'x-volta': '1', 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      goal,
      model,
      context,
      document: doc?.text ?? '',
      health: JSON.stringify(sample ?? {}),
    }),
  }).catch(() => {
    throw Error('Start the local companion in Settings to answer this request with Ollama.')
  })
  let answer = '',
    done = false
  for await (const event of events(response, signal)) {
    if (event.error) throw Error(event.error)
    if (event.model) progress(`Using ${event.model}`, 'Ollama')
    if (event.text) {
      answer += event.text
      onText(event.text)
    }
    if (event.tool || event.completed) {
      const name: string = event.tool ?? event.completed
      const tool = name.startsWith('open_')
        ? 'Windows'
        : name === 'inspect_edge'
          ? 'Edge'
          : name === 'read_document'
            ? 'Document'
            : 'Diagnostics'
      progress(
        (event.completed
          ? 'Completed: '
          : tool === 'Windows' || tool === 'Edge'
            ? 'Approve in terminal: '
            : 'Running: ') + name.replaceAll('_', ' '),
        tool,
      )
    }
    if (event.done) {
      if (
        /\bedge\b/i.test(goal) &&
        goal.includes('https://') &&
        !event.tools.includes('inspect_edge')
      )
        throw Error('The model did not inspect Edge. Choose a vision model with tool support.')
      if (/open|launch|start/i.test(goal))
        for (const app of ['notepad', 'calculator'])
          if (goal.toLowerCase().includes(app) && !event.tools.includes('open_' + app))
            throw Error('Windows launch was not verified.')
      done = true
    }
  }
  if (!done || !answer.trim()) throw Error('The local model stream ended early.')
  return answer.slice(0, 32000)
}
