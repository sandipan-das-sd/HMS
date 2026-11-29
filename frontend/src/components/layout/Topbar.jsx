import { Bell, ChevronDown, LogOut, Maximize2, Menu, MessageSquareText, Search, Settings } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import Avatar from '../ui/Avatar';

export default function Topbar({ onMenu }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
      <button type="button" className="text-slate-500 lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu className="size-5" />
      </button>

      <label className="relative hidden max-w-xs flex-1 sm:block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
        <input className="input bg-slate-50 py-1.5 pl-8 text-xs" placeholder="Search Keyword" aria-label="Search" />
      </label>

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {[Maximize2, MessageSquareText, Settings].map((Icon, i) => (
          <button key={i} type="button" className="hidden size-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100 sm:grid" aria-label="Toolbar action">
            <Icon className="size-4" />
          </button>
        ))}
        <button type="button" className="relative grid size-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100" aria-label="Notifications">
          <Bell className="size-4" />
          <span className="absolute top-1.5 right-2 size-1.5 rounded-full bg-red-500" />
        </button>

        <div className="relative" ref={ref}>
          <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full py-1 pr-2 pl-1 hover:bg-slate-50" aria-haspopup="menu" aria-expanded={open}>
            <Avatar name={user?.name ?? 'Admin'} size={30} rounded="rounded-full" />
            <div className="hidden text-left leading-tight md:block">
              <p className="text-xs font-semibold text-ink">{user?.name ?? 'Admin'}</p>
              <p className="max-w-[160px] truncate text-[10px] text-muted">{user?.hospital?.name}</p>
            </div>
            <ChevronDown className="hidden size-3 text-slate-400 md:block" />
          </button>
          {open && (
            <div role="menu" className="card absolute right-0 mt-2 w-56 overflow-hidden py-1 shadow-xl">
              <div className="border-b border-line px-3 py-2">
                <p className="text-xs font-semibold text-ink">{user?.email}</p>
                <p className="text-[11px] text-muted">
                  {user?.hospital?.name} · {user?.hospital?.city}
                </p>
              </div>
              <button type="button" role="menuitem" onClick={logout} className="flex w-full items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50">
                <LogOut className="size-3.5" /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
