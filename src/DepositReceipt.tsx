import { useState } from 'react'
import { createPortal } from 'react-dom'

/** Snapshot of the accepted deposit, preserved after the form is cleared. */
export type DepositReceiptData = {
  values: Record<string, string>
  depositorType: string
  amount: number
  currency: 'USD' | 'LBP'
  transactionId: string
  completedAt: string
  agent: string
  branch: string
}

function ReceiptCopy({ receipt, label }: { receipt: DepositReceiptData; label: string }) {
  const { values } = receipt
  const rows = [
    ['Depositor', [values.firstName, values.middleName, values.lastName].filter(Boolean).join(' ')],
    ['Depositor Type', receipt.depositorType],
    ['Wallet Mobile', `${values.mobileCode} ${values.mobileNumber}`.trim()],
    ['Nationality', values.nationality],
    ['Document Type', values.idType],
    ['ID Number', values.idNumber],
    ['Address', [values.addressGovernorate, values.city, values.area, values.street, values.buildingName, values.floorNumber].filter(Boolean).join(' / ')],
  ]
  const timestamp = new Date(receipt.completedAt).toLocaleString('en-GB', { timeZone: 'Asia/Beirut' })
  return (
    <section className="remit-receipt-copy">
      <div className="remit-receipt-copy-label">{label}</div>
      <header>
        <strong>E-Wallet Deposit Receipt</strong>
        <b>DemoPay</b>
      </header>
      <div className="remit-receipt-columns">
        <dl>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value || '—'}</dd></div>)}</dl>
        <dl>
          <div><dt>Transaction ID</dt><dd>{receipt.transactionId || 'Not provided by server'}</dd></div>
          <div><dt>Date &amp; Time (Beirut)</dt><dd>{timestamp}</dd></div>
          <div><dt>Branch</dt><dd>{receipt.branch}</dd></div>
          <div><dt>Agent Username</dt><dd>{receipt.agent || '—'}</dd></div>
          <div><dt>Transaction Type</dt><dd>E-Wallet Deposit / Cash In</dd></div>
          <div><dt>Status</dt><dd>Successful</dd></div>
          <div className="is-money"><dt>Amount Deposited</dt><dd>{receipt.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {receipt.currency}</dd></div>
        </dl>
      </div>
      <div className="remit-receipt-signature">Customer Signature:</div>
      <footer>Keep this receipt as confirmation of the successful E-Wallet deposit through <strong>DemoPay</strong></footer>
    </section>
  )
}

/** Shows the deposit receipt in an A4 layout, ready to print. */
export default function DepositReceipt({ receipt, onClose }: { receipt: DepositReceiptData; onClose: () => void }) {
  const [notice, setNotice] = useState<{ kind: 'error' | 'success'; message: string } | null>(null)

  const print = async () => {
    try {
      await window.portalApi?.receipt.print()
    } catch (error) {
      setNotice({ kind: 'error', message: error instanceof Error ? error.message : String(error) })
    }
  }

  return createPortal(
    <div className="remit-receipt-backdrop" role="presentation">
      <section className="remit-receipt-dialog deposit-receipt-dialog" role="dialog" aria-modal="true" aria-label="E-Wallet deposit receipt">
        <header>
          <div><span>DEPOSIT COMPLETED</span><h2>E-Wallet Deposit Receipt</h2><p>Transaction ID: {receipt.transactionId || 'Not provided by server'}</p></div>
          <button type="button" onClick={onClose} aria-label="Close receipt" autoFocus>×</button>
        </header>
        {notice && <div className={`deposit-receipt-notice is-${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>{notice.message}</div>}
        <div className="remit-receipt-print-page">
          <ReceiptCopy receipt={receipt} label="Branch Copy" />
          <ReceiptCopy receipt={receipt} label="Customer Copy" />
        </div>
        <footer>
          <button className="secondary" type="button" onClick={onClose}>Close</button>
          <button type="button" onClick={() => void print()}>Print or save as PDF</button>
        </footer>
      </section>
    </div>,
    document.body,
  )
}
