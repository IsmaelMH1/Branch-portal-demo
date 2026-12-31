/** The identity and address fields that sending, paying out and loading a wallet share. */
import { Card, Choice, Field, SetValues, Values } from './ui'
import { lebanonCities, lebanonGovernorates, nationalities } from './remittance-data'

export const emptyCustomer: Values = {
  customerType: 'Individual', gender: 'Male', maritalStatus: 'Single',
  firstName: '', middleName: '', lastName: '', nationality: 'Lebanese',
  motherName: '', placeOfBirth: '', birthDate: '', locality: '', recordNumber: '',
  recordGovernorate: '', district: '', addressGovernorate: '', city: '', area: '',
  street: '', buildingName: '', floorNumber: '', idType: 'National ID', idNumber: '',
  issueDate: '', mobileCode: 'Lebanon +961', mobileNumber: '',
}

export default function CustomerFields({ who, values, setValues, payout }: {
  who: string
  values: Values
  setValues: SetValues
  payout?: boolean
}) {
  const bind = { values, setValues }
  return (
    <>
      <Card title={`${who} details`} hint={payout ? 'The name comes from the transfer and cannot be changed.' : 'As written on the identity document.'}>
        <div className="choices">
          <Choice label="Customer type" name="customerType" {...bind} choices={payout ? ['Individual'] : ['Individual', 'Company']} />
          <Choice label="Gender" name="gender" {...bind} choices={['Male', 'Female']} />
          {!payout && <Choice label="Marital status" name="maritalStatus" {...bind} choices={['Single', 'Married']} />}
        </div>
        <div className="fields">
          <Field label="First name" name="firstName" {...bind} required readOnly={payout} />
          <Field label="Middle name" name="middleName" {...bind} readOnly={payout} />
          <Field label="Last name" name="lastName" {...bind} required readOnly={payout} />
          <Field label="ID type" name="idType" {...bind} options={['National ID', 'Passport', 'Residence Permit']} />
          <Field label="ID number" name="idNumber" {...bind} required />
          <Field label="Issue date" name="issueDate" {...bind} type="date" />
          <Field label="Nationality" name="nationality" {...bind} options={nationalities} />
          <Field label="Birth date" name="birthDate" {...bind} type="date" />
          <Field label="Place of birth" name="placeOfBirth" {...bind} />
          <Field label="Mother’s name" name="motherName" {...bind} />
          {!payout && <>
            <Field label="Record number" name="recordNumber" {...bind} />
            <Field label="Record governorate" name="recordGovernorate" {...bind} />
            <Field label="District" name="district" {...bind} />
            <Field label="Locality or village" name="locality" {...bind} />
          </>}
        </div>
      </Card>
      <Card title="Home address" hint={`Where the ${who.toLowerCase()} lives now.`}>
        <div className="fields">
          <Field label="Governorate" name="addressGovernorate" {...bind} options={lebanonGovernorates} />
          <Field label="City" name="city" {...bind} options={lebanonCities} />
          <Field label="Area" name="area" {...bind} />
          <Field label="Street" name="street" {...bind} />
          <Field label="Building" name="buildingName" {...bind} />
          <Field label="Floor" name="floorNumber" {...bind} />
        </div>
      </Card>
    </>
  )
}
