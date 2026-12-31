/** Bills, government offices, phone cards and products that a branch can sell. */
import { useState } from 'react'
import {
  Antenna, Bluetooth, BookOpen, Building, Building2, Car, CarFront, CardSim, CircleParking, Droplets, Gamepad2, Gem, Globe,
  GraduationCap, Headphones, Heart, House, Landmark, Library, LucideIcon, Microscope, Music, Phone, Scale, School, Search, SearchX, Shield,
  ShieldCheck, ShoppingCart, Shirt, Signal, Smartphone, Speaker, Stamp, Stethoscope, Tag, Watch, Waves, X,
} from 'lucide-react'
import { Modal } from './ui'

type Service = [name: string, icon: LucideIcon, price?: string]

const groups: [string, Service[]][] = [
  ['Government', [['Tax Office', Landmark], ['Financial Stamps', Stamp], ['City Council', Building2], ['Town Council', Building], ['South Water', Droplets], ['Valley Water', Waves]]],
  ['Phone and internet', [['Mobile One', Smartphone], ['Mobile Two', Signal], ['Landline', Phone], ['E-SIM', CardSim], ['Gulf Mobile', Globe], ['Roaming', Antenna]]],
  ['Cars', [['Mechanic', Car], ['Insurance', ShieldCheck], ['Park Meter', CircleParking]]],
  ['Education', [['City University', GraduationCap], ['North College', School], ['Open School', BookOpen], ['State University', Library], ['Science Institute', Microscope], ['Law Academy', Scale]]],
  ['Gift cards', [['Wedding Gifts', Gem], ['Fashion', Shirt], ['Shopping', ShoppingCart], ['Security', Shield], ['Social', Heart], ['Music', Music]]],
  ['Bills', [['Home Store', House], ['Car Check', CarFront], ['Classifieds', Tag], ['Games', Gamepad2], ['Doctors', Stethoscope], ['Bookshop', BookOpen]]],
  ['Products', [['Studio Headphones', Headphones, '35.00 USD'], ['Smart Watch', Watch, '49.00 USD'], ['Desk Speaker', Speaker, '28.00 USD'], ['Wireless Adapter', Bluetooth, '12.00 USD']]],
]

export default function ServicesPage() {
  const [text, setText] = useState('')
  const [open, setOpen] = useState<Service | null>(null)
  const words = text.trim().toLowerCase()
  const shown = groups
    .map(([title, items]) => [title, title.toLowerCase().includes(words) ? items : items.filter(([name]) => name.toLowerCase().includes(words))] as const)
    .filter(([, items]) => items.length)
  return (
    <>
      <div className="page-head">
        <div><h1>Services</h1><p>Bills, public offices, phone cards and products.</p></div>
        <label className="search"><Search size={15} /><input type="search" aria-label="Search services" placeholder="Search a service" value={text} onChange={(event) => setText(event.target.value)} /></label>
      </div>
      <div className="services">
        {shown.map(([title, items]) => (
          <section key={title}>
            <h2>{title}</h2>
            <div>
              {items.map((service) => {
                const [name, Icon, price] = service
                return <button key={name} type="button" onClick={() => setOpen(service)}><Icon size={19} strokeWidth={1.7} /><span><strong>{name}</strong>{price && <small>{price}</small>}</span></button>
              })}
            </div>
          </section>
        ))}
        {!shown.length && <div className="waiting"><SearchX size={24} strokeWidth={1.5} /><strong>No service with this name</strong><p>Try a shorter word.</p></div>}
      </div>
      {open && (
        <Modal label={open[0]} onClose={() => setOpen(null)} className="confirm">
          <header className="modal-head">
            <div><h2>{open[0]}</h2><p>{open[2] ? `Price: ${open[2]}` : 'Payment service'}</p></div>
            <button className="icon-button" type="button" onClick={() => setOpen(null)} aria-label="Close"><X size={17} /></button>
          </header>
          <p className="modal-note">This service is only shown in the demo. It is not connected to a provider, so nothing can be paid here.</p>
          <footer className="modal-foot"><button className="button" type="button" onClick={() => setOpen(null)}>OK</button></footer>
        </Modal>
      )}
    </>
  )
}
