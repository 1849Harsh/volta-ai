import { useRef, useState, useEffect } from 'react'
import { ask, classify, emptyProject, localAnswer, type Doc, type Project } from './agent'
import type { Entry, Task, View } from './Panels'
import { useMonitor } from './monitor'
import { health, type Phase, type Tool } from '@/lib/telemetry'

const startup: Task = {
  goal: 'Run system diagnostics',
  steps: ['Load workspace', 'Initialize hologram', 'Verify system health'],
  completed: 0,
  confidence: 0,
  answer: 'Checking the workspace, renderer and monitoring service…',
}
type Checkpoint = { project: Project; task: Task }
export default function useAgent(ghost: boolean) {
  const [phase, setPhase] = useState<Phase>('Starting')
  const [tool, setTool] = useState<Tool>('Workspace')
  const [task, setTask] = useState(startup)
  const [entries, setEntries] = useState<Entry[]>([])
  const [view, open] = useState<View>()
  const [project, setProject] = useState(emptyProject('Personal workspace'))
  const [projects, setProjects] = useState<Project[]>([])
  const [undoStack, stack] = useState<Checkpoint[]>([])
  const [doc, setDoc] = useState<Doc>()
  const [model, setModel] = useState('Auto')
  const [models, setModels] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const active = useRef<AbortController | null>(null)
  const initialized = useRef(false)
  const firstMonitor = useRef<boolean>(undefined)
  const busy = phase !== 'Ready' && phase !== 'Error'
  const monitor = useMonitor(phase, task.confidence, tool, ghost, (message, error) =>
    log(message, 'Diagnostics', error),
  )
  function log(message: string, tool: Tool = 'Workspace', error = false) {
    monitor.counters.current.events++
    if (error) monitor.counters.current.errors++
    const item = { message, tool, time: Date.now(), error }
    setEntries((list) => [item, ...list].slice(0, 150))
  }
  useEffect(() => {
    if (initialized.current) return
    initialized.current = true
    log('Session started', 'None')
    log('Workspace loaded')
    setTask({ ...startup, completed: 1, confidence: 33 })
    setTool('Canvas')
  }, [])
  function rendererReady() {
    log('Hologram initialized', 'Canvas')
    if (phase === 'Starting') {
      setTask({ ...startup, completed: 2, confidence: 67 })
      setTool('Diagnostics')
    }
  }
  function rendererError() {
    setPhase('Error')
    setTool('None')
    log('Hologram unavailable', 'Canvas', true)
    setTask((t) => ({ ...t, answer: 'Hologram failed to load. Reload the page to try again.' }))
  }
  const sample = monitor.snapshot
  useEffect(() => {
    if (monitor.online === undefined) return
    if (firstMonitor.current !== undefined && firstMonitor.current !== monitor.online)
      log(
        monitor.online ? 'Monitoring recovered' : 'Monitoring offline',
        'Diagnostics',
        !monitor.online,
      )
    firstMonitor.current = monitor.online
  }, [monitor.online])
  useEffect(() => {
    if (
      phase !== 'Starting' ||
      task.completed !== 2 ||
      !sample?.fps ||
      monitor.online === undefined
    )
      return
    const good = health(sample) === 'Healthy' && monitor.online
    log(
      monitor.online ? 'Monitor connected' : 'Local monitoring only',
      'Diagnostics',
      !monitor.online,
    )
    log(good ? 'System ready' : 'Checks need review', 'Diagnostics', !good)
    setTask({
      ...startup,
      completed: 3,
      confidence: good ? 100 : 67,
      answer: `Workspace loaded.\nHolographic renderer initialized.\nMonitoring: ${monitor.online ? 'connected' : 'local only'}.\n\n${localAnswer('health', '', sample, undefined, project)}\n\nThis check covers the UI, not Ollama or the Windows companion.`,
    })
    setPhase('Ready')
    setTool('None')
  }, [sample, phase, task.completed, monitor.online])
  function checkpoint() {
    stack((s) => [...s.slice(-9), { project, task }])
  }
  function undo() {
    const last = undoStack.at(-1)
    if (busy || !last) return
    stack((s) => s.slice(0, -1))
    setProject(last.project)
    setTask(last.task)
    setPhase('Ready')
    open(undefined)
    log('Workspace restored', 'Undo')
  }
  function select(p: Project) {
    if (busy) return
    setProjects((list) => [
      project,
      ...list.filter((item) => item.name !== p.name && item.name !== project.name),
    ])
    setProject(p)
    setDoc(undefined)
    setDraft('')
    stack([])
    setTask({
      ...startup,
      goal: 'Open ' + p.name,
      steps: ['Load workspace'],
      completed: 1,
      confidence: 100,
      answer: `${p.name} opened with ${p.turns.length} saved tasks.`,
    })
    setPhase('Ready')
    setEntries([])
    log('Workspace opened')
    open(undefined)
  }
  function update(p: Project) {
    checkpoint()
    setProject(p)
    log('Memory updated')
    open(undefined)
  }
  async function submit(text: string) {
    const goal = text.trim()
    if (!goal || busy || active.current) return
    const ctrl = new AbortController()
    active.current = ctrl
    let kind = classify(goal, doc)
    if ((kind === 'plan' || kind === 'extract' || kind === 'help') && models.length) kind = 'model'
    const inference = kind === 'model'
    const steps = [
      'Check task inputs',
      inference
        ? 'Run local model'
        : kind === 'health'
          ? 'Read UI telemetry'
          : kind === 'memory'
            ? 'Update memory'
            : kind === 'extract'
              ? 'Extract key passages'
              : 'Prepare response',
      'Verify result',
    ]
    const base: Task = { goal, steps, completed: 0, confidence: 0, answer: '' }
    const currentTool: Tool = inference
      ? 'Ollama'
      : kind === 'health'
        ? 'Diagnostics'
        : kind === 'extract'
          ? 'Document'
          : 'Workspace'
    setTask(base)
    setPhase('Planning')
    setTool(currentTool)
    setDraft('')
    log('Plan created')
    open('result')
    let output = '',
      timer = 0
    try {
      ctrl.signal.throwIfAborted()
      setTask({ ...base, completed: 1, confidence: 33 })
      setPhase(inference ? 'Thinking' : 'Acting')
      log(steps[1], currentTool)
      const answer = inference
        ? await ask(
            { goal, model, project, doc, sample },
            ctrl.signal,
            (message, nextTool) => {
              setPhase(nextTool === 'Ollama' ? 'Thinking' : 'Acting')
              setTool(nextTool)
              log(message, nextTool)
            },
            (piece) => {
              monitor.counters.current.chunks++
              output += piece
              setPhase('Thinking')
              setTool('Ollama')
              if (!timer)
                timer = window.setTimeout(() => {
                  setTask((t) => ({ ...t, answer: output }))
                  timer = 0
                }, 50)
            },
          )
        : localAnswer(kind, goal, sample, doc, project)
      clearTimeout(timer)
      ctrl.signal.throwIfAborted()
      setPhase('Verifying')
      if (!answer.trim() || answer.length > 32000 || (kind === 'health' && !sample?.fps))
        throw Error('The response was incomplete. Please retry.')
      const memory =
        kind === 'memory'
          ? [project.memory, goal.replace(/^remember[: ]*/i, '').trim()].filter(Boolean).join('\n')
          : project.memory
      if (memory.length > 2000) throw Error('Memory is full. Edit notes in Workspace first.')
      checkpoint()
      setProject({
        ...project,
        memory,
        turns: [{ goal, answer, time: Date.now() }, ...project.turns].slice(0, 30),
      })
      setTask({ ...base, completed: 3, answer, confidence: inference ? 75 : 100 })
      log('Result verified', 'Diagnostics')
      log('Task complete', currentTool)
      setPhase('Ready')
    } catch (e) {
      if (ctrl.signal.aborted) {
        setTask(task)
        setPhase('Ready')
        setDraft(goal)
        log('Task cancelled', 'Undo')
        open(undefined)
      } else {
        const message = e instanceof Error ? e.message : 'Task failed'
        log('Task interrupted', currentTool, true)
        setTask({ ...base, completed: 1, answer: message })
        setPhase('Error')
      }
    } finally {
      clearTimeout(timer)
      setTool('None')
      active.current = null
    }
  }
  return {
    phase,
    task,
    entries,
    view,
    open,
    project,
    projects,
    undo,
    canUndo: !!undoStack.length,
    doc,
    setDoc,
    model,
    setModel,
    models,
    setModels,
    draft,
    setDraft,
    busy,
    monitor,
    log,
    rendererReady,
    rendererError,
    select,
    update,
    submit,
    cancel: () => active.current?.abort(),
  }
}
