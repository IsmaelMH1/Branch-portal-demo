/** Main renderer module for login, dashboard navigation, OTP, OCR, and deposits. */
import {
  ChangeEvent,
  ClipboardEvent as ReactClipboardEvent,
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import RemittanceWorkspace, { RemittanceScreen } from './RemittanceWorkspace'
import DepositReceipt, { DepositReceiptData } from './DepositReceipt'

type LoginFields = {
  agentId: string
  userId: string
  password: string
}

type AppScreen =
  | 'login'
  | 'dashboard'
  | 'send-main'
  | 'send-sender'
  | 'send-receiver'
  | 'ewallet-deposit'
  | 'cash-out'
  | 'receive'
  | 'government-1'
  | 'government-2'

const appScreens: AppScreen[] = [
  'login',
  'dashboard',
  'send-main',
  'send-sender',
  'send-receiver',
  'ewallet-deposit',
  'cash-out',
  'receive',
  'government-1',
  'government-2',
]

const initialFields: LoginFields = {
  agentId: '',
  userId: '',
  password: '',
}

const initialEwalletValues: Record<string, string> = {
  nationality: 'Lebanese',
  idType: 'National ID',
  mobileCode: 'Lebanon +961',
}

const initialEwalletChoices = {
  depositorType: 'Individual',
  gender: 'Male',
  maritalStatus: 'Single',
  currency: 'USD',
}

type Notice = {
  kind: 'success' | 'error' | 'info'
  message: string
}

/** Turns an error into text for the interface. */
function errorMessage(error: unknown) {
  const raw = error instanceof Error ? error.message : String(error || 'Unexpected error')
  
  return raw
    .replace(/^(?:[A-Za-z]+)?Error:\s*/i, '')
}

/** Detects server messages that represent an invalid or expired OTP. */
function isRejectedOtp(message: string) {
  return /(?:(?:invalid|incorrect|wrong|expired).*(?:otp|verification code)|(?:otp|verification code).*(?:invalid|incorrect|wrong|expired))/i.test(message)
}

/** Resizes an uploaded image and converts it to a bounded JPEG data URL for OCR. */
async function readFileAsJpegDataUrl(file: File) {
  if (file.size > 30 * 1024 * 1024) throw new Error('The selected image is larger than 30 MB.')

  const objectUrl = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = objectUrl
    await image.decode()

    const maximumEdge = 2400
    const scale = Math.min(1, maximumEdge / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('The selected image could not be prepared for OCR.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.9)
  } catch {
    throw new Error('The selected image format could not be read. Use JPG, PNG, BMP, or WebP.')
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/** Creates optional OCR preview state used by development screenshot checks. */
function initialOcrPreviews() {
  return {
    front: '',
    back: '',
  }
}

/** Enables the OTP dialog from a development-only query parameter. */
function initialOtpPending() {
  return import.meta.env.DEV
    && new URLSearchParams(window.location.search).get('qaOtp') === '1'
}

/** Reads the development-only phone number used for dashboard previews. */
function initialSessionPhone() {
  if (!import.meta.env.DEV) return ''
  return new URLSearchParams(window.location.search).get('qaPhone') ?? ''
}

/** Formats the current login timestamp for the dashboard header. */
function formatLoginTime(value: Date | null) {
  if (!value) return '—'
  const date = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(value)
  const time = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(value)
  return `${date} | ${time}`
}

type Hotspot = {
  label: string
  left: number
  top: number
  width: number
  height: number
  exact?: boolean
}

type DashboardRegion = {
  sourceLeft: number
  sourceTop: number
  sourceWidth: number
  sourceHeight: number
  targetLeft: number
  targetTop: number
  targetWidth: number
  targetHeight: number
}

type PageSelect = Hotspot & {
  id: string
  options: string[]
}

type PageInput = Hotspot & {
  id: string
  multiline?: boolean
}


type PageAction = Hotspot & {
  target?: AppScreen
  service?: boolean
}

const dashboardRegions: Record<'header' | 'sidebar' | 'welcome' | 'metrics' | 'products', DashboardRegion> = {
  header: {
    sourceLeft: 61.9, sourceTop: 1.5, sourceWidth: 35.6, sourceHeight: 9.2,
    targetLeft: 71.16, targetTop: 0.92, targetWidth: 26.34, targetHeight: 6.81,
  },
  sidebar: {
    sourceLeft: 2.6, sourceTop: 15.2, sourceWidth: 19.4, sourceHeight: 69.4,
    targetLeft: 3.05, targetTop: 20.75, targetWidth: 15.75, targetHeight: 56.34,
  },
  welcome: {
    sourceLeft: 22.7, sourceTop: 13.7, sourceWidth: 38.5, sourceHeight: 52.6,
    targetLeft: 26.36, targetTop: 17.59, targetWidth: 32.54, targetHeight: 44.45,
  },
  metrics: {
    sourceLeft: 62, sourceTop: 13.5, sourceWidth: 35.5, sourceHeight: 51.5,
    targetLeft: 65.1, targetTop: 17.92, targetWidth: 29.85, targetHeight: 43.28,
  },
  products: {
    sourceLeft: 22.2, sourceTop: 69, sourceWidth: 74.8, sourceHeight: 29,
    targetLeft: 27.94, targetTop: 65.8, targetWidth: 63.44, targetHeight: 24.61,
  },
}

/** Maps a reference-image hotspot into its resized dashboard region. */
const regionalHotspotStyle = (hotspot: Hotspot, region: DashboardRegion) => ({
  left: `${region.targetLeft + ((hotspot.left - region.sourceLeft) / region.sourceWidth) * region.targetWidth}%`,
  top: `${region.targetTop + ((hotspot.top - region.sourceTop) / region.sourceHeight) * region.targetHeight}%`,
  width: `${(hotspot.width / region.sourceWidth) * region.targetWidth}%`,
  height: `${(hotspot.height / region.sourceHeight) * region.targetHeight}%`,
})

/** Converts a page hotspot into absolute percentage-based control styling. */
const portalControlStyle = (hotspot: Hotspot) => ({
  left: `${hotspot.left}%`,
  top: `${hotspot.exact ? hotspot.top : hotspot.top * 0.9375}%`,
  width: `${hotspot.width}%`,
  height: `${hotspot.exact ? hotspot.height : hotspot.height * 0.9375}%`,
})

const sidebarHotspots: Hotspot[] = [
  { label: 'Home', left: 2.8, top: 15.8, width: 18.1, height: 5.1 },
  { label: 'Intra Remittance', left: 2.8, top: 21.1, width: 18.1, height: 5 },
  { label: 'International Remittance', left: 2.8, top: 26.4, width: 18.1, height: 5 },
  { label: 'Remittance Manager', left: 2.8, top: 31.7, width: 18.1, height: 5 },
  { label: 'Administration', left: 2.8, top: 37, width: 18.1, height: 5 },
  { label: 'Financial Manager', left: 2.8, top: 42.3, width: 18.1, height: 5 },
  { label: 'Pricing', left: 2.8, top: 47.6, width: 18.1, height: 5 },
  { label: 'Reports', left: 2.8, top: 52.9, width: 18.1, height: 5 },
  { label: 'AML Manager', left: 2.8, top: 58.2, width: 18.1, height: 5 },
  { label: 'Auditing', left: 2.8, top: 63.5, width: 18.1, height: 5 },
  { label: 'Topup', left: 2.8, top: 68.8, width: 18.1, height: 5 },
  { label: 'Payment Services', left: 2.8, top: 74.1, width: 18.1, height: 5 },
  { label: 'Government Services', left: 2.8, top: 79.4, width: 18.1, height: 5 },
]

const headerHotspots: Hotspot[] = [
  { label: 'Settings', left: 81.9, top: 1.6, width: 8.7, height: 4.3 },
  { label: 'Notifications', left: 90.7, top: 1.6, width: 8.4, height: 4.3 },
  { label: 'Support', left: 81.9, top: 6, width: 8.7, height: 4.4 },
  { label: 'Logout', left: 90.7, top: 6, width: 8.4, height: 4.4 },
]

const welcomeHotspots: Hotspot[] = [
  { label: 'Send Remittance', left: 24.8, top: 43.1, width: 13.8, height: 8.8 },
  { label: 'Receive Remittance', left: 44.6, top: 43.1, width: 13.8, height: 8.8 },
]

const metricHotspots: Hotspot[] = [
  { label: 'Today Send', left: 63.4, top: 14.8, width: 35.6, height: 11.7 },
  { label: 'Today Receive', left: 63.4, top: 28.6, width: 35.6, height: 11.7 },
  { label: 'Pending Refund Orders', left: 63.4, top: 42.6, width: 35.6, height: 11.7 },
  { label: 'Pending Modifications', left: 63.4, top: 56.7, width: 35.6, height: 11.7 },
]

const productCards = [
  { label: 'Studio Headphones', image: './assets/product-1.png' },
  { label: 'Smart Watch', image: './assets/product-2.png' },
  { label: 'Desk Speaker', image: './assets/product-3.png' },
  { label: 'Wireless Adapter', image: './assets/product-4.png' },
]

const sidebarMenus: Record<string, string[]> = {
  'Intra Remittance': ['Send Remittance', 'Receive Remittance', 'E-Wallet Deposit', 'E-Wallet Cash Out'],
  'International Remittance': ['Send Remittance', 'Receive Remittance'],
  'Remittance Manager': ['Search Transaction', 'Pending Refund Orders', 'Pending Modifications'],
  Administration: ['Users', 'Roles & Permissions', 'Branches'],
  'Financial Manager': ['Balances', 'Cash Movements', 'Settlement'],
  Pricing: ['Exchange Rates', 'Fees & Commissions'],
  Reports: ['Remittance Reports', 'Financial Reports', 'Activity Reports'],
  'AML Manager': ['Customer Screening', 'Compliance Cases', 'Watch Lists'],
  Auditing: ['Transaction Audit', 'User Activity'],
  Topup: ['Mobile Topup', 'E-SIM Topup'],
  'Payment Services': ['Bill Payments', 'Gift Cards', 'Merchant Payments'],
  'Government Services': ['E-Payment', 'Municipalities', 'Water Establishment', 'Cars', 'Telecom', 'Education', 'Gift Cards', 'Bills'],
}

const pageAssets: Partial<Record<AppScreen, string>> = {
  'government-1': './assets/services-1.png',
  'government-2': './assets/services-2.png',
}

const pageSelects: Partial<Record<AppScreen, PageSelect[]>> = {}

const pageInputs: Partial<Record<AppScreen, PageInput[]>> = {}

const pageActions: Partial<Record<AppScreen, PageAction[]>> = {
  'government-1': [
    { label: 'Tax Office', left: 25.6, top: 25.2, width: 7.2, height: 14, service: true },
    { label: 'Financial Stamps', left: 39.2, top: 25.2, width: 7.2, height: 14, service: true },
    { label: 'City Council', left: 25.6, top: 47.2, width: 7.2, height: 14, service: true },
    { label: 'Town Council', left: 39.2, top: 47.2, width: 7.2, height: 14, service: true },
    { label: 'South Water', left: 25.6, top: 69.8, width: 7.2, height: 14, service: true },
    { label: 'Valley Water', left: 39.2, top: 69.8, width: 7.2, height: 14, service: true },
    { label: 'More Government Services', left: 82, top: 84, width: 13, height: 8, target: 'government-2' },
  ],
  'government-2': [
    { label: 'Mobile One', left: 25.4, top: 22.8, width: 7.2, height: 14, service: true },
    { label: 'Mobile Two', left: 37.1, top: 22.8, width: 7.2, height: 14, service: true },
    { label: 'Landline', left: 51.2, top: 22.8, width: 7.2, height: 14, service: true },
    { label: 'E-SIM', left: 64.3, top: 22.8, width: 7.2, height: 14, service: true },
    { label: 'Gulf Mobile', left: 76.2, top: 22.8, width: 7.2, height: 14, service: true },
    { label: 'Roaming', left: 89.5, top: 22.8, width: 7.2, height: 14, service: true },
    { label: 'Government Services Previous', left: 22.3, top: 86, width: 3, height: 8, target: 'government-1' },
  ],
}

/** Owns authentication, dashboard navigation, and the E-Wallet deposit workflow. */
export default function App() {
  const [payoutBusy, setPayoutBusy] = useState(false)
  const [fields, setFields] = useState(initialFields)
  const [screen, setScreen] = useState<AppScreen>(() => {
    const requestedScreen = window.location.hash.replace('#', '') as AppScreen
    return appScreens.includes(requestedScreen) ? requestedScreen : 'login'
  })
  const [activeSection, setActiveSection] = useState('Home')
  const [expandedMenu, setExpandedMenu] = useState<string | null>(null)
  const [openSelect, setOpenSelect] = useState<string | null>(null)
  const [selectValues, setSelectValues] = useState<Record<string, string>>({})
  const [inputValues, setInputValues] = useState<Record<string, string>>({})
  const [ewalletValues, setEwalletValues] = useState<Record<string, string>>(initialEwalletValues)
  const [ewalletChoices, setEwalletChoices] = useState(initialEwalletChoices)
  const [ocrStatus, setOcrStatus] = useState('Scanner ready')
  const [ocrBusy, setOcrBusy] = useState(false)
  const [depositBusy, setDepositBusy] = useState(false)
  const depositInFlight = useRef(false)
  const pendingDeposit = useRef<{ snapshot: string; transferId: string } | null>(null)
  const [depositReceipt, setDepositReceipt] = useState<DepositReceiptData | null>(null)
  const [depositReceiptOpen, setDepositReceiptOpen] = useState(false)
  const [walletNotice, setWalletNotice] = useState<Notice | null>(null)
  const [ocrPreviews, setOcrPreviews] = useState<{ front: string; back: string }>(initialOcrPreviews)
  const [imageViewer, setImageViewer] = useState<{ src: string; title: string } | null>(null)
  const [imageZoom, setImageZoom] = useState(1)
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [otpPending, setOtpPending] = useState(initialOtpPending)
  const [otpValue, setOtpValue] = useState('')
  const [otpWrongAttempts, setOtpWrongAttempts] = useState(0)
  const [otpVerifyCooldownSeconds, setOtpVerifyCooldownSeconds] = useState(0)
  const [otpResendCount, setOtpResendCount] = useState(0)
  const [otpResendCooldownSeconds, setOtpResendCooldownSeconds] = useState(0)
  const [otpResendBusy, setOtpResendBusy] = useState(false)
  const [otpMessage, setOtpMessage] = useState('')
  const [pendingPhone, setPendingPhone] = useState('')
  const [sessionPhone, setSessionPhone] = useState(initialSessionPhone)
  const [loginTime, setLoginTime] = useState<Date | null>(() => initialSessionPhone() ? new Date() : null)
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([])
  const loginSubmissionRef = useRef(false)
  const otpResendSubmissionRef = useRef(false)
  const otpLimitPhoneRef = useRef('')

  // Allow the full-size identity-image viewer to close with Escape.
  useEffect(() => {
    if (!imageViewer) return

    // Close the image overlay when the user presses Escape.
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setImageViewer(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [imageViewer])

  // Count down the temporary lock after repeated invalid OTP submissions.
  useEffect(() => {
    if (otpVerifyCooldownSeconds <= 0) return
    const timer = window.setTimeout(() => {
      setOtpVerifyCooldownSeconds((seconds) => Math.max(0, seconds - 1))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [otpVerifyCooldownSeconds])

  // Count down the OTP resend cooldown and reset the batch allowance afterward.
  useEffect(() => {
    if (otpResendCooldownSeconds <= 0) {
      if (otpResendCount >= 5) setOtpResendCount(0)
      return
    }
    const timer = window.setTimeout(() => {
      setOtpResendCooldownSeconds((seconds) => Math.max(0, seconds - 1))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [otpResendCooldownSeconds, otpResendCount])

  /** Updates one controlled login form field. */
  const updateField = (field: keyof LoginFields, value: string) => {
    setFields((current) => ({ ...current, [field]: value }))
  }

  /** Restores OTP attempt, resend, cooldown, and message state. */
  const resetOtpSecurity = () => {
    setOtpWrongAttempts(0)
    setOtpVerifyCooldownSeconds(0)
    setOtpResendCount(0)
    setOtpResendCooldownSeconds(0)
    setOtpResendBusy(false)
    setOtpMessage('')
    otpResendSubmissionRef.current = false
    otpLimitPhoneRef.current = ''
  }

  /** Records a successful login and opens the dashboard. */
  const finishLogin = (phoneNumber = pendingPhone || fields.agentId.trim()) => {
    resetOtpSecurity()
    setSessionPhone(phoneNumber)
    setLoginTime(new Date())
    setPendingPhone('')
    setOtpPending(false)
    setOtpValue('')
    setLoginError('')
    setScreen('dashboard')
  }

  /** Verifies one OTP and finishes authentication. */
  const verifyOtp = async (otp: string, phoneNumber = pendingPhone) => {
    const api = window.portalApi?.auth
    if (!api) throw new Error('The demo service did not start. Reload the page.')
    const result = await api.verifyOtp({ phoneNumber, otp })
    finishLogin(result.phoneNumber || phoneNumber)
  }

  /** Submits agent credentials and opens OTP verification when required. */
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (loginSubmissionRef.current) return
    loginSubmissionRef.current = true
    setLoginError('')
    setLoginBusy(true)

    try {
      const api = window.portalApi?.auth
      if (!api) throw new Error('The demo service did not start. Reload the page.')
      const phoneNumber = fields.agentId.trim() || fields.userId.trim()
      if (otpLimitPhoneRef.current && otpLimitPhoneRef.current !== phoneNumber) resetOtpSecurity()
      otpLimitPhoneRef.current = phoneNumber
      const result = await api.login({ phoneNumber, password: fields.password })

      if (result.requiresOtp) {
        setPendingPhone(result.phoneNumber)
        setOtpMessage('')
        setOtpPending(true)
      } else {
        finishLogin(result.phoneNumber || phoneNumber)
      }
    } catch (error) {
      setLoginError(errorMessage(error))
    } finally {
      loginSubmissionRef.current = false
      setLoginBusy(false)
    }
  }

  /** Submits the completed six-digit OTP and applies the local retry policy. */
  const handleOtpSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (otpVerifyCooldownSeconds > 0 || otpResendBusy) return
    if (otpValue.length !== 6) {
      setLoginError('Enter the complete 6-digit verification code.')
      otpInputRefs.current[Math.min(otpValue.length, 5)]?.focus()
      return
    }
    setLoginError('')
    setOtpMessage('')
    setLoginBusy(true)
    try {
      await verifyOtp(otpValue)
    } catch (error) {
      const message = errorMessage(error)
      if (isRejectedOtp(message)) {
        const attempts = otpWrongAttempts + 1
        setOtpValue('')
        if (attempts >= 5) {
          setOtpWrongAttempts(0)
          setOtpVerifyCooldownSeconds(60)
          setLoginError('')
        } else {
          setOtpWrongAttempts(attempts)
          setLoginError(`Invalid or expired OTP. ${5 - attempts} attempt${5 - attempts === 1 ? '' : 's'} remaining.`)
          requestAnimationFrame(() => otpInputRefs.current[0]?.focus())
        }
      } else {
        setLoginError(message)
      }
    } finally {
      setLoginBusy(false)
    }
  }

  /** Requests a replacement OTP while enforcing the interface resend cooldown. */
  const handleResendOtp = async () => {
    if (otpResendSubmissionRef.current || otpResendBusy || loginBusy || otpResendCooldownSeconds > 0) return
    otpResendSubmissionRef.current = true
    setOtpResendBusy(true)
    setLoginError('')
    setOtpMessage('')

    try {
      const api = window.portalApi?.auth
      if (!api) throw new Error('The demo service did not start. Reload the page.')
      const phoneNumber = pendingPhone || fields.agentId.trim() || fields.userId.trim()
      const result = await api.login({ phoneNumber, password: fields.password })

      if (!result.requiresOtp) {
        finishLogin(result.phoneNumber || phoneNumber)
        return
      }

      setPendingPhone(result.phoneNumber || phoneNumber)
      setOtpValue('')
      const resends = otpResendCount + 1
      setOtpResendCount(resends)
      if (resends >= 5) {
        setOtpResendCooldownSeconds(60)
        setOtpMessage('A new OTP was sent. Five resends were used; the next resend is available in one minute.')
      } else {
        setOtpMessage(`A new OTP was sent. ${5 - resends} resend${5 - resends === 1 ? '' : 's'} available before the one-minute wait.`)
      }

      requestAnimationFrame(() => otpInputRefs.current[0]?.focus())
    } catch (error) {
      setLoginError(errorMessage(error))
    } finally {
      otpResendSubmissionRef.current = false
      setOtpResendBusy(false)
    }
  }

  /** Moves keyboard focus to a bounded OTP input position. */
  const focusOtpDigit = (index: number) => {
    const target = Math.max(0, Math.min(5, index))
    requestAnimationFrame(() => otpInputRefs.current[target]?.focus())
  }

  /** Updates one OTP slot and supports browser-provided full-code autofill. */
  const handleOtpDigitChange = (index: number, rawValue: string) => {
    const digits = rawValue.replace(/\D/g, '')
    setLoginError('')

    // Browsers can place the complete SMS code in the first field during autofill.
    if (digits.length > 1) {
      const completeCode = digits.slice(0, 6)
      setOtpValue(completeCode)
      focusOtpDigit(completeCode.length === 6 ? 5 : completeCode.length)
      return
    }

    if (!digits) {
      setOtpValue((current) => {
        const next = current.split('')
        next.splice(index, 1)
        return next.join('')
      })
      return
    }

    setOtpValue((current) => {
      const next = current.split('')
      next[index] = digits
      return next.join('').slice(0, 6)
    })
    if (index < 5) focusOtpDigit(index + 1)
  }

  /** Implements deletion and arrow-key navigation across OTP slots. */
  const handleOtpKeyDown = (index: number, event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault()
      setLoginError('')
      setOtpValue((current) => {
        const next = current.split('')
        const removeAt = next[index] ? index : Math.max(0, index - 1)
        next.splice(removeAt, 1)
        focusOtpDigit(removeAt)
        return next.join('')
      })
      return
    }

    if (event.key === 'Delete') {
      event.preventDefault()
      setOtpValue((current) => {
        const next = current.split('')
        next.splice(index, 1)
        return next.join('')
      })
      return
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      focusOtpDigit(index - 1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      focusOtpDigit(index + 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      focusOtpDigit(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      focusOtpDigit(Math.min(otpValue.length, 5))
    }
  }

  /** Distributes a pasted numeric OTP across the six input slots. */
  const handleOtpPaste = (event: ReactClipboardEvent<HTMLDivElement>) => {
    const digits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!digits) return
    event.preventDefault()
    setLoginError('')
    setOtpValue(digits)
    focusOtpDigit(digits.length === 6 ? 5 : digits.length)
  }

  /** Routes a dashboard or submenu action to its corresponding screen. */
  const handleDashboardAction = (label: string) => {
    if (payoutBusy || depositInFlight.current) return
    if (label === 'Logout') {
      void window.portalApi?.auth.logout()
      setScreen('login')
      setExpandedMenu(null)
      setFields(initialFields)
      setSessionPhone('')
      setLoginTime(null)
      setPendingPhone('')
      setDepositReceipt(null)
      setDepositReceiptOpen(false)
      return
    }

    if (label === 'Home') {
      setScreen('dashboard')
      setExpandedMenu(null)
    } else if (label === 'Send Remittance') {
      setScreen('send-main')
      setExpandedMenu(null)
    } else if (label === 'Receive Remittance' || label === 'Search Transaction') {
      setScreen('receive')
      setExpandedMenu(null)
    } else if (label === 'E-Wallet Deposit') {
      setScreen('ewallet-deposit')
      setExpandedMenu(null)
    } else if (label === 'E-Wallet Cash Out') {
      setScreen('cash-out')
      setExpandedMenu(null)
    } else if (['E-Payment', 'Municipalities', 'Water Establishment', 'Cars', 'Government Services'].includes(label)) {
      setScreen('government-1')
      setExpandedMenu(null)
    } else if (['Telecom', 'Education', 'Gift Cards', 'Bills'].includes(label)) {
      setScreen('government-2')
      setExpandedMenu(null)
    }

    setActiveSection(label)
  }

  /** Expands a parent sidebar menu or runs a leaf navigation action. */
  const handleSidebarAction = (label: string) => {
    const children = sidebarMenus[label]
    if (children?.length) {
      setExpandedMenu((current) => current === label ? null : label)
      setActiveSection(label)
      return
    }

    handleDashboardAction(label)
  }

  /** Positions a sidebar submenu beside its source hotspot without overflowing. */
  const flyoutStyle = (label: string, compact = true) => {
    const hotspot = sidebarHotspots.find((item) => item.label === label)
    const itemCount = sidebarMenus[label]?.length ?? 0
    if (!hotspot) return undefined

    const rowTop = compact
      ? dashboardRegions.sidebar.targetTop
        + ((hotspot.top - dashboardRegions.sidebar.sourceTop) / dashboardRegions.sidebar.sourceHeight)
        * dashboardRegions.sidebar.targetHeight
      : hotspot.top
    const maximumTop = 94 - itemCount * 3.65

    return {
      left: compact ? '19.45%' : '22.25%',
      top: `${Math.min(rowTop, maximumTop)}%`,
    }
  }

  /** Renders the currently expanded sidebar submenu. */
  const renderSidebarFlyout = (compact = true) => expandedMenu ? (
    <div className="sidebar-dropdown" style={flyoutStyle(expandedMenu, compact)} role="menu" aria-label={`${expandedMenu} menu`}>
      <div className="sidebar-dropdown-title">{expandedMenu}</div>
      {sidebarMenus[expandedMenu].map((item) => (
        <button
          className="sidebar-dropdown-item"
          key={item}
          type="button"
          role="menuitem"
          onClick={() => handleDashboardAction(item)}
        >
          <span>{item}</span>
          <span aria-hidden="true">›</span>
        </button>
      ))}
    </div>
  ) : null

  /** Renders interactive sidebar controls over the compact dashboard artwork. */
  const renderCompactSidebarButtons = () => sidebarHotspots.map((hotspot) => (
    <button
      key={hotspot.label}
      className={`dashboard-hotspot sidebar-hotspot${activeSection === hotspot.label ? ' is-active' : ''}`}
      style={regionalHotspotStyle(hotspot, dashboardRegions.sidebar)}
      type="button"
      aria-label={hotspot.label}
      aria-expanded={sidebarMenus[hotspot.label] ? expandedMenu === hotspot.label : undefined}
      onClick={() => handleSidebarAction(hotspot.label)}
    />
  ))

  /** Updates one controlled E-Wallet depositor field. */
  const updateEwalletValue = (field: string, value: string) => {
    setEwalletValues((current) => ({ ...current, [field]: value }))
  }

  /** Merges recognized identity values and choices into the deposit form. */
  const applyOcrResult = (result: OcrResult, documentType: DocumentKind) => {
    setEwalletValues((current) => ({
      ...current,
      ...result.fields,
      ...(documentType === 'passport' ? { idType: 'Passport' } : {}),
    }))
    setEwalletChoices((current) => ({ ...current, ...result.choices }))
  }

  /** Sends an identity image to OCR and applies the normalized response. */
  const runOcr = async (
    side: 'front' | 'back',
    imageDataUrl: string,
    documentType: DocumentKind = 'id',
  ) => {
    const api = window.portalApi?.wallet
    if (!api) throw new Error('The demo service did not start. Reload the page.')

    setOcrBusy(true)
    setWalletNotice(null)
    setOcrStatus(`Reading ${documentType === 'passport' ? 'passport' : `${side} ID`} with OCR…`)
    try {
      const result = await api.ocrDocument({
        imageDataUrl,
        side,
        documentType,
        phoneCode: ewalletValues.mobileCode ?? '',
        phoneNumber: ewalletValues.mobileNumber ?? '',
      })
      applyOcrResult(result, documentType)
      setOcrStatus(`${documentType === 'passport' ? 'Passport' : side === 'front' ? 'Front ID' : 'Back ID'} read successfully`)
      setWalletNotice({ kind: 'success', message: 'OCR completed and the depositor fields were filled automatically.' })
    } catch (error) {
      const message = errorMessage(error)
      setOcrStatus('OCR needs attention')
      setWalletNotice({ kind: 'error', message })
      throw error
    } finally {
      setOcrBusy(false)
    }
  }

  /** Ensures OCR requests include the required mobile country code and number. */
  const validateOcrPhone = () => {
    if (!(ewalletValues.mobileCode ?? '').trim()) {
      throw new Error('Select the mobile country code before scanning or uploading.')
    }
    if (!(ewalletValues.mobileNumber ?? '').trim()) {
      throw new Error('Fill the mobile number before scanning or uploading.')
    }
  }

  /** Prepares an uploaded ID side, stores its preview, and runs OCR. */
  const handleIdPreviewUpload = async (
    side: 'front' | 'back',
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''

    try {
      validateOcrPhone()
      const imageDataUrl = await readFileAsJpegDataUrl(file)
      setOcrPreviews((current) => ({ ...current, [side]: imageDataUrl }))
      await runOcr(side, imageDataUrl)
    } catch (error) {
      setWalletNotice({ kind: 'error', message: errorMessage(error) })
    }
  }

  /** Prepares an uploaded passport image and runs front-side OCR. */
  const handlePassportUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''
    try {
      validateOcrPhone()
      const imageDataUrl = await readFileAsJpegDataUrl(file)
      setOcrPreviews((current) => ({ ...current, front: imageDataUrl }))
      await runOcr('front', imageDataUrl, 'passport')
    } catch (error) {
      setWalletNotice({ kind: 'error', message: errorMessage(error) })
    }
  }

  /** Captures an ID or passport from the scanner and sends the result to OCR. */
  const handleScan = async (side: 'front' | 'back', documentType: DocumentKind = 'id') => {
    const api = window.portalApi?.wallet
    if (!api) {
      setWalletNotice({ kind: 'error', message: 'The demo service did not start. Reload the page.' })
      return
    }

    setOcrBusy(true)
    setWalletNotice(null)
    setOcrStatus(`Waiting for ${documentType === 'passport' ? 'passport' : `${side} ID`} scanner…`)
    try {
      validateOcrPhone()
      const scan = await api.scanDocument({ documentType })
      if (scan.cancelled || !scan.dataUrl) {
        setOcrStatus('Scanning cancelled')
        return
      }
      setOcrPreviews((current) => ({ ...current, [side]: scan.dataUrl as string }))
      await runOcr(side, scan.dataUrl, documentType)
    } catch (error) {
      const message = errorMessage(error)
      setOcrStatus('Scanner needs attention')
      setWalletNotice({ kind: 'error', message })
    } finally {
      setOcrBusy(false)
    }
  }

  /** Preserves the accepted deposit in a receipt before resetting the form. */
  const handleDeposit = async () => {
    if (depositInFlight.current || ocrBusy) return
    const api = window.portalApi?.wallet
    if (!api) {
      setWalletNotice({ kind: 'error', message: 'The demo service did not start. Reload the page.' })
      return
    }

    const submittedValues = { ...ewalletValues }
    const submittedChoices = { ...ewalletChoices }
    const snapshot = JSON.stringify({ sessionPhone, values: submittedValues, choices: submittedChoices })
    if (pendingDeposit.current?.snapshot !== snapshot) {
      pendingDeposit.current = { snapshot, transferId: crypto.randomUUID() }
    }
    const transferId = pendingDeposit.current.transferId
    depositInFlight.current = true
    setDepositBusy(true)
    setWalletNotice({ kind: 'info', message: 'Submitting the E-Wallet deposit…' })
    try {
      const result = await api.deposit({ transferId, values: submittedValues, choices: submittedChoices })
      pendingDeposit.current = null
      const details = [
        result.transactionId ? `Topup ID: ${result.transactionId}` : '',
        result.newBalance ? `New balance: ${result.newBalance}` : '',
      ].filter(Boolean).join(' • ')
      setWalletNotice({ kind: 'success', message: `Deposit successful.${details ? ` ${details}` : ''}` })
      setDepositReceipt({
        values: submittedValues,
        depositorType: submittedChoices.depositorType,
        amount: result.amount,
        currency: result.currency,
        transactionId: result.transactionId,
        completedAt: result.completedAt,
        agent: sessionPhone,
        branch: 'Downtown Branch',
      })
      setDepositReceiptOpen(true)
      setEwalletValues(initialEwalletValues)
      setEwalletChoices(initialEwalletChoices)
      setOcrPreviews({ front: '', back: '' })
      setOcrStatus('Scanner ready')
    } catch (error) {
      setWalletNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setDepositBusy(false)
      depositInFlight.current = false
    }
  }

  /** Opens an identity image in the zoomable preview overlay. */
  const openImageViewer = (src: string, title: string) => {
    setImageZoom(1)
    setImageViewer({ src, title })
  }

  /** Renders the authenticated agent and login-time summary. */
  const renderSessionHeader = () => (
    <section className="session-header-account" aria-label="Current login information">
      <div className="session-header-row">
        <span className="session-header-label">Agent</span>
        <span className="session-header-value" title="Downtown Branch">Downtown Branch</span>
      </div>
      <div className="session-header-row">
        <span className="session-header-label">Username</span>
        <span className="session-header-value" title={sessionPhone || 'Not signed in'}>{sessionPhone || '—'}</span>
      </div>
      <div className="session-header-row">
        <span className="session-header-label">Login Time</span>
        <time className="session-header-value" dateTime={loginTime?.toISOString()}>{formatLoginTime(loginTime)}</time>
      </div>
    </section>
  )

  /** Renders a controlled text, date, phone, number, or select deposit field. */
  const renderEwalletField = (
    field: string,
    label: string,
    options?: string[],
    inputType: 'text' | 'date' | 'tel' | 'number' = 'text',
  ) => (
    <label className="ewallet-field" key={field}>
      <span>{label}</span>
      {options ? (
        <select
          value={ewalletValues[field] ?? ''}
          onChange={(event) => updateEwalletValue(field, event.target.value)}
        >
          <option value="">Select {label}</option>
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : (
        <input
          type={inputType}
          value={ewalletValues[field] ?? ''}
          onChange={(event) => updateEwalletValue(field, event.target.value)}
          autoComplete="off"
          spellCheck="false"
        />
      )}
    </label>
  )

  /** Renders an accessible E-Wallet radio-style choice group. */
  const renderChoiceGroup = (
    title: string,
    choiceKey: 'depositorType' | 'gender' | 'maritalStatus',
    choices: string[],
  ) => (
    <div className="ewallet-choice-group">
      <span className="ewallet-choice-title">{title}</span>
      <div className="ewallet-choice-options" role="radiogroup" aria-label={title}>
        {choices.map((choice) => (
          <button
            className={`ewallet-choice${ewalletChoices[choiceKey] === choice ? ' is-selected' : ''}`}
            key={choice}
            type="button"
            role="radio"
            aria-checked={ewalletChoices[choiceKey] === choice}
            onClick={() => setEwalletChoices((current) => ({ ...current, [choiceKey]: choice }))}
          >
            <span className="ewallet-radio" aria-hidden="true" />
            {choice}
          </button>
        ))}
      </div>
    </div>
  )

  const pageAsset = pageAssets[screen]

  if (screen === 'ewallet-deposit') {
    return (
      <main className="portal-page ewallet-page">
        <div className="portal-stage">
          <div
            className="portal-reference-art"
            aria-hidden="true"
          />
          <div className="dashboard-component-cover cover-header" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-header-brand" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-header-account" aria-hidden="true" />
          {renderSessionHeader()}
          <div className="dashboard-header-rule" aria-hidden="true" />
          <div className="ewallet-page-cover" aria-hidden="true" />
          <div className="portal-sidebar-cover" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-sidebar" aria-hidden="true" />

          <nav className="dashboard-controls ewallet-navigation" aria-label="E-Wallet navigation">
            {renderCompactSidebarButtons()}
            {headerHotspots.map((hotspot) => (
              <button
                key={hotspot.label}
                className="dashboard-hotspot"
                style={{ left: `${hotspot.left}%`, top: `${hotspot.top}%`, width: `${hotspot.width}%`, height: `${hotspot.height}%` }}
                type="button"
                aria-label={hotspot.label}
                onClick={() => handleDashboardAction(hotspot.label)}
              />
            ))}
            {renderSidebarFlyout()}
          </nav>

          <section className="ewallet-workspace" aria-label="E-Wallet Deposit form">
            {walletNotice && (
              <div className={`ewallet-notice is-${walletNotice.kind}`} role={walletNotice.kind === 'error' ? 'alert' : 'status'}>
                <span>{walletNotice.message}</span>
                <button type="button" onClick={() => setWalletNotice(null)} aria-label="Close message">×</button>
              </div>
            )}
            <header className="ewallet-titlebar">
              <button className="ewallet-back" type="button" disabled={depositBusy} onClick={() => setScreen('send-main')} aria-label="Back to Main Information">‹</button>
              <div>
                <span className="ewallet-eyebrow">SEND REMITTANCE</span>
                <h1>E‑Wallet Deposit</h1>
                <p>Depositor information, OCR identity capture, and cash-in details.</p>
              </div>
              {depositReceipt
                ? <button className="ewallet-last-receipt" type="button" disabled={depositBusy} onClick={() => setDepositReceiptOpen(true)}>View Last Receipt</button>
                : <div className="ewallet-step">E‑Wallet</div>}
            </header>

            <div className="ewallet-layout" inert={depositBusy}>
              <div className="ewallet-left-column">
                <article className="ewallet-card ewallet-personal-card">
                  <div className="ewallet-card-heading">
                    <span className="ewallet-card-icon">01</span>
                    <div><h2>Depositor Information</h2><p>Personal and civil-record details</p></div>
                  </div>
                  <div className="ewallet-choice-row">
                    {renderChoiceGroup('Depositor Type', 'depositorType', ['Individual', 'Company'])}
                    {renderChoiceGroup('Gender', 'gender', ['Male', 'Female'])}
                    {renderChoiceGroup('Marital Status', 'maritalStatus', ['Single', 'Married'])}
                  </div>
                  <div className="ewallet-fields ewallet-fields-three">
                    {renderEwalletField('firstName', 'First Name')}
                    {renderEwalletField('middleName', 'Middle Name')}
                    {renderEwalletField('lastName', 'Last Name')}
                    {renderEwalletField('nationality', 'Nationality', ['Lebanese', 'Kuwaiti', 'Emirati', 'Saudi', 'Other'])}
                    {renderEwalletField('motherName', 'Mother Name')}
                    {renderEwalletField('placeOfBirth', 'Place of Birth')}
                    {renderEwalletField('birthDate', 'Birth Date', undefined, 'date')}
                    {renderEwalletField('locality', 'Locality / Village')}
                    {renderEwalletField('recordNumber', 'Record Number')}
                    {renderEwalletField('recordGovernorate', 'Record Governorate')}
                    {renderEwalletField('district', 'District')}
                  </div>
                </article>

                <article className="ewallet-card ewallet-address-card">
                  <div className="ewallet-card-heading compact">
                    <span className="ewallet-card-icon">02</span>
                    <div><h2>Full Residential Address</h2><p>Current depositor residence</p></div>
                  </div>
                  <div className="ewallet-fields ewallet-fields-three">
                    {renderEwalletField('addressGovernorate', 'Governorate', ['Beirut', 'Mount Lebanon', 'North', 'South', 'Bekaa', 'Nabatieh'])}
                    {renderEwalletField('city', 'City', ['Beirut', 'Tripoli', 'Sidon', 'Tyre', 'Zahle', 'Other'])}
                    {renderEwalletField('area', 'Area')}
                    {renderEwalletField('street', 'Street')}
                    {renderEwalletField('buildingName', 'Building Name')}
                    {renderEwalletField('floorNumber', 'Floor Number')}
                  </div>
                </article>
              </div>

              <div className="ewallet-right-column">
                <article className="ewallet-card ewallet-id-card">
                  <div className="ewallet-card-heading compact">
                    <span className="ewallet-card-icon">03</span>
                    <div><h2>ID Information</h2><p>Identity and contact details</p></div>
                  </div>
                  <div className="ewallet-fields ewallet-fields-two">
                    {renderEwalletField('idType', 'ID Type', ['National ID', 'Passport', 'Residence Permit'])}
                    {renderEwalletField('idNumber', 'ID Number')}
                    {renderEwalletField('issueDate', 'Issue Date', undefined, 'date')}
                    {renderEwalletField('mobileCode', 'Country Code', ['Lebanon +961', 'Kuwait +965', 'UAE +971', 'KSA +966'])}
                    {renderEwalletField('mobileNumber', 'Mobile Number', undefined, 'tel')}
                  </div>
                </article>

                <article className="ewallet-cashin-card">
                  <div className="ewallet-cashin-heading"><span>$</span><div><h2>Deposit Amount</h2><p>Enter the wallet cash-in amount</p></div></div>
                  <label className="ewallet-amount-field">
                    <span>Amount</span>
                    <input type="number" min="0" step="0.01" value={ewalletValues.amount ?? ''} onChange={(event) => updateEwalletValue('amount', event.target.value)} placeholder="0.00" />
                  </label>
                  <div className="ewallet-currency" role="radiogroup" aria-label="Deposit currency">
                    {['USD', 'LBP'].map((currency) => (
                      <button
                        className={ewalletChoices.currency === currency ? 'is-selected' : ''}
                        key={currency}
                        type="button"
                        role="radio"
                        aria-checked={ewalletChoices.currency === currency}
                        onClick={() => setEwalletChoices((current) => ({ ...current, currency }))}
                      >
                        <span>{currency === 'USD' ? '$' : 'ل.ل'}</span>{currency}
                      </button>
                    ))}
                  </div>
                  <button className="ewallet-deposit-button" type="button" aria-label="Deposit / Cash In" disabled={depositBusy || ocrBusy} onClick={handleDeposit}>
                    <span>{depositBusy ? 'Processing…' : 'Deposit / Cash In'}</span><b>→</b>
                  </button>
                </article>
              </div>

              <article className="ewallet-ocr-card">
                <div className="ewallet-ocr-heading">
                  <div><span className="ewallet-card-icon">04</span><div><h2>OCR Document Scanner</h2><p>Scan or upload identity documents to fill depositor information automatically.</p></div></div>
                  <span className="ewallet-scanner-status"><i />{ocrStatus}</span>
                </div>
                <div className="ewallet-scan-grid">
                  {(['front', 'back'] as const).map((side) => {
                    const title = side === 'front' ? 'Front ID' : 'Back ID'
                    const preview = ocrPreviews[side]
                    return (
                      <div className="ewallet-id-preview-card" key={side}>
                        <button
                          className={`ewallet-id-preview-frame${preview ? ' has-image' : ''}`}
                          type="button"
                          disabled={!preview}
                          aria-label={preview ? `View full ${title}` : `${title} image not available`}
                          onClick={() => preview && openImageViewer(preview, title)}
                        >
                          {preview ? (
                            <img src={preview} alt={`${title} scanned preview`} />
                          ) : (
                            <div className="ewallet-id-preview-empty">
                              <span aria-hidden="true">ID</span>
                              <strong>{title}</strong>
                              <small>Image appears here after scanning</small>
                            </div>
                          )}
                        </button>
                        <div className="ewallet-id-preview-actions">
                          <div><strong>{title}</strong><small>OCR image preview</small></div>
                          <button type="button" aria-label={`Scan ${title}`} disabled={ocrBusy} onClick={() => handleScan(side)}>Scan</button>
                          <label className="ewallet-upload-button">
                            Upload
                            <input type="file" accept="image/*" disabled={ocrBusy} onChange={(event) => handleIdPreviewUpload(side, event)} />
                          </label>
                        </div>
                      </div>
                    )
                  })}
                  <div className="ewallet-scan-item ewallet-passport-scan">
                    <span className="ewallet-scan-icon" aria-hidden="true">OCR</span>
                    <div><strong>Passport</strong><small>OCR image capture</small></div>
                    <button type="button" aria-label="Scan Passport" disabled={ocrBusy} onClick={() => handleScan('front', 'passport')}>Scan</button>
                    <label className="ewallet-passport-upload secondary">
                      Upload
                      <input type="file" accept="image/*" disabled={ocrBusy} onChange={handlePassportUpload} />
                    </label>
                  </div>
                </div>
              </article>
            </div>
          </section>

          {imageViewer && (
            <div
              className="ewallet-image-viewer"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setImageViewer(null)
              }}
            >
              <section className="ewallet-image-dialog" role="dialog" aria-modal="true" aria-labelledby="ewallet-image-title">
                <header className="ewallet-image-dialog-header">
                  <div>
                    <span>SCANNED DOCUMENT</span>
                    <h2 id="ewallet-image-title">{imageViewer.title}</h2>
                    <p>Original scan quality • zoom in to read document details</p>
                  </div>
                  <div className="ewallet-image-tools" aria-label="Image zoom controls">
                    <button type="button" disabled={imageZoom <= 1} onClick={() => setImageZoom((zoom) => Math.max(1, zoom - 0.25))} aria-label="Zoom out">−</button>
                    <output aria-live="polite">{Math.round(imageZoom * 100)}%</output>
                    <button type="button" disabled={imageZoom >= 3} onClick={() => setImageZoom((zoom) => Math.min(3, zoom + 0.25))} aria-label="Zoom in">+</button>
                    <button className="fit" type="button" onClick={() => setImageZoom(1)}>Fit</button>
                    <button className="close" type="button" onClick={() => setImageViewer(null)} aria-label="Close document viewer" autoFocus>×</button>
                  </div>
                </header>
                <div className="ewallet-image-canvas">
                  <img
                    src={imageViewer.src}
                    alt={`${imageViewer.title} full quality preview`}
                    draggable="false"
                    style={imageZoom > 1 ? { width: `${imageZoom * 100}%`, maxWidth: 'none', maxHeight: 'none' } : undefined}
                  />
                </div>
              </section>
            </div>
          )}
        </div>
        {depositReceiptOpen && depositReceipt && <DepositReceipt key={`${depositReceipt.completedAt}-${depositReceipt.transactionId}`} receipt={depositReceipt} onClose={() => setDepositReceiptOpen(false)} />}
        <output className="sr-only" aria-live="polite">{ocrStatus}</output>
      </main>
    )
  }

  if (['send-main', 'send-sender', 'send-receiver', 'receive', 'cash-out'].includes(screen)) {
    return (
      <main className="portal-page remittance-page">
        <div className="portal-stage">
          <div
            className="portal-reference-art"
            aria-hidden="true"
          />
          <div className="dashboard-component-cover cover-header" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-header-brand" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-header-account" aria-hidden="true" />
          {renderSessionHeader()}
          <div className="dashboard-header-rule" aria-hidden="true" />
          <div className="ewallet-page-cover" aria-hidden="true" />
          <div className="portal-sidebar-cover" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-sidebar" aria-hidden="true" />

          <nav className="dashboard-controls ewallet-navigation" aria-label="remittance navigation">
            {renderCompactSidebarButtons()}
            {headerHotspots.map((hotspot) => (
              <button
                key={hotspot.label}
                className="dashboard-hotspot"
                style={{ left: `${hotspot.left}%`, top: `${hotspot.top}%`, width: `${hotspot.width}%`, height: `${hotspot.height}%` }}
                type="button"
                aria-label={hotspot.label}
                onClick={() => handleDashboardAction(hotspot.label)}
              />
            ))}
            {renderSidebarFlyout()}
          </nav>

          <RemittanceWorkspace
            key={screen === 'cash-out' ? 'cash-out' : 'remittance'}
            screen={screen as RemittanceScreen}
            agentName={sessionPhone}
            onPayoutBusyChange={setPayoutBusy}
            onScreenChange={(nextScreen) => {
              setOpenSelect(null)
              setExpandedMenu(null)
              setScreen(nextScreen)
            }}
          />
        </div>
      </main>
    )
  }

  if (pageAsset) {
    const selects = pageSelects[screen] ?? []
    const inputs = pageInputs[screen] ?? []
    const actions = pageActions[screen] ?? []

    return (
      <main className="portal-page">
        <div className="portal-stage">
          <div
            className="portal-reference-art"
            style={{ backgroundImage: `url('${pageAsset}')` }}
            aria-hidden="true"
          />
          <div className="dashboard-component-cover cover-header" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-header-brand" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-header-account" aria-hidden="true" />
          {renderSessionHeader()}
          <div className="dashboard-header-rule" aria-hidden="true" />
          <div className="portal-sidebar-cover" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-sidebar" aria-hidden="true" />

          <nav className="dashboard-controls" aria-label="portal navigation">
            {renderCompactSidebarButtons()}

            {headerHotspots.map((hotspot) => (
              <button
                key={hotspot.label}
                className="dashboard-hotspot"
                style={{
                  left: `${hotspot.left}%`,
                  top: `${hotspot.top}%`,
                  width: `${hotspot.width}%`,
                  height: `${hotspot.height}%`,
                }}
                type="button"
                aria-label={hotspot.label}
                onClick={() => handleDashboardAction(hotspot.label)}
              />
            ))}

            {selects.map((select) => {
              const selectKey = `${screen}:${select.id}`
              const selectedValue = selectValues[selectKey]
              const isOpen = openSelect === selectKey

              return (
                <div
                  className={`page-select${isOpen ? ' is-open' : ''}`}
                  key={selectKey}
                  style={portalControlStyle(select)}
                >
                  <button
                    className={`page-select-control${selectedValue ? ' has-value' : ''}`}
                    type="button"
                    aria-label={select.label}
                    aria-haspopup="listbox"
                    aria-expanded={isOpen}
                    onClick={() => setOpenSelect((current) => current === selectKey ? null : selectKey)}
                  >
                    {selectedValue && <span>{selectedValue}</span>}
                  </button>

                  {isOpen && (
                    <div
                      className="page-select-menu"
                      role="listbox"
                      aria-label={select.label}
                    >
                      {select.options.map((option) => (
                        <button
                          className="page-select-option"
                          key={option}
                          type="button"
                          role="option"
                          aria-selected={selectedValue === option}
                          onClick={() => {
                            setSelectValues((current) => ({ ...current, [selectKey]: option }))
                            setOpenSelect(null)
                          }}
                        >
                          <span>{option}</span>
                          {selectedValue === option && <span aria-hidden="true">✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}

            {inputs.map((input) => {
              const inputKey = `${screen}:${input.id}`
              const inputValue = inputValues[inputKey] ?? ''
              const sharedProps = {
                className: 'page-input-field',
                value: inputValue,
                'aria-label': input.label,
                onFocus: () => setOpenSelect(null),
                onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                  setInputValues((current) => ({ ...current, [inputKey]: event.target.value }))
                },
              }

              return (
                <div
                  className={`page-input${inputValue ? ' has-value' : ''}${input.multiline ? ' is-multiline' : ''}`}
                  key={inputKey}
                  style={portalControlStyle(input)}
                >
                  {input.multiline
                    ? <textarea {...sharedProps} spellCheck="false" />
                    : <input {...sharedProps} type="text" autoComplete="off" spellCheck="false" />}
                </div>
              )
            })}

            {actions.map((action) => (
              <button
                key={action.label}
                className={`page-action-hitbox${action.service ? ' service-action' : ''}`}
                style={portalControlStyle(action)}
                type="button"
                aria-label={action.label}
                onClick={() => {
                  setOpenSelect(null)
                  setExpandedMenu(null)
                  if (action.target) setScreen(action.target)
                  else setActiveSection(action.label)
                }}
              />
            ))}

            {screen === 'send-main' && (
              <button
                className="ewallet-method-hitbox"
                type="button"
                aria-label="E-Wallet Deposit"
                onClick={() => {
                  setOpenSelect(null)
                  setScreen('ewallet-deposit')
                }}
              />
            )}

            {renderSidebarFlyout()}
          </nav>
        </div>
        <output className="sr-only" aria-live="polite">{activeSection} selected</output>
      </main>
    )
  }

  if (screen === 'dashboard') {
    return (
      <main className="dashboard-page">
        <div className="dashboard-stage">
          <div className="dashboard-reference-art" aria-hidden="true" />
          <div className="dashboard-component-cover cover-header" aria-hidden="true" />
          <div className="dashboard-component-cover cover-sidebar" aria-hidden="true" />
          <div className="dashboard-component-cover cover-welcome" aria-hidden="true" />
          <div className="dashboard-component-cover cover-metrics" aria-hidden="true" />
          <div className="dashboard-component-cover cover-products" aria-hidden="true" />

          <div className="dashboard-scaled-visual visual-header-brand" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-header-account" aria-hidden="true" />
          {renderSessionHeader()}
          <div className="dashboard-header-rule" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-sidebar" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-welcome" aria-hidden="true" />
          <div className="dashboard-scaled-visual visual-metrics" aria-hidden="true" />

          <nav className="dashboard-controls" aria-label="dashboard navigation">
            {renderCompactSidebarButtons()}

            {headerHotspots.map((hotspot) => (
              <button
                key={hotspot.label}
                className="dashboard-hotspot"
                style={regionalHotspotStyle(hotspot, dashboardRegions.header)}
                type="button"
                aria-label={hotspot.label}
                onClick={() => handleDashboardAction(hotspot.label)}
              />
            ))}

            {welcomeHotspots.map((hotspot) => (
              <button
                key={hotspot.label}
                className="dashboard-hotspot"
                style={regionalHotspotStyle(hotspot, dashboardRegions.welcome)}
                type="button"
                aria-label={hotspot.label}
                onClick={() => handleDashboardAction(hotspot.label)}
              />
            ))}

            {metricHotspots.map((hotspot) => (
              <button
                key={hotspot.label}
                className="dashboard-hotspot"
                style={regionalHotspotStyle(hotspot, dashboardRegions.metrics)}
                type="button"
                aria-label={hotspot.label}
                onClick={() => handleDashboardAction(hotspot.label)}
              />
            ))}

            <div className="products-carousel" aria-label="Featured products">
              <div className="products-track">
                {[false, true].map((duplicate) => (
                  <div
                    className="products-set"
                    key={duplicate ? 'products-copy' : 'products-primary'}
                    aria-hidden={duplicate || undefined}
                  >
                    {productCards.map((product) => (
                      <button
                        className="product-card"
                        key={`${duplicate ? 'copy-' : ''}${product.label}`}
                        type="button"
                        tabIndex={duplicate ? -1 : 0}
                        aria-label={product.label}
                        onClick={() => handleDashboardAction(product.label)}
                      >
                        <img src={product.image} alt="" draggable="false" />
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <button
              className="products-arrow products-arrow-left"
              type="button"
              aria-label="Previous products"
              onClick={() => handleDashboardAction('Previous products')}
            >
              ‹
            </button>
            <button
              className="products-arrow products-arrow-right"
              type="button"
              aria-label="Next products"
              onClick={() => handleDashboardAction('Next products')}
            >
              ›
            </button>

            {renderSidebarFlyout()}
          </nav>
        </div>
        <output className="sr-only" aria-live="polite">{activeSection} selected</output>
      </main>
    )
  }

  return (
    <main className="login-page">
      <div className="reference-art" aria-hidden="true" />

      <form className="login-form" onSubmit={handleSubmit} aria-label="Agent portal login">
        <label className="sr-only" htmlFor="phone-number">Phone Number</label>
        <input
          id="phone-number"
          className="login-input agent-input"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="Phone Number"
          value={fields.agentId}
          onChange={(event) => updateField('agentId', event.target.value)}
        />

        <label className="sr-only" htmlFor="user-id">User ID</label>
        <input
          id="user-id"
          className="login-input user-input"
          type="text"
          autoComplete="username"
          placeholder="User ID"
          value={fields.userId}
          onChange={(event) => updateField('userId', event.target.value)}
        />

        <label className="sr-only" htmlFor="password">Password</label>
        <input
          id="password"
          className="login-input password-input"
          type="password"
          autoComplete="current-password"
          placeholder="Password"
          value={fields.password}
          onChange={(event) => updateField('password', event.target.value)}
        />

        <button className="forgot-password" type="button">
          I Forgot My Password
        </button>

        {loginError && <div className="login-status is-error" role="alert">{loginError}</div>}

        <button className="login-button" type="submit" disabled={loginBusy}>
          {loginBusy ? 'Signing in…' : 'Login'}
        </button>
        <p className="demo-note">Demo account: phone <strong>00 555 010</strong>, password <strong>demo</strong></p>
      </form>

      {otpPending && (
        <div className="otp-backdrop" role="presentation">
          <form className="otp-dialog" onSubmit={handleOtpSubmit} aria-label="Verify login OTP">
            <span className="otp-badge">DemoPay Secure Login</span>
            <h1>Enter verification code</h1>
            <p>This is a demo, so no message is sent. Use the code <strong>123456</strong>.</p>
            <label className="otp-code-label" id="otp-code-label">6-digit one-time password</label>
            <div className="otp-code-slots" role="group" aria-labelledby="otp-code-label" onPaste={handleOtpPaste}>
              {Array.from({ length: 6 }, (_, index) => (
                <input
                  key={index}
                  ref={(node) => { otpInputRefs.current[index] = node }}
                  className={`otp-digit${otpValue[index] ? ' is-filled' : ''}`}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete={index === 0 ? 'one-time-code' : 'off'}
                  maxLength={1}
                  value={otpValue[index] ?? ''}
                  disabled={otpVerifyCooldownSeconds > 0 || loginBusy || otpResendBusy}
                  aria-label={`OTP digit ${index + 1}`}
                  onFocus={() => {
                    if (index > otpValue.length) focusOtpDigit(otpValue.length)
                  }}
                  onChange={(event) => handleOtpDigitChange(index, event.target.value)}
                  onKeyDown={(event) => handleOtpKeyDown(index, event)}
                  autoFocus={index === 0}
                />
              ))}
            </div>
            {otpVerifyCooldownSeconds > 0 && <div className="otp-error" role="alert">Five incorrect codes entered. Try verification again in {otpVerifyCooldownSeconds}s.</div>}
            {otpVerifyCooldownSeconds <= 0 && loginError && <div className="otp-error" role="alert">{loginError}</div>}
            {otpMessage && <div className="otp-info" role="status">{otpMessage}</div>}
            <div className="otp-resend-row">
              <button
                className="otp-resend-button"
                type="button"
                disabled={otpResendBusy || loginBusy || otpResendCooldownSeconds > 0}
                onClick={handleResendOtp}
              >
                {otpResendBusy ? 'Sending…' : otpResendCooldownSeconds > 0 ? `Resend in ${otpResendCooldownSeconds}s` : 'Resend OTP'}
              </button>
              <span>{otpResendCooldownSeconds > 0 ? 'Resend limit reached' : `${otpResendCount} of 5 resends used`}</span>
            </div>
            <div className="otp-actions">
              <button type="button" className="secondary" disabled={loginBusy || otpResendBusy} onClick={() => { setOtpPending(false); setOtpValue(''); setLoginError(''); setOtpMessage('') }}>Cancel</button>
              <button type="submit" disabled={loginBusy || otpResendBusy || otpVerifyCooldownSeconds > 0 || otpValue.length !== 6}>{loginBusy ? 'Verifying…' : otpVerifyCooldownSeconds > 0 ? `Try in ${otpVerifyCooldownSeconds}s` : 'Verify OTP'}</button>
            </div>
          </form>
        </div>
      )}
    </main>
  )
}
