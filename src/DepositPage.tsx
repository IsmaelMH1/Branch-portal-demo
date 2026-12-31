/** Loads a customer's e-wallet with cash. */
import { useRef, useState } from 'react'
import { LoaderCircle, ReceiptText, Wallet } from 'lucide-react'
import { Card, Choice, Notice, NoticeBar } from './ui'
import CustomerFields, { emptyCustomer } from './CustomerFields'
import IdentityScan from './IdentityScan'
import ReceiptDialog, { ReceiptData, Slip } from './Receipt'
import { addressText, amountText, errorMessage, fullName } from './format'

const emptyDeposit = { ...emptyCustomer, amount: '', currency: 'USD' }

export default function DepositPage({ agent, onBusyChange }: { agent: string; onBusyChange: (busy: boolean) => void }) {
  const [values, setValues] = useState<Record<string, string>>(emptyDeposit)
  const [round, setRound] = useState(0)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusyState] = useState('')
  const [receipt, setReceipt] = useState<ReceiptData | null>(null)
  const [receiptOpen, setReceiptOpen] = useState(false)
  const inFlight = useRef(false)
  // The same deposit keeps the same ID when it is tried again, so it is never counted twice.
  const pending = useRef<{ snapshot: string; transferId: string } | null>(null)

  const setBusy = (value: string) => {
    setBusyState(value)
    onBusyChange(Boolean(value))
  }

  const deposit = async () => {
    if (inFlight.current || busy) return
    const snapshot = JSON.stringify({ agent, values })
    if (pending.current?.snapshot !== snapshot) pending.current = { snapshot, transferId: crypto.randomUUID() }
    inFlight.current = true
    setBusy('deposit')
    setNotice(null)
    try {
      const result = await window.portalApi!.wallet.deposit({
        transferId: pending.current.transferId,
        values,
        choices: { depositorType: values.customerType, gender: values.gender, maritalStatus: values.maritalStatus, currency: values.currency },
      })
      pending.current = null
      const amount = amountText(result.amount, result.currency)
      setReceipt({
        name: 'E-Wallet Deposit Receipt',
        title: 'E-Wallet Deposit Receipt',
        subtitle: 'DemoPay',
        reference: result.transactionId,
        left: [
          ['Depositor', fullName(values)], ['Depositor Type', values.customerType],
          ['Wallet Mobile', `${values.mobileCode} ${values.mobileNumber}`], ['Nationality', values.nationality],
          ['Document Type', values.idType], ['ID Number', values.idNumber], ['Address', addressText(values)],
        ],
        right: [
          ['Transaction ID', result.transactionId],
          ['Date & Time (Beirut)', new Date(result.completedAt).toLocaleString('en-GB', { timeZone: 'Asia/Beirut' })],
          ['Branch', 'Downtown Branch'], ['Agent Username', agent],
          ['Transaction Type', 'E-Wallet Deposit / Cash In'], ['Status', 'Successful'],
        ],
        money: [['Amount Deposited', amount]],
        footer: 'Sample receipt from a demo. This is not a real transaction.',
      })
      setReceiptOpen(true)
      setNotice({ kind: 'success', message: `${amount} added to the wallet of ${fullName(values)}.` })
      setValues(emptyDeposit)
      setRound((current) => current + 1)
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy('')
      inFlight.current = false
    }
  }

  return (
    <>
      <div className="page-head">
        <div><h1>Deposit to a wallet</h1><p>Take cash from the customer and load the e-wallet.</p></div>
      </div>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} />
      <div className="work">
        <fieldset className="work-form" disabled={Boolean(busy)}>
          <Card title="How much" hint="The customer pays no fee for a deposit.">
            <div className="amount-row">
              <Choice label="Currency" name="currency" values={values} setValues={setValues} choices={['USD', 'LBP']} />
              <div className="amount">
                <label>
                  <span className="sr-only">Amount</span>
                  <b>{values.currency}</b>
                  <input
                    type="number" min="0" step="0.01" placeholder="0.00" inputMode="decimal" value={values.amount}
                    onChange={(event) => { const { value } = event.target; setValues((current) => ({ ...current, amount: value })) }}
                  />
                </label>
              </div>
            </div>
          </Card>
          <IdentityScan
            key={round} who="customer" purpose="wallet_deposit" values={values} setValues={setValues}
            disabled={Boolean(busy)} onBusyChange={(value) => setBusy(value ? 'scan' : '')} onNotice={setNotice}
          />
          <CustomerFields who="Customer" values={values} setValues={setValues} />
        </fieldset>
        <Slip
          title="Deposit slip"
          codeLabel="Wallet number"
          code={values.mobileNumber ? `${values.mobileCode.split(' ').pop()} ${values.mobileNumber}` : 'Not entered yet'}
          groups={[
            [['Customer', fullName(values)], ['Type', values.customerType], ['Document', values.idNumber]],
            [['Deposit', amountText(values.amount, values.currency)], ['Fee', 'None']],
          ]}
          totalLabel="Cash to take"
          total={amountText(values.amount, values.currency)}
          note="Count the cash before you confirm."
        />
      </div>
      <footer className="action-bar">
        <button className="button quiet" type="button" disabled={Boolean(busy)} onClick={() => { setValues(emptyDeposit); setRound(round + 1); setNotice(null) }}>Clear</button>
        {receipt && <button className="button secondary" type="button" disabled={Boolean(busy)} onClick={() => setReceiptOpen(true)}><ReceiptText size={16} />Last receipt</button>}
        <button className="button" type="button" disabled={Boolean(busy)} onClick={deposit}>
          {busy === 'deposit' ? <LoaderCircle className="spin" size={16} /> : <Wallet size={16} />}
          {busy === 'deposit' ? 'Depositing' : Number(values.amount) > 0 ? `Deposit ${amountText(values.amount, values.currency)}` : 'Deposit'}
        </button>
      </footer>
      {receiptOpen && receipt && <ReceiptDialog receipt={receipt} onClose={() => setReceiptOpen(false)} />}
    </>
  )
}
