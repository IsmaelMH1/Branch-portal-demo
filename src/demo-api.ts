/**
 * Stands in for the server. Everything stays in this browser tab: nothing is
 * sent anywhere, and all names, numbers, fees and balances are invented.
 */
type PortalApi = NonNullable<Window['portalApi']>

const wait = (ms = 500) => new Promise((resolve) => setTimeout(resolve, ms))
const digits = (value = '') => value.replace(/\D/g, '')
const required = (values: Record<string, string>, fields: [string, string][]) => {
  for (const [key, label] of fields) {
    if (!values[key]?.trim()) throw new Error(`${label} is required.`)
  }
}

type Transfer = {
  sender: string
  receiver: [string, string, string]
  amount: number
  currency: 'USD' | 'LBP'
  source: string
  reason: string
  paid: boolean
}

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

// The branch journal, newest first. Everything done in the demo is added here.
let journal: JournalEntry[] = [
  { id: 'T-1048', kind: 'send', customer: 'Adam Sami Rahal', other: 'Lina Omar Karam', amount: 150, fee: 3, currency: 'USD', at: minutesAgo(9), status: 'waiting', code: '500012345678', note: 'Living Expenses' },
  { id: 'T-1047', kind: 'deposit', customer: 'Bilal Makarem', other: 'Own wallet', amount: 320, fee: 0, currency: 'USD', at: minutesAgo(26), status: 'completed', note: 'Wallet cash in' },
  { id: 'T-1046', kind: 'payout', customer: 'Rana Sleiman', other: 'Karim Haddad', amount: 480, fee: 0, currency: 'USD', at: minutesAgo(41), status: 'completed', code: '500077120934', note: 'Family Maintenance' },
  { id: 'T-1045', kind: 'send', customer: 'Maya Fares', other: 'Samir Fares', amount: 9000000, fee: 180000, currency: 'LBP', at: minutesAgo(58), status: 'waiting', code: '500044190276', note: 'Tuition Fees' },
  { id: 'T-1044', kind: 'cash-out', customer: 'Omar Nassar', other: 'Own wallet', amount: 75, fee: 0, currency: 'USD', at: minutesAgo(83), status: 'completed', code: '500031845520', note: 'Wallet cash out' },
  { id: 'T-1043', kind: 'send', customer: 'Dina Khalil', other: 'Tarek Khalil', amount: 600, fee: 12, currency: 'USD', at: minutesAgo(104), status: 'refund', code: '500090317461', note: 'Rent' },
  { id: 'T-1042', kind: 'send', customer: 'Hadi Mansour', other: 'Nour Mansur', amount: 210, fee: 4.2, currency: 'USD', at: minutesAgo(127), status: 'change', code: '500062748813', note: 'Medical Expenses' },
  { id: 'T-1041', kind: 'payout', customer: 'Salma Aoun', other: 'Fadi Aoun', amount: 5400000, fee: 0, currency: 'LBP', at: minutesAgo(149), status: 'completed', code: '500018826304', note: 'Living Expenses' },
  { id: 'T-1040', kind: 'send', customer: 'Joud Saad', other: 'Mira Saad', amount: 95, fee: 2, currency: 'USD', at: minutesAgo(171), status: 'completed', code: '500053371290', note: 'Personal Savings' },
  { id: 'T-1039', kind: 'deposit', customer: 'Lea Daher', other: 'Own wallet', amount: 12000000, fee: 0, currency: 'LBP', at: minutesAgo(196), status: 'completed', note: 'Wallet cash in' },
]

// Cash in the drawer now, after the entries above.
const drawer = { USD: 4500, LBP: 40000000 }

/** Adds one operation to the journal and moves its cash in or out of the drawer. */
function record(entry: Omit<JournalEntry, 'id' | 'at'>) {
  const next = Math.max(...journal.map((item) => Number(item.id.slice(2)))) + 1
  journal = [{ ...entry, id: `T-${next}`, at: new Date().toISOString() }, ...journal]
  const cashIn = entry.kind === 'send' || entry.kind === 'deposit'
  drawer[entry.currency] += cashIn ? entry.amount + entry.fee : -entry.amount
}

// Transfers that can be paid out. A transfer sent in the demo is added here.
const transfers = new Map<string, Transfer>([
  ['500012345678', {
    sender: 'Adam Sami Rahal', receiver: ['Lina', 'Omar', 'Karam'], amount: 150, currency: 'USD',
    source: 'Salary', reason: 'Living Expenses', paid: false,
  }],
  ['500044190276', {
    sender: 'Maya Fares', receiver: ['Samir', '', 'Fares'], amount: 9000000, currency: 'LBP',
    source: 'Savings', reason: 'Tuition Fees', paid: false,
  }],
])

const sampleIdentity = {
  front: {
    firstName: 'Adam', middleName: 'Sami', lastName: 'Rahal', motherName: 'Dana Hamdan',
    placeOfBirth: 'Beirut', birthDate: '1990-01-01', idNumber: 'ID-0000001',
  },
  back: {
    issueDate: '2020-01-01', recordNumber: '10', recordGovernorate: 'Beirut', district: 'Beirut', locality: 'Hamra',
  },
}

/** Draws a picture of an invented identity card, in place of a scanner. */
function sampleCard(holder: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 860
  canvas.height = 540
  const context = canvas.getContext('2d')!
  context.fillStyle = '#eef6ef'
  context.fillRect(0, 0, 860, 540)
  context.fillStyle = '#1d8a4a'
  context.fillRect(0, 0, 860, 96)
  context.fillStyle = '#c9dfcc'
  context.fillRect(48, 144, 220, 280)
  context.fillStyle = '#ffffff'
  context.font = '700 40px sans-serif'
  context.fillText('SAMPLE CARD', 48, 62)
  context.fillStyle = '#26332a'
  context.font = '500 32px sans-serif'
  ;[holder, 'Born 01/01/1990', 'ID-0000001'].forEach((line, i) => context.fillText(line, 316, 200 + i * 64))
  return canvas.toDataURL('image/png')
}

export const demoApi: PortalApi = {
  auth: {
    async login({ phoneNumber, password }) {
      await wait()
      if (digits(phoneNumber) !== '00555010' || password !== 'demo') {
        throw new Error('Phone number or password is not correct. Use the demo account below.')
      }
      return { requiresOtp: true, phoneNumber }
    },
    async verifyOtp({ phoneNumber = '', otp }) {
      await wait()
      if (otp !== '123456') throw new Error('Invalid verification code.')
      return { authenticated: true, phoneNumber }
    },
    async logout() {
      return { authenticated: false }
    },
  },
  wallet: {
    async scanDocument({ holder }) {
      await wait(900)
      return { cancelled: false, dataUrl: sampleCard(holder?.trim() || 'Adam Sami Rahal') }
    },
    // The picture is not read: the demo always answers with the sample person.
    async ocrDocument({ side }) {
      await wait(900)
      return { fields: { ...sampleIdentity[side] }, choices: side === 'back' ? { gender: 'Male', maritalStatus: 'Single' } : {} }
    },
    async deposit({ values, choices }) {
      await wait(900)
      required(values, [['firstName', 'First Name'], ['lastName', 'Last Name'], ['idNumber', 'ID Number'], ['mobileNumber', 'Mobile Number']])
      const amount = Number(values.amount)
      if (!(amount > 0)) throw new Error('Enter a deposit amount above 0.')
      const currency = choices.currency === 'LBP' ? 'LBP' : 'USD'
      record({
        kind: 'deposit', customer: [values.firstName, values.middleName, values.lastName].filter(Boolean).join(' '),
        other: 'Own wallet', amount, fee: 0, currency, status: 'completed', note: 'Wallet cash in',
      })
      return {
        success: true,
        currency,
        amount,
        completedAt: new Date().toISOString(),
        transactionId: `D-${Date.now().toString().slice(-8)}`,
        newBalance: '',
      }
    },
  },
  remittance: {
    // An invented fee: 2%, and at least 2.
    async calculateFees({ mode, amount }) {
      await wait()
      const value = Number(amount)
      if (!(value > 0)) throw new Error('Enter an amount above 0.')
      const fees = Math.max(2, value * 0.02)
      if (mode === 'included' && value <= fees) throw new Error('The amount must be higher than the fee.')
      return mode === 'included'
        ? { mode, currency: '', receiverGets: value - fees, fees, customerPays: value }
        : { mode, currency: '', receiverGets: value, fees, customerPays: value + fees }
    },
    async send({ main, sender, receiver }) {
      await wait(900)
      required(receiver, [['firstName', 'Receiver First Name'], ['lastName', 'Receiver Last Name']])
      const remittanceNumber = `5${Date.now().toString().slice(-11)}`
      const senderName = [sender.firstName, sender.middleName, sender.lastName].filter(Boolean).join(' ')
      const currency = main.currency === 'LBP' ? 'LBP' : 'USD'
      record({
        kind: 'send', customer: senderName,
        other: [receiver.firstName, receiver.middleName, receiver.lastName].filter(Boolean).join(' '),
        amount: Number(main.remittanceAmount), fee: Number(main.fees), currency,
        status: 'waiting', code: remittanceNumber, note: main.sendReasonDetails,
      })
      transfers.set(remittanceNumber, {
        sender: senderName,
        receiver: [receiver.firstName, receiver.middleName, receiver.lastName],
        amount: Number(main.remittanceAmount),
        currency,
        source: main.sourceOfFunds,
        reason: main.sendReasonDetails,
        paid: false,
      })
      return { success: true, remittanceNumber }
    },
    async check({ remittanceId }) {
      await wait()
      const id = digits(remittanceId)
      const transfer = transfers.get(id)
      if (!transfer) throw new Error('Code not found. Try 5000 1234 5678.')
      if (transfer.paid) throw new Error('This transfer has already been paid.')
      const [receiverFirstName, receiverMiddleName, receiverLastName] = transfer.receiver
      return {
        remittanceId: id, reference: id, senderName: transfer.sender, sendingCountry: 'Lebanon',
        amount: transfer.amount, currency: transfer.currency,
        receiverFirstName, receiverMiddleName, receiverLastName,
        sourceOfIncome: transfer.source, sendReasonDetails: transfer.reason,
      }
    },
    async receive({ remittanceId, kind }) {
      await wait(900)
      const id = digits(remittanceId)
      const transfer = transfers.get(id)
      if (!transfer || transfer.paid) throw new Error('This transfer cannot be paid.')
      transfer.paid = true
      journal = journal.map((item) => item.code === id && item.status === 'waiting' ? { ...item, status: 'completed' } : item)
      record({
        kind, customer: transfer.receiver.filter(Boolean).join(' '), other: transfer.sender,
        amount: transfer.amount, fee: 0, currency: transfer.currency, status: 'completed', code: id, note: transfer.reason,
      })
      return {
        success: true, message: 'Payment completed.', amount: transfer.amount, currency: transfer.currency,
        reference: id, senderName: transfer.sender,
      }
    },
  },
  branch: {
    async overview() {
      return { journal, drawer: { ...drawer } }
    },
  },
  receipt: {
    async print() {
      window.print()
    },
  },
}
