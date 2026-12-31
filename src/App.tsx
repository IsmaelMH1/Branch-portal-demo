/** Keeps who is logged in and which screen is open. */
import { useCallback, useEffect, useState } from 'react'
import LoginPage from './LoginPage'
import Shell, { Office, OfficePage, officeModules, Page } from './Shell'
import HomePage from './HomePage'
import SendPage from './SendPage'
import PayoutPage from './PayoutPage'
import DepositPage from './DepositPage'
import JournalPage, { Filter } from './Journal'
import ServicesPage from './ServicesPage'

type Session = { phone: string; loginTime: Date }

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [page, setPage] = useState<Page>('home')
  // A new visit number starts the screen again with empty fields.
  const [visit, setVisit] = useState(0)
  const [startCode, setStartCode] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [locked, setLocked] = useState(false)
  const [overview, setOverview] = useState<BranchOverview | null>(null)

  const refresh = useCallback(async () => setOverview(await window.portalApi!.branch.overview()), [])

  // The numbers are read again after login, on every screen change and when an operation ends.
  useEffect(() => {
    if (session && !locked) void refresh()
  }, [session, visit, locked, refresh])

  const open = (target: Page, options: { code?: string; filter?: Filter } = {}) => {
    if (locked) return
    setStartCode(options.code ?? '')
    setFilter(options.filter ?? 'all')
    setPage(target)
    setVisit((current) => current + 1)
    document.querySelector('.content')?.scrollTo({ top: 0 })
  }

  if (!session) return <LoginPage onLogin={(phone) => { setPage('home'); setSession({ phone, loginTime: new Date() }) }} />

  const logout = () => {
    void window.portalApi!.auth.logout()
    setSession(null)
  }

  return (
    <Shell
      page={page} phone={session.phone} loginTime={session.loginTime} locked={locked} onOpen={open} onLogout={logout}
      waiting={overview?.journal.filter((entry) => entry.status === 'waiting').length ?? 0}
    >
      {page === 'home' && overview && <HomePage overview={overview} onOpen={open} onPayCode={(code) => open('payout', { code })} onFilter={(value) => open('journal', { filter: value })} />}
      {page === 'send' && <SendPage key={visit} agent={session.phone} onBusyChange={setLocked} />}
      {(page === 'payout' || page === 'cash-out') && <PayoutPage key={visit} kind={page} agent={session.phone} startCode={startCode} onBusyChange={setLocked} />}
      {page === 'deposit' && <DepositPage key={visit} agent={session.phone} onBusyChange={setLocked} />}
      {page === 'journal' && overview && <JournalPage key={visit} journal={overview.journal} startFilter={filter} />}
      {page === 'services' && <ServicesPage key={visit} />}
      {page in officeModules && <OfficePage name={page as Office} />}
    </Shell>
  )
}
