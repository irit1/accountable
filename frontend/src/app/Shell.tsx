import { BriefcaseBusiness, Building2, Columns3, LayoutDashboard, UsersRound } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useDateRefresh } from '../api/queries'

const navigation = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/organizations', label: 'Organizations', icon: Building2 },
  { path: '/contacts', label: 'Contacts', icon: UsersRound },
  { path: '/deals', label: 'Deals', icon: BriefcaseBusiness },
  { path: '/pipeline', label: 'Pipeline', icon: Columns3 },
]

export function Shell() {
  useDateRefresh()
  const location = useLocation()
  return <div className="app-shell">
    <aside className="navigation">
      <NavLink className="brand" to="/" aria-label="Accountable Dashboard"><span className="logo"><svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20 12 4l8 16h-5l-3-7-3 7Z" fill="currentColor" /><path d="m8 16 4 2 6-5" stroke="white" strokeWidth="2.1" /></svg></span><span className="wordmark">accountable<span>.</span></span></NavLink>
      <nav className="nav-items" aria-label="Main navigation">
        {navigation.map(({ path, label, icon: Icon }) => {
          const primary = path !== '/' && path !== '/pipeline'
          const search = primary && location.pathname !== path ? sessionStorage.getItem(`accountable-list-${path.slice(1)}`) ?? '' : location.pathname === path ? location.search : ''
          return <NavLink key={path} to={path + search} end={path === '/'} title={label} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
            <Icon size={22} strokeWidth={1.8} aria-hidden /><span>{label}</span>
          </NavLink>
        })}
      </nav>
    </aside>
    <main className="workspace"><Outlet /></main>
  </div>
}
