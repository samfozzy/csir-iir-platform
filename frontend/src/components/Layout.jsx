import { NavLink, useNavigate } from 'react-router-dom';
import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api.js';
import Footer from './Footer.jsx';

const NAV_BY_ROLE = {
  project_lead: [
    { to: '/', label: 'Dashboard' },
    { to: '/projects', label: 'My Projects' },
    { to: '/proposals', label: 'Grant Proposals' },
    { to: '/requisitions', label: 'Fund Requests' },
    { to: '/purchase-orders', label: 'Purchase Orders' },
    { to: '/retirements', label: 'Retirements' },
    { to: '/closures', label: 'Project Closures' },
    { to: '/innovations', label: 'Innovations & IP' },
    { to: '/ext/repository', label: 'Knowledge Repository' },
    { to: '/leave', label: 'My Leave' },
  ],
  director: [
    { to: '/', label: 'Dashboard' },
    { to: '/projects', label: 'Projects' },
    { to: '/proposals', label: 'Grant Proposals' },
    { to: '/requisitions', label: 'Fund Requests' },
    { to: '/purchase-orders', label: 'Purchase Orders' },
    { to: '/retirements', label: 'Retirements' },
    { to: '/closures', label: 'Project Closures' },
    { to: '/reports', label: 'Financial Reports' },
    { to: '/ext/advisories', label: 'Advisory Bulletins' },
    { to: '/ext/queries', label: 'Farmer Queries' },
    { to: '/leave', label: 'My Leave' },
  ],
  accountant: [
    { to: '/', label: 'Dashboard' },
    { to: '/requisitions', label: 'Fund Requests' },
    { to: '/purchase-orders', label: 'Purchase Orders' },
    { to: '/retirements', label: 'Retirements' },
    { to: '/closures', label: 'Project Closures' },
    { to: '/projects', label: 'Projects' },
    { to: '/vendors', label: 'Vendors' },
    { to: '/reports', label: 'GIFMIS Export' },
    { to: '/leave', label: 'My Leave' },
  ],
  cashier: [
    { to: '/', label: 'Dashboard' },
    { to: '/requisitions', label: 'Disbursement Queue' },
    { to: '/purchase-orders', label: 'Vendor Payments' },
    { to: '/leave', label: 'My Leave' },
  ],
  auditor: [
    { to: '/', label: 'Dashboard' },
    { to: '/requisitions', label: 'Fund Requests' },
    { to: '/purchase-orders', label: 'Purchase Orders' },
    { to: '/retirements', label: 'Retirements' },
    { to: '/closures', label: 'Project Closures' },
    { to: '/projects', label: 'Projects' },
    { to: '/assets', label: 'Asset Register' },
    { to: '/samples', label: 'Samples' },
    { to: '/reports', label: 'Financial Reports' },
    { to: '/leave', label: 'My Leave' },
  ],
  registry: [
    { to: '/', label: 'Dashboard' },
    { to: '/projects', label: 'Project Register' },
    { to: '/projects/new', label: 'Log New Project' },
    { to: '/vendors', label: 'Vendors' },
    { to: '/purchase-orders', label: 'Purchase Orders' },
    { to: '/assets', label: 'Asset Register' },
    { to: '/clients', label: 'Lab Clients' },
    { to: '/samples', label: 'Samples' },
    { to: '/innovations', label: 'Innovations & IP' },
    { to: '/ext/repository', label: 'Knowledge Repository' },
    { to: '/ext/monitoring', label: 'Environmental Monitoring' },
    { to: '/closures', label: 'Project Closures' },
    { to: '/leave', label: 'My Leave' },
  ],
  hr: [
    { to: '/', label: 'Dashboard' },
    { to: '/staff', label: 'Staff Accounts' },
    { to: '/leave', label: 'Leave Requests' },
    { to: '/assets', label: 'Asset Register' },
    { to: '/closures', label: 'Project Closures' },
  ],
  lab_analyst: [
    { to: '/', label: 'Dashboard' },
    { to: '/samples', label: 'Samples & Tests' },
    { to: '/assets', label: 'Lab Equipment' },
    { to: '/leave', label: 'My Leave' },
  ],
  quality_manager: [
    { to: '/', label: 'Dashboard' },
    { to: '/samples', label: 'Samples & Tests' },
    { to: '/clients', label: 'Lab Clients' },
    { to: '/assets', label: 'Lab Equipment' },
    { to: '/leave', label: 'My Leave' },
  ],
  extension_officer: [
    { to: '/', label: 'Dashboard' },
    { to: '/ext/queries', label: 'Farmer Queries' },
    { to: '/ext/advisories', label: 'Advisory Bulletins' },
    { to: '/leave', label: 'My Leave' },
  ],
  information_officer: [
    { to: '/', label: 'Dashboard' },
    { to: '/ext/repository', label: 'Knowledge Repository' },
    { to: '/ext/monitoring', label: 'Environmental Monitoring' },
    { to: '/innovations', label: 'Innovations & IP' },
    { to: '/leave', label: 'My Leave' },
  ],
  administration_officer: [
    { to: '/', label: 'My Queue' },
    { to: '/requisitions', label: 'Fund Requests' },
    { to: '/leave', label: 'My Leave' },
  ],
  procurement_officer: [
    { to: '/', label: 'My Queue' },
    { to: '/requisitions', label: 'Fund Requests' },
    { to: '/leave', label: 'My Leave' },
  ],
  accountable_imprest_officer: [
    { to: '/', label: 'My Queue' },
    { to: '/requisitions', label: 'Fund Requests' },
    { to: '/leave', label: 'My Leave' },
  ],
  payroll_officer: [
    { to: '/', label: 'My Queue' },
    { to: '/requisitions', label: 'Fund Requests' },
    { to: '/leave', label: 'My Leave' },
  ],
  admin: [
    { to: '/', label: 'Dashboard' },
    { to: '/projects', label: 'Projects' },
    { to: '/proposals', label: 'Grant Proposals' },
    { to: '/requisitions', label: 'Fund Requests' },
    { to: '/purchase-orders', label: 'Purchase Orders' },
    { to: '/retirements', label: 'Retirements' },
    { to: '/closures', label: 'Project Closures' },
    { to: '/vendors', label: 'Vendors' },
    { to: '/assets', label: 'Asset Register' },
    { to: '/clients', label: 'Lab Clients' },
    { to: '/samples', label: 'Samples' },
    { to: '/innovations', label: 'Innovations & IP' },
    { to: '/ext/advisories', label: 'Advisory Bulletins' },
    { to: '/ext/queries', label: 'Farmer Queries' },
    { to: '/ext/repository', label: 'Knowledge Repository' },
    { to: '/ext/monitoring', label: 'Environmental Monitoring' },
    { to: '/leave', label: 'Leave Requests' },
    { to: '/reports', label: 'Financial Reports' },
    { to: '/staff', label: 'Staff Accounts' },
  ],
};

export default function Layout({ children }) {
  const { user, institute, logout, roleLabel } = useAuth();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const loadNotifications = useCallback(() => {
    api.get('/notifications').then(setNotifications).catch(() => {});
  }, []);

  useEffect(() => {
    loadNotifications();
    const id = setInterval(loadNotifications, 20000);
    return () => clearInterval(id);
  }, [loadNotifications]);

  const unread = notifications.filter(n => !n.read).length;
  const nav = NAV_BY_ROLE[user?.role] || [];
  const instituteLabel = institute ? institute.code : 'Council';

  return (
    <div className="min-h-screen bg-paper">
      <div className="flex">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-ink/10 bg-forest-600 text-white md:flex md:min-h-screen">
          <div className="flex items-center gap-3 px-6 py-6">
            <img src="/csir-logo.png" alt="CSIR logo" className="h-11 w-11 shrink-0 rounded-full bg-white p-0.5" />
            <div>
              <p className="font-display text-base font-semibold leading-tight">CSIR &ndash; {instituteLabel}</p>
              <p className="mt-0.5 text-[11px] uppercase tracking-[0.14em] text-forest-100/70">Institutional Platform</p>
            </div>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto px-3">
            {nav.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `focus-ring block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive ? 'bg-white/10 text-white' : 'text-forest-100/80 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="border-t border-white/10 px-6 py-4">
            <p className="text-sm font-medium">{user?.name}</p>
            <p className="text-xs text-forest-100/70">{roleLabel}{institute ? ` · ${institute.code}` : ''}</p>
            <button
              onClick={() => { logout(); navigate('/login'); }}
              className="focus-ring mt-3 text-xs font-semibold text-ochre-100 hover:text-white"
            >
              Sign out
            </button>
          </div>
        </aside>

        <div className="flex-1">
          <header className="flex items-center justify-between border-b border-ink/10 bg-white px-5 py-3.5 md:px-8">
            <p className="flex items-center gap-2 font-display text-sm font-semibold text-ink md:hidden">
              <img src="/csir-logo.png" alt="CSIR logo" className="h-7 w-7" />
              CSIR-{instituteLabel}
            </p>
            <div className="ml-auto flex items-center gap-4">
              <div className="relative">
                <button
                  onClick={() => { setNotifOpen(o => !o); if (!notifOpen) api.post('/notifications/read-all').then(loadNotifications); }}
                  className="focus-ring relative rounded-full p-2 text-slate-500 hover:bg-forest-50 hover:text-forest-600"
                  aria-label="Notifications"
                >
                  <BellIcon />
                  {unread > 0 && (
                    <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rust-500 text-[10px] font-bold text-white">{unread}</span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 z-20 mt-2 w-80 rounded-xl border border-ink/10 bg-white p-2 shadow-xl">
                    <p className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Notifications</p>
                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 && <p className="px-2 py-3 text-sm text-slate-500">Nothing yet.</p>}
                      {notifications.map(n => (
                        <div key={n.id} className="rounded-lg px-2 py-2 text-sm hover:bg-forest-50">
                          <p className="text-ink/90">{n.message}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500">{new Date(n.created_at.replace(' ', 'T') + 'Z').toLocaleString('en-GB')}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>
          <main className="px-5 py-6 md:px-8 md:py-8">
            {children}
            <Footer className="mt-10" />
          </main>
        </div>
      </div>
    </div>
  );
}

function BellIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <path d="M15 7.5a5 5 0 00-10 0c0 4.5-2 5.5-2 5.5h14s-2-1-2-5.5z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.3 16a1.7 1.7 0 003.4 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
