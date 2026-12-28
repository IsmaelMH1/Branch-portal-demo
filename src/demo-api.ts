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
  currency: string
  source: string
  reason: string
  paid: boolean
}

// Transfers that can be paid out. A transfer sent in the demo is added here.
const transfers = new Map<string, Transfer>([
  ['500012345678', {
    sender: 'Adam Sami Rahal', receiver: ['Lina', 'Omar', 'Karam'], amount: 150, currency: 'USD',
    source: 'Salary', reason: 'Living Expenses', paid: false,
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
function sampleCard() {
  const canvas = document.createElement('canvas')
  canvas.width = 860
  canvas.height = 540
  const context = canvas.getContext('2d')!
  context.fillStyle = '#eef6ef'
  context.fillRect(0, 0, 860, 540)
  context.fillStyle = '#46ae51'
  context.fillRect(0, 0, 860, 96)
  context.fillStyle = '#c9dfcc'
  context.fillRect(48, 144, 220, 280)
  context.fillStyle = '#ffffff'
  context.font = '700 40px sans-serif'
  context.fillText('SAMPLE CARD', 48, 62)
  context.fillStyle = '#26332a'
  context.font = '500 32px sans-serif'
  ;['Adam Sami Rahal', 'Born 01/01/1990', 'ID-0000001'].forEach((line, i) => context.fillText(line, 316, 200 + i * 64))
  return canvas.toDataURL('image/png')
}

export const demoApi: PortalApi = {
  auth: {
    async login({ phoneNumber, password }) {
      await wait()
      if (digits(phoneNumber) !== '00555010' || password !== 'demo') {
        throw new Error('Use the demo account shown below the button.')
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
    async scanDocument() {
      await wait(900)
      return { cancelled: false, dataUrl: sampleCard() }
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
      return {
        success: true,
        currency: choices.currency === 'LBP' ? 'LBP' : 'USD',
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
      transfers.set(remittanceNumber, {
        sender: [sender.firstName, sender.middleName, sender.lastName].filter(Boolean).join(' '),
        receiver: [receiver.firstName, receiver.middleName, receiver.lastName],
        amount: Number(main.remittanceAmount),
        currency: main.currency,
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
    async receive({ remittanceId }) {
      await wait(900)
      const id = digits(remittanceId)
      const transfer = transfers.get(id)
      if (!transfer || transfer.paid) throw new Error('This transfer cannot be paid.')
      transfer.paid = true
      return {
        success: true, message: 'Payment completed.', amount: transfer.amount, currency: transfer.currency,
        reference: id, senderName: transfer.sender,
      }
    },
  },
  receipt: {
    async print() {
      window.print()
    },
  },
}
