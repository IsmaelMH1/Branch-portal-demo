/** Scans or uploads an identity document and fills the customer form with it. */
import { ChangeEvent, useState } from 'react'
import { BookUser, IdCard, LoaderCircle, Maximize2, ScanLine, Upload } from 'lucide-react'
import { Card, Field, ImageViewer, Notice, SetValues, Values } from './ui'
import { errorMessage, fullName } from './format'
import { countryCodes } from './remittance-data'

/** Makes an uploaded picture smaller before it is read. */
async function readImage(file: File) {
  if (file.size > 30 * 1024 * 1024) throw new Error('The picture is larger than 30 MB.')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')!
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.9)
  } catch {
    throw new Error('This picture could not be read. Use JPG, PNG, BMP or WebP.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

type Side = 'front' | 'back'

export default function IdentityScan({ who, purpose, values, setValues, keepName, disabled, onBusyChange, onNotice }: {
  who: string
  purpose: string
  values: Values
  setValues: SetValues
  /** When paying out, the name must stay the one written in the transfer. */
  keepName?: boolean
  disabled?: boolean
  onBusyChange: (busy: boolean) => void
  onNotice: (notice: Notice | null) => void
}) {
  const [previews, setPreviews] = useState({ front: '', back: '' })
  const [reading, setReading] = useState('')
  const [viewer, setViewer] = useState<{ src: string; title: string } | null>(null)
  const locked = disabled || Boolean(reading)

  const run = async (side: Side, documentType: DocumentKind, file?: File) => {
    if (locked) return
    if (!values.mobileCode?.trim() || !values.mobileNumber?.trim()) {
      onNotice({ kind: 'error', message: `Enter the ${who}’s mobile number first, then scan the document.` })
      return
    }
    const api = window.portalApi!.wallet
    setReading(documentType === 'passport' ? 'passport' : side)
    onBusyChange(true)
    onNotice(null)
    try {
      let picture = ''
      if (file) picture = await readImage(file)
      else {
        const scan = await api.scanDocument({ documentType, holder: keepName ? fullName(values) : undefined })
        if (scan.cancelled || !scan.dataUrl) return
        picture = scan.dataUrl
      }
      setPreviews((current) => ({ ...current, [side]: picture }))
      const result = await api.ocrDocument({
        imageDataUrl: picture, side, documentType, purpose,
        phoneCode: values.mobileCode, phoneNumber: values.mobileNumber,
      })
      const fields = { ...result.fields }
      if (keepName) ['firstName', 'middleName', 'lastName'].forEach((key) => delete fields[key])
      setValues((current) => ({
        ...current,
        ...fields,
        ...(keepName ? {} : result.choices),
        ...(documentType === 'passport' ? { idType: 'Passport' } : {}),
      }))
      onNotice({ kind: 'success', message: `Document read. The ${who}’s details were filled in: check them with the customer.` })
    } catch (error) {
      onNotice({ kind: 'error', message: errorMessage(error) })
    } finally {
      setReading('')
      onBusyChange(false)
    }
  }

  const upload = (side: Side, documentType: DocumentKind) => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) void run(side, documentType, file)
  }

  const actions = (side: Side, documentType: DocumentKind, name: string) => (
    <div className="scan-actions">
      <button className="button small" type="button" disabled={locked} aria-label={`Scan ${name}`} onClick={() => run(side, documentType)}>
        <ScanLine size={15} />Scan
      </button>
      <label className={`button small secondary${locked ? ' is-disabled' : ''}`}>
        <Upload size={15} />Upload
        <input className="sr-only" type="file" accept="image/*" disabled={locked} aria-label={`Upload ${name}`} onChange={upload(side, documentType)} />
      </label>
    </div>
  )

  return (
    <Card title="Phone and identity document" hint="Enter the mobile number, then scan. The form below fills in by itself.">
      <div className="scan-layout">
        <div className="scan-phone">
          <Field label="Country code" name="mobileCode" values={values} setValues={setValues} options={countryCodes} />
          <Field label="Mobile number" name="mobileNumber" values={values} setValues={setValues} type="tel" required placeholder="00 555 100" />
        </div>
        {(['front', 'back'] as const).map((side) => {
          const name = side === 'front' ? 'Front of the ID' : 'Back of the ID'
          const busy = reading === side || (reading === 'passport' && side === 'front')
          return (
            <div className="scan-tile" key={side}>
              <button
                className={`scan-frame${previews[side] ? ' has-image' : ''}${busy ? ' is-reading' : ''}`}
                type="button"
                disabled={!previews[side]}
                aria-label={previews[side] ? `Open ${name}` : `${name}, not scanned yet`}
                onClick={() => setViewer({ src: previews[side], title: name })}
              >
                {previews[side] ? <><img src={previews[side]} alt="" /><i><Maximize2 size={14} /></i></> : busy ? <LoaderCircle className="spin" size={22} /> : <IdCard size={24} strokeWidth={1.5} />}
              </button>
              <strong>{name}</strong>
              {actions(side, 'id', name)}
            </div>
          )
        })}
        <div className="scan-tile scan-passport">
          <span className="scan-frame"><BookUser size={24} strokeWidth={1.5} /></span>
          <strong>Passport</strong>
          {actions('front', 'passport', 'the passport')}
        </div>
      </div>
      <output className="sr-only" aria-live="polite">{reading ? 'Reading the document' : ''}</output>
      {viewer && <ImageViewer {...viewer} onClose={() => setViewer(null)} />}
    </Card>
  )
}
