import { useEffect, useState } from 'react'
import { apiErrorMessage, getCurrentUser, signIn, signOut } from '../src/api'
import logo from '../src/assets/plotiva-logo.png'

const field = 'mt-1.5 block min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base'
const primary = 'min-h-11 rounded-lg bg-[#10264a] px-4 text-sm font-semibold text-white hover:bg-[#204477] disabled:opacity-60'

function openDashboard(user) {
  if (user.dashboard === 'admin') window.location.replace('/admin')
  else if (user.dashboard === 'workspace') window.location.replace('/workspace')
  else if (user.dashboard === 'tenant') window.location.replace('/tenant')
  else return false
  return true
}

export default function SignInPage() {
  const [status, setStatus] = useState('checking')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getCurrentUser().then((user) => {
      if (active && !openDashboard(user)) setStatus('unassigned')
    }).catch((failure) => {
      if (!active) return
      if (failure.response?.status !== 401) setError('Could not check your session. You can try signing in below.')
      setStatus('guest')
    })
    return () => { active = false }
  }, [])

  async function submit(event) {
    event.preventDefault()
    const credentials = Object.fromEntries(new FormData(event.currentTarget))
    setStatus('submitting')
    setError('')
    try {
      const user = await signIn(credentials)
      if (!openDashboard(user)) setStatus('unassigned')
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not sign in. Please try again.'))
      setStatus('guest')
    }
  }

  async function useDifferentAccount() {
    setStatus('signing-out')
    setError('')
    try {
      await signOut()
      setStatus('guest')
    } catch (failure) {
      if (failure.response?.status === 401) setStatus('guest')
      else {
        setError('Could not sign out. Please try again.')
        setStatus('unassigned')
      }
    }
  }

  return <main className="grid min-h-screen place-items-center bg-[#0b1d3a] p-4 text-[#10264a]">
    <section aria-labelledby="sign-in-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl sm:p-8">
      <a href="/" aria-label="Back to Plotiva"><img src={logo} alt="Plotiva" className="h-auto w-28" /></a>
      <h1 id="sign-in-title" className="mt-5 text-2xl font-bold tracking-tight">Sign in to Plotiva</h1>
      {(status === 'guest' || status === 'submitting') && <form onSubmit={submit} className="mt-5 grid gap-4">
        <label className="text-sm font-semibold">Email<input className={field} type="email" name="email" autoComplete="username" required /></label>
        <label className="text-sm font-semibold">Password<input className={field} type="password" name="password" autoComplete="current-password" required /></label>
        <button className={primary} disabled={status === 'submitting'}>{status === 'submitting' ? 'Signing in…' : 'Sign in'}</button>
      </form>}
      {status === 'checking' && <p className="mt-4 text-sm" role="status">Checking your session…</p>}
      {(status === 'unassigned' || status === 'signing-out') && <div className="mt-4 space-y-3 text-sm">
        <p>This account has no dashboard access. Contact your Plotiva administrator.</p>
        <button className={primary} disabled={status === 'signing-out'} onClick={useDifferentAccount}>Use a different account</button>
      </div>}
      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}
    </section>
  </main>
}
