/** Login with a phone number and password, then a one-time code. */
import { ClipboardEvent, FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { Logo, Notice, NoticeBar } from './ui'
import { errorMessage } from './format'

const isRejectedCode = (message: string) => /(invalid|incorrect|wrong|expired).*(otp|code)|(otp|code).*(invalid|incorrect|wrong|expired)/i.test(message)

export default function LoginPage({ onLogin }: { onLogin: (phone: string) => void }) {
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [codeStep, setCodeStep] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [wrong, setWrong] = useState(0)
  const [lock, setLock] = useState(0)
  const [resends, setResends] = useState(0)
  const [resendWait, setResendWait] = useState(0)
  const boxes = useRef<Array<HTMLInputElement | null>>([])
  const limitPhone = useRef('')
  const latest = useRef('')

  // One clock for both waiting times.
  useEffect(() => {
    if (!lock && !resendWait) return
    const timer = window.setTimeout(() => {
      setLock((seconds) => Math.max(0, seconds - 1))
      setResendWait((seconds) => {
        if (seconds === 1) setResends(0)
        return Math.max(0, seconds - 1)
      })
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [lock, resendWait])

  const account = phone.trim()
  const focusBox = (index: number) => requestAnimationFrame(() => boxes.current[Math.max(0, Math.min(5, index))]?.focus())

  const submitPassword = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy('login')
    setNotice(null)
    try {
      // The limits follow the phone number, so going back does not reset them.
      if (limitPhone.current !== account) {
        limitPhone.current = account
        setWrong(0); setLock(0); setResends(0); setResendWait(0)
      }
      const result = await window.portalApi!.auth.login({ phoneNumber: account, password })
      if (!result.requiresOtp) { onLogin(result.phoneNumber || account); return }
      changeCode('')
      setCodeStep(true)
      focusBox(0)
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
    }
  }

  const submitCode = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || lock) return
    if (code.length !== 6) { focusBox(code.length); return }
    setBusy('code')
    setNotice(null)
    try {
      const result = await window.portalApi!.auth.verifyOtp({ phoneNumber: account, otp: code })
      onLogin(result.phoneNumber || account)
    } catch (error) {
      const message = errorMessage(error)
      setBusy('')
      if (!isRejectedCode(message)) { setNotice({ kind: 'error', message }); return }
      changeCode('')
      if (wrong + 1 >= 5) {
        setWrong(0)
        setLock(60)
      } else {
        const left = 4 - wrong
        setWrong(wrong + 1)
        setNotice({ kind: 'error', message: `This code is not correct. You can try ${left} more ${left === 1 ? 'time' : 'times'}.` })
        focusBox(0)
      }
    }
  }

  const resend = async () => {
    if (busy || resendWait) return
    setBusy('resend')
    setNotice(null)
    try {
      await window.portalApi!.auth.login({ phoneNumber: account, password })
      changeCode('')
      setResends(resends + 1)
      if (resends + 1 >= 5) setResendWait(60)
      setNotice({ kind: 'success', message: 'A new code was sent.' })
      focusBox(0)
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
    }
  }

  /** The ref is read by the next key press, which can come before React draws again. */
  const changeCode = (value: string) => {
    latest.current = value
    setCode(value)
  }

  /** Types one digit, or a whole code that the phone fills in. */
  const typeDigit = (index: number, raw: string) => {
    const now = latest.current
    let digits = raw.replace(/\D/g, '')
    if (!digits) return
    setNotice(null)
    // A new digit in a filled box replaces the old one.
    if (digits.length === 2 && now[index]) digits = digits.replace(now[index], '')
    const next = digits.length > 1 ? digits.slice(0, 6) : now.slice(0, index) + digits + now.slice(index + 1)
    changeCode(next)
    boxes.current[Math.min(5, digits.length > 1 ? next.length : index + 1)]?.focus()
  }

  const onKey = (index: number, event: KeyboardEvent) => {
    const move: Record<string, number> = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: code.length }
    if (event.key in move) { event.preventDefault(); focusBox(move[event.key]) }
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault()
      const at = event.key === 'Delete' || code[index] ? index : Math.max(0, index - 1)
      changeCode(code.slice(0, at) + code.slice(at + 1))
      focusBox(at)
    }
  }

  const onPaste = (event: ClipboardEvent) => {
    const digits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!digits) return
    event.preventDefault()
    changeCode(digits)
    focusBox(digits.length)
  }

  return (
    <main className="login">
      <section className="login-side">
        <div className="login-brand"><Logo size={38} /><div><strong>DemoPay</strong><span>Branch Portal</span></div></div>

        {codeStep ? (
          <form onSubmit={submitCode} key="code">
            <h1>Enter the code</h1>
            <p>We send a 6-digit code to {account}. In this demo no message is sent: use <strong>123456</strong>.</p>
            <NoticeBar notice={lock ? { kind: 'error', message: `Too many wrong codes. Try again in ${lock} seconds.` } : notice} onClose={() => setNotice(null)} />
            <div className="code-boxes" role="group" aria-label="6-digit code" onPaste={onPaste}>
              {Array.from({ length: 6 }, (_, index) => (
                <input
                  key={index} ref={(node) => { boxes.current[index] = node }} type="text" inputMode="numeric"
                  autoComplete={index === 0 ? 'one-time-code' : 'off'} aria-label={`Digit ${index + 1}`}
                  value={code[index] ?? ''} disabled={Boolean(lock) || Boolean(busy)}
                  onFocus={() => { if (index > latest.current.length) focusBox(latest.current.length) }}
                  onChange={(event) => typeDigit(index, event.target.value)}
                  onKeyDown={(event) => onKey(index, event)}
                />
              ))}
            </div>
            <button className="button wide" type="submit" disabled={Boolean(busy) || Boolean(lock) || code.length !== 6}>
              {busy === 'code' && <LoaderCircle className="spin" size={16} />}{busy === 'code' ? 'Checking' : 'Log in'}
            </button>
            <div className="login-links">
              <button type="button" disabled={Boolean(busy)} onClick={() => { setCodeStep(false); setNotice(null) }}><ArrowLeft size={15} />Back</button>
              <button type="button" disabled={Boolean(busy) || Boolean(resendWait)} onClick={resend}>{resendWait ? `Send again in ${resendWait}s` : 'Send a new code'}</button>
            </div>
          </form>
        ) : (
          <form onSubmit={submitPassword} key="password">
            <h1>Log in to your branch</h1>
            <p>Use your agent account.</p>
            <NoticeBar notice={notice} onClose={() => setNotice(null)} />
            <label className="field"><span>Phone number</span><input type="tel" autoComplete="tel" placeholder="00 555 010" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
            <label className="field password"><span>Password</span>
              <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
              <button className="icon-button" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button>
            </label>
            <button className="button wide" type="submit" disabled={Boolean(busy)}>{busy && <LoaderCircle className="spin" size={16} />}{busy ? 'Checking' : 'Continue'}</button>
            <div className="demo-account">
              <div><strong>Demo account</strong><span>00 555 010, password demo</span></div>
              <button className="button small secondary" type="button" onClick={() => { setPhone('00 555 010'); setPassword('demo'); setNotice(null) }}>Fill in</button>
            </div>
          </form>
        )}
        <small className="login-foot">Demo with invented data. Nothing is sent or stored.</small>
      </section>

      <section className="login-art" aria-hidden="true">
        <h2>Send, pay out and load wallets from one counter.</h2>
        <div className="login-slip">
          <div className="slip-paper">
            <header><Logo size={26} /><div><strong>Transfer slip</strong><span>Downtown Branch</span></div></header>
            <div className="slip-code"><span>Transfer code</span><b>5000 1234 5678</b></div>
            <dl>
              <div><dt>From</dt><dd>Adam Sami Rahal</dd></div>
              <div><dt>To</dt><dd>Lina Omar Karam</dd></div>
              <div><dt>Pick up in</dt><dd>Beirut</dd></div>
            </dl>
            <dl>
              <div><dt>Receiver gets</dt><dd>150.00 USD</dd></div>
              <div><dt>Fee</dt><dd>3.00 USD</dd></div>
            </dl>
            <div className="slip-total"><span>Customer pays</span><strong>153.00 USD</strong></div>
          </div>
        </div>
      </section>
    </main>
  )
}
