import axios from 'axios'
import { toast } from 'sonner'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: { Accept: 'application/json' },
  withCredentials: true,
  withXSRFToken: true,
})

api.interceptors.response.use(undefined, (error) => {
  const status = error.response?.status
  if (!axios.isCancel(error) && (status >= 500 || !error.response)) {
    if (import.meta.env.DEV) {
      console.error('Plotiva API request failed', { status, method: error.config?.method, code: error.code })
    }
    toast.error(status >= 500 ? 'Plotiva could not complete the request.' : 'Could not reach Plotiva.', {
      id: status >= 500 ? 'plotiva-server-error' : 'plotiva-network-error',
    })
  }
  return Promise.reject(error)
})

export function apiErrorMessage(error, fallback) {
  const status = error.response?.status
  if (status === 419) return 'Your session expired. Refresh the page and sign in again.'
  if (status === 429) return 'Too many attempts. Wait a minute and try again.'
  if (status === 403) return 'You do not have permission to do this.'
  if (status === 422) {
    const detail = Object.values(error.response.data?.errors ?? {}).flat().find((text) => typeof text === 'string')
    return detail || fallback
  }
  return fallback
}

export async function signIn(credentials) {
  await api.get('/sanctum/csrf-cookie')
  await api.post('/login', credentials)
  return getCurrentUser()
}

export async function getCurrentUser() {
  const { data } = await api.get('/api/user')
  return data
}

export async function signOut() {
  try {
    await api.post('/logout')
  } catch (error) {
    if (error.response?.status !== 419) throw error
    await api.get('/sanctum/csrf-cookie')
    await api.post('/logout')
  }
}

export default api
