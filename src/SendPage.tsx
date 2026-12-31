/** Sends money in three steps: amount, sender, receiver. */
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Calculator, Check, LoaderCircle, Plus, ReceiptText, Send } from 'lucide-react'
import { Card, Choice, Field, Notice, NoticeBar, Values } from './ui'
import CustomerFields, { emptyCustomer } from './CustomerFields'
import IdentityScan from './IdentityScan'
import ReceiptDialog, { ReceiptData, Slip } from './Receipt'
import { addressText, amountText, errorMessage, formatCode, fullName } from './format'
import { countryCodes, lebanonCities, sendReasonDetails, sendReasons, sourceOfFunds } from './remittance-data'

const emptyMain: Values = {
  receivingCity: '', receivingCountry: 'Lebanon', currency: 'USD', feeMode: 'excluded', inputAmount: '',
  remittanceAmount: '', fees: '', collectedAmount: '',
  sendReason: 'Salary or Wages', sendReasonDetails: 'Staff Salaries', sourceOfFunds: 'Salary', notes: '',
}
const emptyReceiver: Values = {
  firstName: '', middleName: '', lastName: '', motherName: '',
  mobileCode: 'Lebanon +961', mobileNumber: '', gender: 'Male',
}
const steps = ['Amount', 'Sender', 'Receiver']

export default function SendPage({ agent, onBusyChange }: { agent: string; onBusyChange: (busy: boolean) => void }) {
  const [step, setStep] = useState(0)
  const [main, setMain] = useState(emptyMain)
  const [sender, setSender] = useState(emptyCustomer)
  const [receiver, setReceiver] = useState(emptyReceiver)
  const [scanRound, setScanRound] = useState(0)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusyState] = useState('')
  const [receipt, setReceipt] = useState<ReceiptData | null>(null)
  const [receiptOpen, setReceiptOpen] = useState(false)
  const [sentCode, setSentCode] = useState('')

  const setBusy = (value: string) => {
    setBusyState(value)
    onBusyChange(Boolean(value))
  }

  /** A changed amount makes the old fee wrong, so it is removed. */
  const clearFee = () => setMain((current) => ({ ...current, remittanceAmount: '', fees: '', collectedAmount: '' }))

  const calculate = async () => {
    setBusy('fee')
    setNotice(null)
    try {
      const result = await window.portalApi!.remittance.calculateFees({
        mode: main.feeMode as 'excluded' | 'included', amount: main.inputAmount,
      })
      setMain((current) => ({
        ...current,
        remittanceAmount: result.receiverGets.toFixed(2),
        fees: result.fees.toFixed(2),
        collectedAmount: result.customerPays.toFixed(2),
      }))
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
    }
  }

  /** What is still missing in a step, or nothing when it is ready. */
  const problem = (index: number) => {
    if (index === 0 && !main.receivingCity) return 'Select the city where the money will be picked up.'
    if (index === 0 && !main.remittanceAmount) return 'Enter the amount and calculate the fee before you continue.'
    if (index === 1 && !(sender.firstName && sender.lastName && sender.mobileNumber && sender.idNumber)) {
      return 'Complete the sender’s name, mobile number and ID number before you continue.'
    }
    if (index === 2 && !(receiver.firstName && receiver.lastName)) return 'Enter the receiver’s first and last name.'
    return ''
  }

  /** Opens a step. Going forward is only possible when the steps before it are complete. */
  const open = (target: number) => {
    if (busy || sentCode) return
    for (let index = 0; index < target; index += 1) {
      const message = problem(index)
      if (message) {
        setStep(index)
        setNotice({ kind: 'error', message })
        return
      }
    }
    setNotice(null)
    setStep(target)
    document.querySelector('.content')?.scrollTo({ top: 0 })
  }

  const send = async () => {
    if (busy || sentCode) return
    for (const index of [0, 1, 2]) {
      const message = problem(index)
      if (message) {
        setStep(index)
        setNotice({ kind: 'error', message })
        return
      }
    }
    setBusy('send')
    setNotice(null)
    try {
      const { remittanceNumber } = await window.portalApi!.remittance.send({ main, sender, receiver })
      const code = formatCode(remittanceNumber)
      setSentCode(code)
      const reference = code.replace(/ /g, '-')
      setReceipt({
        name: 'Remittance Receipt',
        title: 'Notice of Money Transfer in Lebanon',
        subtitle: `Ref: ${reference}`,
        reference,
        left: [
          ['Sender', fullName(sender)], ['Address', addressText(sender)],
          ['Mobile No.', `${sender.mobileCode} ${sender.mobileNumber}`], ['Document Type', sender.idType],
          ['Source of Funds', main.sourceOfFunds], ['Reason', `${main.sendReason} · ${main.sendReasonDetails}`],
          ['Receiver', fullName(receiver)], ['Economic Right Holder', fullName(receiver)],
        ],
        right: [['Date & Time', new Date().toLocaleString('en-GB')], ['Reference No.', reference], ['Agent Username', agent]],
        money: [
          ['Amount Send', amountText(main.remittanceAmount, main.currency)],
          ['Charges', amountText(main.fees, main.currency)],
          ['Total Collected Amount', amountText(main.collectedAmount, main.currency)],
        ],
        footer: 'Sample receipt from a demo. This is not a real transaction.',
      })
      setReceiptOpen(true)
      setNotice({ kind: 'success', message: `Transfer sent. The customer’s code is ${code}.` })
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
    }
  }

  const reset = () => {
    setMain(emptyMain)
    setSender(emptyCustomer)
    setReceiver(emptyReceiver)
    setScanRound((round) => round + 1)
    setSentCode('')
    setReceipt(null)
    setNotice(null)
    setStep(0)
  }

  const mainBind = { values: main, setValues: setMain }
  const receiverBind = { values: receiver, setValues: setReceiver }

  return (
    <>
      <div className="page-head">
        <div><h1>Send money</h1><p>Cash pickup inside Lebanon</p></div>
        <ol className="steps">
          {steps.map((label, index) => (
            <li key={label} className={sentCode || index < step ? 'is-done' : index === step ? 'is-now' : ''}>
              <button type="button" disabled={Boolean(busy) || Boolean(sentCode)} aria-current={index === step ? 'step' : undefined} onClick={() => open(index)}>
                <span>{sentCode || index < step ? <Check size={13} strokeWidth={3} /> : index + 1}</span>{label}
              </button>
            </li>
          ))}
        </ol>
      </div>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} />

      <div className="work">
        <fieldset className="work-form" disabled={Boolean(busy) || Boolean(sentCode)}>
          {step === 0 && <>
            <Card title="How much" hint="The fee is calculated before anything is sent.">
              <div className="choices">
                <Choice label="Currency" name="currency" {...mainBind} choices={['USD', 'LBP']} onChange={clearFee} />
                <Choice
                  label="The amount is" name="feeMode" {...mainBind} choices={['excluded', 'included']} onChange={clearFee}
                  labels={{ excluded: 'What the receiver gets', included: 'What the customer pays' }}
                />
              </div>
              <form className="amount" onSubmit={(event) => { event.preventDefault(); void calculate() }}>
                <label>
                  <span className="sr-only">Amount</span>
                  <b>{main.currency}</b>
                  <input
                    type="number" min="0" step="0.01" placeholder="0.00" inputMode="decimal" value={main.inputAmount}
                    onChange={(event) => { const { value } = event.target; clearFee(); setMain((current) => ({ ...current, inputAmount: value })) }}
                  />
                </label>
                <button className="button" type="submit">
                  {busy === 'fee' ? <LoaderCircle className="spin" size={16} /> : <Calculator size={16} />}Calculate fee
                </button>
              </form>
              <dl className="sum" aria-live="polite">
                <div><dt>Receiver gets</dt><dd>{amountText(main.remittanceAmount, main.currency)}</dd></div>
                <div><dt>Fee</dt><dd>{amountText(main.fees, main.currency)}</dd></div>
                <div><dt>Customer pays</dt><dd>{amountText(main.collectedAmount, main.currency)}</dd></div>
              </dl>
            </Card>
            <Card title="Where and why" hint="Needed for the compliance file.">
              <div className="fields">
                <Field label="Country" name="receivingCountry" {...mainBind} readOnly />
                <Field label="Pickup city" name="receivingCity" {...mainBind} options={lebanonCities} required />
                <Field label="Source of money" name="sourceOfFunds" {...mainBind} options={sourceOfFunds} />
                <Field label="Reason" name="sendReason" {...mainBind} options={sendReasons} />
                <Field label="Reason details" name="sendReasonDetails" {...mainBind} options={sendReasonDetails} />
                <Field label="Notes" name="notes" {...mainBind} placeholder="Optional" />
              </div>
            </Card>
          </>}
          {/* Kept on the page while hidden, so the scanned pictures stay when the agent goes back. */}
          <div className="stack" hidden={step !== 1}>
            <IdentityScan
              key={scanRound} who="sender" purpose="send_remittance" values={sender} setValues={setSender}
              disabled={Boolean(busy)} onBusyChange={(value) => setBusy(value ? 'scan' : '')} onNotice={setNotice}
            />
            <CustomerFields who="Sender" values={sender} setValues={setSender} />
          </div>
          {step === 2 && (
            <Card title="Who receives the money" hint="The name must match the receiver’s identity document.">
              <div className="choices"><Choice label="Gender" name="gender" {...receiverBind} choices={['Male', 'Female']} /></div>
              <div className="fields">
                <Field label="First name" name="firstName" {...receiverBind} required />
                <Field label="Middle name" name="middleName" {...receiverBind} />
                <Field label="Last name" name="lastName" {...receiverBind} required />
                <Field label="Mother’s name" name="motherName" {...receiverBind} />
                <Field label="Country code" name="mobileCode" {...receiverBind} options={countryCodes} />
                <Field label="Mobile number" name="mobileNumber" {...receiverBind} type="tel" />
              </div>
            </Card>
          )}
        </fieldset>

        <Slip
          title="Transfer slip"
          codeLabel="Transfer code"
          code={sentCode || 'Given after sending'}
          groups={[
            [['From', fullName(sender)], ['To', fullName(receiver)], ['Pick up in', main.receivingCity]],
            [['Receiver gets', amountText(main.remittanceAmount, main.currency)], ['Fee', amountText(main.fees, main.currency)]],
          ]}
          totalLabel="Customer pays"
          total={amountText(main.collectedAmount, main.currency)}
          note={main.feeMode === 'excluded' ? 'The fee is added to the amount.' : 'The fee is taken from the amount.'}
        />
      </div>

      <footer className="action-bar">
        {sentCode ? <>
          <button className="button secondary" type="button" onClick={() => setReceiptOpen(true)}><ReceiptText size={16} />View receipt</button>
          <button className="button" type="button" onClick={reset}><Plus size={16} />New transfer</button>
        </> : <>
          <button className="button quiet" type="button" disabled={Boolean(busy)} onClick={reset}>Clear all</button>
          {step > 0 && <button className="button secondary" type="button" disabled={Boolean(busy)} onClick={() => open(step - 1)}><ArrowLeft size={16} />Back</button>}
          {step < 2
            ? <button className="button" type="button" disabled={Boolean(busy)} onClick={() => open(step + 1)}>Continue<ArrowRight size={16} /></button>
            : <button className="button" type="button" disabled={Boolean(busy)} onClick={send}>
                {busy === 'send' ? <LoaderCircle className="spin" size={16} /> : <Send size={16} />}{busy === 'send' ? 'Sending' : `Send ${amountText(main.remittanceAmount, main.currency)}`}
              </button>}
        </>}
      </footer>
      {receiptOpen && receipt && <ReceiptDialog receipt={receipt} onClose={() => setReceiptOpen(false)} />}
    </>
  )
}
