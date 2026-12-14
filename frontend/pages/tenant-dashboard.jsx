import { useEffect, useState } from 'react'
import api, { apiErrorMessage, signOut } from '../src/api'
import HouseholdReport from '../src/household-report'

export default function TenantDashboard() {
  const [stays, setStays] = useState(null)
  const [selected, setSelected] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    api.get('/api/tenant/tenancies', { signal: controller.signal }).then(({ data }) => {
      setStays(data)
      setSelected(data.length ? String(data[0].id) : '')
    }).catch((failure) => {
      if (controller.signal.aborted) return
      if (failure.response?.status === 401) window.location.replace('/login')
      else setError(apiErrorMessage(failure, 'Could not load your tenancies.'))
    })
    return () => controller.abort()
  }, [revision])

  async function logout() {
    setBusy(true)
    setError('')
    try {
      await signOut()
      window.location.replace('/')
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not sign out. Please try again.'))
      setBusy(false)
    }
  }

  const stay = stays?.find((record) => String(record.id) === selected)
  return <div className="min-h-screen bg-[#f3f6fb] text-[#10264a]">
    <header className="bg-[#0b1d3a] text-white"><div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3"><a href="/" className="text-lg font-bold">Plotiva</a><button type="button" disabled={busy} onClick={logout} className="min-h-10 rounded-lg border border-white/30 px-3 text-sm font-semibold">Sign out</button></div></header>
    <main className="mx-auto max-w-4xl p-4 sm:p-6">
      <h1 className="text-2xl font-bold tracking-tight">My tenancy</h1>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {!stays && !error && <p role="status" className="mt-3 text-sm">Loading your tenancy…</p>}
      {!stays && error && <button className="mt-3 font-semibold text-blue-800" onClick={() => { setError(''); setRevision((value) => value + 1) }}>Retry</button>}
      {stays?.length === 0 && <p className="mt-3 text-sm">Your property manager can send you an invitation to link your tenancy.</p>}
      {stays?.length > 1 && <label className="mt-3 block max-w-md text-sm font-semibold">Choose tenancy<select className="mt-1 block min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2" value={selected} onChange={(event) => setSelected(event.target.value)}>
        {stays.map((record) => <option key={record.id} value={record.id}>{record.property} · {record.block ? record.block + ' · ' : ''}{record.door} · {record.move_in}</option>)}
      </select></label>}
      {stay && <>
        <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
          <h2 className="font-bold">{stay.property} · {stay.block ? stay.block + ' · ' : ''}Unit {stay.door}</h2>
          {stay.move_out && <p className="mt-1 text-sm text-slate-600">Past tenancy · read-only statement</p>}
        </div>
        <HouseholdReport key={stay.id} stay={stay} url={`/api/tenant/tenancies/${stay.id}/report`} readOnly />
      </>}
    </main>
  </div>
}
