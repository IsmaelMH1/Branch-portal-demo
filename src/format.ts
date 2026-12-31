/** Turns an error into text for the interface. */
export function errorMessage(error: unknown) {
  const raw = error instanceof Error ? error.message : String(error || 'Something went wrong. Try again.')
  return raw.replace(/^(?:[A-Za-z]+)?Error:\s*/i, '')
}

/** Shows a transfer code in groups of four digits. */
export function formatCode(value: string) {
  return value.replace(/\D/g, '').replace(/(.{4})(?=.)/g, '$1 ')
}

/** Hides a transfer code except its last four digits: only the customer should know it. */
export function maskCode(value?: string) {
  return value ? `•••• •••• ${value.slice(-4)}` : '—'
}

/** 1500 USD becomes "1,500.00", 1500 LBP becomes "1,500". */
export function money(value: string | number, currency: string) {
  const digits = currency === 'LBP' ? 0 : 2
  return Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** An amount with its currency, or a dash while it is not known. */
export function amountText(value: string | number, currency: string) {
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 ? `${money(amount, currency)} ${currency}` : '—'
}

export function fullName(values: Record<string, string>) {
  return [values.firstName, values.middleName, values.lastName].filter(Boolean).join(' ')
}

export function addressText(values: Record<string, string>) {
  return [values.addressGovernorate, values.city, values.area, values.street, values.buildingName, values.floorNumber]
    .filter(Boolean).join(', ')
}

export const timeText = (value: string | Date) =>
  new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export const dateText = (value: string | Date) =>
  new Date(value).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
