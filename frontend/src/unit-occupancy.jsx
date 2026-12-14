import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import api, { apiErrorMessage } from './api'
import HouseholdReport from './household-report'
import TenantInvite from './tenant-invite'

const field = 'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm'
const button = 'min-h-10 rounded-lg bg-[#10264a] px-4 text-sm font-semibold text-white disabled:opacity-60'
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Nairobi', dateStyle: 'short' }).format(new Date())

export default function UnitOccupancy({ endpoint, unit, onClose, onChange }) {
  const panel = useRef(null)
  const [history, setHistory] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [movingOut, setMovingOut] = useState(false)
  const [reportId, setReportId] = useState(null)
  const url = `${endpoint}/${unit.id}/occupancies`
  const active = history?.find((stay) => stay.move_out == null)
  const reportStay = history?.find((stay) => stay.id === reportId) ?? active

  useEffect(() => {
    panel.current?.focus()
    const controller = new AbortController()
    api.get(url, { signal: controller.signal }).then(({ data }) => setHistory(data)).catch((failure) => {
      if (!controller.signal.aborted) setLoadError(apiErrorMessage(failure, 'Could not load occupancy history.'))
    })
    return () => controller.abort()
  }, [url])

  async function save(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      if (movingOut) {
        const { data } = await api.patch(`${url}/${active.id}/move-out`, values)
        setHistory((current) => current.map((stay) => stay.id === data.id ? data : stay))
        setMovingOut(false)
        setReportId(data.id)
        onChange(false)
        toast.success('Move-out recorded. The unit is vacant.')
      } else {
        const { data } = await api.post(url, values)
        setHistory((current) => [data, ...current])
        setReportId(null)
        onChange(true)
        toast.success('Tenant moved in.')
      }
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not update occupancy. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  return <section ref={panel} tabIndex={-1} aria-labelledby="occupancy-title" className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 id="occupancy-title" className="font-bold">{active ? 'Household' : 'Occupancy'} · {unit.door_number}</h3>
      <button type="button" disabled={busy} onClick={onClose} className="min-h-10 px-2 text-sm font-semibold">Close</button>
    </div>
    {loadError && <p role="alert" className="text-sm text-red-700">{loadError}</p>}
    {!history && !loadError && <p role="status" className="text-sm">Loading occupancy…</p>}
    {active && <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm">
      <p className="font-semibold">{active.tenant_name} <span className="font-normal">· Occupied</span></p>
      <p className="mt-1 wrap-anywhere">{active.phone}{active.email ? ` · ${active.email}` : ''}</p>
      <p className="mt-1">Moved in {active.move_in}</p>
      <p className="mt-1">Configured rent: KSh {new Intl.NumberFormat('en-KE').format(unit.rent_amount ?? unit.monthly_rent)} · {unit.rent_period ?? 'monthly'}</p>
      {!movingOut && <button type="button" className="mt-2 min-h-10 font-semibold text-blue-800" onClick={() => { setError(''); setMovingOut(true) }}>Record move-out</button>}
      {!movingOut && <TenantInvite key={active.id} stay={active} url={`${url}/${active.id}/invite`} onUpdate={(fields) => setHistory((current) => current.map((stay) => stay.id === active.id ? { ...stay, ...fields } : stay))} />}
    </div>}
    {history && (!active || movingOut) && <form onSubmit={save} className="mt-3 grid gap-3 sm:grid-cols-2">
      {!movingOut && <>
        <label className="text-sm font-semibold">Tenant name<input className={field} name="tenant_name" required maxLength={255} /></label>
        <label className="text-sm font-semibold">Phone<input className={field} name="phone" type="tel" required maxLength={40} /></label>
        <label className="text-sm font-semibold">Email (optional)<input className={field} name="email" type="email" maxLength={255} /></label>
      </>}
      <label className="text-sm font-semibold">{movingOut ? 'Move-out date' : 'Move-in date'}
        <input className={field} key={movingOut ? 'out' : 'in'} name={movingOut ? 'move_out' : 'move_in'} type="date" required min={movingOut ? active.move_in : undefined} max={today()} defaultValue={today()} />
      </label>
      {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button className={button} disabled={busy}>{busy ? 'Saving…' : movingOut ? 'Confirm move-out' : 'Move tenant in'}</button>
        {movingOut && <button type="button" disabled={busy} onClick={() => { setMovingOut(false); setError('') }} className="px-2 text-sm font-semibold">Cancel</button>}
      </div>
    </form>}
    {reportStay && <>
      {reportStay.id !== active?.id && <p className="mt-3 wrap-anywhere text-sm">Former tenant contact: {reportStay.phone}{reportStay.email ? ` · ${reportStay.email}` : ''}</p>}
      <HouseholdReport key={reportStay.id} url={`${url}/${reportStay.id}/report`} stay={reportStay} today={today()} />
    </>}
    {history && <div className="mt-4 border-t border-slate-200 pt-3">
      <h4 className="text-sm font-bold">Occupancy history</h4>
      {history.length === 0 ? <p className="mt-1 text-sm text-slate-600">No recorded occupancy.</p> : <ul className="mt-1 divide-y divide-slate-200">
        {history.map((stay) => <li key={stay.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm"><span>{stay.tenant_name}</span><span className="text-slate-600">{stay.move_in} to {stay.move_out ?? 'present'}</span><button type="button" aria-pressed={reportStay?.id === stay.id} onClick={() => setReportId(stay.id)} className="min-h-9 rounded-lg px-2 font-semibold text-blue-800 aria-pressed:bg-blue-100">View report</button></li>)}
      </ul>}
    </div>}
  </section>
}
