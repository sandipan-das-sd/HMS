import clsx from 'clsx';
import {
  BedDouble,
  Building2,
  ChevronDown,
  ChevronsLeft,
  LayoutGrid,
  ReceiptText,
  Settings,
  ShieldCheck,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';

// Static per the brief — only Dashboard is a real page.
const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/patients', label: 'Patient management', icon: Users, group: true },
  { to: '/opd', label: 'OPD management', icon: Stethoscope, group: true },
  { to: '/ipd', label: 'IPD management', icon: BedDouble, group: true },
  { to: '/operations', label: 'Hospital operations', icon: Building2, group: true },
  { to: '/administration', label: 'Administration', icon: ShieldCheck, group: true },
  { to: '/invoices', label: 'Invoices', icon: ReceiptText },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Logo({ light = false }) {
  return (
    <div className="flex items-center gap-2">
      <span className={clsx('grid size-7 place-items-center rounded-md', light ? 'bg-white text-brand-900' : 'bg-brand-900 text-white')}>
        <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
          <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" />
        </svg>
      </span>
      <div className="leading-none">
        <p className={clsx('text-[15px] font-bold tracking-tight', light ? 'text-white' : 'text-ink')}>HMS 360</p>
        <p className={clsx('mt-0.5 text-[8px] tracking-[0.18em] uppercase', light ? 'text-white/60' : 'text-muted')}>Hospital management</p>
      </div>
    </div>
  );
}

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {/* mobile backdrop */}
      <div
        className={clsx('fixed inset-0 z-30 bg-slate-900/30 transition-opacity lg:hidden', open ? 'opacity-100' : 'pointer-events-none opacity-0')}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-40 flex w-[220px] flex-col border-r border-line bg-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Main navigation"
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Logo />
          <button type="button" className="text-slate-400 hover:text-slate-600 lg:hidden" onClick={onClose} aria-label="Close menu">
            <X className="size-4" />
          </button>
          <ChevronsLeft className="hidden size-4 text-slate-300 lg:block" aria-hidden="true" />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-6">
          <p className="mb-2 px-2 text-[10px] font-semibold tracking-wider text-muted uppercase">Menu</p>
          <ul className="space-y-0.5">
            {NAV.map(({ to, label, icon: Icon, end, group }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onClose}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs transition-colors',
                      isActive ? 'bg-brand-900 font-medium text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800',
                    )
                  }
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="flex-1 truncate">{label}</span>
                  {group && <ChevronDown className="size-3.5 opacity-60" />}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </>
  );
}
