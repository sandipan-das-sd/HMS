import { Activity, Building2, Eye, EyeOff, Loader2, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Logo } from '../components/layout/Sidebar';

const DEMO = [
  { label: 'CityCare (Kolkata)', email: 'admin@citycare.com' },
  { label: 'Sunrise (Bengaluru)', email: 'admin@sunrise.com' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email address.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err.response?.status === 429 ? 'Too many attempts. Please wait a minute.' : errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-brand-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo light />
        <div className="relative z-10 max-w-md">
          <h1 className="text-3xl leading-tight font-bold">Run your hospital from one clear dashboard.</h1>
          <p className="mt-3 text-sm text-white/70">
            Patients, appointments, doctors and revenue — scoped securely to your hospital.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-white/80">
            <li className="flex items-center gap-3"><Activity className="size-4" /> Live KPIs with period-over-period change</li>
            <li className="flex items-center gap-3"><Building2 className="size-4" /> Department performance & revenue</li>
            <li className="flex items-center gap-3"><ShieldCheck className="size-4" /> Strict per-hospital data isolation</li>
          </ul>
        </div>
        <p className="text-xs text-white/50">© {new Date().getFullYear()} HMS 360</p>
        <div className="absolute -right-24 -bottom-24 size-96 rounded-full bg-white/5" />
        <div className="absolute top-24 -right-10 size-48 rounded-full bg-white/5" />
      </aside>

      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h2 className="text-xl font-bold text-ink">Welcome back</h2>
          <p className="mt-1 text-sm text-muted">Sign in to your hospital admin account.</p>

          <form className="mt-6 space-y-4" onSubmit={submit} noValidate>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Email</span>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <input className="input pl-9" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@hospital.com" />
              </div>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Password</span>
              <div className="relative mt-1">
                <LockKeyhole className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <input className="input px-9" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
                <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </label>

            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>}

            <button type="submit" className="btn-primary w-full py-2.5" disabled={loading}>
              {loading && <Loader2 className="size-4 animate-spin" />} Sign in
            </button>
          </form>

          <div className="mt-8 rounded-xl border border-dashed border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500 uppercase">Demo accounts · password Admin@123</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {DEMO.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => {
                    setEmail(d.email);
                    setPassword('Admin@123');
                    setError(null);
                  }}
                  className="rounded-lg border border-slate-200 px-2 py-2 text-left text-[11px] hover:border-brand-200 hover:bg-brand-50"
                >
                  <span className="block font-medium text-ink">{d.label}</span>
                  <span className="text-muted">{d.email}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
