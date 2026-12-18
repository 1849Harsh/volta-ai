import { useState } from 'react'
import {
  Activity,
  ArrowRight,
  Box,
  Check,
  Download,
  FileText,
  FolderOpen,
  Hand,
  History,
  Lightbulb,
  Maximize2,
  Plus,
  RotateCcw,
  Upload,
} from 'lucide-react'
import { health } from '@/lib/telemetry'
import type useAgent from './useAgent'
import {
  ActivityRow,
  Feed,
  field,
  Modal,
  Plan,
  primary,
  row,
  time,
  Verified,
  type View,
} from './Panels'
import { emptyProject, inventory, loadProject } from './agent'

const titles: Record<View, string> = {
  workspace: 'Workspaces',
  models: 'Model routing',
  projection: 'Pepper’s Ghost',
  gestures: 'Hand gestures',
  history: 'Session history',
  diagnostics: 'Live diagnostics',
  settings: 'Settings',
  result: 'Task details',
  templates: 'Task templates',
  voice: 'Voice input',
  plan: 'Agent plan',
  feed: 'Session events',
}
type Mirror = 'x' | 'y' | 'none'
type Props = {
  a: ReturnType<typeof useAgent>
  view: View
  origin: string
  hands: boolean
  setHands: (value: boolean) => void
  mirror: Mirror
  setMirror: (value: Mirror) => void
  project: (value: boolean, fullscreen: boolean) => void
  dictate: () => void
  fill: (v: string) => void
  attach: () => void
}

export default function Dialogs({
  a,
  view,
  origin,
  hands,
  setHands,
  mirror,
  setMirror,
  project,
  dictate,
  fill,
}: Props) {
  const { project: p, monitor: m, task: t, open, busy } = a
  const [name, setName] = useState('')
  const [memory, setMemory] = useState(p.memory)
  const [style, setStyle] = useState(p.style)
  const [message, say] = useState('')
  const [pending, wait] = useState(false)
  const [fullscreen, setFullscreen] = useState(true)
  const [journal, showJournal] = useState(false)
  const s = m.snapshot
  const close = () => open(undefined)
  function save() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.download = p.name.replace(/[^\w -]/g, '_') + '.volta.json'
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    a.log('Workspace exported')
  }
  async function connect() {
    wait(true)
    say('')
    try {
      const models = await inventory()
      a.setModels(models)
      a.log('Companion connected', 'Ollama')
      say(
        models.length
          ? `Connected · ${models.length} local model${models.length === 1 ? '' : 's'}`
          : 'No models found. Pull a local tool-capable model in Ollama.',
      )
    } catch (e) {
      a.setModels([])
      a.log('Connection failed', 'Ollama', true)
      say(e instanceof Error ? e.message : 'Connection failed.')
    } finally {
      wait(false)
    }
  }
  const advice =
    s && health(s) !== 'Healthy'
      ? 'Check system health'
      : a.doc
        ? 'Summarize this document'
        : p.turns.length
          ? 'Create a plan for the next steps after: ' + p.turns[0].goal.slice(0, 120)
          : 'Create a plan for my workday'
  return (
    <Modal title={titles[view]} onClose={close}>
      {view === 'workspace' && (
        <>
          <p>
            Projects stay in this tab. Export each one before reloading to keep its notes, style and
            last 30 tasks. Attachments aren’t saved.
          </p>
          <div className={row}>
            <FolderOpen size={18} className="text-lilac" />
            <span className="min-w-0 flex-1 truncate">{p.name}</span>
            <Check size={16} className="text-mint" />
          </div>
          {a.projects.map((other) => (
            <button
              key={other.name}
              className={row}
              disabled={busy}
              onClick={() => a.select(other)}
            >
              <FolderOpen size={17} />
              {other.name}
            </button>
          ))}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!name.trim()) return
              if ([p, ...a.projects].some((project) => project.name === name.trim())) {
                say('Choose a different name.')
                return
              }
              a.select(emptyProject(name.trim()))
            }}
          >
            <input
              className={field}
              placeholder="New workspace name"
              value={name}
              maxLength={48}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              disabled={busy || !name.trim()}
              className={primary}
              aria-label="Create workspace"
            >
              <Plus size={18} />
            </button>
          </form>
          <div className="flex gap-2">
            <button className={row} onClick={save}>
              <Download size={16} />
              Export file
            </button>
            <label className={row + ' cursor-pointer'}>
              <Upload size={16} />
              Open file
              <input
                type="file"
                hidden
                disabled={busy}
                accept=".json"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  try {
                    if (file.size > 5000000) throw Error()
                    const item = loadProject(await file.text())
                    while ([p, ...a.projects].some((o) => o.name === item.name))
                      item.name = item.name.slice(0, 40) + ' ' + Math.floor(Math.random() * 100000)
                    a.select(item)
                  } catch {
                    say('Choose a valid Volta JSON export.')
                  }
                }}
              />
            </label>
          </div>
          <label className="mt-2">
            Project memory
            <textarea
              value={memory}
              maxLength={2000}
              rows={3}
              onChange={(e) => setMemory(e.target.value)}
              placeholder="Facts and preferences to remember…"
              className={field + ' mt-1'}
            />
          </label>
          <label>
            Response style
            <textarea
              value={style}
              maxLength={600}
              rows={2}
              onChange={(e) => setStyle(e.target.value)}
              className={field + ' mt-1'}
              placeholder="Concise, with bullet points…"
            />
          </label>
          <button
            disabled={busy}
            className={primary}
            onClick={() => a.update({ ...p, style, memory })}
          >
            Update workspace
          </button>
        </>
      )}
      {view === 'settings' && (
        <>
          <button className={row} onClick={() => open('workspace')}>
            <FolderOpen size={18} />
            Memory & response style
          </button>
          <button className={row} onClick={() => open('models')}>
            <Box size={18} />
            Ollama & desktop tools
            <ArrowRight size={16} className="ml-auto" />
          </button>
          <button className={row} onClick={() => open('gestures')}>
            <Hand size={18} />
            Hand gestures<span className="ml-auto text-lilac">{hands ? 'On' : 'Off'}</span>
          </button>
          <button className={row} onClick={() => open('diagnostics')}>
            <Activity size={18} />
            Live diagnostics
          </button>
          <button onClick={() => open('history')} className={row}>
            <History size={18} />
            Session history
          </button>
          <p className="mt-2 text-xs">
            UI health metrics and event counts go to the monitoring service. Task text, attachments
            and screen captures are not sent there. Local models receive your task, recent project
            context, preferences and attached text.
          </p>
        </>
      )}
      {view === 'models' && (
        <>
          {['Auto', ...a.models].map((model) => (
            <button
              key={model}
              disabled={busy}
              className={row}
              onClick={() => {
                a.setModel(model)
                close()
              }}
            >
              <Box size={17} />
              {model}
              {model === a.model && <Check className="ml-auto text-mint" size={16} />}
            </button>
          ))}
          <p>
            Auto prefers vision models for Edge, coding models for code, and general models
            otherwise. Use models that support tools. Basic checks, text extraction and templates
            work without a model.
          </p>
          <h3 className="mt-2 font-semibold text-white">Local companion</h3>
          <p>
            On your computer, start Ollama and run this in your downloaded project with Node 24 and
            dependencies installed:
          </p>
          <code className="rounded-xl bg-black/30 p-3 text-xs break-all select-all">
            pnpm companion {origin}
          </code>
          <p className="text-xs">
            Trust only your own app origin. On Windows, approve each desktop action in the terminal.
            Browser permissions or an embedded preview may block loopback access.
          </p>
          <button className={primary} disabled={pending || busy} onClick={connect}>
            {pending ? 'Connecting…' : a.models.length ? 'Refresh models' : 'Connect to Ollama'}
          </button>
        </>
      )}
      {view === 'projection' && (
        <>
          <p>
            Place your reflector at 45° to the display in a dark room. Select the reflection axis,
            then align the floating avatar. The controls fade until you move the pointer.
          </p>
          <div className="flex flex-wrap gap-2">
            {(['x', 'y', 'none'] as const).map((axis) => (
              <button
                key={axis}
                onClick={() => setMirror(axis)}
                className={mirror === axis ? primary : row + ' w-auto!'}
              >
                {axis === 'x' ? 'Horizontal' : axis === 'y' ? 'Vertical' : 'No mirror'}
              </button>
            ))}
          </div>
          <label className="my-2 flex items-center gap-2">
            <input
              type="checkbox"
              className="accent-violet-400"
              checked={fullscreen}
              onChange={(e) => setFullscreen(e.target.checked)}
            />
            Use fullscreen if available
          </label>
          <button
            className={primary + ' flex items-center justify-center gap-2'}
            onClick={() => project(true, fullscreen)}
          >
            <Maximize2 size={16} />
            Start projection
          </button>
          <p className="text-center text-xs">Press Esc or use Exit projection to return.</p>
        </>
      )}
      {view === 'gestures' && (
        <>
          <p>
            Camera frames are processed on this device. Move your palm to guide the hologram. Pinch
            your index finger and thumb to pulse the light and focus the task input. Gestures never
            submit a task.
          </p>
          <button
            className={primary}
            onClick={() => {
              setHands(!hands)
              close()
              a.log(hands ? 'Gestures disabled' : 'Camera requested', 'Gesture')
            }}
          >
            {hands ? 'Turn off camera' : 'Enable camera & gestures'}
          </button>
        </>
      )}
      {view === 'voice' && (
        <>
          <p>
            Dictate into the task box. Your browser may send audio to its speech service. Review the
            transcript before sending it to Volta.
          </p>
          <button onClick={dictate} className={primary}>
            Start dictation
          </button>
        </>
      )}
      {view === 'diagnostics' && (
        <>
          <div className="flex items-center gap-2 font-medium text-lilac">
            <Activity size={18} />
            {s ? health(s) : 'Sampling…'}
          </div>
          <dl className="grid grid-cols-2 gap-2">
            {Object.entries({
              Monitor: m.online
                ? m.stream
                  ? 'Live SSE'
                  : 'Snapshots'
                : m.online === false
                  ? 'Offline'
                  : 'Connecting',
              'Round trip': m.latency !== undefined ? m.latency + ' ms' : '—',
              Display: s?.ghost ? 'Projection' : 'Workspace',
              Agent: a.phase,
              Renderer: s?.fps ? s.fps + ' FPS' : 'Sampling',
              'Canvas draw': s?.draw + ' ms',
              Particles: s?.particles,
              'JS heap (est.)': s?.heap != null ? s.heap + ' MB' : 'Unavailable',
              'Long tasks': s?.stalls,
              Clicks: s?.actions,
              'Active tool': s?.tool,
              'Feed updates': s?.events,
              'Response chunks': s?.chunks,
              'UI errors': s?.errors,
              'Gesture inference': hands && s?.gestureMs != null ? s.gestureMs + ' ms' : '—',
              'Hand detection': s?.attempts
                ? Math.round((s.detections / s.attempts) * 100) + '% of frames'
                : '—',
              'Pinch acceptance': s?.candidates
                ? Math.round((s.pinches / s.candidates) * 100) + '%'
                : '—',
              Pinches: s?.pinches ?? 0,
            }).map(([key, value]) => (
              <div className="rounded-xl bg-white/4 px-3 py-2.5" key={key}>
                <dt className="text-xs">{key}</dt>
                <dd className="mt-1 font-medium text-white">{value ?? '—'}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs">
            Draw time measures CPU submission. Pinch acceptance counts candidates held for three
            samples, not intent accuracy.
          </p>
          <button className={row} onClick={() => open('history')}>
            <History size={16} />
            Inspect activity
          </button>
        </>
      )}
      {view === 'templates' && (
        <>
          <button className={row + ' text-lilac!'} onClick={() => fill(advice)}>
            <Lightbulb size={18} />
            <span className="min-w-0 truncate">{advice}</span>
          </button>
          {[
            'Create a checklist for ',
            'Remember: ',
            'Draft a concise project update about ',
            'Review this document for risks',
            'Inspect this page in Edge: https://',
            'Open Windows Calculator',
            'Open Notepad',
          ].map((goal) => (
            <button key={goal} className={row} onClick={() => fill(goal)}>
              <FileText size={16} />
              {goal}
            </button>
          ))}
          <p className="text-xs">
            Edge and Windows require the local companion. Requests are editable before you send
            them.
          </p>
        </>
      )}
      {view === 'plan' && (
        <Plan task={t} busy={busy} open={open} canUndo={a.canUndo} undo={a.undo} />
      )}
      {view === 'feed' && <Feed items={a.entries} open={open} />}
      {view === 'history' && (
        <>
          <div className="mb-2 flex gap-2">
            <button className={journal ? row : primary} onClick={() => showJournal(false)}>
              Activity
            </button>
            <button className={journal ? primary : row} onClick={() => showJournal(true)}>
              Tasks
            </button>
          </div>
          {!journal ? (
            a.entries.map((entry, i) => <ActivityRow entry={entry} full key={i} />)
          ) : p.turns.length ? (
            p.turns.map((turn, i) => (
              <details key={i} className="rounded-xl bg-white/5 p-3 break-words">
                <summary className="cursor-pointer text-white">
                  {time(turn.time)} · {turn.goal}
                </summary>
                <p className="mt-2 whitespace-pre-wrap">{turn.answer}</p>
                <button className="mt-2 text-lilac" onClick={() => fill(turn.goal)}>
                  Use prompt again
                </button>
              </details>
            ))
          ) : (
            <p>No saved tasks yet.</p>
          )}
          {a.canUndo && (
            <button className={row} disabled={busy} onClick={a.undo}>
              <RotateCcw size={16} />
              Undo last workspace change
            </button>
          )}
        </>
      )}
      {view === 'result' && (
        <>
          <Plan task={t} busy={busy} open={open} canUndo={false} undo={a.undo} full />
          <div
            className="mt-1 max-h-[35vh] min-h-14 overflow-y-auto rounded-xl bg-black/20 p-4 break-words whitespace-pre-wrap text-[#e3e1f1]"
            aria-live="polite"
          >
            {t.answer || a.entries[0]?.message || 'Preparing…'}
          </div>
          {busy && a.phase !== 'Starting' && (
            <button className={row} onClick={a.cancel}>
              Stop task
            </button>
          )}
          {a.phase === 'Error' ? (
            <>
              <button className={primary} onClick={() => open('models')}>
                Connection settings
              </button>
              <button className={row} onClick={() => fill(t.goal)}>
                Edit and retry
              </button>
            </>
          ) : (
            !busy && t.confidence >= 75 && <Verified />
          )}
          <p className="text-xs">
            Confidence reflects execution checks, not factual accuracy. Model answers are capped at
            75% without independent review.
          </p>
          {!busy && a.phase === 'Ready' && p.turns[0]?.goal === t.goal && (
            <button
              className={row}
              onClick={() => {
                const lines = t.answer.split('\n').filter(Boolean)
                const length = t.answer.length > 650 ? 'detailed' : 'concise'
                const structure = lines.some((l) => /^[-*•\d]/.test(l)) ? 'lists' : 'paragraphs'
                a.update({
                  ...p,
                  style: `Prefer ${length} answers in ${structure}, with roughly ${Math.min(20, lines.length)} non-empty lines.`,
                })
              }}
            >
              Learn this response’s length & format
            </button>
          )}
          {a.canUndo && !busy && (
            <button className={row} onClick={a.undo}>
              <RotateCcw size={16} />
              Undo workspace change only
            </button>
          )}
        </>
      )}
      {message && (
        <p role="status" className="rounded-xl bg-white/5 p-3">
          {message}
        </p>
      )}
    </Modal>
  )
}
