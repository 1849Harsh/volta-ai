import { useEffect, useRef, type ReactNode } from 'react'
import {
  Activity,
  ArrowUpRight,
  AudioLines,
  Box,
  BrainCircuit,
  Check,
  CheckCheck,
  CircleCheck,
  Ellipsis,
  FileText,
  FolderOpen,
  Hand,
  History,
  LayoutGrid,
  LoaderCircle,
  Monitor,
  Power,
  RotateCcw,
  ShieldCheck,
  Target,
  TriangleAlert,
  X,
} from 'lucide-react'
import type { Tool } from '@/lib/telemetry'

export type Entry = { message: string; tool: Tool; time: number; error?: boolean }
export type Task = {
  goal: string
  steps: string[]
  completed: number
  confidence: number
  answer: string
}
export type View =
  | 'workspace'
  | 'diagnostics'
  | 'settings'
  | 'history'
  | 'result'
  | 'models'
  | 'templates'
  | 'gestures'
  | 'projection'
  | 'voice'
  | 'plan'
  | 'feed'
const icons = {
  Workspace: FolderOpen,
  Canvas: Box,
  Diagnostics: Activity,
  Ollama: BrainCircuit,
  Document: FileText,
  Edge: LayoutGrid,
  Windows: Monitor,
  Gesture: Hand,
  Undo: RotateCcw,
  Speech: AudioLines,
  None: Power,
}
const color = {
  Workspace: 'text-[#7ab4ff] bg-blue-400/10',
  Canvas: 'text-lilac bg-violet-400/10',
  Diagnostics: 'text-[#69dade] bg-cyan-400/10',
  Ollama: 'text-lilac bg-violet-400/10',
  Document: 'text-amber-200 bg-amber-300/10',
  Edge: 'text-blue-300 bg-blue-300/10',
  Windows: 'text-blue-300 bg-blue-300/10',
  Gesture: 'text-pink-300 bg-pink-300/10',
  Undo: 'text-amber-300 bg-amber-300/10',
  Speech: 'text-lilac bg-violet-400/10',
  None: 'text-mist bg-white/6',
}
export const box =
  'rounded-[20px] border border-[#ffffff1c] bg-linear-to-br from-[#191823]/90 to-[#10101bcc] shadow-[inset_0_1px_0_#ffffff04,0_12px_45px_#0002] backdrop-blur-xl'
export const iconButton =
  'flex size-9 shrink-0 items-center justify-center rounded-xl text-[#c0becf] hover:bg-white/8 hover:text-white'
export const row =
  'flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[.035] p-3.5 text-left text-[14px] text-white hover:bg-white/8 disabled:opacity-45'
export const primary =
  'rounded-xl bg-[#b898ff] px-5 py-3 text-sm font-semibold text-[#150b24] hover:bg-[#caaeff] disabled:opacity-40'
export const field =
  'w-full rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white focus:border-lilac'
export const time = (v: number) => new Date(v).toLocaleTimeString('en-GB', { hour12: false })
export function ActivityRow({ entry, full = false }: { entry: Entry; full?: boolean }) {
  const success = /ready|complete|passed|verified|recovered/i.test(entry.message)
  const Icon = entry.error ? TriangleAlert : success ? CircleCheck : icons[entry.tool]
  return (
    <div className="flex items-center gap-2.5 text-[13px] xl:text-[13.5px]">
      <span
        className={`grid size-[29px] shrink-0 place-items-center rounded-[9px] ${entry.error ? 'bg-rose-400/10 text-rose-300' : success ? 'bg-emerald-400/10 text-mint' : color[entry.tool]}`}
      >
        <Icon size={16} />
      </span>
      <span
        className={`min-w-0 flex-1 text-[#dfdfea] ${full ? 'break-words' : 'truncate'}`}
        title={entry.message}
      >
        {entry.message}
      </span>
      <time className="text-[11px] tracking-tight text-[#9391a8] tabular-nums xl:text-[11.5px]">
        {time(entry.time)}
      </time>
    </div>
  )
}
export function Plan({
  task,
  open,
  busy,
  undo,
  canUndo,
  full = false,
}: {
  task: Task
  open: (v: View) => void
  busy: boolean
  undo: () => void
  canUndo: boolean
  full?: boolean
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5">
        <Target className="text-lilac" size={19} />
        <h2 className="text-[16px] font-semibold tracking-[-.03em]">Current goal</h2>
        {!full && (
          <button
            title={canUndo ? 'Undo workspace change' : 'View goal'}
            onClick={() => (canUndo && !busy ? undo() : open('result'))}
            className={iconButton + ' -my-2 -mr-2 ml-auto'}
          >
            {canUndo && !busy ? <RotateCcw size={16} /> : <Ellipsis size={19} />}
          </button>
        )}
      </div>
      <button
        title={task.goal}
        onClick={() => open('result')}
        className={`mt-3.5 text-left text-[14px] leading-[1.5] text-[#d8d6e4] hover:text-lilac ${full ? 'break-words' : 'truncate'}`}
      >
        {task.goal}
      </button>
      <div className="mt-5 mb-4 h-px bg-white/9" />
      <div className="mb-3.5 flex items-center justify-between">
        <h3 className="text-[14px] font-medium">Execution plan</h3>
        <span className="text-xs font-medium text-mist">
          {task.completed} / {task.steps.length}
        </span>
      </div>
      <ol className="flex flex-1 flex-col justify-between gap-3.5">
        {task.steps.map((step, i) => (
          <li key={i} className="relative flex items-center gap-3 text-[13.5px] text-[#cfcedc]">
            {i < task.steps.length - 1 && (
              <span className="absolute top-5 left-[9px] h-[calc(100%+.6rem)] border-l border-dashed border-white/20" />
            )}
            {i < task.completed ? (
              <span className="grid size-[19px] place-items-center rounded-full border border-mint/30 bg-mint/12 text-mint">
                <Check size={12} className="stroke-[2.6]!" />
              </span>
            ) : i === task.completed && busy ? (
              <LoaderCircle className="animate-spin text-lilac" size={19} />
            ) : (
              <span className="size-[19px] rounded-full border border-white/25" />
            )}
            {step}
          </li>
        ))}
      </ol>
      <div
        className="mt-5 flex items-center gap-2 border-t border-white/9 pt-4 text-[13px] text-mist"
        title="Heuristic based on executed checks, not a probability of factual correctness"
      >
        <ShieldCheck size={16} />
        Confidence
        <div className="ml-auto flex gap-[3px]">
          {Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              className={`h-[13px] w-[4px] rounded-[1px] ${i < Math.round(task.confidence / 10) ? 'bg-[#b292ff]' : 'bg-white/10'}`}
            />
          ))}
        </div>
        <b className="text-[13px] font-medium text-[#d5beff]">{task.confidence}%</b>
      </div>
    </div>
  )
}
export function Feed({ items, open }: { items: Entry[]; open: (v: View) => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="mb-5 flex items-center gap-2.5">
        <Activity className="text-lilac" size={19} />
        <h2 className="text-[16px] font-semibold tracking-[-.03em]">Live activity</h2>
        <span className="ml-auto mr-1 size-[7px] rounded-full bg-mint shadow-[0_0_0_4px_#63e7b814,0_0_12px_#63e7b877]" />
      </div>
      <div aria-live="polite" className="flex flex-1 flex-col justify-between gap-3">
        {items.slice(0, 5).map((entry, i) => (
          <ActivityRow entry={entry} key={i} />
        ))}
      </div>
      <button
        onClick={() => open('history')}
        className="mt-5 flex items-center gap-2 border-t border-white/9 pt-4 text-[13px] text-mist hover:text-white"
      >
        <History size={16} />
        View history
        <ArrowUpRight className="ml-auto" size={16} />
      </button>
    </div>
  )
}
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={onClose}
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="max-h-[86dvh] w-[min(92vw,490px)] overflow-y-auto rounded-3xl border border-white/14 bg-[#171622] text-white shadow-2xl"
    >
      <div className="p-6">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <button aria-label="Close" className={iconButton + ' -mr-1'} onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className="flex flex-col gap-3 text-sm leading-relaxed text-[#bab8cd]">{children}</div>
      </div>
    </dialog>
  )
}
export function Wave({ busy }: { busy: boolean }) {
  return (
    <div className="flex items-center gap-[3px] text-lilac" aria-hidden>
      {[5, 11, 18, 9, 23, 15, 7].map((v, i) => (
        <span
          className={`w-[3px] rounded-full bg-current shadow-[0_0_8px_#ab7eff70] ${busy ? 'animate-[soundwave_.45s_ease-in-out_infinite_alternate]' : ''}`}
          style={{ height: v, animationDelay: `-${i * 0.15}s` }}
          key={i}
        />
      ))}
    </div>
  )
}
export function Verified() {
  return (
    <p className="flex items-center gap-2 text-xs text-mint">
      <CheckCheck size={16} />
      Execution checks passed
    </p>
  )
}
