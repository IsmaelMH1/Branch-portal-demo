/** The paper side of the portal: a slip that fills in while the agent works, and the printed receipt. */
import { useState } from 'react'
import { X } from 'lucide-react'
import { Logo, Modal, NoticeBar, Notice } from './ui'
import { errorMessage } from './format'

export type Row = [label: string, value: string]

export type ReceiptData = {
  /** The dialog heading, for example "Remittance Receipt". */
  name: string
  /** The heading printed on the paper. */
  title: string
  subtitle: string
  reference: string
  left: Row[]
  right: Row[]
  money: Row[]
  footer: string
}

/** The live slip beside a form. Empty values stay as a dotted line, like a blank receipt. */
export function Slip({ title, code, codeLabel, groups, totalLabel, total, note }: {
  title: string
  code: string
  codeLabel: string
  groups: Row[][]
  totalLabel: string
  total: string
  note?: string
}) {
  return (
    <aside className="slip" aria-label={title}>
      <div className="slip-paper">
        <header><Logo size={26} /><div><strong>{title}</strong><span>Downtown Branch</span></div></header>
        <div className="slip-code"><span>{codeLabel}</span><b>{code}</b></div>
        {groups.map((rows, index) => (
          <dl key={index}>
            {rows.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd className={value && value !== '—' ? '' : 'is-blank'}>{value && value !== '—' ? value : <span className="sr-only">Not filled yet</span>}</dd></div>
            ))}
          </dl>
        ))}
        <div className="slip-total"><span>{totalLabel}</span><strong>{total === '—' ? '0.00' : total}</strong></div>
        {note && <p>{note}</p>}
      </div>
    </aside>
  )
}

function Copy({ receipt, label }: { receipt: ReceiptData; label: string }) {
  const list = (rows: Row[], className?: string) => rows.map(([name, value]) => (
    <div key={name} className={className}><dt>{name}</dt><dd>{value || '—'}</dd></div>
  ))
  return (
    <section className="receipt-copy">
      <div className="receipt-copy-label">{label}</div>
      <header><strong>{receipt.title}</strong><b>{receipt.subtitle}</b></header>
      <div className="receipt-columns">
        <dl>{list(receipt.left)}</dl>
        <dl>{list(receipt.right)}{list(receipt.money, 'is-money')}</dl>
      </div>
      <div className="receipt-signature">Customer Signature:</div>
      <footer>{receipt.footer}</footer>
    </section>
  )
}

/** A branch copy and a customer copy on one A4 page. */
export default function ReceiptDialog({ receipt, onClose }: { receipt: ReceiptData; onClose: () => void }) {
  const [notice, setNotice] = useState<Notice | null>(null)
  const print = async () => {
    try {
      await window.portalApi?.receipt.print()
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) })
    }
  }
  return (
    <Modal label={receipt.name} onClose={onClose} className="receipt">
      <header className="receipt-head">
        <div><span>TRANSACTION COMPLETED</span><h2>{receipt.name}</h2><p>Reference {receipt.reference}</p></div>
        <button type="button" onClick={onClose} aria-label="Close receipt"><X size={18} /></button>
      </header>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} />
      <div className="receipt-pages">
        <Copy receipt={receipt} label="Branch Copy" />
        <Copy receipt={receipt} label="Customer Copy" />
      </div>
      <footer className="receipt-foot">
        <button className="secondary" type="button" onClick={onClose}>Close</button>
        <button type="button" onClick={print}>Print Receipt</button>
      </footer>
    </Modal>
  )
}
