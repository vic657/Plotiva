import { useEffect, useState } from 'react'
import api, { apiErrorMessage, getCurrentUser, signIn, signOut } from '../src/api'

const input = 'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3'
const action = 'min-h-11 rounded-lg bg-[#10264a] px-4 font-semibold text-white disabled:opacity-60'

export default function TenantInvitePage() {
  const token = window.location.hash.slice(1)
  const validToken = /^[a-f0-9]{64}$/.test(token)
  const [account, setAccount] = useState(null)
  const [checking, setChecking] = useState(validToken)
  const [existing, setExisting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!validToken) return
    let active = true
    getCurrentUser().then((user) => { if (active) setAccount(user) }).catch((failure) => {
      if (active && failure.response?.status !== 401) setError('Could not check your session. Refresh and try again.')
    }).finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [validToken])

  async function accept(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      if (!account && existing) {
        const user = await signIn(fields)
        setAccount(user)
      } else await api.get('/sanctum/csrf-cookie')

      await api.post('/tenant-invitations/accept', { ...fields, token })
      window.location.replace('/tenant')
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not accept this invitation. Please try again.'))
    } finally { setBusy(false) }
  }

  async function switchAccount() {
    setBusy(true)
    setError('')
    try {
      await signOut()
      setAccount(null)
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not sign out.'))
    } finally { setBusy(false) }
  }

  return <main className="grid min-h-screen place-items-center bg-[#0b1d3a] p-4 text-[#10264a]">
    <section className="w-full max-w-md rounded-2xl bg-white p-5 sm:p-8" aria-labelledby="invite-heading">
      <a href="/" className="text-sm font-semibold text-blue-800">Plotiva</a>
      <h1 id="invite-heading" className="mt-3 text-2xl font-bold">Accept your tenant invitation</h1>
      {!validToken && <p className="mt-3 text-sm">Ask your property manager for a new invitation link.</p>}
      {checking && <p role="status" className="mt-3 text-sm">Checking your session…</p>}
      {validToken && !checking && <form key={account?.id ?? String(existing)} onSubmit={accept} className="mt-4 grid gap-3 text-sm">
        {account ? <p>Signed in as <strong>{account.email}</strong>.</p> : <>
          <label>Invited email<input className={input} name="email" type="email" autoComplete="username" required /></label>
          <label>{existing ? 'Password' : 'Create a password'}<input className={input} name="password" type="password" autoComplete={existing ? 'current-password' : 'new-password'} minLength={existing ? undefined : 12} maxLength={72} required /></label>
          {!existing && <label>Confirm password<input className={input} name="password_confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label>}
        </>}
        <button className={action} disabled={busy}>{busy ? 'Please wait…' : account ? 'Accept invitation' : existing ? 'Sign in and accept' : 'Create account and accept'}</button>
        <button type="button" disabled={busy} className="min-h-10 font-semibold text-blue-800" onClick={account ? switchAccount : () => { setExisting(!existing); setError('') }}>{account ? 'Use a different account' : existing ? 'Create a tenant account' : 'I already have an account'}</button>
      </form>}
      {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
    </section>
  </main>
}
