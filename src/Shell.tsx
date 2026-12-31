/** The side menu and the top bar around every screen. */
import { ReactNode, useEffect, useState } from 'react'
import {
  Banknote, BarChart3, ChevronDown, House, LayoutGrid, ListOrdered, LogOut, Menu, Percent, Scale, ScrollText, Send, ShieldAlert, Users, Wallet, WalletMinimal, X,
} from 'lucide-react'
import { Logo } from './ui'
import { dateText, timeText } from './format'

export const officeModules = {
  Administration: { icon: Users, parts: ['Users', 'Roles and permissions', 'Branches'] },
  Finance: { icon: Scale, parts: ['Balances', 'Cash movements', 'Settlement'] },
  Pricing: { icon: Percent, parts: ['Exchange rates', 'Fees and commissions'] },
  Reports: { icon: BarChart3, parts: ['Transfer reports', 'Financial reports', 'Activity reports'] },
  Compliance: { icon: ShieldAlert, parts: ['Customer screening', 'Compliance cases', 'Watch lists'] },
  Audit: { icon: ScrollText, parts: ['Transaction audit', 'User activity'] },
} as const
export type Office = keyof typeof officeModules
export type Page = 'home' | 'send' | 'payout' | 'deposit' | 'cash-out' | 'journal' | 'services' | Office

const menu = [
  ['Transfers', [['send', Send, 'Send money'], ['payout', Banknote, 'Pay out']]],
  ['E-wallet', [['deposit', Wallet, 'Deposit'], ['cash-out', WalletMinimal, 'Cash out']]],
  ['Branch', [['journal', ListOrdered, 'Transactions'], ['services', LayoutGrid, 'Services']]],
] as const

export default function Shell({ page, phone, loginTime, waiting, locked, onOpen, onLogout, children }: {
  page: Page
  phone: string
  loginTime: Date
  waiting: number
  locked: boolean
  onOpen: (page: Page) => void
  onLogout: () => void
  children: ReactNode
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [officeOpen, setOfficeOpen] = useState(page in officeModules)
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 10_000)
    return () => window.clearInterval(timer)
  }, [])

  const item = (target: Page, Icon: typeof House, label: string, badge?: number) => (
    <button
      key={target} type="button" className="menu-item" disabled={locked} aria-current={page === target ? 'page' : undefined}
      onClick={() => { setMenuOpen(false); onOpen(target) }}
    >
      <Icon size={17} strokeWidth={1.8} /><span>{label}</span>{badge ? <b>{badge}</b> : null}
    </button>
  )

  return (
    <div className="shell">
      <aside className={`sidebar${menuOpen ? ' is-open' : ''}`}>
        <div className="brand"><Logo /><div><strong>DemoPay</strong><span>Branch Portal</span></div>
          <button className="icon-button menu-close" type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <nav aria-label="Main menu">
          {item('home', House, 'Home')}
          {menu.map(([title, items]) => (
            <div className="menu-group" key={title}>
              <h2>{title}</h2>
              {items.map(([target, Icon, label]) => item(target, Icon, label, target === 'journal' ? waiting : undefined))}
            </div>
          ))}
          <div className="menu-group">
            <button type="button" className="menu-toggle" aria-expanded={officeOpen} onClick={() => setOfficeOpen(!officeOpen)}>Head office<ChevronDown size={15} /></button>
            {officeOpen && (Object.keys(officeModules) as Office[]).map((name) => item(name, officeModules[name].icon, name))}
          </div>
        </nav>
        <div className="agent">
          <span aria-hidden="true">D</span>
          <div><strong>Dana</strong><small>Agent {phone}</small></div>
          <button className="icon-button" type="button" disabled={locked} onClick={onLogout} aria-label="Log out" title="Log out"><LogOut size={17} /></button>
        </div>
      </aside>
      {menuOpen && <div className="menu-shade" onClick={() => setMenuOpen(false)} />}
      <div className="main">
        <header className="topbar">
          <button className="icon-button menu-open" type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={19} /></button>
          <div className="branch"><i /><strong>Downtown Branch</strong><span>Logged in at {timeText(loginTime)}</span></div>
          <time dateTime={now.toISOString()}>{dateText(now)}<b>{timeText(now)}</b></time>
        </header>
        <main className="content"><div className="content-inner">{children}</div></main>
      </div>
    </div>
  )
}

/** Modules that belong to the full system and are not part of the demo. */
export function OfficePage({ name }: { name: Office }) {
  const { icon: Icon, parts } = officeModules[name]
  return (
    <>
      <div className="page-head"><div><h1>{name}</h1><p>Head office module</p></div></div>
      <div className="waiting">
        <Icon size={26} strokeWidth={1.5} />
        <strong>Not part of this demo</strong>
        <p>In the full portal this module has: {parts.join(', ').toLowerCase()}.</p>
      </div>
    </>
  )
}
