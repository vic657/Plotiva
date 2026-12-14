import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import api, { apiErrorMessage } from './api'

const categories = { rent: 'Rent', water: 'Water', garbage: 'Garbage' }
const currency = new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' })
const money = (cents) => currency.format(cents / 100)
const field = 'mt-1 block min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2'

export default function HouseholdReport({ url, stay, today, readOnly = false }) {
  const [entries, setEntries] = useState(null)
  const [available, setAvailable] = useState([])
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const attempt = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    api.get(url, { signal: controller.signal }).then(({ data }) => {
      setEntries(data.entries)
      setAvailable(data.categories)
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(apiErrorMessage(failure, 'Could not load the household report.'))
    })
    return () => controller.abort()
  }, [url, revision])

  async function save(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    const signature = JSON.stringify(data)
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() }
    setBusy(true)
    setError('')
    try {
      const { data: entry } = await api.post(url, { ...data, request_key: attempt.current.key })
      setEntries((current) => [entry, ...current.filter((item) => item.id !== entry.id)])
      attempt.current = null
      setShowForm(false)
      toast.success('Household entry recorded.')
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not save the entry. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  const reportedCategories = [...new Set([...available, ...(entries ?? []).map((entry) => entry.category)])]
  const totals = reportedCategories.map((category) => {
    let charges = 0
    let payments = 0
    for (const entry of entries ?? []) {
      if (entry.category !== category) continue
      if (entry.kind === 'charge') charges += entry.amount_cents
      else payments += entry.amount_cents
    }
    return { category, charges, payments }
  })
  const due = totals.reduce((sum, row) => sum + Math.max(0, row.charges - row.payments), 0)
  const credits = totals.reduce((sum, row) => sum + Math.max(0, row.payments - row.charges), 0)
  const payments = totals.reduce((sum, row) => sum + row.payments, 0)
  const activity = [...(entries ?? [])].sort((left, right) => right.entry_date.localeCompare(left.entry_date) || right.id - left.id)

  return <section className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Household report">
    <div className="flex flex-wrap items-center justify-between gap-3 bg-[#10264a] px-4 py-4 text-white sm:px-5">
      <div><h4 className="text-lg font-bold">Household report</h4><p className="mt-1 text-sm text-slate-200">{stay.tenant_name} · {stay.move_in} to {stay.move_out ?? 'present'}</p></div>
      {entries && !readOnly && !showForm && <button type="button" onClick={() => { setError(''); setShowForm(true) }} className="min-h-10 rounded-lg bg-emerald-200 px-3 text-sm font-semibold text-[#10264a] hover:bg-emerald-100">Add charge or payment</button>}
    </div>
    <div className="p-3 sm:p-5">
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    {!entries && (error ? <button type="button" className="mt-2 text-sm font-semibold text-blue-800" onClick={() => { setError(''); setRevision((value) => value + 1) }}>Retry report</button> : <p role="status" className="mt-2 text-sm">Loading report…</p>)}
    {entries && <>
      <dl className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl bg-amber-50 p-3 text-amber-950"><dt className="text-xs font-semibold">Outstanding balance</dt><dd className="mt-1 text-xl font-bold tabular-nums" data-testid="household-due">{money(due)}</dd></div>
        <div className="rounded-xl bg-emerald-50 p-3 text-emerald-950"><dt className="text-xs font-semibold">Payments received</dt><dd className="mt-1 text-xl font-bold tabular-nums">{money(payments)}</dd></div>
        <div className="rounded-xl bg-slate-100 p-3"><dt className="text-xs font-semibold">Credits</dt><dd className="mt-1 text-xl font-bold tabular-nums">{money(credits)}</dd></div>
      </dl>
      {available.length === 1 && <p className="mt-3 text-sm text-slate-600">Short-stay tenancy · rent only{reportedCategories.length > 1 ? ' for new entries. Previously recorded bills remain in the report.' : ''}</p>}
      <div className={`mt-3 grid gap-2 ${reportedCategories.length > 1 ? 'sm:grid-cols-3' : ''}`}>
        {totals.map(({ category, charges, payments }) => {
          const paidPercent = charges ? Math.min(100, Math.round(payments / charges * 100)) : 0
          return <section key={category} aria-label={categories[category]} className="min-w-0 rounded-xl border border-slate-200 p-3 text-sm">
            <h5 className="font-bold">{categories[category]}</h5>
            <div className="my-2 h-2 overflow-hidden rounded-full bg-slate-100" role="meter" aria-label={`${categories[category]} charges covered`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={paidPercent}>
              <div className="h-full rounded-full bg-emerald-600" style={{ width: `${paidPercent}%` }} />
            </div>
            <dl className="space-y-1 text-slate-600">
              <div className="flex flex-wrap justify-between gap-x-2"><dt>Charged</dt><dd className="tabular-nums">{money(charges)}</dd></div>
              <div className="flex flex-wrap justify-between gap-x-2"><dt>Paid</dt><dd className="tabular-nums">{money(payments)}</dd></div>
              <div className="flex flex-wrap justify-between gap-x-2 border-t border-slate-100 pt-1 font-semibold text-slate-900"><dt>{charges >= payments ? 'Due' : 'Credit'}</dt><dd className="tabular-nums">{money(Math.abs(charges - payments))}</dd></div>
            </dl>
          </section>
        })}
      </div>
      {showForm && <form className="mt-3 grid gap-3 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2" onSubmit={save}>
        <label>Category<select className={field} name="category">{available.map((key) => <option key={key} value={key}>{categories[key]}</option>)}</select></label>
        <label>Entry type<select className={field} name="kind"><option value="charge">Charge</option><option value="payment">Payment</option></select></label>
        <label>Amount (KSh)<input className={field} name="amount" type="number" min="0.01" max="999999999.99" step="0.01" required /></label>
        <label>Date<input className={field} name="entry_date" type="date" min={stay.move_in} max={today} defaultValue={today} required /></label>
        <label className="sm:col-span-2">Note or payment reference<input className={field} name="note" maxLength={255} /></label>
        <div className="flex gap-3 sm:col-span-2"><button className="min-h-10 rounded-lg bg-[#10264a] px-3 font-semibold text-white disabled:opacity-60" disabled={busy}>{busy ? 'Saving…' : 'Save entry'}</button><button type="button" disabled={busy} onClick={() => { setError(''); setShowForm(false) }}>Cancel</button></div>
      </form>}
      <h5 className="mt-4 text-sm font-bold">Charges and payments</h5>
      {!activity.length ? <p className="mt-1 text-sm text-slate-600">No charges or payments recorded for this tenancy.</p> : <ul className="mt-1 divide-y divide-slate-100">
        {activity.map((entry) => <li key={entry.id} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-2 text-sm">
          <div><p className="font-semibold">{categories[entry.category]} · {entry.kind === 'charge' ? 'Charge' : 'Payment'}</p><p className="wrap-anywhere text-slate-600">{entry.entry_date}{entry.note ? ` · ${entry.note}` : ''}</p></div>
          <span className="font-semibold tabular-nums">{money(entry.amount_cents)}</span>
        </li>)}
      </ul>}
    </>}
    </div>
  </section>
}
