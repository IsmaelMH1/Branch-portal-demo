/** Small parts that every screen uses. */
import { Dispatch, ReactNode, SetStateAction, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, CheckCircle2, Info, Minus, Plus, X } from 'lucide-react'

export type Values = Record<string, string>
export type SetValues = Dispatch<SetStateAction<Values>>
export type Notice = { kind: 'success' | 'error' | 'info'; message: string }

export function Logo({ size = 34 }: { size?: number }) {
  return <img className="logo" src="./logo.svg" width={size} height={size} alt="" />
}

export function NoticeBar({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (notice?.kind === 'error') bar.current?.scrollIntoView({ block: 'nearest' })
  }, [notice])
  if (!notice) return null
  const Icon = { success: CheckCircle2, error: AlertCircle, info: Info }[notice.kind]
  return (
    <div ref={bar} className={`notice is-${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
      <Icon size={17} aria-hidden="true" />
      <span>{notice.message}</span>
      <button type="button" onClick={onClose} aria-label="Close message"><X size={15} /></button>
    </div>
  )
}

export function Card({ title, hint, side, children, className = '' }: {
  title: string
  hint?: string
  side?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`card ${className}`.trim()}>
      <header className="card-head">
        <div><h2>{title}</h2>{hint && <p>{hint}</p>}</div>
        {side}
      </header>
      {children}
    </section>
  )
}

type FieldProps = {
  label: string
  name: string
  values: Values
  setValues: SetValues
  options?: readonly string[]
  type?: 'text' | 'date' | 'tel' | 'number'
  readOnly?: boolean
  required?: boolean
  placeholder?: string
  className?: string
}

/** One labelled input or list, bound to a form. */
export function Field({ label, name, values, setValues, options, type = 'text', readOnly, required, placeholder, className = '' }: FieldProps) {
  const update = (value: string) => setValues((current) => ({ ...current, [name]: value }))
  return (
    <label className={`field ${className}`.trim()}>
      <span>{label}{required && <i aria-label="required">*</i>}</span>
      {options ? (
        <select value={values[name] ?? ''} disabled={readOnly} onChange={(event) => update(event.target.value)}>
          <option value="">Select</option>
          {options.map((option) => <option key={option}>{option}</option>)}
        </select>
      ) : (
        <input
          type={type}
          value={values[name] ?? ''}
          readOnly={readOnly}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck="false"
          onChange={(event) => update(event.target.value)}
        />
      )}
    </label>
  )
}

/** A short list of choices shown side by side. */
export function Choice({ label, name, values, setValues, choices, labels, onChange }: {
  label: string
  name: string
  values: Values
  setValues: SetValues
  choices: readonly string[]
  labels?: Record<string, string>
  onChange?: (value: string) => void
}) {
  const group = useId()
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      <div>
        {choices.map((choice) => (
          <label key={choice}>
            <input
              type="radio"
              name={group}
              checked={values[name] === choice}
              onChange={() => {
                setValues((current) => ({ ...current, [name]: choice }))
                onChange?.(choice)
              }}
            />
            <span>{labels?.[choice] ?? choice}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** A dialog above the page. Escape or a click outside closes it. */
export function Modal({ label, onClose, children, className = '' }: {
  label: string
  onClose: () => void
  children: ReactNode
  className?: string
}) {
  const dialog = useRef<HTMLElement>(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    dialog.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current()
      if (event.key !== 'Tab' || !dialog.current) return
      const items = [...dialog.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select, a[href]')]
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || active === dialog.current)) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      before?.focus()
    }
  }, [])

  return createPortal(
    <div className="backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section ref={dialog} className={`modal ${className}`.trim()} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        {children}
      </section>
    </div>,
    document.body,
  )
}

/** Shows a scanned document in full, with zoom. */
export function ImageViewer({ src, title, onClose }: { src: string; title: string; onClose: () => void }) {
  const [zoom, setZoom] = useState(1)
  return (
    <Modal label={title} onClose={onClose} className="viewer">
      <header className="modal-head">
        <div><h2>{title}</h2><p>Zoom in to read the details</p></div>
        <div className="viewer-tools">
          <button className="icon-button" type="button" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.25)} aria-label="Zoom out"><Minus size={16} /></button>
          <output>{Math.round(zoom * 100)}%</output>
          <button className="icon-button" type="button" disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.25)} aria-label="Zoom in"><Plus size={16} /></button>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close"><X size={17} /></button>
        </div>
      </header>
      <div className="viewer-canvas"><img src={src} alt={title} style={{ width: `${zoom * 100}%` }} /></div>
    </Modal>
  )
}
