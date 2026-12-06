import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import api, { apiErrorMessage, signIn, signOut } from '../src/api'
import OperatorRegistration from '../src/operator-registration'

const navigation = ['Overview', 'Organizations', 'Users']
const emptyOrganization = { name: '', contact_email: '', status: 'active' }
const button = 'inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-[#10264a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#204477] disabled:cursor-wait disabled:opacity-60'
const input = 'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900'
const date = new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeZone: 'Africa/Nairobi' })

function message(error) {
  return apiErrorMessage(error, 'Could not complete the request. Please try again.')
}

function OrganizationForm({ organization, onCancel, onSave }) {
  const [values, setValues] = useState(organization)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (organization.id) {
        await api.put(`/api/admin/organizations/${organization.id}`, values)
      } else {
        await api.post('/api/admin/organizations', values)
      }
      onSave()
    } catch (failure) {
      setError(message(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
      <h2 className="text-lg font-bold sm:col-span-2">{organization.id ? 'Edit organization' : 'New organization'}</h2>
      <label className="text-sm font-semibold">Organization name<input className={input} required maxLength={255} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} /></label>
      <label className="text-sm font-semibold">Contact email<input className={input} type="email" required maxLength={255} value={values.contact_email} onChange={(event) => setValues({ ...values, contact_email: event.target.value })} /></label>
      <label className="text-sm font-semibold">Status<select className={input} value={values.status} onChange={(event) => setValues({ ...values, status: event.target.value })}><option value="active">Active</option><option value="archived">Archived</option></select></label>
      {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-2"><button className={button} disabled={busy}>{busy ? 'Saving…' : 'Save organization'}</button><button type="button" className="cursor-pointer px-3 text-sm font-semibold" onClick={onCancel} disabled={busy}>Cancel</button></div>
    </form>
  )
}

function Directory({ rows, users = false, onEdit }) {
  if (!rows.length) return <p className="p-6 text-sm text-slate-600">{users ? 'No users found.' : 'No organizations yet.'}</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-slate-600"><tr>
          <th scope="col" className="p-4 font-semibold">Name</th>
          <th scope="col" className="p-4 font-semibold">{users ? 'Email' : 'Contact email'}</th>
          <th scope="col" className="p-4 font-semibold">{users ? 'Joined' : 'Status'}</th>
          {onEdit && <th scope="col" className="p-4"><span className="sr-only">Actions</span></th>}
        </tr></thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row" className="p-4 font-semibold">{row.name}</th>
              <td className="p-4">{users ? row.email : row.contact_email}</td>
              <td className="p-4">{users ? date.format(new Date(row.created_at)) : <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${row.status === 'active' ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>{row.status}</span>}</td>
              {onEdit && <td className="p-4"><button type="button" aria-label={`Edit ${row.name}`} className="min-h-10 cursor-pointer font-semibold text-blue-800 hover:underline" onClick={() => onEdit(row)}>Edit</button></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function AdminDashboard() {
  const [session, setSession] = useState('loading')
  const [overview, setOverview] = useState(null)
  const [section, setSection] = useState('Overview')
  const [directory, setDirectory] = useState(null)
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [editing, setEditing] = useState(null)
  const [registering, setRegistering] = useState(false)
  const [error, setError] = useState('')
  const [directoryError, setDirectoryError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    api.get('/api/admin/overview', { signal: controller.signal }).then(({ data }) => {
      setOverview(data)
      setSession('ready')
    }).catch((failure) => {
      if (controller.signal.aborted) return
      if (failure.response?.status === 401) setSession('guest')
      else if (failure.response?.status === 403) setSession('denied')
      else {
        setError(message(failure))
        setSession((current) => current === 'ready' ? current : 'error')
      }
    })
    return () => controller.abort()
  }, [revision])

  useEffect(() => {
    if (session !== 'ready' || section === 'Overview') return
    const controller = new AbortController()
    api.get(`/api/admin/${section.toLowerCase()}`, { params: { page }, signal: controller.signal })
      .then(({ data }) => setDirectory({ section, page, revision, data }))
      .catch((failure) => {
        if (controller.signal.aborted) return
        if (failure.response?.status === 401) setSession('guest')
        else if (failure.response?.status === 403) setSession('denied')
        else setDirectoryError(message(failure))
      })
    return () => controller.abort()
  }, [session, section, page, revision])

  async function handleLogin(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await signIn(Object.fromEntries(new FormData(event.currentTarget)))
      setSession('loading')
      setRevision((current) => current + 1)
    } catch (failure) {
      setError(message(failure))
    } finally {
      setBusy(false)
    }
  }

  async function handleLogout() {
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

  function selectSection(next) {
    setEditing(null)
    setRegistering(false)
    setNotice('')
    setDirectoryError('')
    setPage(1)
    setSection(next)
  }

  if (session !== 'ready') return (
    <main className="grid min-h-screen place-items-center bg-[#0b1d3a] p-5 text-[#10264a]">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl sm:p-9">
        <a href="/" className="text-sm font-semibold text-blue-800">← Back to Plotiva</a>
        <h1 className="mt-6 text-3xl font-bold tracking-tight">Platform administration</h1>
        {session === 'loading' && <p role="status" className="mt-4">Checking your session…</p>}
        {session === 'guest' && <form onSubmit={handleLogin} className="mt-6 grid gap-4">
          <label className="text-sm font-semibold">Email<input className={input} type="email" name="email" autoComplete="username" required /></label>
          <label className="text-sm font-semibold">Password<input className={input} type="password" name="password" autoComplete="current-password" required /></label>
          <button disabled={busy} className={button}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>}
        {session === 'denied' && <div className="mt-5 space-y-4"><p>Your account does not have platform administrator access.</p><button className={button} onClick={handleLogout} disabled={busy}>Sign out</button></div>}
        {session === 'error' && <button className={`mt-5 ${button}`} onClick={() => { setError(''); setSession('loading'); setRevision((current) => current + 1) }}>Retry</button>}
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
      </div>
    </main>
  )

  const results = directory?.section === section && directory.page === page && directory.revision === revision ? directory.data : null
  return (
    <div className="min-h-screen bg-[#f3f6fb] text-[#10264a] lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="bg-[#0b1d3a] px-4 py-5 text-white lg:min-h-screen lg:px-5 lg:py-8">
        <a href="/" className="inline-flex items-center gap-2 text-xl font-bold"><span aria-hidden="true" className="size-2 rounded-full bg-emerald-300" />Plotiva</a>
        <p className="mt-2 text-sm text-slate-300">Platform administration</p>
        <nav aria-label="Admin navigation" className="mt-5 flex flex-wrap gap-2 lg:mt-9 lg:grid">
          {navigation.map((item) => <button key={item} type="button" aria-current={section === item ? 'page' : undefined} onClick={() => selectSection(item)} className="min-h-11 cursor-pointer rounded-lg px-3 text-left text-sm font-semibold text-slate-200 hover:bg-white/10 aria-[current=page]:bg-emerald-100 aria-[current=page]:text-emerald-950">{item}</button>)}
        </nav>
      </aside>
      <main className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div><p className="text-sm text-slate-600">Platform administrator · {overview.administrator.name}</p><h1 className="mt-1 text-3xl font-bold tracking-tight">{section}</h1></div>
          <button className={button} onClick={handleLogout} disabled={busy}>Sign out</button>
        </header>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
        {section === 'Overview' ? <>
          <dl className="grid gap-3 sm:grid-cols-3">
            {[['Organizations', overview.organizations], ['Active organizations', overview.active_organizations], ['Registered users', overview.users]].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5"><dt className="text-sm text-slate-600">{label}</dt><dd className="mt-2 text-4xl font-bold tabular-nums">{value.toLocaleString('en-KE')}</dd></div>)}
          </dl>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 p-5"><h2 className="text-lg font-bold">Recent organizations</h2><button type="button" className="min-h-11 cursor-pointer text-sm font-semibold text-blue-800 hover:underline" onClick={() => selectSection('Organizations')}>View organizations →</button></div>
            <Directory rows={overview.recent_organizations} />
          </section>
        </> : <>
          {section === 'Users' && (registering ? <OperatorRegistration onCancel={() => setRegistering(false)} onCreated={(account) => {
            setRegistering(false)
            setPage(1)
            setNotice(`${account.name} can now sign in as ${account.role}. Share the sign-in email ${account.email} and the password you entered directly with them.`)
            toast.success('Account created.')
            setRevision((current) => current + 1)
          }} /> : <button className={button} onClick={() => { setNotice(''); setRegistering(true) }}>Register landlord or agent</button>)}
          {section === 'Organizations' && !editing && <button className={button} onClick={() => { setNotice(''); setEditing(emptyOrganization) }}>New organization</button>}
          {editing && <OrganizationForm key={editing.id ?? 'new'} organization={editing} onCancel={() => setEditing(null)} onSave={() => {
            if (!editing.id) setPage(1)
            setEditing(null)
            setDirectoryError('')
            toast.success('Organization saved.')
            setRevision((current) => current + 1)
          }} />}
          <section aria-label={section + ' directory'} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {directoryError ? <div className="flex items-center gap-4 p-5"><p role="alert" className="text-red-700">{directoryError}</p><button className={button} onClick={() => { setDirectoryError(''); setRevision((current) => current + 1) }}>Retry</button></div> : results ? <>
              <Directory rows={results.data} users={section === 'Users'} onEdit={section === 'Organizations' ? setEditing : undefined} />
              {results.last_page > 1 && <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 p-4 text-sm"><button className={button} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {results.last_page}</span><button className={button} disabled={page >= results.last_page} onClick={() => setPage(page + 1)}>Next</button></div>}
            </> : <p role="status" className="p-5">Loading {section.toLowerCase()}…</p>}
          </section>
        </>}
      </main>
    </div>
  )
}
