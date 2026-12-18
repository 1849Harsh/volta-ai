'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowUp,
  Box,
  ChevronDown,
  Cpu,
  FileText,
  Hand,
  LayoutGrid,
  Layers,
  ListChecks,
  Mic,
  Paperclip,
  Pyramid,
  Settings,
  Square,
  Target,
  X,
} from 'lucide-react'
import Hologram from './Hologram'
import Hands from './Hands'
import useAgent from './useAgent'
import { box, Feed, iconButton, Plan, Wave } from './Panels'
import Dialogs from './Dialogs'

export default function Workspace() {
  const [ghost, setGhost] = useState(false)
  const [mirror, setMirror] = useState<'x' | 'y' | 'none'>('x')
  const [hands, setHands] = useState(false)
  const [listening, setListening] = useState(false)
  const [toast, notify] = useState('')
  const [controls, setControls] = useState(true)
  const [origin, setOrigin] = useState('')
  const a = useAgent(ghost)
  const motion = useRef({ x: 0, y: 0, pulse: -2000 })
  const input = useRef<HTMLTextAreaElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const speech = useRef<{ stop: () => void }>(null)
  const timeout = useRef(0)
  const { open, view, busy, log, phase, task, monitor } = a
  function reveal() {
    setControls(true)
    clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => setControls(false), 2800)
  }
  function project(value: boolean, fullscreen = false) {
    setGhost(value)
    open(undefined)
    log(value ? 'Projection enabled' : 'Projection closed', 'Canvas')
    if (value) {
      reveal()
      if (fullscreen)
        document.documentElement
          .requestFullscreen?.()
          .catch(() => notify('Fullscreen unavailable. Projection is active.'))
    } else if (document.fullscreenElement) void document.exitFullscreen()
  }
  useEffect(() => {
    setOrigin(location.origin)
    return () => {
      clearTimeout(timeout.current)
      speech.current?.stop()
    }
  }, [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => notify(''), 5000)
    return () => clearTimeout(id)
  }, [toast])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (ghost && e.key === 'Escape') project(false)
      if (!ghost && !view && (e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [ghost, view])
  function fill(value: string) {
    a.setDraft(value)
    open(undefined)
    requestAnimationFrame(() => input.current?.focus())
  }
  function attach() {
    if (!busy) picker.current?.click()
  }
  async function read(file: File) {
    if (file.size > 32000 || !/\.(txt|md|csv|json)$/i.test(file.name)) {
      notify('Choose a TXT, MD, CSV or JSON file up to 32 KB.')
      return
    }
    try {
      const text = await file.text()
      if (!text.trim()) throw Error()
      a.setDoc({ name: file.name, text })
      log('Document attached', 'Document')
      fill(a.draft || 'Summarize this document')
    } catch {
      notify('Could not read text from this file.')
    }
  }
  function dictate() {
    type Recorder = {
      start: () => void
      stop: () => void
      onresult: (event: { results: { transcript: string }[][] }) => void
      onend: () => void
      onerror: () => void
    }
    type Browser = typeof window & {
      SpeechRecognition?: new () => Recorder
      webkitSpeechRecognition?: new () => Recorder
    }
    const b = window as Browser
    const Recognizer = b.SpeechRecognition ?? b.webkitSpeechRecognition
    open(undefined)
    if (!Recognizer) {
      notify('Speech recognition is not supported in this browser.')
      return
    }
    const recorder = new Recognizer()
    speech.current = recorder
    recorder.onresult = (e) =>
      a.setDraft((s) => (s + ' ' + e.results[0][0].transcript).trim().slice(0, 3000))
    recorder.onend = () => setListening(false)
    recorder.onerror = () => {
      notify('Could not hear speech. Check microphone permission.')
      setListening(false)
    }
    try {
      recorder.start()
      setListening(true)
      log('Listening', 'Speech')
    } catch {
      recorder.onerror()
    }
  }
  const panelProps = { task, open, busy, undo: a.undo, canUndo: a.canUndo }
  const label = listening ? 'Listening' : phase === 'Error' ? 'Needs attention' : phase
  const button =
    'flex items-center justify-center gap-2 rounded-full border border-white/10 bg-[#171722a6] px-4 py-[9px] text-[13px] font-normal text-[#c4c3d2] hover:border-lilac/40 hover:bg-violet-400/10 hover:text-white max-sm:py-2.5 disabled:opacity-50'
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-x-clip bg-[#08080f] font-sans text-[#f6f5ff] selection:bg-violet-500/45">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_43%,#4021656b_0%,#1c133740_37%,transparent_69%),linear-gradient(180deg,#090910,#090912_63%,#08080e)]"
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {Array.from({ length: 185 }, (_, i) => (
          <i
            key={i}
            className="absolute size-[1.5px] rounded-full bg-violet-200"
            style={{
              left: `${(i * 71.391 + i * i * 0.139) % 100}%`,
              top: `${(i * 39.37 + i * i * 0.041) % 83}%`,
              opacity: 0.08 + (i % 7) * 0.05,
            }}
          />
        ))}
      </div>
      <header className="flex h-[clamp(68px,8.7vh,84px)] shrink-0 items-center border-b border-white/[.075] bg-[#0b0b12b3] px-[3.25vw] max-sm:px-4">
        <div className="flex items-center gap-2.5">
          <svg aria-hidden viewBox="0 0 40 36" className="h-8 w-9 max-sm:w-7">
            <defs>
              <linearGradient id="mark" x1="0" x2="1" y1="0" y2=".8">
                <stop stopColor="#e1caff" />
                <stop offset="1" stopColor="#9152ff" />
              </linearGradient>
            </defs>
            <path fill="url(#mark)" d="M0 3h9.5l10.8 19.3L31 3h9L22.5 34h-5z" />
            <path fill="#b692ff" d="M14.1 3h12.2l-6.1 11.2z" />
          </svg>
          <span className="text-[25px] font-semibold tracking-[-.055em] max-sm:text-[21px]">
            Volta
          </span>
        </div>
        <div className="mx-6 h-6 w-px bg-white/12 max-sm:mx-2.5" />
        <button
          onClick={() => open('workspace')}
          title="Workspaces"
          className="flex min-w-0 items-center gap-2.5 py-2 text-sm font-medium text-[#d0cfde] hover:text-white max-sm:gap-1"
        >
          <Layers size={17} className="text-mist" />
          <span className="max-w-[23vw] truncate max-sm:hidden">{a.project.name}</span>
          <ChevronDown size={14} className="text-mist" />
        </button>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-3">
          <button
            onClick={() => open('diagnostics')}
            title="UI monitoring"
            className="mr-3 flex items-center gap-2.5 text-[13px] text-[#cdccda] max-md:hidden"
          >
            <i
              className={`size-2 rounded-full ${monitor.online === false ? 'bg-amber-300' : 'bg-mint shadow-[0_0_10px_#61ffc48c]'}`}
            />
            {monitor.online === false
              ? 'Local only'
              : monitor.online
                ? 'System online'
                : 'Connecting'}
          </button>
          <button
            onClick={() => open('projection')}
            aria-label="Pepper’s Ghost"
            title="Pepper’s Ghost"
            className="mr-1 flex h-9 items-center gap-2 rounded-[11px] border border-[#b699ff40] bg-[#a579ff12] px-3.5 text-[13px] font-medium text-[#d1baff] hover:bg-violet-400/20 max-sm:px-2"
          >
            <Pyramid size={17} />
            <span className="max-sm:hidden">Pepper’s Ghost</span>
          </button>
          <div className="mx-1 h-6 w-px bg-white/10 max-sm:hidden" />
          <button
            onClick={() => open('gestures')}
            className={iconButton}
            title="Gestures"
            aria-label="Gestures"
          >
            <Hand size={20} className={hands ? 'text-mint' : ''} />
          </button>
          <button
            onClick={() => open('diagnostics')}
            className={iconButton + ' max-[390px]:hidden'}
            title="Diagnostics"
            aria-label="Diagnostics"
          >
            <Activity size={21} />
          </button>
          <button
            onClick={() => open('settings')}
            className={iconButton}
            title="Settings"
            aria-label="Settings"
          >
            <Settings size={20} />
          </button>
        </div>
      </header>
      <section className="relative flex min-h-[420px] flex-1 flex-col items-center justify-center min-[980px]:min-h-[460px]">
        <div
          onPointerMove={ghost ? reveal : undefined}
          onPointerDown={ghost ? reveal : undefined}
          className={
            ghost
              ? `fixed inset-0 z-40 bg-black ${controls ? '' : 'cursor-none'}`
              : 'absolute inset-x-0 top-[4%] bottom-[14%]'
          }
        >
          <div
            className={`absolute inset-0 ${ghost ? (mirror === 'x' ? '-scale-x-100' : mirror === 'y' ? '-scale-y-100' : '') : ''}`}
          >
            <Hologram
              ghost={ghost}
              busy={busy || listening}
              motion={motion}
              onFrame={monitor.onFrame}
              onReady={a.rendererReady}
              onError={a.rendererError}
            />
          </div>
          {ghost && (
            <div
              className={`absolute inset-x-0 bottom-6 flex justify-center gap-3 transition-opacity focus-within:opacity-100 ${controls ? '' : 'opacity-0'}`}
            >
              <button
                className={button}
                onClick={() => setMirror(mirror === 'x' ? 'y' : mirror === 'y' ? 'none' : 'x')}
              >
                Mirror: {mirror === 'x' ? 'Horizontal' : mirror === 'y' ? 'Vertical' : 'Off'}
              </button>
              <button className={button} onClick={() => project(false)}>
                <X size={17} />
                Exit projection
              </button>
            </div>
          )}
        </div>
        <div className="pointer-events-none relative -mt-[3vh] hidden w-full items-stretch justify-between px-[3.5vw] min-[980px]:flex">
          <aside
            className={`${box} pointer-events-auto w-[clamp(264px,21.6vw,332px)] p-[clamp(18px,1.63vw,26px)]`}
          >
            <Plan {...panelProps} />
          </aside>
          <aside
            className={`${box} pointer-events-auto w-[clamp(276px,22.4vw,344px)] p-[clamp(18px,1.63vw,26px)]`}
          >
            <Feed items={a.entries} open={open} />
          </aside>
        </div>
        <button
          title="View current task"
          onClick={() => open('result')}
          className="absolute bottom-[5.4%] flex items-center gap-3 text-[22px] font-medium tracking-[-.035em] text-[#ede9ff] hover:text-lilac"
        >
          <Wave busy={busy || listening} />
          {label}
        </button>
      </section>
      <div className="relative mx-auto w-[min(750px,92%)] shrink-0 pb-[clamp(26px,5vh,62px)] max-sm:pb-5">
        <div className="mb-3 flex justify-center gap-2 min-[980px]:hidden">
          <button className={button} onClick={() => open('plan')}>
            <Target size={15} />
            Current goal
          </button>
          <button className={button} onClick={() => open('feed')}>
            <Activity size={15} />
            Live activity
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void a.submit(a.draft)
          }}
          className="rounded-[23px] border border-[#b394ff56] bg-linear-to-br from-[#201e2e] via-[#191827] to-[#171625] p-3.5 shadow-[0_0_44px_#8d53fc0f,inset_0_1px_0_#ffffff08] transition focus-within:border-[#b797ffad]"
        >
          {a.doc && (
            <button
              type="button"
              onClick={() => a.setDoc(undefined)}
              className={button + ' mb-2 max-w-full'}
            >
              <FileText size={14} />
              <span className="truncate">{a.doc.name}</span>
              <X size={14} />
            </button>
          )}
          <textarea
            aria-label="Task"
            rows={1}
            maxLength={3000}
            ref={input}
            value={a.draft}
            onChange={(e) => a.setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void a.submit(a.draft)
              }
            }}
            placeholder={listening ? 'Listening…' : 'Ask Volta to do anything…'}
            className="block max-h-32 min-h-10 w-full resize-none bg-transparent px-2 pt-1.5 text-[16px] tracking-[-.012em] text-white placeholder:text-[#9f9db2] [field-sizing:content] sm:text-[17px]"
          />
          <div className="mt-2 flex items-center gap-2">
            <input
              type="file"
              ref={picker}
              hidden
              accept=".txt,.md,.csv,.json"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void read(f)
                e.target.value = ''
              }}
            />
            <button
              type="button"
              className={iconButton}
              title="Attach document"
              aria-label="Attach document"
              onClick={attach}
              disabled={busy}
            >
              <Paperclip size={20} />
            </button>
            <div className="mx-1 h-[18px] w-px bg-white/15" />
            <button
              type="button"
              disabled={busy}
              onClick={() => open('models')}
              className="flex min-w-0 items-center gap-2 rounded-lg px-2 py-2 text-[13px] text-[#cfccdf] hover:bg-white/5"
            >
              <Box size={16} className="text-lilac" />
              <span className="truncate">{a.model === 'Auto' ? 'Auto model' : a.model}</span>
              <ChevronDown size={14} />
            </button>
            <button
              type="button"
              aria-label="Voice input"
              onClick={() => (listening ? speech.current?.stop() : open('voice'))}
              title="Voice input"
              className={iconButton + ' mr-1 ml-auto'}
            >
              <Mic size={20} className={listening ? 'text-rose-300' : ''} />
            </button>
            {busy && phase !== 'Starting' ? (
              <button
                className="grid size-[41px] shrink-0 place-items-center rounded-full bg-lilac text-black"
                type="button"
                aria-label="Stop task"
                onClick={a.cancel}
              >
                <Square fill="currentColor" size={16} />
              </button>
            ) : (
              <button
                aria-label="Send task"
                title="Send task"
                type="submit"
                disabled={busy || !a.draft.trim()}
                className="grid size-[41px] shrink-0 place-items-center rounded-full bg-[#bb9afa] text-[#1a122b] hover:bg-[#ceb7ff]"
              >
                <ArrowUp className="stroke-[2.2]!" size={23} />
              </button>
            )}
          </div>
        </form>
        <div className="mt-4 flex flex-wrap justify-center gap-2.5 max-sm:grid max-sm:grid-cols-2 max-sm:gap-2">
          <button onClick={attach} disabled={busy} className={button}>
            <FileText size={15} className="text-lilac" />
            Analyze document
          </button>
          <button onClick={() => fill('Create a plan for ')} className={button}>
            <ListChecks size={16} className="text-lilac" />
            Create a plan
          </button>
          <button
            onClick={() => a.submit('Run system diagnostics')}
            disabled={busy}
            className={button}
          >
            <Cpu size={15} className="text-lilac" />
            System check
          </button>
          <button className={button} onClick={() => open('templates')}>
            <LayoutGrid size={15} className="text-lilac" />
            Templates
          </button>
        </div>
      </div>
      {hands && (
        <Hands
          motion={motion}
          ghost={ghost}
          attempt={() => monitor.counters.current.candidates++}
          pinch={() => {
            monitor.counters.current.pinches++
            log('Pinch detected', 'Gesture')
            if (!ghost && !view) input.current?.focus()
          }}
          sample={(ms, ok) => {
            const c = monitor.counters.current
            c.attempts++
            if (ok) c.detections++
            c.gestureMs = +ms.toFixed(1)
          }}
          stop={(message) => {
            setHands(false)
            notify(message)
            log(message, 'Gesture', message.startsWith('Camera'))
          }}
        />
      )}
      {view && (
        <Dialogs
          key={view}
          {...{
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
            attach,
          }}
        />
      )}
      {toast && !ghost && (
        <button
          className="fixed top-20 left-1/2 z-30 w-max max-w-[90vw] -translate-x-1/2 rounded-2xl border border-white/15 bg-[#242332] px-5 py-3 text-sm shadow-lg"
          onClick={() => notify('')}
        >
          {toast}
        </button>
      )}
    </main>
  )
}
