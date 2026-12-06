import { useEffect, useId, useRef, useState } from 'react'
import logo from '../src/assets/plotiva-logo.png'
import apartments from '../src/assets/nairobi-apartments.jpg'

/* ------------------------------------------------------------------ */
/* Sample data (fictional building, local only)                        */
/* ------------------------------------------------------------------ */

const ksh = (amount) => `KSh ${amount.toLocaleString('en-US')}`

const NO_REPAIR = { label: 'None', note: 'Nothing reported for this unit.' }
const repair = (label, note) => ({ label, note })

const occupied = (id, type, tenant, since, amount, daysOverdue = 0, maintenance = NO_REPAIR) => ({
  id,
  type,
  kind: daysOverdue ? 'overdue' : 'paid',
  occupancy: { label: 'Occupied', note: `${tenant}, tenant since ${since}.` },
  rent: daysOverdue
    ? { label: 'Overdue', amount: ksh(amount), note: `Due on the 1st. ${daysOverdue} days overdue.` }
    : { label: 'Paid', amount: ksh(amount), note: 'Paid in full and matched to an M-Pesa payment.' },
  maintenance,
})

const vacant = (id, type, amount, maintenance = NO_REPAIR) => ({
  id,
  type,
  kind: 'vacant',
  occupancy: { label: 'Vacant', note: 'Ready to let.' },
  rent: { label: 'No rent due', amount: null, note: `Listed at ${ksh(amount)} a month.` },
  maintenance,
})

const reserved = (id, type, amount, tenant, maintenance = NO_REPAIR) => ({
  id,
  type,
  kind: 'reserved',
  occupancy: { label: 'Reserved', note: `Held for ${tenant}, who moves in next month.` },
  rent: { label: 'No rent due', amount: null, note: `First rent of ${ksh(amount)} is due on move-in.` },
  maintenance,
})

const FLOORS = [
  {
    id: 'f1',
    label: 'Floor 1',
    units: [
      occupied('101', 'Studio', 'Achieng O.', 'Jan 2024', 18500),
      vacant('102', '1 bedroom', 26000, repair('Assigned', 'Leaking kitchen tap. A plumber is booked for Tuesday.')),
      occupied('103', '1 bedroom', 'Brian K.', 'Aug 2025', 26000, 9),
      occupied('104', '2 bedroom', 'Njeri and Paul W.', 'Mar 2023', 38000),
      reserved('105', '1 bedroom', 26000, 'Mercy N.'),
      occupied('106', '2 bedroom', 'Salim A.', 'Nov 2025', 36000, 0, repair('Reported', 'Bedroom window will not latch. Waiting for the caretaker to assign it.')),
    ],
  },
  {
    id: 'f2',
    label: 'Floor 2',
    units: [
      occupied('201', '1 bedroom', 'Wanjiru M.', 'Mar 2025', 28000),
      occupied('202', '1 bedroom', 'Otieno K.', 'Jun 2024', 32000, 6, repair('Assigned', 'Bathroom extractor fan has stopped. A technician is assigned.')),
      vacant('203', '2 bedroom', 40000),
      occupied('204', '2 bedroom', 'Fatuma H.', 'Feb 2024', 38000, 0, repair('Reported', 'Hot water is only lukewarm. Waiting to be assigned.')),
      occupied('205', '1 bedroom', 'Kevin M.', 'Oct 2025', 30000),
      reserved('206', '2 bedroom', 40000, 'Grace T.'),
    ],
  },
  {
    id: 'f3',
    label: 'Floor 3',
    units: [
      occupied('301', '2 bedroom', 'Dr. Ouma', 'May 2022', 42000),
      occupied('302', '1 bedroom', 'Lydia C.', 'Sep 2025', 32000),
      occupied('303', '3 bedroom', 'Hassan and Amina D.', 'Jan 2025', 55000, 14, repair('Reported', 'Balcony door sticks and will not lock.')),
      vacant('304', '1 bedroom', 32000),
      occupied('305', '2 bedroom', 'Peter G.', 'Jul 2024', 42000),
      occupied('306', '1 bedroom', 'Naomi S.', 'Dec 2025', 32000),
    ],
  },
]

const KIND_LABEL = { paid: 'Paid', overdue: 'Overdue', vacant: 'Vacant', reserved: 'Reserved' }

const OCCUPANCY_TONE = { Occupied: 'ink', Vacant: 'slate', Reserved: 'sand' }
const RENT_TONE = { Paid: 'good', Overdue: 'bad', 'No rent due': 'slate' }
const MAINTENANCE_TONE = { None: 'slate', Reported: 'warn', Assigned: 'info' }
const MAINTENANCE_TEXT = { None: 'No open repairs', Reported: 'Repair reported', Assigned: 'Repair assigned' }

const INITIAL_SELECTION = { f1: '101', f2: '202', f3: '301' }

const summarise = (unit) =>
  `Unit ${unit.id} selected. ${unit.occupancy.label}. Rent: ${unit.rent.label}${unit.rent.amount ? `, ${unit.rent.amount}` : ''}. ` +
  `Maintenance: ${unit.maintenance.label === 'None' ? 'no open repairs' : `${MAINTENANCE_TEXT[unit.maintenance.label].toLowerCase()}, ${unit.maintenance.note}`}`

const FEATURES = [
  {
    title: 'Manage multiple properties',
    description: 'Switch between plots and apartments in one workspace. Assign agents to the specific properties they manage.',
    examples: ['Property switcher', 'Agent access'],
    theme: 'bg-[#edf4ff] text-[#17487e]',
    icon: <path d="M3 21h18M5 21V7l10-4v18M15 9h4v12M8 9h3m-3 4h3m-3 4h3" />,
  },
  {
    title: 'Set up units by block and floor',
    description: 'Add units in bulk. Generate door numbers or paste the labels already on your building.',
    examples: ['Block A', 'Floor 2', 'Door A201'],
    theme: 'bg-[#e9f7ee] text-[#126342]',
    icon: <path d="M3 3h18v18H3zM3 12h18m-9-9v5m0 4v9m4-9v4" />,
  },
  {
    title: 'Set the right rate for each unit',
    description: 'Set monthly rent for long-term units. For studios and BnBs, choose a daily, weekly, or monthly rate.',
    examples: ['Daily', 'Weekly', 'Monthly'],
    theme: 'bg-[#f1f0ff] text-[#443986]',
    icon: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18m-12 5 2 2 4-4" /></>,
  },
]

/* ------------------------------------------------------------------ */
/* Scoped styles: fonts, status skins and floor-plan details           */
/* ------------------------------------------------------------------ */

const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Instrument+Sans:wght@400..700&display=swap');

.plt-root {
  --plt-canvas: #ffffff;
  --plt-ink: #0b1d3a;
  --plt-muted: #44546B;
  --plt-line: #DCE4EF;
  --plt-cobalt: #1351a1;
  --plt-door: #24845b;
  background: var(--plt-canvas);
  color: var(--plt-ink);
  color-scheme: light;
  font-family: 'Instrument Sans', 'Avenir Next', 'Segoe UI', system-ui, -apple-system, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.plt-root *, .plt-root *::before, .plt-root *::after { box-sizing: border-box; }
.plt-display {
  font-family: 'Bricolage Grotesque', 'Avenir Next', 'Segoe UI', system-ui, sans-serif;
  font-optical-sizing: auto;
}
.plt-root :focus-visible { outline: 3px solid var(--plt-cobalt); outline-offset: 3px; border-radius: 6px; }
.plt-dark :focus-visible { outline-color: #FFFFFF; }
.plt-hero {
  background-color: #08172e;
  background-image: radial-gradient(ellipse at 70% 100%, #183959, transparent 67%),
    linear-gradient(#a8cee60b 1px, transparent 1px), linear-gradient(90deg, #a8cee60b 1px, transparent 1px);
  background-size: auto, 40px 40px, 40px 40px;
}
.plt-photo {
  background: linear-gradient(180deg, transparent 45%, #07172cde 100%);
}
@media (prefers-reduced-motion: no-preference) {
  html { scroll-behavior: smooth; }
}

/* Floor plan */
.plt-plan {
  border: 1px solid #aabdd5;
  border-radius: 13px;
  padding: 8px;
  background-color: #f5f8fc;
  background-image:
    linear-gradient(to right, rgba(220, 228, 239, 0.7) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(220, 228, 239, 0.7) 1px, transparent 1px);
  background-size: 24px 24px;
}
@media (min-width: 640px) { .plt-plan { padding: 14px; } }

.plt-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
  min-height: 88px;
  width: 100%;
  padding: 6px;
  border: 2px solid;
  border-radius: 8px;
  text-align: left;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
}
@media (min-width: 640px) { .plt-tile { min-height: 104px; padding: 12px; font-size: 13px; } }
.plt-k-paid     { background: #E4F1E9; border-color: #4A8D63; color: #10502C; }
.plt-k-overdue  { background: #FBE6E1; border-color: #C2523C; color: #8F1B10; }
.plt-k-vacant   { background: #EDF1F7; border-color: #647A9B; border-style: dashed; color: #36465D; }
.plt-k-reserved { background: #F5EDE1; border-color: #A0724F; border-style: dashed; color: #623520; }
@media (prefers-reduced-motion: no-preference) {
  .plt-tile { transition: box-shadow 120ms ease, border-color 120ms ease; }
}
.plt-tile:hover { border-color: var(--plt-ink); }
.plt-tile[aria-pressed='true'] {
  border-style: solid;
  border-color: var(--plt-cobalt);
  box-shadow: 0 0 0 4px rgba(40, 84, 215, 0.25);
}
.plt-tile:focus-visible { outline: 3px solid var(--plt-ink); outline-offset: 5px; }
.plt-check {
  display: none;
  position: absolute;
  right: -8px; bottom: -8px;
  width: 22px; height: 22px;
  border-radius: 999px;
  background: var(--plt-cobalt);
  color: #fff;
  place-items: center;
}
.plt-tile[aria-pressed='true'] .plt-check { display: grid; }

/* Door leaf on the corridor side of each unit */
.plt-door {
  position: absolute;
  left: 10px;
  width: 22px; height: 4px;
  border-radius: 2px;
  background: var(--plt-door);
}
.plt-top .plt-door { bottom: -5px; }
.plt-bottom .plt-door { top: -5px; }

/* Status chips (detail panel) */
.plt-chip { display: inline-flex; align-items: center; gap: 8px; padding: 4px 10px; border-radius: 999px; font-size: 14px; font-weight: 600; border: 1px solid; }
.plt-chip::before { content: ''; width: 8px; height: 8px; border-radius: 999px; background: currentColor; }
.plt-c-good  { background: #E4F1E9; border-color: #4A8D63; color: #10502C; }
.plt-c-bad   { background: #FBE6E1; border-color: #C2523C; color: #8F1B10; }
.plt-c-slate { background: #EDF1F7; border-color: #AEBBCF; color: #36465D; }
.plt-c-sand  { background: #F5EDE1; border-color: #BE9677; color: #623520; }
.plt-c-ink   { background: #E3E9F2; border-color: #AEBBCF; color: #17243A; }
.plt-c-warn  { background: #FFF1D3; border-color: #D9AE55; color: #5E3B00; }
.plt-c-info  { background: #E6ECFB; border-color: #8FA6E6; color: #1B3C9C; }

.plt-swatch { display: inline-block; width: 16px; height: 16px; border: 2px solid; border-radius: 3px; flex: none; }
`

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

function Brand() {
  return (
    <a href="#top" className="inline-flex min-h-11 items-center rounded-md" aria-label="Plotiva, back to top">
      <img src={logo} alt="Plotiva" width="384" height="140" className="h-auto w-27 sm:w-32" />
    </a>
  )
}

function RepairMark() {
  return (
    <span aria-hidden="true" className="grid size-[18px] flex-none place-items-center rounded-full border-2 border-[#17243A] bg-white text-[#17243A]">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z" />
      </svg>
    </span>
  )
}

function UnitTile({ unit, selected, row, onSelect }) {
  const hasRepair = unit.maintenance.label !== 'None'
  const label =
    `Unit ${unit.id}, ${unit.type}. ${unit.occupancy.label}. Rent ${unit.rent.label.toLowerCase()}. ` +
    (hasRepair ? MAINTENANCE_TEXT[unit.maintenance.label] : 'No open repairs')
  return (
    <button type="button" aria-pressed={selected} aria-label={label} onClick={onSelect} className={`plt-tile plt-k-${unit.kind} plt-${row}`}>
      <span aria-hidden="true" className="plt-door" />
      <span className="flex items-start justify-between gap-1" aria-hidden="true">
        <span className="plt-display text-[19px] leading-none font-bold tracking-[-0.02em] sm:text-[26px]">{unit.id}</span>
        {hasRepair && <RepairMark />}
      </span>
      <span aria-hidden="true">{KIND_LABEL[unit.kind]}</span>
      <span aria-hidden="true" className="plt-check">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      </span>
    </button>
  )
}

function Corridor() {
  return (
    <div className="my-3 flex h-12 items-stretch gap-3 sm:my-4 sm:h-14" aria-hidden="true">
      <div className="flex w-[92px] flex-none items-center gap-2 rounded-[3px] border-2 border-[#17243A] bg-[#E3E9F2] px-2 sm:w-[120px] sm:px-3">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#17243A" strokeWidth="2" strokeLinejoin="round" className="flex-none">
          <path d="M3 20h4v-4h4v-4h4V8h6" />
          <path d="M3 20V4M21 8V4" opacity="0" />
        </svg>
        <span className="text-xs leading-tight font-semibold text-[#17243A]">Stairs and lift</span>
      </div>
      <div className="flex min-w-0 flex-1 items-center border-y border-dashed border-[#9FB1C8]">
        <span className="px-1 text-xs font-medium text-[#44546B]">Corridor</span>
      </div>
    </div>
  )
}

function DetailCell({ label, tone, text, children, note }) {
  return (
    <div className="border-t border-[#DCE4EF] pt-2.5 first:border-t-0 first:pt-0">
      <dt className="text-sm font-semibold text-[#44546B]">{label}</dt>
      <dd className="mt-2 space-y-2">
        <span className={`plt-chip plt-c-${tone}`}>{text}</span>
        {children}
        <p className="text-sm leading-snug text-[#44546B]">{note}</p>
      </dd>
    </div>
  )
}

function Legend() {
  const items = [
    ['plt-k-paid', 'Paid'],
    ['plt-k-overdue', 'Overdue'],
    ['plt-k-vacant', 'Vacant'],
    ['plt-k-reserved', 'Reserved'],
  ]
  return (
    <ul aria-label="Map key" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#44546B]">
      {items.map(([cls, text]) => (
        <li key={text} className="flex items-center gap-2">
          <span aria-hidden="true" className={`plt-swatch ${cls}`} />
          {text}
        </li>
      ))}
      <li className="flex items-center gap-2">
        <RepairMark />
        Open repair
      </li>
    </ul>
  )
}

/* ------------------------------------------------------------------ */
/* Interactive demo                                                    */
/* ------------------------------------------------------------------ */

function PropertyDemo() {
  const [floorId, setFloorId] = useState('f2')
  const [selection, setSelection] = useState(INITIAL_SELECTION)
  const [announcement, setAnnouncement] = useState('')

  const floor = FLOORS.find((f) => f.id === floorId)
  const unit = floor.units.find((u) => u.id === selection[floorId])

  const chooseFloor = (id) => {
    const next = FLOORS.find((f) => f.id === id)
    const nextUnit = next.units.find((u) => u.id === selection[id])
    setFloorId(id)
    setAnnouncement(`${next.label} shown. ${summarise(nextUnit)}`)
  }

  const chooseUnit = (id) => {
    setSelection((current) => ({ ...current, [floorId]: id }))
    setAnnouncement(summarise(floor.units.find((u) => u.id === id)))
  }

  return (
    <section id="demo" aria-labelledby="demo-title" className="min-w-0 scroll-mt-24 overflow-hidden rounded-[22px] border border-[#cbd9e8] bg-white shadow-[0_24px_70px_#19385619]">
      <div className="plt-dark flex flex-wrap items-center justify-between gap-x-6 gap-y-3 bg-[#102642] px-4 py-4 text-white sm:px-6">
        <div>
          <h3 id="demo-title" className="plt-display text-xl font-bold tracking-[-0.025em] sm:text-2xl">Acacia Court</h3>
          <p className="mt-1 text-xs text-[#bfd0e5] sm:text-sm">Sample property · Kilimani, Nairobi</p>
        </div>
        <div role="group" aria-label="Choose a floor" className="flex gap-1 rounded-xl border border-white/20 bg-white/8 p-1">
          {FLOORS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={f.id === floorId}
              onClick={() => chooseFloor(f.id)}
              className="min-h-10 cursor-pointer rounded-lg px-2.5 text-xs font-semibold text-white hover:bg-white/15 aria-pressed:bg-[#a1f1b6] aria-pressed:text-[#0b1d3a] sm:min-h-11 sm:px-4 sm:text-sm"
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0 p-3 sm:p-6">
        <div role="group" aria-label={`${floor.label} rental units. Select a unit to see its details.`} className="plt-plan">
          <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
            {floor.units.slice(0, 3).map((u) => (
              <UnitTile key={u.id} unit={u} row="top" selected={u.id === unit.id} onSelect={() => chooseUnit(u.id)} />
            ))}
          </div>
          <Corridor />
          <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
            {floor.units.slice(3).map((u) => (
              <UnitTile key={u.id} unit={u} row="bottom" selected={u.id === unit.id} onSelect={() => chooseUnit(u.id)} />
            ))}
          </div>
        </div>
        <Legend />
      </div>

      <div className="border-t border-[#DCE4EF] bg-[#F3F7FC] p-4 sm:p-6 lg:border-t-0 lg:border-l">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h4 className="plt-display text-xl font-bold tracking-[-0.02em] sm:text-2xl">Unit {unit.id}</h4>
          <p className="text-sm text-[#44546B]">{unit.type}, {floor.label}</p>
        </div>
        <dl className="mt-4 grid gap-3">
          <DetailCell label="Occupancy" tone={OCCUPANCY_TONE[unit.occupancy.label]} text={unit.occupancy.label} note={unit.occupancy.note} />
          <DetailCell label="Rent" tone={RENT_TONE[unit.rent.label]} text={unit.rent.label} note={unit.rent.note}>
            {unit.rent.amount && <p className="plt-display text-lg font-bold tracking-[-0.01em] whitespace-nowrap">{unit.rent.amount}<span className="text-sm font-medium text-[#44546B]">/month</span></p>}
          </DetailCell>
          <DetailCell label="Maintenance" tone={MAINTENANCE_TONE[unit.maintenance.label]} text={MAINTENANCE_TEXT[unit.maintenance.label]} note={unit.maintenance.note} />
        </dl>
      </div>
      </div>

      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">{announcement}</p>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

const navLinks = [
  ['Workspace', '#features'],
  ['Interactive demo', '#demo'],
]

function Header() {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const buttonRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className="sticky top-0 z-40 border-b border-[#dce6ef] bg-white">
      <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between px-4 sm:h-18 sm:px-8 lg:px-12">
        <Brand />
        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {navLinks.map(([text, href]) => (
            <a key={href} href={href} className="inline-flex min-h-11 min-w-11 items-center justify-center text-[15px] font-medium text-[#17243A] hover:text-[#1351A1]">{text}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
        <a href="/login" className="inline-flex min-h-11 items-center rounded-lg bg-[#0b1d3a] px-4 text-sm font-semibold text-white hover:bg-[#18365f] sm:px-5">Sign in</a>
        <button
          ref={buttonRef}
          type="button"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[#17243A]/30 px-2.5 text-sm font-semibold md:hidden"
        >
          {open ? 'Close' : 'Menu'}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M5 5l14 14M19 5L5 19" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
        </div>
      </div>
      <nav id={menuId} aria-label="Mobile" hidden={!open} className="border-t border-slate-200 bg-white px-4 pb-4 md:hidden">
        <ul className="divide-y divide-[#DCE4EF]">
          {navLinks.map(([text, href]) => (
            <li key={href}>
              <a href={href} onClick={() => setOpen(false)} className="flex min-h-12 items-center text-base font-medium">{text}</a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function LandingPage() {
  return (
    <div id="top" className="plt-root min-h-screen">
      <style>{STYLES}</style>
      <Header />

      <main>
        <section aria-labelledby="hero-title" className="plt-hero plt-dark text-white">
          <div className="mx-auto grid max-w-[1280px] items-center gap-8 px-4 py-9 sm:px-8 sm:py-13 lg:grid-cols-[1fr_1.04fr] lg:gap-12 lg:px-12 lg:py-16">
            <div className="min-w-0">
              <p className="mb-5 flex items-center gap-2.5 text-xs font-bold tracking-[0.13em] text-[#aff3bf] uppercase">
                <span className="size-2 rounded-full bg-[#91efac]" aria-hidden="true" /> Property management for Kenya
              </p>
              <h1 id="hero-title" className="plt-display text-[clamp(2.7rem,6.4vw,5.75rem)] leading-[0.94] font-bold tracking-[-0.065em]">
                Every property.<br />
                <span className="text-[#a1f1b6]">Every door.</span>
              </h1>
              <p className="mt-5 max-w-[32rem] text-base leading-relaxed text-[#cfdbeb] sm:mt-7 sm:text-lg">
                Organize apartments by block, floor, and door. Set rents, give agents access to the right properties, and manage your portfolio from one workspace.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 sm:mt-8">
                <a href="#demo" className="inline-flex min-h-12 items-center gap-3 rounded-xl bg-[#a1f1b6] px-5 text-sm font-bold text-[#0b1d3a] hover:bg-[#c4f9d2] sm:text-base">Try the floor-plan demo <span aria-hidden="true">↗</span></a>
                <a href="#features" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-white hover:text-[#a1f1b6]">Explore the workspace <span aria-hidden="true">↓</span></a>
              </div>
            </div>

            <figure className="relative min-w-0 overflow-hidden rounded-[24px] border border-white/20 bg-[#173552] shadow-[0_26px_55px_#020b1f99] sm:rounded-[32px]">
              <img src={apartments} alt="Illustration of a contemporary Nairobi apartment building" fetchPriority="high" className="h-[clamp(18rem,49vw,34rem)] w-full object-cover object-[center_48%]" />
              <div aria-hidden="true" className="plt-photo pointer-events-none absolute inset-0" />
              <figcaption className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-3 gap-y-2 p-4 sm:p-6">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#c5daf2]">Sample property · Nairobi</p>
                  <strong className="plt-display mt-0.5 block text-xl font-bold text-white sm:text-2xl">Acacia Court</strong>
                </div>
                <a href="#demo" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/30 bg-[#0a203c] px-3 text-xs font-semibold text-white hover:bg-[#173e63] sm:px-4 sm:text-sm">Open floor plan <span aria-hidden="true">↗</span></a>
              </figcaption>
            </figure>
          </div>
        </section>

        <section id="features" aria-labelledby="features-title" className="scroll-mt-24 bg-white">
          <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-8 sm:py-17 lg:px-12">
            <h2 id="features-title" className="plt-display max-w-[23ch] text-[clamp(2rem,4vw,3.5rem)] leading-[1.03] font-bold tracking-[-0.052em]">One workspace for your entire portfolio.</h2>
            <ul className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-3 sm:gap-4">
              {FEATURES.map((feature) => (
                <li key={feature.title} className="flex min-w-0 flex-col rounded-2xl border border-[#dbe6f0] bg-white p-4 shadow-[0_5px_18px_#14375609] sm:p-5 lg:p-6">
                  <span className={'grid size-11 place-items-center rounded-xl ' + feature.theme} aria-hidden="true">
                    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">{feature.icon}</svg>
                  </span>
                  <h3 className="plt-display mt-4 text-lg leading-tight font-bold tracking-[-0.025em] lg:text-xl">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#44546B] lg:text-base">{feature.description}</p>
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
                    {feature.examples.map((example) => <span key={example} className={'rounded-md px-2 py-1 text-xs font-semibold ' + feature.theme}>{example}</span>)}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="demo-intro-title" className="border-y border-[#e0eaf3] bg-[#edf4fa]">
          <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-8 sm:py-17 lg:px-12">
            <div className="mb-6 grid gap-3 sm:mb-8 lg:grid-cols-[1fr_0.72fr] lg:items-end lg:gap-10">
              <h2 id="demo-intro-title" className="plt-display text-[clamp(2rem,4vw,3.55rem)] leading-[1.02] font-bold tracking-[-0.05em]">Take a look inside Acacia Court.</h2>
              <p className="max-w-lg text-sm leading-relaxed text-[#44546B] sm:text-base">Switch floors and select a unit. The sample floor plan shows occupancy, rent status, and open repairs for each door.</p>
            </div>
            <PropertyDemo />
          </div>
        </section>

        <section aria-labelledby="roadmap-title" className="bg-white">
          <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-8 sm:py-13 lg:px-12">
            <div className="plt-hero plt-dark grid gap-4 rounded-[24px] px-5 py-6 text-white sm:px-8 sm:py-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-8">
              <div>
                <p className="text-xs font-bold tracking-[0.12em] text-[#aff3bf] uppercase">What’s next</p>
                <h2 id="roadmap-title" className="plt-display mt-2 text-[clamp(1.6rem,3vw,2.5rem)] leading-[1.05] font-bold tracking-tight">From unit setup to daily operations.</h2>
              </div>
              <p className="max-w-xl text-sm leading-relaxed text-[#cfdbeb] sm:text-base">Tenant onboarding, M-Pesa reconciliation, utility billing, maintenance tracking, and notices are planned for the property workspace.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#dce6ef]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-7 gap-y-2 px-4 py-4 sm:px-8 sm:py-5 lg:px-12">
          <Brand />
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5">
            <a href="#features" className="inline-flex min-h-11 items-center text-sm font-semibold hover:text-[#1351A1]">Workspace</a>
            <a href="#demo" className="inline-flex min-h-11 items-center text-sm font-semibold hover:text-[#1351A1]">Interactive demo</a>
            <a href="#top" className="inline-flex min-h-11 items-center text-sm font-semibold hover:text-[#1351A1]">Back to top</a>
          </nav>
        </div>
      </footer>
    </div>
  )
}
