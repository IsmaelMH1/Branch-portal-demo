/** Renderer module for send, receive, OCR, fee, and receipt workflows. */
import { ChangeEvent, Dispatch, SetStateAction, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  countryCodes,
  lebanonCities,
  lebanonGovernorates,
  nationalities,
  sendReasonDetails,
  sendReasons,
  sourceOfFunds,
} from './remittance-data'

export type RemittanceScreen = 'send-main' | 'send-sender' | 'send-receiver' | 'receive' | 'cash-out'

type Values = Record<string, string>
type Notice = { kind: 'info' | 'success' | 'error'; message: string }
type PreviewPair = { front: string; back: string }
type Viewer = { src: string; title: string } | null

type ReceiptData = {
  kind: 'send' | 'receive' | 'cash-out'
  reference: string
  transferCode?: string
  sender: string
  receiver: string
  address: string
  mobile: string
  documentType: string
  sourceOfFunds: string
  reason: string
  dateTime: string
  amount: string
  fees: string
  total: string
  agent: string
}

type Props = {
  screen: RemittanceScreen
  agentName: string
  onScreenChange: (screen: RemittanceScreen | 'dashboard') => void
  onPayoutBusyChange: (busy: boolean) => void
}

/** Creates a development-only receipt used for layout and print verification. */
function initialReceiptPreview(agentName: string): ReceiptData | null {
  if (!import.meta.env.DEV || new URLSearchParams(window.location.search).get('qaReceipt') !== '1') return null
  return {
    kind: 'send',
    reference: '5000-1234-5678',
    sender: 'Adam Sami Rahal',
    receiver: 'Lina Omar Karam',
    address: 'Beirut / Beirut / Hamra / Main Street / Building A / 2',
    mobile: 'Lebanon +961 00 555 100',
    documentType: 'National ID',
    sourceOfFunds: 'Salary',
    reason: 'Family Support · Living Expenses',
    dateTime: new Date().toLocaleString('en-GB'),
    amount: '100.00 USD',
    fees: '5.00 USD',
    total: '105.00 USD',
    agent: agentName || 'demo',
  }
}

const initialMain: Values = {
  receivingCity: '',
  receivingCountry: 'Lebanon',
  currency: 'USD',
  feeMode: 'excluded',
  inputAmount: '',
  remittanceAmount: '',
  fees: '',
  collectedAmount: '',
  sendReason: 'Salary or Wages',
  sendReasonDetails: 'Staff Salaries',
  notes: '',
  sourceOfFunds: 'Salary',
}

const initialSender: Values = {
  senderType: 'Individual', gender: 'Male', maritalStatus: 'Single',
  firstName: '', middleName: '', lastName: '', nationality: 'Lebanese',
  motherName: '', placeOfBirth: '', birthDate: '', locality: '', recordNumber: '',
  recordGovernorate: '', district: '', addressGovernorate: '', city: '', area: '',
  street: '', buildingName: '', floorNumber: '', idType: 'National ID', idNumber: '',
  issueDate: '', mobileCode: 'Lebanon +961', mobileNumber: '',
}

const initialSendReceiver: Values = {
  firstName: '', middleName: '', lastName: '', motherName: '',
  mobileCode: 'Lebanon +961', mobileNumber: '', gender: 'Male',
}

const initialReceive: Values = {
  remittanceId: '', receiverType: 'Individual', gender: 'Male',
  firstName: '', middleName: '', lastName: '', nationality: 'Lebanese',
  placeOfBirth: '', birthDate: '', motherName: '', mobileCode: 'Lebanon +961',
  mobileNumber: '', addressGovernorate: '', city: '', area: '', street: '',
  buildingName: '', floorNumber: '', idType: 'National ID', idNumber: '', issueDate: '',
}

const initialReceiveSummary: Values = {
  reference: '', senderName: '', sendingCountry: '', amount: '', currency: '',
  sourceOfFunds: '', reason: '',
}

/** Turns an error into text for the interface. */
function errorMessage(error: unknown) {
  const raw = error instanceof Error ? error.message : String(error || 'An unexpected error occurred.')
  return raw
    .replace(/^(?:[A-Za-z]+)?Error:\s*/i, '')
}

/** Formats a numeric remittance reference into readable four-digit groups. */
function formatRtc(value: string) {
  return value.replace(/\D/g, '').replace(/(.{4})(?=.)/g, '$1-')
}

/** Joins the available first, middle, and last names for display and receipts. */
function fullName(values: Values) {
  return [values.firstName, values.middleName, values.lastName].filter(Boolean).join(' ')
}

/** Formats a positive monetary value with two decimals and its currency. */
function amountText(value: string | number, currency: string) {
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 ? `${amount.toFixed(2)} ${currency}` : '—'
}

/** Reads an uploaded identity document into the data URL expected by OCR. */
function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('The selected document could not be read.'))
    reader.onerror = () => reject(new Error('The selected document could not be read.'))
    reader.readAsDataURL(file)
  })
}

type FieldProps = {
  label: string
  name: string
  values: Values
  setValues: Dispatch<SetStateAction<Values>>
  options?: readonly string[]
  type?: 'text' | 'date' | 'tel' | 'number'
  readOnly?: boolean
  placeholder?: string
  onChange?: (value: string) => void
  className?: string
  multiline?: boolean
}

/** Renders a reusable controlled remittance input, select, or textarea. */
function Field({ label, name, values, setValues, options, type = 'text', readOnly, placeholder, onChange, className = '', multiline }: FieldProps) {
  /** Updates the shared values object and notifies an optional field listener. */
  const update = (value: string) => {
    setValues((current) => ({ ...current, [name]: value }))
    onChange?.(value)
  }
  return (
    <label className={`remit-field ${className}`.trim()}>
      <span>{label}</span>
      {options ? (
        <select value={values[name] ?? ''} onChange={(event) => update(event.target.value)} disabled={readOnly}>
          <option value="">Select {label}</option>
          {options.map((option) => <option value={option} key={option}>{option}</option>)}
        </select>
      ) : multiline ? (
        <textarea
          value={values[name] ?? ''}
          readOnly={readOnly}
          placeholder={placeholder}
          onChange={(event) => update(event.target.value)}
          autoComplete="off"
        />
      ) : (
        <input
          type={type}
          value={values[name] ?? ''}
          readOnly={readOnly}
          placeholder={placeholder}
          min={type === 'number' ? '0' : undefined}
          step={type === 'number' ? '0.01' : undefined}
          onChange={(event) => update(event.target.value)}
          autoComplete="off"
        />
      )}
    </label>
  )
}

/** Renders an accessible single-choice button group bound to form state. */
function Choice({ label, name, values, setValues, choices }: {
  label: string
  name: string
  values: Values
  setValues: Dispatch<SetStateAction<Values>>
  choices: readonly string[]
}) {
  return (
    <div className="remit-choice-group">
      <span>{label}</span>
      <div role="radiogroup" aria-label={label}>
        {choices.map((choice) => (
          <button
            type="button"
            role="radio"
            aria-checked={values[name] === choice}
            className={values[name] === choice ? 'is-selected' : ''}
            onClick={() => setValues((current) => ({ ...current, [name]: choice }))}
            key={choice}
          >
            <i aria-hidden="true" />{choice}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Renders the numbered heading shared by remittance form cards. */
function CardHeading({ number, title, subtitle }: { number: string; title: string; subtitle: string }) {
  return (
    <div className="remit-card-heading">
      <span>{number}</span>
      <div><h2>{title}</h2><p>{subtitle}</p></div>
    </div>
  )
}

/** Renders one printable customer or agent copy of a remittance receipt. */
function ReceiptCopy({ receipt, label }: { receipt: ReceiptData; label: string }) {
  const rows = [
    ...(receipt.transferCode ? [['Code', receipt.transferCode]] : []),
    ['Sender', receipt.sender], ['Address', receipt.address], ['Mobile No.', receipt.mobile],
    ['Document Type', receipt.documentType], ['Source of Funds', receipt.sourceOfFunds],
    ['Reason', receipt.reason], ['Receiver', receipt.receiver],
    ['Economic Right Holder', receipt.receiver],
  ]
  const moneyRows = [
    [receipt.kind === 'send' ? 'Amount Send' : 'Cash Paid Out', receipt.amount],
    ...(receipt.kind === 'send' ? [['Charges', receipt.fees], ['Total Collected Amount', receipt.total]] : []),
  ]
  return (
    <section className="remit-receipt-copy">
      <div className="remit-receipt-copy-label">{label}</div>
      <header>
        <strong>{receipt.kind === 'send' ? 'Notice of Money Transfer in Lebanon' : receipt.kind === 'cash-out' ? 'E-Wallet Cash Out Receipt' : 'Notice of Money Receive in Lebanon'}</strong>
        <b>Ref: {receipt.reference}</b>
      </header>
      <div className="remit-receipt-columns">
        <dl>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value || '—'}</dd></div>)}</dl>
        <dl>
          <div><dt>Date &amp; Time</dt><dd>{receipt.dateTime}</dd></div>
          <div><dt>Reference No.</dt><dd>{receipt.reference}</dd></div>
          <div><dt>Agent Username</dt><dd>{receipt.agent || '—'}</dd></div>
          {moneyRows.map(([name, value]) => <div className="is-money" key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
        </dl>
      </div>
      <div className="remit-receipt-signature">Customer Signature:</div>
      <footer>
        Sample receipt from a demo. This is not a real transaction.
      </footer>
    </section>
  )
}

/** Owns the multi-step send, lookup, receive, OCR, and receipt workflows. */
export default function RemittanceWorkspace({ screen, agentName, onScreenChange, onPayoutBusyChange }: Props) {
  const isCashOut = screen === 'cash-out'
  const isSend = screen !== 'receive' && !isCashOut
  const title = isCashOut ? 'E-Wallet Cash Out' : isSend ? 'Send Intra Remittance' : 'Receive Intra Remittance'
  const [main, setMain] = useState<Values>(initialMain)
  const [sender, setSender] = useState<Values>(initialSender)
  const [sendReceiver, setSendReceiver] = useState<Values>(initialSendReceiver)
  const [receive, setReceive] = useState<Values>(initialReceive)
  const [receiveSummary, setReceiveSummary] = useState<Values>(initialReceiveSummary)
  const [sendPreviews, setSendPreviews] = useState<PreviewPair>({ front: '', back: '' })
  const [receivePreviews, setReceivePreviews] = useState<PreviewPair>({ front: '', back: '' })
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState('')
  const [scannerStatus, setScannerStatus] = useState('Scanner ready')
  const [viewer, setViewer] = useState<Viewer>(null)
  const [viewerZoom, setViewerZoom] = useState(1)
  const [receipt, setReceipt] = useState<ReceiptData | null>(() => initialReceiptPreview(agentName))
  const [receiveCompleted, setReceiveCompleted] = useState(false)
  const [checkedCode, setCheckedCode] = useState('')
  const [confirmPayout, setConfirmPayout] = useState(false)
  const [lastReceipt, setLastReceipt] = useState<ReceiptData | null>(null)
  const payoutInFlight = useRef(false)

  const clearReceive = () => {
    if (busy || payoutInFlight.current) return
    setReceive(initialReceive)
    setReceiveSummary(initialReceiveSummary)
    setReceivePreviews({ front: '', back: '' })
    setCheckedCode('')
    setReceiveCompleted(false)
    setConfirmPayout(false)
    setLastReceipt(null)
    setNotice(null)
  }

  const changeCode = (value: string) => {
    setReceive({ ...initialReceive, remittanceId: formatRtc(value) })
    setReceiveSummary(initialReceiveSummary)
    setReceivePreviews({ front: '', back: '' })
    setCheckedCode('')
    setReceiveCompleted(false)
    setConfirmPayout(false)
    setLastReceipt(null)
    setNotice(null)
  }

  /** Updates an amount-setting field and invalidates previously calculated totals. */
  const changeMainAmount = (name: 'feeMode' | 'inputAmount' | 'currency', value: string) => {
    setMain((current) => ({
      ...current,
      [name]: value,
      remittanceAmount: '', fees: '', collectedAmount: '',
    }))
  }

  /** Requests server-calculated remittance fees and stores all resulting totals. */
  const calculateFees = async () => {
    const api = window.portalApi?.remittance
    if (!api) {
      setNotice({ kind: 'error', message: 'The demo service did not start. Reload the page.' })
      return
    }
    setBusy('fees')
    setNotice({ kind: 'info', message: 'Calculating remittance fees…' })
    try {
      const result = await api.calculateFees({
        mode: main.feeMode as 'excluded' | 'included',
        amount: main.inputAmount,
      })
      setMain((current) => ({
        ...current,
        remittanceAmount: result.receiverGets.toFixed(2),
        fees: result.fees.toFixed(2),
        collectedAmount: result.customerPays.toFixed(2),
      }))
      setNotice({ kind: 'success', message: 'Fees calculated successfully.' })
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
    }
  }

  /** Opens a scanned identity image in the zoomable viewer. */
  const openViewer = (src: string, title: string) => {
    setViewerZoom(1)
    setViewer({ src, title })
  }

  /** Applies normalized OCR values to the sender or receiver identity form. */
  const applyOcr = (target: 'send' | 'receive', result: OcrResult) => {
    const setTarget = target === 'send' ? setSender : setReceive
    // The payout recipient name must remain the name returned by Code lookup.
    const fields = { ...result.fields }
    if (target === 'receive') {
      delete fields.firstName
      delete fields.middleName
      delete fields.lastName
    }
    setTarget((current) => ({
      ...current,
      ...fields,
      ...(result.choices.gender ? { gender: result.choices.gender } : {}),
      ...(result.choices.maritalStatus ? { maritalStatus: result.choices.maritalStatus } : {}),
    }))
  }

  /** Stores an identity preview, runs OCR, and fills the selected form. */
  const processDocument = async (
    target: 'send' | 'receive',
    side: 'front' | 'back',
    documentType: 'id' | 'passport',
    dataUrl: string,
  ) => {
    const api = window.portalApi?.wallet
    if (!api) throw new Error('The demo service did not start. Reload the page.')
    const values = target === 'send' ? sender : receive
    if (!values.mobileNumber.trim()) throw new Error('Enter the mobile number before scanning for OCR.')
    const setPreviews = target === 'send' ? setSendPreviews : setReceivePreviews
    setPreviews((current) => ({ ...current, [side]: dataUrl }))
    setScannerStatus(`Reading ${documentType === 'passport' ? 'passport' : `${side} ID`}…`)
    const result = await api.ocrDocument({
      imageDataUrl: dataUrl,
      side,
      documentType,
      purpose: target === 'send' ? 'send_remittance' : 'receive_remittance',
      phoneCode: values.mobileCode,
      phoneNumber: values.mobileNumber,
    })
    applyOcr(target, result)
    setScannerStatus('OCR completed · information filled automatically')
  }

  /** Captures an identity document from the scanner and processes it with OCR. */
  const scanDocument = async (target: 'send' | 'receive', side: 'front' | 'back', documentType: 'id' | 'passport' = 'id') => {
    const values = target === 'send' ? sender : receive
    if (!values.mobileNumber.trim()) {
      const owner = target === 'send' ? 'sender' : 'receiver'
      setScannerStatus(`Enter the ${owner} mobile number before scanning`)
      setNotice({ kind: 'error', message: `Enter the ${owner} mobile number before starting the scanner.` })
      return
    }
    const api = window.portalApi?.wallet
    if (!api) {
      setNotice({ kind: 'error', message: 'The demo service did not start. Reload the page.' })
      return
    }
    setBusy('scanner')
    setNotice(null)
    try {
      setScannerStatus('Waiting for scanner…')
      const capture = await api.scanDocument({ documentType })
      if (capture.cancelled || !capture.dataUrl) {
        setScannerStatus('Scan cancelled')
        return
      }
      await processDocument(target, side, documentType, capture.dataUrl)
    } catch (error) {
      setScannerStatus('Scanner needs attention')
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
    }
  }

  /** Reads a user-selected identity image and processes it with OCR. */
  const uploadDocument = async (
    target: 'send' | 'receive',
    side: 'front' | 'back',
    documentType: 'id' | 'passport',
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const values = target === 'send' ? sender : receive
    if (!values.mobileNumber.trim()) {
      const owner = target === 'send' ? 'sender' : 'receiver'
      setScannerStatus(`Enter the ${owner} mobile number before uploading`)
      setNotice({ kind: 'error', message: `Enter the ${owner} mobile number before uploading an identity document.` })
      return
    }
    setBusy('scanner')
    setNotice(null)
    try {
      const dataUrl = await fileToDataUrl(file)
      await processDocument(target, side, documentType, dataUrl)
    } catch (error) {
      setScannerStatus('Document upload needs attention')
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
    }
  }

  /** Renders scanner, upload, status, and image-preview controls for one party. */
  const renderScanner = (target: 'send' | 'receive') => {
    const previews = target === 'send' ? sendPreviews : receivePreviews
    return (
      <article className="remit-card remit-scanner-card">
        <div className="remit-scanner-heading">
          <CardHeading number={target === 'send' ? '04' : '05'} title="OCR Document Scanner" subtitle="Scan or upload identity documents to fill the information automatically." />
          <span className="ewallet-scanner-status"><i />{scannerStatus}</span>
        </div>
        <div className="ewallet-scan-grid">
          {(['front', 'back'] as const).map((side) => {
            const title = side === 'front' ? 'Front ID' : 'Back ID'
            const preview = previews[side]
            return (
              <div className="ewallet-id-preview-card" key={side}>
                <button
                  className={`ewallet-id-preview-frame${preview ? ' has-image' : ''}`}
                  type="button"
                  disabled={!preview}
                  aria-label={preview ? `View full ${target} ${title}` : `${target} ${title} image not available`}
                  onClick={() => preview && openViewer(preview, title)}
                >
                  {preview ? <img src={preview} alt={`${title} preview`} /> : (
                    <div className="ewallet-id-preview-empty"><span>ID</span><strong>{title}</strong><small>Image appears here after scanning</small></div>
                  )}
                </button>
                <div className="ewallet-id-preview-actions">
                  <div><strong>{title}</strong><small>OCR image preview</small></div>
                  <button type="button" disabled={busy === 'scanner'} onClick={() => scanDocument(target, side)}>Scan</button>
                  <label className="ewallet-upload-button">Upload<input type="file" accept="image/*" disabled={busy === 'scanner'} onChange={(event) => uploadDocument(target, side, 'id', event)} /></label>
                </div>
              </div>
            )
          })}
          <div className="ewallet-scan-item ewallet-passport-scan">
            <span className="ewallet-scan-icon">OCR</span>
            <div><strong>Passport</strong><small>OCR image capture</small></div>
            <button type="button" disabled={busy === 'scanner'} onClick={() => scanDocument(target, 'front', 'passport')}>Scan</button>
            <label className="ewallet-passport-upload secondary">Upload<input type="file" accept="image/*" disabled={busy === 'scanner'} onChange={(event) => uploadDocument(target, 'front', 'passport', event)} /></label>
          </div>
        </div>
      </article>
    )
  }

  /** Resets every send-remittance step and returns to the first screen. */
  const clearSend = () => {
    setMain(initialMain)
    setSender(initialSender)
    setSendReceiver(initialSendReceiver)
    setSendPreviews({ front: '', back: '' })
    setNotice(null)
    onScreenChange('send-main')
  }

  /** Builds normalized printable receipt data from the active transaction state. */
  const createReceipt = (kind: ReceiptData['kind'], reference: string, result?: Record<string, unknown>): ReceiptData => {
    if (kind === 'send') {
      return {
        kind,
        reference: formatRtc(reference),
        sender: fullName(sender),
        receiver: fullName(sendReceiver),
        address: [sender.addressGovernorate, sender.city, sender.area, sender.street, sender.buildingName, sender.floorNumber].filter(Boolean).join(' / '),
        mobile: `${sender.mobileCode} ${sender.mobileNumber}`,
        documentType: sender.idType,
        sourceOfFunds: main.sourceOfFunds,
        reason: `${main.sendReason} · ${main.sendReasonDetails}`,
        dateTime: new Date().toLocaleString('en-GB'),
        amount: amountText(main.remittanceAmount, main.currency),
        fees: amountText(main.fees, main.currency),
        total: amountText(main.collectedAmount, main.currency),
        agent: agentName,
      }
    }
    return {
      kind,
      reference: formatRtc(reference),
      transferCode: receive.remittanceId,
      sender: String(result?.senderName || receiveSummary.senderName || ''),
      receiver: fullName(receive),
      address: [receive.addressGovernorate, receive.city, receive.area, receive.street, receive.buildingName, receive.floorNumber].filter(Boolean).join(' / '),
      mobile: `${receive.mobileCode} ${receive.mobileNumber}`,
      documentType: receive.idType,
      sourceOfFunds: String(result?.sourceOfIncome || receiveSummary.sourceOfFunds || ''),
      reason: String(result?.sendReasonDetails || receiveSummary.reason || ''),
      dateTime: new Date().toLocaleString('en-GB'),
      amount: amountText(Number(result?.amount || receiveSummary.amount), String(result?.currency || receiveSummary.currency)),
      fees: '', total: '', agent: agentName,
    }
  }

  /** Submits a completed remittance and opens its generated receipt. */
  const sendTransaction = async () => {
    const api = window.portalApi?.remittance
    if (!api) {
      setNotice({ kind: 'error', message: 'The demo service did not start. Reload the page.' })
      return
    }
    if (!main.remittanceAmount) {
      setNotice({ kind: 'error', message: 'Calculate the fees before sending the transaction.' })
      onScreenChange('send-main')
      return
    }
    setBusy('send')
    setNotice({ kind: 'info', message: 'Submitting the remittance securely…' })
    try {
      const result = await api.send({ main, sender, receiver: sendReceiver })
      setReceipt(createReceipt('send', result.remittanceNumber))
      setNotice({ kind: 'success', message: `Remittance completed: ${formatRtc(result.remittanceNumber)}` })
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
    }
  }

  /** Validates main remittance details before opening the sender step. */
  const goToSender = () => {
    if (!main.receivingCity) {
      setNotice({ kind: 'error', message: 'Select the receiving city before continuing.' })
      return
    }
    if (!main.remittanceAmount) {
      setNotice({ kind: 'error', message: 'Enter the amount and calculate the fees before continuing.' })
      return
    }
    setNotice(null)
    onScreenChange('send-sender')
  }

  /** Validates required sender identity values before opening the receiver step. */
  const goToReceiver = () => {
    if (!sender.firstName || !sender.lastName || !sender.mobileNumber || !sender.idNumber) {
      setNotice({ kind: 'error', message: 'Complete the sender name, mobile number, and ID number before continuing.' })
      return
    }
    setNotice(null)
    onScreenChange('send-receiver')
  }

  /** Retrieves a remittance and pre-fills the expected receiver information. */
  const lookupRemittance = async () => {
    if (busy || receiveCompleted || payoutInFlight.current) return
    const api = window.portalApi?.remittance
    if (!api) {
      setNotice({ kind: 'error', message: 'The demo service did not start. Reload the page.' })
      return
    }
    if (!receive.remittanceId) {
      setNotice({ kind: 'error', message: 'Enter the transfer code from the customer’s phone.' })
      return
    }
    setCheckedCode('')
    setReceiveSummary(initialReceiveSummary)
    setReceive((current) => ({ ...initialReceive, remittanceId: current.remittanceId }))
    setReceivePreviews({ front: '', back: '' })
    setBusy('lookup')
    setNotice({ kind: 'info', message: 'Retrieving remittance details…' })
    try {
      const result = await api.check({ remittanceId: receive.remittanceId })
      setReceive((current) => ({
        ...current,
        remittanceId: formatRtc(result.remittanceId),
        firstName: result.receiverFirstName,
        middleName: result.receiverMiddleName,
        lastName: result.receiverLastName,
      }))
      setCheckedCode(result.remittanceId)
      setReceiveSummary({
        reference: formatRtc(result.reference),
        senderName: result.senderName,
        sendingCountry: result.sendingCountry,
        amount: String(result.amount),
        currency: result.currency,
        sourceOfFunds: String(result.sourceOfIncome || ''),
        reason: String(result.sendReasonDetails || ''),
      })
      setReceiveCompleted(false)
      setNotice({ kind: 'success', message: 'Code found. Verify the customer’s identity and cash-out amount before payment.' })
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
    }
  }

  /** Confirms receiver identity, completes payout, and creates the receipt. */
  const receiveTransaction = async () => {
    if (busy || receiveCompleted || payoutInFlight.current) return
    const api = window.portalApi?.remittance
    if (!api) {
      setNotice({ kind: 'error', message: 'The demo service did not start. Reload the page.' })
      return
    }
    if (!checkedCode || checkedCode !== receive.remittanceId.replace(/\D/g, '')) {
      setNotice({ kind: 'error', message: 'Look up the current code before confirming cash out.' })
      return
    }
    if (!receive.firstName || !receive.lastName || !receive.mobileNumber || !receive.idNumber) {
      setNotice({ kind: 'error', message: 'Complete the receiver identity, mobile number, and ID number first.' })
      return
    }
    setConfirmPayout(true)
  }

  /** Submits only after the agent confirms the retrieved recipient and amount. */
  const submitPayout = async () => {
    if (busy || receiveCompleted || payoutInFlight.current || !confirmPayout) return
    const api = window.portalApi?.remittance
    if (!api || !checkedCode || checkedCode !== receive.remittanceId.replace(/\D/g, '')) return
    payoutInFlight.current = true
    onPayoutBusyChange(true)
    setConfirmPayout(false)
    setBusy('receive')
    setNotice({ kind: 'info', message: 'Completing cash out. Please wait for the server confirmation…' })
    try {
      const result = await api.receive({ remittanceId: receive.remittanceId, receiver: receive })
      const merged = {
        ...result,
        senderName: result.senderName || receiveSummary.senderName,
        amount: result.amount || Number(receiveSummary.amount),
        currency: result.currency || receiveSummary.currency,
      }
      const completedReceipt = createReceipt(isCashOut ? 'cash-out' : 'receive', result.reference, merged)
      setReceipt(completedReceipt)
      setLastReceipt(completedReceipt)
      setReceiveCompleted(true)
      setNotice({ kind: 'success', message: result.message })
    } catch (error) {
      setCheckedCode('')
      setReceiveSummary(initialReceiveSummary)
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
      payoutInFlight.current = false
      onPayoutBusyChange(false)
    }
  }

  /** Opens the native print dialog for the current receipt. */
  const printReceipt = async () => {
    if (!window.portalApi?.receipt) return
    try {
      await window.portalApi.receipt.print()
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) })
    }
  }

  /** Renders live payout and fee totals beside the send forms. */
  const renderSendSummary = () => (
    <aside className="remit-summary-card pdf-remit-summary">
      <h2>Summary</h2>
      <div className="remit-summary-section"><b>RTC:</b><span>Generated after send</span></div>
      <dl>
        <div><dt>Receiving Method</dt><dd>Cash Pickup</dd></div>
        <div><dt>Receiving Country</dt><dd>Lebanon</dd></div>
        <div><dt>Receiving City</dt><dd>{main.receivingCity || '—'}</dd></div>
      </dl>
      <div className="remit-summary-section"><b>Payout Amount</b></div>
      <dl>
        <div><dt>Country</dt><dd>Lebanon</dd></div>
        <div><dt>Rate</dt><dd>Server calculated</dd></div>
        <div><dt>Send Amount</dt><dd>{amountText(main.remittanceAmount, main.currency)}</dd></div>
        <div><dt>Fees</dt><dd>{amountText(main.fees, main.currency)}</dd></div>
        <div className="is-total"><dt>Total Collected Amount</dt><dd>{amountText(main.collectedAmount, main.currency)}</dd></div>
      </dl>
      <div className="remit-summary-mode">
        <span>{main.feeMode === 'excluded' ? 'Fees added above receiver amount' : 'Fees included in customer total'}</span>
      </div>
    </aside>
  )

  /** Renders the retrieved remittance details beside the receive form. */
  const renderReceiveSummary = () => (
    <aside className="remit-summary-card receive-summary-card pdf-remit-summary">
      <h2>{isCashOut ? 'Cash-out Summary' : 'Summary'}</h2>
      {isCashOut && <p className="cash-out-summary-help">The payout amount comes from the customer’s code.</p>}
      <div className="remit-summary-section"><b>Code: {receive.remittanceId || '—'}</b></div>
      <div className="remit-summary-section"><b>Ref: {receiveSummary.reference || '—'}</b></div>
      <dl>
        <div><dt>Sender Name</dt><dd>{receiveSummary.senderName || '—'}</dd></div>
        <div><dt>Sending Country</dt><dd>{receiveSummary.sendingCountry || '—'}</dd></div>
        <div><dt>Correspondent</dt><dd>Partner network</dd></div>
        <div><dt>Sending Money</dt><dd>{amountText(receiveSummary.amount, receiveSummary.currency)}</dd></div>
        <div><dt>Fees</dt><dd>Included</dd></div>
        <div className="is-total"><dt>Cash to Pay</dt><dd>{amountText(receiveSummary.amount, receiveSummary.currency)}</dd></div>
      </dl>
    </aside>
  )

  /** Renders the first send step for destination, amount, and purpose details. */
  const renderMainStep = () => (
    <div className="pdf-remit-layout">
      <div className="pdf-remit-form pdf-main-form">
        <section className="pdf-form-section pdf-receiving-section">
          <div className="pdf-check-group"><span>Receiving Method</span><label><input type="checkbox" checked readOnly />Cash Pickup</label></div>
          <div className="remit-fields two">
            <Field label="Receiving Country" name="receivingCountry" values={main} setValues={setMain} readOnly />
            <Field label="Receiving City" name="receivingCity" values={main} setValues={setMain} options={lebanonCities} />
          </div>
        </section>

        <section className="pdf-form-section pdf-financial-section">
          <h2>Financial Information</h2>
          <div className="pdf-finance-inputs">
            <label className="remit-field">
              <span>Amount Entry Mode</span>
              <select value={main.feeMode} onChange={(event) => changeMainAmount('feeMode', event.target.value)}>
                <option value="excluded">Receiver amount + fees</option>
                <option value="included">Customer total incl. fees</option>
              </select>
            </label>
            <label className="remit-field">
              <span>{main.feeMode === 'excluded' ? 'Remittance Amount' : 'Collected Amount'}</span>
              <input type="number" min="0" step="0.01" value={main.inputAmount} onChange={(event) => changeMainAmount('inputAmount', event.target.value)} placeholder="0.00" />
            </label>
            <Field label="Select Currency" name="currency" values={main} setValues={setMain} options={['USD', 'LBP']} onChange={(value) => changeMainAmount('currency', value)} />
            <button className="remit-calculate-button" type="button" disabled={busy === 'fees'} onClick={calculateFees}>{busy === 'fees' ? 'Calculating…' : 'Get Fees'}</button>
          </div>
          <div className="remit-money-results">
            <div><span>Remittance Amount</span><strong>{amountText(main.remittanceAmount, main.currency)}</strong></div>
            <div><span>Fees</span><strong>{amountText(main.fees, main.currency)}</strong></div>
            <div className="is-total"><span>Collected Amount</span><strong>{amountText(main.collectedAmount, main.currency)}</strong></div>
          </div>
        </section>

        <section className="pdf-form-section pdf-purpose-section">
          <div className="remit-fields pdf-purpose-fields">
            <Field label="Send Reason" name="sendReason" values={main} setValues={setMain} options={sendReasons} />
            <Field label="Send Reason Details" name="sendReasonDetails" values={main} setValues={setMain} options={sendReasonDetails} />
            <Field label="Source of Income" name="sourceOfFunds" values={main} setValues={setMain} options={sourceOfFunds} />
            <Field label="Notes" name="notes" values={main} setValues={setMain} placeholder="Optional transaction notes" multiline />
          </div>
        </section>
      </div>
      {renderSendSummary()}
    </div>
  )

  /** Renders the sender identity, address, and OCR step. */
  const renderSenderStep = () => (
    <div className="pdf-remit-layout">
      <div className="pdf-sender-form">
        <div className="pdf-sender-top">
          <div className="pdf-sender-left">
            <article className="ewallet-card pdf-sender-personal">
              <CardHeading number="01" title="Sender Information" subtitle="Same identity form used by E-Wallet Deposit" />
              <div className="remit-choice-row">
                <Choice label="Sender Type" name="senderType" values={sender} setValues={setSender} choices={['Individual', 'Company']} />
                <Choice label="Gender" name="gender" values={sender} setValues={setSender} choices={['Male', 'Female']} />
                <Choice label="Marital Status" name="maritalStatus" values={sender} setValues={setSender} choices={['Single', 'Married']} />
              </div>
              <div className="remit-fields three compact pdf-sender-personal-fields">
                <Field label="First Name" name="firstName" values={sender} setValues={setSender} />
                <Field label="Middle Name" name="middleName" values={sender} setValues={setSender} />
                <Field label="Last Name" name="lastName" values={sender} setValues={setSender} />
                <Field label="Nationality" name="nationality" values={sender} setValues={setSender} options={nationalities} />
                <Field label="Mother Name" name="motherName" values={sender} setValues={setSender} />
                <Field label="Place of Birth" name="placeOfBirth" values={sender} setValues={setSender} />
                <Field label="Birth Date" name="birthDate" values={sender} setValues={setSender} type="date" />
                <Field label="Locality / Village" name="locality" values={sender} setValues={setSender} />
                <Field label="Record Number" name="recordNumber" values={sender} setValues={setSender} />
                <Field label="Record Governorate" name="recordGovernorate" values={sender} setValues={setSender} />
                <Field label="District" name="district" values={sender} setValues={setSender} />
              </div>
            </article>

            <article className="ewallet-card pdf-sender-address">
              <CardHeading number="02" title="Full Residential Address" subtitle="Current sender residence" />
              <div className="remit-fields three compact">
                <Field label="Governorate" name="addressGovernorate" values={sender} setValues={setSender} options={lebanonGovernorates} />
                <Field label="City" name="city" values={sender} setValues={setSender} options={lebanonCities} />
                <Field label="Area" name="area" values={sender} setValues={setSender} />
                <Field label="Street" name="street" values={sender} setValues={setSender} />
                <Field label="Building Name" name="buildingName" values={sender} setValues={setSender} />
                <Field label="Floor Number" name="floorNumber" values={sender} setValues={setSender} />
              </div>
            </article>
          </div>

          <article className="ewallet-card pdf-sender-id">
            <CardHeading number="03" title="ID Information" subtitle="Identity and contact details" />
            <div className="remit-fields two compact">
              <Field label="ID Type" name="idType" values={sender} setValues={setSender} options={['National ID', 'Passport', 'Residence Permit']} />
              <Field label="ID Number" name="idNumber" values={sender} setValues={setSender} />
              <Field label="Issue Date" name="issueDate" values={sender} setValues={setSender} type="date" />
              <Field label="Country Code" name="mobileCode" values={sender} setValues={setSender} options={countryCodes} />
              <Field label="Mobile Number" name="mobileNumber" values={sender} setValues={setSender} type="tel" className="span-two" />
            </div>
          </article>
        </div>

        <div className="pdf-sender-scanner">{renderScanner('send')}</div>
      </div>
      {renderSendSummary()}
    </div>
  )

  /** Renders the final receiver details before a remittance is submitted. */
  const renderReceiverStep = () => (
    <div className="pdf-remit-layout">
      <section className="pdf-receiver-form">
        <h2>Receiver Name</h2>
        <div className="pdf-receiver-stack">
          <Choice label="Gender" name="gender" values={sendReceiver} setValues={setSendReceiver} choices={['Male', 'Female']} />
          <div className="pdf-receiver-fields">
            <Field label="First Name" name="firstName" values={sendReceiver} setValues={setSendReceiver} />
            <Field label="Middle Name" name="middleName" values={sendReceiver} setValues={setSendReceiver} />
            <Field label="Last Name" name="lastName" values={sendReceiver} setValues={setSendReceiver} />
            <Field label="Mother Name" name="motherName" values={sendReceiver} setValues={setSendReceiver} />
            <div className="remit-fields two receiver-phone-fields">
              <Field label="Country Code" name="mobileCode" values={sendReceiver} setValues={setSendReceiver} options={countryCodes} />
              <Field label="Mobile Number" name="mobileNumber" values={sendReceiver} setValues={setSendReceiver} type="tel" />
            </div>
          </div>
        </div>
      </section>
      {renderSendSummary()}
    </div>
  )

  /** Renders remittance lookup, receiver verification, and payout controls. */
  const renderReceive = () => (
    <div className="pdf-remit-layout pdf-receive-layout">
      <fieldset className="pdf-receive-form payout-fields" disabled={Boolean(busy) || receiveCompleted}>
        <form className="pdf-receive-lookup" onSubmit={(event) => { event.preventDefault(); void lookupRemittance() }}>
          <span>Code</span>
          <div className="receive-lookup-row">
            <Field label="Transfer Code" name="remittanceId" values={receive} setValues={setReceive} placeholder="Enter the code from the phone" onChange={changeCode} />
            <button type="submit" className="remit-calculate-button" disabled={Boolean(busy) || receiveCompleted}>{busy === 'lookup' ? 'Searching…' : 'Look Up'}</button>
          </div>
        </form>

        <section className="pdf-form-section pdf-receive-person">
          <div className="remit-choice-row receive-choice-row">
            <Choice label="Receiver Type" name="receiverType" values={receive} setValues={setReceive} choices={['Individual']} />
            <Choice label="Gender" name="gender" values={receive} setValues={setReceive} choices={['Male', 'Female']} />
          </div>
          <div className="remit-fields three compact receive-person-fields">
            <Field label="First Name" name="firstName" values={receive} setValues={setReceive} readOnly />
            <Field label="Middle Name" name="middleName" values={receive} setValues={setReceive} readOnly />
            <Field label="Last Name" name="lastName" values={receive} setValues={setReceive} readOnly />
            <Field label="Nationality" name="nationality" values={receive} setValues={setReceive} options={nationalities} />
            <Field label="Place of Birth" name="placeOfBirth" values={receive} setValues={setReceive} />
            <Field label="Birth Date" name="birthDate" values={receive} setValues={setReceive} type="date" />
            <Field label="Country Code" name="mobileCode" values={receive} setValues={setReceive} options={countryCodes} />
            <Field label="Mobile Number" name="mobileNumber" values={receive} setValues={setReceive} type="tel" />
            <Field label="Mother Name" name="motherName" values={receive} setValues={setReceive} />
          </div>
          <h2 className="pdf-inline-heading">Full Residential Address</h2>
          <div className="remit-fields three compact receive-address-fields">
            <Field label="Governorate" name="addressGovernorate" values={receive} setValues={setReceive} options={lebanonGovernorates} />
            <Field label="City" name="city" values={receive} setValues={setReceive} options={lebanonCities} />
            <Field label="Area" name="area" values={receive} setValues={setReceive} />
            <Field label="Street" name="street" values={receive} setValues={setReceive} />
            <Field label="Building Name" name="buildingName" values={receive} setValues={setReceive} />
            <Field label="Floor Number" name="floorNumber" values={receive} setValues={setReceive} />
          </div>
          <h2 className="pdf-inline-heading">ID Information</h2>
          <div className="remit-fields three compact receive-id-fields">
            <Field label="ID Type" name="idType" values={receive} setValues={setReceive} options={['National ID', 'Passport', 'Residence Permit']} />
            <Field label="ID Number" name="idNumber" values={receive} setValues={setReceive} />
            <Field label="Issue Date" name="issueDate" values={receive} setValues={setReceive} type="date" />
          </div>
        </section>

        <div className="pdf-receive-scanner">{renderScanner('receive')}</div>
      </fieldset>
      {renderReceiveSummary()}
    </div>
  )

  return (
    <section className="remittance-workspace" aria-label={title}>
      {!isSend && <header className="cash-out-heading"><h1>{title}</h1><p>{isCashOut ? 'Enter the code generated on the customer’s phone, verify their identity, and confirm the cash payout.' : 'Look up the code and verify the receiver before paying cash.'}</p></header>}
      {notice && <div className={`ewallet-notice is-${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}><span>{notice.message}</span><button type="button" onClick={() => setNotice(null)} aria-label="Close message">×</button></div>}

      {isSend && (
        <nav className="remit-step-tabs" aria-label="Send remittance steps">
          {[
            ['send-main', 'Main Information'],
            ['send-sender', 'Sender'],
            ['send-receiver', 'Receiver'],
          ].map(([target, label]) => (
            <button className={screen === target ? 'is-active' : ''} type="button" onClick={() => onScreenChange(target as RemittanceScreen)} key={target}>{label}</button>
          ))}
        </nav>
      )}

      <div className={`remit-content${isSend ? '' : ' is-receive'}`}>
        {screen === 'send-main' && renderMainStep()}
        {screen === 'send-sender' && renderSenderStep()}
        {screen === 'send-receiver' && renderReceiverStep()}
        {!isSend && renderReceive()}
      </div>

      <footer className={`remit-actions is-${screen}`}>
        <div className="remit-action-left">
          {screen === 'send-main' && <button className="secondary" type="button" onClick={() => onScreenChange('dashboard')}>‹&nbsp; Back</button>}
          {screen === 'send-sender' && <button className="secondary" type="button" onClick={() => onScreenChange('send-main')}>‹&nbsp; Back</button>}
          {screen === 'send-receiver' && <button className="secondary" type="button" onClick={() => onScreenChange('send-sender')}>‹&nbsp; Back</button>}
          {!isSend && <button className="secondary" type="button" disabled={Boolean(busy)} onClick={() => onScreenChange('dashboard')}>‹&nbsp; Back</button>}
        </div>
        <div className="remit-action-center">
          {screen === 'send-main' && <button type="button" onClick={clearSend}>Clear All</button>}
          {screen === 'send-sender' && <button type="button" onClick={() => { setSender(initialSender); setSendPreviews({ front: '', back: '' }); setNotice(null) }}>Clear</button>}
          {!isSend && <button type="button" disabled={Boolean(busy)} onClick={clearReceive}>{receiveCompleted ? 'New Cash Out' : 'Clear'}</button>}
        </div>
        <div className="remit-action-right">
          {screen === 'send-main' && <button type="button" onClick={goToSender}>Next&nbsp; ›</button>}
          {screen === 'send-sender' && <button type="button" onClick={goToReceiver}>Next&nbsp; ›</button>}
          {screen === 'send-receiver' && <button type="button" disabled={busy === 'send'} onClick={sendTransaction}>{busy === 'send' ? 'Sending…' : 'Send Transaction'}</button>}
          {!isSend && (receiveCompleted && lastReceipt
            ? <button type="button" onClick={() => setReceipt(lastReceipt)}>View Receipt</button>
            : <button type="button" disabled={Boolean(busy) || !checkedCode} onClick={receiveTransaction}>{busy === 'receive' ? 'Processing…' : isCashOut ? 'Cash Out' : 'Receive Transaction'}</button>)}
        </div>
      </footer>

      {confirmPayout && createPortal(
        <div className="remit-receipt-backdrop" role="presentation">
          <section className="cash-out-confirmation" role="dialog" aria-modal="true" aria-labelledby="cash-out-confirm-title">
            <h2 id="cash-out-confirm-title">Confirm Cash Out</h2>
            <p>Verify the customer’s identity and the amount before completing this payout.</p>
            <dl>
              <div><dt>Code</dt><dd>{receive.remittanceId}</dd></div>
              <div><dt>Customer</dt><dd>{fullName(receive)}</dd></div>
              <div><dt>Mobile</dt><dd>{receive.mobileNumber}</dd></div>
              <div><dt>{receive.idType}</dt><dd>{receive.idNumber}</dd></div>
              <div className="is-total"><dt>Cash to Pay</dt><dd>{amountText(receiveSummary.amount, receiveSummary.currency)}</dd></div>
            </dl>
            <footer><button type="button" className="secondary" onClick={() => setConfirmPayout(false)}>Cancel</button><button type="button" onClick={submitPayout}>Confirm Cash Out</button></footer>
          </section>
        </div>
      , document.body)}

      {viewer && createPortal(
        <div className="ewallet-image-viewer" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setViewer(null)}>
          <section className="ewallet-image-dialog" role="dialog" aria-modal="true" aria-label={viewer.title}>
            <header className="ewallet-image-dialog-header">
              <div><span>SCANNED DOCUMENT</span><h2>{viewer.title}</h2><p>Original scan quality · zoom in to read document details</p></div>
              <div className="ewallet-image-tools">
                <button type="button" disabled={viewerZoom <= 1} onClick={() => setViewerZoom((zoom) => Math.max(1, zoom - 0.25))}>−</button>
                <output>{Math.round(viewerZoom * 100)}%</output>
                <button type="button" disabled={viewerZoom >= 3} onClick={() => setViewerZoom((zoom) => Math.min(3, zoom + 0.25))}>+</button>
                <button className="fit" type="button" onClick={() => setViewerZoom(1)}>Fit</button>
                <button className="close" type="button" onClick={() => setViewer(null)}>×</button>
              </div>
            </header>
            <div className="ewallet-image-canvas"><img src={viewer.src} alt={`${viewer.title} full preview`} style={viewerZoom > 1 ? { width: `${viewerZoom * 100}%`, maxWidth: 'none', maxHeight: 'none' } : undefined} /></div>
          </section>
        </div>
      , document.body)}

      {receipt && createPortal(
        <div className="remit-receipt-backdrop" role="presentation">
          <section className="remit-receipt-dialog" role="dialog" aria-modal="true" aria-label="Remittance receipt">
            <header><div><span>TRANSACTION COMPLETED</span><h2>{receipt.kind === 'cash-out' ? 'Cash-out Receipt' : 'Remittance Receipt'}</h2><p>Reference {receipt.reference}</p></div><button type="button" onClick={() => setReceipt(null)} aria-label="Close receipt">×</button></header>
            <div className="remit-receipt-print-page">
              <ReceiptCopy receipt={receipt} label="Branch Copy" />
              <ReceiptCopy receipt={receipt} label="Customer Copy" />
            </div>
            <footer>
              <button className="secondary" type="button" onClick={() => setReceipt(null)}>Close</button>
              <button type="button" onClick={printReceipt}>Print Receipt</button>
            </footer>
          </section>
        </div>
      , document.body)}
    </section>
  )
}
