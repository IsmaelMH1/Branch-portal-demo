/// <reference types="vite/client" />

type DocumentKind = 'id' | 'passport'
type OcrResult = {
  fields: Record<string, string>
  choices: { gender?: 'Male' | 'Female'; maritalStatus?: 'Single' | 'Married' }
}

/** One operation done at the branch counter. */
type JournalEntry = {
  id: string
  kind: 'send' | 'payout' | 'cash-out' | 'deposit'
  customer: string
  other: string
  amount: number
  fee: number
  currency: 'USD' | 'LBP'
  at: string
  status: 'completed' | 'waiting' | 'refund' | 'change'
  code?: string
  note: string
}
type BranchOverview = { journal: JournalEntry[]; drawer: { USD: number; LBP: number } }

/** The services that the interface calls. The demo answers them in demo-api.ts. */
interface Window {
  portalApi?: {
    auth: {
      login: (credentials: { phoneNumber: string; password: string }) => Promise<{ requiresOtp: boolean; phoneNumber: string }>
      verifyOtp: (request: { phoneNumber?: string; otp: string }) => Promise<{ authenticated: true; phoneNumber: string }>
      logout: () => Promise<{ authenticated: false }>
    }
    wallet: {
      scanDocument: (request: { documentType: DocumentKind; holder?: string }) => Promise<{ cancelled: boolean; dataUrl?: string }>
      ocrDocument: (request: {
        imageDataUrl: string
        side: 'front' | 'back'
        documentType: DocumentKind
        purpose?: string
        phoneCode: string
        phoneNumber: string
      }) => Promise<OcrResult>
      deposit: (request: { transferId: string; values: Record<string, string>; choices: Record<string, string> }) => Promise<{
        success: true
        currency: 'USD' | 'LBP'
        amount: number
        completedAt: string
        transactionId: string
        newBalance: string
      }>
    }
    remittance: {
      calculateFees: (request: { mode: 'excluded' | 'included'; amount: string }) => Promise<{
        mode: 'excluded' | 'included'
        currency: string
        receiverGets: number
        fees: number
        customerPays: number
      }>
      send: (request: {
        main: Record<string, string>
        sender: Record<string, string>
        receiver: Record<string, string>
      }) => Promise<{ success: true; remittanceNumber: string }>
      check: (request: { remittanceId: string }) => Promise<Record<string, unknown> & {
        remittanceId: string
        senderName: string
        sendingCountry: string
        amount: number
        currency: string
        receiverFirstName: string
        receiverMiddleName: string
        receiverLastName: string
        reference: string
      }>
      receive: (request: { kind: 'payout' | 'cash-out'; remittanceId: string; receiver: Record<string, string> }) => Promise<Record<string, unknown> & {
        success: true
        message: string
        amount: number
        currency: string
        reference: string
        senderName: string
      }>
    }
    branch: {
      overview: () => Promise<BranchOverview>
    }
    receipt: {
      /** Opens the print window, where the receipt can also be saved as a PDF. */
      print: () => Promise<void>
    }
  }
}
