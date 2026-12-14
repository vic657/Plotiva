import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster } from 'sonner'
import './index.css'
import LandingPage from '../pages/landingpage.jsx'
import AdminDashboard from '../pages/admin-dashboard.jsx'
import PlotWorkspace from '../pages/plot-workspace.jsx'
import SignInPage from '../pages/sign-in.jsx'
import TenantInvitePage from '../pages/tenant-invite.jsx'
import TenantDashboard from '../pages/tenant-dashboard.jsx'

const pages = { admin: AdminDashboard, workspace: PlotWorkspace, login: SignInPage, tenant: TenantDashboard, 'tenant-invite': TenantInvitePage }
const path = window.location.pathname.slice(1).replace(/\/$/, '')
const Page = Object.hasOwn(pages, path) ? pages[path] : LandingPage

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Page />
    <Toaster richColors closeButton position="bottom-right" />
  </StrictMode>,
)
