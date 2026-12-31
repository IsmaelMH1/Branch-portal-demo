/** Pays cash for a code: a transfer, or money taken out of a wallet. */
import { useEffect, useRef, useState } from 'react'
import { Banknote, LoaderCircle, Plus, ReceiptText, Search, ShieldCheck, X } from 'lucide-react'
import { Card, Modal, Notice, NoticeBar, Values } from './ui'
import CustomerFields, { emptyCustomer } from './CustomerFields'
import IdentityScan from './IdentityScan'
import ReceiptDialog, { ReceiptData, Slip } from './Receipt'
import { addressText, amountText, errorMessage, formatCode, fullName } from './format'

const emptySummary: Values = { sender: '', country: '', amount: '', currency: '', source: '', reason: '' }

export default function PayoutPage({ kind, agent, startCode, onBusyChange }: {
  kind: 'payout' | 'cash-out'
  agent: string
  startCode: string
  onBusyChange: (busy: boolean) => void
}) {
  const wallet = kind === 'cash-out'
  const [code, setCode] = useState(formatCode(startCode))
  const [checkedCode, setCheckedCode] = useState('')
  const [summary, setSummary] = useState(emptySummary)
  const [customer, setCustomer] = useState(emptyCustomer)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusyState] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [receipt, setReceipt] = useState<ReceiptData | null>(null)
  const [receiptOpen, setReceiptOpen] = useState(false)
  // Two fast clicks must never pay the same code twice.
  const paying = useRef(false)

  const setBusy = (value: string) => {
    setBusyState(value)
    onBusyChange(Boolean(value))
  }

  const forget = () => {
    setCheckedCode('')
    setSummary(emptySummary)
    setCustomer(emptyCustomer)
    setReceipt(null)
    setConfirming(false)
    setNotice(null)
  }

  const lookUp = async (value: string) => {
    if (busy || paying.current) return
    forget()
    if (!value.trim()) {
      setNotice({ kind: 'error', message: 'Enter the code from the customer’s phone.' })
      return
    }
    setBusy('look')
    try {
      const found = await window.portalApi!.remittance.check({ remittanceId: value })
      setCheckedCode(found.remittanceId)
      setCustomer({
        ...emptyCustomer, firstName: found.receiverFirstName, middleName: found.receiverMiddleName, lastName: found.receiverLastName,
      })
      setSummary({
        sender: found.senderName, country: found.sendingCountry, amount: String(found.amount), currency: found.currency,
        source: String(found.sourceOfIncome || ''), reason: String(found.sendReasonDetails || ''),
      })
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
    }
  }

  // A code typed on the home screen is looked up straight away.
  const started = useRef(false)
  useEffect(() => {
    if (started.current || !startCode) return
    started.current = true
    void lookUp(startCode)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const askToConfirm = () => {
    if (!checkedCode || checkedCode !== code.replace(/\D/g, '')) {
      setNotice({ kind: 'error', message: 'Look up the code before you pay.' })
      return
    }
    if (!(customer.firstName && customer.lastName && customer.mobileNumber && customer.idNumber)) {
      setNotice({ kind: 'error', message: 'Enter the customer’s mobile number and ID number before you pay.' })
      return
    }
    setNotice(null)
    setConfirming(true)
  }

  const pay = async () => {
    if (busy || paying.current || receipt) return
    paying.current = true
    setConfirming(false)
    setBusy('pay')
    try {
      const result = await window.portalApi!.remittance.receive({ kind, remittanceId: checkedCode, receiver: customer })
      const reference = formatCode(result.reference).replace(/ /g, '-')
      setReceipt({
        name: wallet ? 'Cash-out Receipt' : 'Remittance Receipt',
        title: wallet ? 'E-Wallet Cash Out Receipt' : 'Notice of Money Receive in Lebanon',
        subtitle: `Ref: ${reference}`,
        reference,
        left: [
          ['Code', code.replace(/ /g, '-')], ['Sender', result.senderName || summary.sender], ['Address', addressText(customer)],
          ['Mobile No.', `${customer.mobileCode} ${customer.mobileNumber}`], ['Document Type', customer.idType],
          ['Source of Funds', summary.source], ['Reason', summary.reason],
          ['Receiver', fullName(customer)], ['Economic Right Holder', fullName(customer)],
        ],
        right: [['Date & Time', new Date().toLocaleString('en-GB')], ['Reference No.', reference], ['Agent Username', agent]],
        money: [['Cash Paid Out', amountText(result.amount || summary.amount, result.currency || summary.currency)]],
        footer: 'Sample receipt from a demo. This is not a real transaction.',
      })
      setReceiptOpen(true)
      setNotice({ kind: 'success', message: `Paid ${amountText(result.amount, result.currency)} to ${fullName(customer)}.` })
    } catch (error) {
      setCheckedCode('')
      setSummary(emptySummary)
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
      paying.current = false
    }
  }

  const reset = () => { forget(); setCode('') }
  const cash = amountText(summary.amount, summary.currency)

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{wallet ? 'Wallet cash out' : 'Pay out a transfer'}</h1>
          <p>{wallet ? 'The customer makes a code in the wallet app and takes the cash here.' : 'Look up the code, check the identity, then pay the cash.'}</p>
        </div>
      </div>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} />

      <div className="work">
        <fieldset className="work-form" disabled={Boolean(busy) || Boolean(receipt)}>
          <Card title="Code from the customer’s phone" hint="To try the demo, use 5000 1234 5678.">
            <form className="code-form" onSubmit={(event) => { event.preventDefault(); void lookUp(code) }}>
              <input
                aria-label="Transfer code" inputMode="numeric" autoComplete="off" placeholder="0000 0000 0000" maxLength={19} value={code} autoFocus
                onChange={(event) => { setCode(formatCode(event.target.value)); forget() }}
              />
              <button className="button" type="submit">{busy === 'look' ? <LoaderCircle className="spin" size={16} /> : <Search size={16} />}Look up</button>
            </form>
          </Card>
          {checkedCode ? (
            <div className="stack appear">
              <IdentityScan
                key={checkedCode} who="customer" purpose="receive_remittance" values={customer} setValues={setCustomer} keepName
                disabled={Boolean(busy)} onBusyChange={(value) => setBusy(value ? 'scan' : '')} onNotice={setNotice}
              />
              <CustomerFields who="Customer" values={customer} setValues={setCustomer} payout />
            </div>
          ) : (
            <div className="waiting">
              <ShieldCheck size={26} strokeWidth={1.5} />
              <strong>The transfer opens after the code is found</strong>
              <p>You will see the amount and the receiver’s name, then check the identity document.</p>
            </div>
          )}
        </fieldset>

        <Slip
          title={wallet ? 'Cash out slip' : 'Pickup slip'}
          codeLabel="Transfer code"
          code={code || 'Not entered yet'}
          groups={[
            [['Pay to', checkedCode ? fullName(customer) : ''], ['Sent by', summary.sender], ['Sent from', summary.country]],
            [['Reason', summary.reason], ['Source of money', summary.source], ['Fee', checkedCode ? 'Already paid' : '']],
          ]}
          totalLabel="Cash to pay"
          total={cash}
          note="The amount comes from the code, so it cannot be typed."
        />
      </div>

      <footer className="action-bar">
        {receipt ? <>
          <button className="button secondary" type="button" onClick={() => setReceiptOpen(true)}><ReceiptText size={16} />View receipt</button>
          <button className="button" type="button" onClick={reset}><Plus size={16} />{wallet ? 'New cash out' : 'New payout'}</button>
        </> : <>
          <button className="button quiet" type="button" disabled={Boolean(busy)} onClick={reset}>Clear</button>
          <button className="button" type="button" disabled={Boolean(busy) || !checkedCode} onClick={askToConfirm}>
            {busy === 'pay' ? <LoaderCircle className="spin" size={16} /> : <Banknote size={16} />}{busy === 'pay' ? 'Paying' : checkedCode ? `Pay ${cash}` : 'Pay cash'}
          </button>
        </>}
      </footer>

      {confirming && (
        <Modal label="Confirm the payment" onClose={() => setConfirming(false)} className="confirm">
          <header className="modal-head">
            <div><h2>Pay this customer?</h2><p>A paid code cannot be used again.</p></div>
            <button className="icon-button" type="button" onClick={() => setConfirming(false)} aria-label="Close"><X size={17} /></button>
          </header>
          <div className="confirm-amount"><span>Cash to pay</span><strong>{cash}</strong></div>
          <dl className="details">
            <div><dt>Customer</dt><dd>{fullName(customer)}</dd></div>
            <div><dt>{customer.idType}</dt><dd>{customer.idNumber}</dd></div>
            <div><dt>Mobile</dt><dd>{customer.mobileCode} {customer.mobileNumber}</dd></div>
            <div><dt>Code</dt><dd>{code}</dd></div>
          </dl>
          <footer className="modal-foot">
            <button className="button secondary" type="button" onClick={() => setConfirming(false)}>Cancel</button>
            <button className="button" type="button" onClick={pay}>Yes, pay the cash</button>
          </footer>
        </Modal>
      )}
      {receiptOpen && receipt && <ReceiptDialog receipt={receipt} onClose={() => setReceiptOpen(false)} />}
    </>
  )
}
