/** The first screen after login: start a job, see the drawer and what needs attention. */
import { FormEvent, useState } from 'react'
import { ArrowRight, Clock3, PencilLine, RotateCcw, Search, Send, Wallet, WalletMinimal } from 'lucide-react'
import { formatCode, money, timeText } from './format'
import { Filter, JournalTable } from './Journal'
import type { Page } from './Shell'

export default function HomePage({ overview, onOpen, onPayCode, onFilter }: {
  overview: BranchOverview
  onOpen: (page: Page) => void
  onPayCode: (code: string) => void
  onFilter: (filter: Filter) => void
}) {
  const [code, setCode] = useState('')
  const { journal, drawer } = overview
  const hour = new Date().getHours()
  const waiting = journal.filter((entry) => entry.status === 'waiting')
  const count = (test: (entry: JournalEntry) => boolean) => journal.filter(test).length
  const flow = (currency: 'USD' | 'LBP', cashIn: boolean) => journal
    .filter((entry) => entry.currency === currency && (entry.kind === 'send' || entry.kind === 'deposit') === cashIn)
    .reduce((sum, entry) => sum + entry.amount + (cashIn ? entry.fee : 0), 0)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (code) onPayCode(code)
  }

  return (
    <>
      <div className="page-head">
        <div><h1>Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, Dana</h1><p>What does the customer need?</p></div>
      </div>

      <div className="home-top">
        <section className="counter">
          <form onSubmit={submit}>
            <h2>Pay out with a code</h2>
            <p>Type the code from the customer’s phone.</p>
            <div className="counter-code">
              <input aria-label="Transfer code" inputMode="numeric" autoComplete="off" placeholder="0000 0000 0000" maxLength={19} value={code} onChange={(event) => setCode(formatCode(event.target.value))} />
              <button type="submit" disabled={!code}><Search size={16} />Look up</button>
            </div>
          </form>
          <div className="counter-jobs">
            {([
              ['send', Send, 'Send money', 'Cash pickup in any city'],
              ['deposit', Wallet, 'Deposit to a wallet', 'Load an e-wallet with cash'],
              ['cash-out', WalletMinimal, 'Wallet cash out', 'Turn wallet money into cash'],
            ] as const).map(([page, Icon, title, hint]) => (
              <button key={page} type="button" onClick={() => onOpen(page)}>
                <Icon size={19} strokeWidth={1.8} /><span><strong>{title}</strong><small>{hint}</small></span><ArrowRight size={16} />
              </button>
            ))}
          </div>
        </section>

        <section className="card drawer">
          <header className="card-head"><div><h2>Cash in the drawer</h2><p>Changes with every operation</p></div></header>
          {(['USD', 'LBP'] as const).map((currency) => (
            <div className="drawer-row" key={currency}>
              <span>{currency}</span>
              <strong>{money(drawer[currency], currency)}</strong>
              <small><i className="in" />{money(flow(currency, true), currency)} in<i className="out" />{money(flow(currency, false), currency)} out</small>
            </div>
          ))}
        </section>
      </div>

      <section className="figures" aria-label="Today">
        <button type="button" onClick={() => onFilter('all')}><span>Sent today</span><strong>{count((entry) => entry.kind === 'send')}</strong></button>
        <button type="button" onClick={() => onFilter('all')}><span>Paid out today</span><strong>{count((entry) => entry.kind === 'payout' || entry.kind === 'cash-out')}</strong></button>
        <button type="button" onClick={() => onFilter('refund')}><span><RotateCcw size={14} />Refund requests</span><strong>{count((entry) => entry.status === 'refund')}</strong></button>
        <button type="button" onClick={() => onFilter('change')}><span><PencilLine size={14} />Change requests</span><strong>{count((entry) => entry.status === 'change')}</strong></button>
      </section>

      <div className="home-bottom">
        <section className="card flush">
          <header className="card-head"><div><h2>Latest operations</h2><p>Newest first</p></div><button className="button small secondary" type="button" onClick={() => onFilter('all')}>See all</button></header>
          <JournalTable entries={journal.slice(0, 6)} />
        </section>
        <section className="card">
          <header className="card-head"><div><h2>Waiting for pickup</h2><p>Sent from here, not collected yet</p></div></header>
          <ul className="pickup">
            {waiting.slice(0, 5).map((entry) => (
              <li key={entry.id}>
                <div><strong>{entry.other}</strong><small><Clock3 size={12} />Sent at {timeText(entry.at)}</small></div>
                <b>{money(entry.amount, entry.currency)}<small>{entry.currency}</small></b>
              </li>
            ))}
            {!waiting.length && <li className="empty">Everything was collected.</li>}
          </ul>
        </section>
      </div>
    </>
  )
}
