/** The list of branch operations, on the home screen and on its own page. */
import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Search, SearchX, Wallet, WalletMinimal, X } from 'lucide-react'
import { Modal } from './ui'
import { amountText, dateText, maskCode, money, timeText } from './format'

export const kinds = {
  send: { label: 'Sent', icon: ArrowUpRight },
  payout: { label: 'Paid out', icon: ArrowDownLeft },
  deposit: { label: 'Wallet deposit', icon: Wallet },
  'cash-out': { label: 'Wallet cash out', icon: WalletMinimal },
} as const

export const statuses = {
  completed: 'Completed',
  waiting: 'Waiting for pickup',
  refund: 'Refund requested',
  change: 'Change requested',
} as const

export function JournalTable({ entries }: { entries: JournalEntry[] }) {
  const [open, setOpen] = useState<JournalEntry | null>(null)
  return (
    <>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Operation</th><th>Customer</th><th>Status</th><th>Time</th><th className="number">Cash</th></tr></thead>
          <tbody>
            {entries.map((entry) => {
              const { label, icon: Icon } = kinds[entry.kind]
              const cashIn = entry.kind === 'send' || entry.kind === 'deposit'
              return (
                <tr key={entry.id} onClick={() => setOpen(entry)}>
                  <td><button type="button" className="row-open" onClick={(event) => { event.stopPropagation(); setOpen(entry) }} aria-label={`Open ${entry.id}`}><span className={`kind is-${entry.kind}`}><Icon size={15} /></span><span><strong>{label}</strong><small>{entry.id}</small></span></button></td>
                  <td><strong>{entry.customer}</strong><small>{entry.kind === 'send' ? `To ${entry.other}` : entry.kind === 'payout' ? `From ${entry.other}` : entry.other}</small></td>
                  <td><span className={`status is-${entry.status}`}>{statuses[entry.status]}</span></td>
                  <td>{timeText(entry.at)}</td>
                  <td className="number"><strong>{cashIn ? '+' : '−'}{money(cashIn ? entry.amount + entry.fee : entry.amount, entry.currency)}</strong><small>{entry.currency}</small></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {open && (
        <Modal label={`Operation ${open.id}`} onClose={() => setOpen(null)} className="confirm">
          <header className="modal-head">
            <div><h2>{kinds[open.kind].label}</h2><p>{open.id}, {dateText(open.at)} at {timeText(open.at)}</p></div>
            <button className="icon-button" type="button" onClick={() => setOpen(null)} aria-label="Close"><X size={17} /></button>
          </header>
          <div className="confirm-amount"><span>Amount</span><strong>{amountText(open.amount, open.currency)}</strong></div>
          <dl className="details">
            <div><dt>Status</dt><dd><span className={`status is-${open.status}`}>{statuses[open.status]}</span></dd></div>
            <div><dt>Customer</dt><dd>{open.customer}</dd></div>
            <div><dt>{open.kind === 'send' ? 'Receiver' : open.kind === 'payout' ? 'Sender' : 'Account'}</dt><dd>{open.other}</dd></div>
            <div><dt>Fee</dt><dd>{open.fee ? amountText(open.fee, open.currency) : 'None'}</dd></div>
            <div><dt>Reason</dt><dd>{open.note}</dd></div>
            {open.code && <div><dt>Code</dt><dd>{maskCode(open.code)}</dd></div>}
          </dl>
          {open.status === 'waiting' && <p className="modal-note">Only the customer has the full code. It is on the receipt and on the receiver’s phone.</p>}
        </Modal>
      )}
    </>
  )
}

const filters = ['all', 'waiting', 'refund', 'change', 'completed'] as const
export type Filter = (typeof filters)[number]

export default function JournalPage({ journal, startFilter }: { journal: JournalEntry[]; startFilter: Filter }) {
  const [filter, setFilter] = useState<Filter>(startFilter)
  const [text, setText] = useState('')
  const words = text.trim().toLowerCase()
  const shown = journal.filter((entry) => (filter === 'all' || entry.status === filter)
    && (!words || [entry.id, entry.customer, entry.other, kinds[entry.kind].label, entry.code?.slice(-4)].join(' ').toLowerCase().includes(words)))
  return (
    <>
      <div className="page-head">
        <div><h1>Transactions</h1><p>Everything done at this counter today.</p></div>
      </div>
      <section className="card flush">
        <div className="toolbar">
          <div className="filters" role="group" aria-label="Status">
            {filters.map((item) => (
              <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)}>
                {item === 'all' ? 'All' : statuses[item]}<span>{item === 'all' ? journal.length : journal.filter((entry) => entry.status === item).length}</span>
              </button>
            ))}
          </div>
          <label className="search"><Search size={15} /><input type="search" aria-label="Search transactions" placeholder="Name, number or last 4 digits" value={text} onChange={(event) => setText(event.target.value)} /></label>
        </div>
        {shown.length ? <JournalTable entries={shown} /> : (
          <div className="waiting plain"><SearchX size={24} strokeWidth={1.5} /><strong>No transactions here</strong><p>Try another name or status.</p></div>
        )}
      </section>
    </>
  )
}
