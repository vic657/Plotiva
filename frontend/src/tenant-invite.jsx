import { useState } from 'react'
import { toast } from 'sonner'
import api, { apiErrorMessage } from './api'

export default function TenantInvite({ stay, url, onUpdate }) {
  const [email, setEmail] = useState(stay.email ?? '')
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (stay.tenant_user_id) return <p className="mt-3 text-sm font-semibold text-emerald-900">Tenant dashboard connected</p>

  async function change(event, revoke = false) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (revoke) {
        await api.delete(url)
        setLink('')
        onUpdate({ invite_expires_at: null })
        toast.success('Invitation revoked.')
      } else {
        const { data } = await api.post(url, { email })
        setLink(new URL(`/tenant-invite#${data.token}`, window.location.origin).href)
        onUpdate({ email: email.trim().toLowerCase(), invite_expires_at: data.expires_at })
      }
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not update the tenant invitation.'))
    } finally {
      setBusy(false)
    }
  }

  const hasInvite = Boolean(stay.invite_expires_at)

  return <form onSubmit={change} className="mt-3 rounded-lg border border-emerald-200 bg-white p-3 text-sm">
    <p className="font-bold">Invite tenant</p>
    <p className="mt-1 text-slate-600">Create a one-time link and share it privately on WhatsApp. A new link replaces the previous one.</p>
    <label className="mt-2 block font-semibold">Tenant sign-in email<input className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-2" type="email" required maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
    <div className="mt-2 flex flex-wrap gap-2">
      <button className="min-h-10 rounded-lg bg-[#10264a] px-3 font-semibold text-white disabled:opacity-60" disabled={busy}>{hasInvite ? 'Replace invite link' : 'Create invite link'}</button>
      {hasInvite && <button type="button" className="min-h-10 px-2 font-semibold text-red-700" disabled={busy} onClick={(event) => change(event, true)}>Revoke link</button>}
    </div>
    {hasInvite && <p className="mt-2 text-slate-600">Link expiry {new Intl.DateTimeFormat('en-KE', { timeZone: 'Africa/Nairobi', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(stay.invite_expires_at))} EAT.</p>}
    {link && <div className="mt-2 flex flex-wrap gap-2">
      <input aria-label="Private tenant invite link" className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-300 px-2" value={link} readOnly onFocus={(event) => event.target.select()} />
      <button type="button" className="min-h-10 rounded border border-slate-300 px-2 font-semibold" onClick={async () => {
        try { await navigator.clipboard.writeText(link); toast.success('Invite link copied.') }
        catch { setError('Select and copy the link manually.') }
      }}>Copy link</button>
    </div>}
    {error && <p className="mt-2 text-red-700" role="alert">{error}</p>}
  </form>
}
