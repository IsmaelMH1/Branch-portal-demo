/** Lebanese cities offered by remittance address and payout forms. */
export const lebanonCities = [
  'Beirut', 'Tripoli', 'Sidon', 'Tyre', 'Jounieh', 'Zahle', 'Baalbek', 'Byblos',
  'Batroun', 'Aley', 'Bhamdoun', 'Brummana', 'Jbeil', 'Nabatieh', 'Hermel',
  'Halba', 'Miniyeh', 'Amioun', 'Zgharta', 'Ehden', 'Deir el Qamar', 'Jezzine',
  'Marjayoun', 'Hasbaya', 'Rashaya', 'Anjar', 'Chekka', 'Dbayeh', 'Antelias',
  'Jal El Dib', 'Sin El Fil', 'Hazmieh', 'Baabda', 'Hadath', 'Choueifat',
  'Damour', 'Naameh', 'Khalde', 'Jiyeh', 'Sarafand', 'Adloun', 'Bint Jbeil',
  'Tebnine', 'Arsal', 'Qab Elias', 'Bar Elias', 'Chtaura', 'Rayak', 'Bcharre',
  'Kfarshima', 'Kfar Kila', 'Qana', 'Mansouri',
] as const

/** Governorates offered by sender and receiver address forms. */
export const lebanonGovernorates = [
  'Akkar', 'Baalbek-Hermel', 'Beirut', 'Bekaa', 'Keserwan-Jbeil',
  'Mount Lebanon', 'Nabatieh', 'North Lebanon', 'South Lebanon',
] as const

/** High-level reasons an agent can select when creating a remittance. */
export const sendReasons = [
  'Salary or Wages', 'Business Activity', 'Family Support', 'Education',
  'Medical', 'Personal', 'Property Purchase', 'Travel', 'Charity',
] as const

/** Detailed purposes paired with the selected remittance reason. */
export const sendReasonDetails = [
  'Staff Salaries', 'Trading', 'Services', 'Living Expenses', 'Tuition Fees',
  'Medical Expenses', 'Rent', 'Family Maintenance', 'Personal Savings',
] as const

/** Accepted declarations for the customer's source of funds. */
export const sourceOfFunds = [
  'Salary', 'Business Income', 'Savings', 'Investment', 'Property Income',
  'Pension', 'Gift', 'Inheritance',
] as const

/** Supported mobile country-code labels used by identity and OCR forms. */
export const countryCodes = [
  'Lebanon +961', 'Kuwait +965', 'UAE +971', 'KSA +966', 'Qatar +974',
] as const

/** Nationality choices used by sender and receiver identity forms. */
export const nationalities = [
  'Lebanese', 'Kuwaiti', 'Emirati', 'Saudi', 'Qatari', 'Other',
] as const
