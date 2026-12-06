import { useState } from 'react'
import api, { apiErrorMessage } from './api'

const field = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5'

export default function OperatorRegistration({ onCancel, onCreated }) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    setSaving(true)
    try {
      const { data } = await api.post('/api/admin/operators', fields)
      onCreated(data)
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not create the account.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
      <div className="sm:col-span-2"><h2 className="text-lg font-bold">Register landlord or agent</h2><p className="mt-1 text-sm text-slate-600">Landlords create plots in their workspace. They can then assign registered agents by email.</p></div>
      <label className="text-sm font-semibold">Full name<input className={field} name="name" required maxLength={255} /></label>
      <label className="text-sm font-semibold">Email<input className={field} name="email" type="email" required maxLength={255} /></label>
      <label className="text-sm font-semibold">Role<select className={field} name="role"><option value="landlord">Landlord</option><option value="agent">Agent</option></select></label>
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2 sm:grid-cols-2">
        <p className="text-sm text-slate-700 sm:col-span-2">Choose a new password of at least 12 characters for this account. The landlord or agent will use it to sign in.</p>
        <label className="text-sm font-semibold">Create a password for this account<input className={field} name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required minLength={12} maxLength={72} /></label>
        <label className="text-sm font-semibold">Re-enter the new password<input className={field} name="password_confirmation" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required minLength={12} maxLength={72} /></label>
        <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2"><input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} /> Show passwords</label>
      </div>
      {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-2"><button disabled={saving} className="min-h-11 rounded-lg bg-[#10264a] px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Creating…' : 'Create account'}</button><button type="button" onClick={onCancel} disabled={saving} className="min-h-11 px-3 text-sm font-semibold">Cancel</button></div>
    </form>
  )
}
